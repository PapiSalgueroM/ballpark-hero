/* Actual local career rounds and Save Keeper share one native lock per game. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.LOCAL_CAREER_SAVE_LOCK_PORT || 4351);
const origin = `http://127.0.0.1:${port}`;
const fixture = origin + '/__local_career_save_lock_fixture';
const control = process.env.LOCAL_CAREER_SAVE_LOCK_CONTROL;
assert(control === undefined || control === 'unlocked-round', 'Unknown local career save-lock control.');
const allGames = [
  { route: '/cfb-dynasty', key: 'cfb-dynasty-save-v1', active: 'Alabama', old: 'Georgia', round: 'Week', gamesPerRound: 1 },
  { route: '/cbb-dynasty', key: 'cbb-dynasty-save-v1', active: 'Duke', old: 'North Carolina', round: 'Round', gamesPerRound: 2 },
  { route: '/nba-front-office', key: 'nba-front-office-save-v1', active: 'Boston Celtics', old: 'Miami Heat', round: 'Round',
    gamesPerRound: 4, frontOffice: true },
  { route: '/front-office', key: 'front-office-save-v1', active: 'Seattle Seahawks', old: 'Miami Dolphins', round: 'Week',
    frontOffice: true, openTile: 'This week' },
  { route: '/mlb-front-office', key: 'mlb-front-office-save-v1', active: 'Boston Red Sox', old: 'Toronto Blue Jays', round: 'Round',
    gamesPerRound: 6, frontOffice: true },
  { route: '/nhl-front-office', key: 'nhl-front-office-save-v1', active: 'Boston Bruins', old: 'Toronto Maple Leafs', round: 'Round',
    gamesPerRound: 4, frontOffice: true, openTile: 'Play' },
  { route: '/nfl-my-career', key: 'nfl-my-career-save-v1', active: 'Mason Calloway', old: 'Elliot Kerrigan',
    round: 'Season', athlete: true },
];
const only = process.env.ONLY?.split(',').map(route => route.trim());
assert(!only || only.every(route => allGames.some(game => game.route === route)), 'ONLY must name a supported route.');
const games = allGames.filter(game => !only || only.includes(game.route));
const lockFor = game => 'dukb-career-save:' + game.key;
const backupFor = game => game.key + '.broken-2026-12-01T10-00-00';
const turn = (page, game, position) => page.getByRole('button', {
  name: game.athlete ? `Play the ${position.year} season` : `Play ${game.round} ${position.round}`, exact: true,
});
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const positionOf = save => save.st ?? (save.c
  ? { round: save.c.seasons.length + 1, year: save.c.year, myTeam: save.c.name }
  : { round: save.league.round ?? save.league.week, myTeam: save.myTeam });

async function nflAthleteFixtures() {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { NFL_CAREER_SPORT as sport } from './src/lib/nflCareerSport';
      import { defaultAppearance } from './src/lib/soccerCareerAppearance';
      import { keyedRng } from './src/lib/keyedRng';
      export function opening(name) {
        const pos = 'QB';
        for (let draw = 0; draw < 40; draw++) {
          const rng = keyedRng(name + ' recovery browser ' + draw);
          const c = sport.startCareer(name, pos, sport.create.archetypes[pos][0], rng, defaultAppearance(), 'now');
          const teamQuality = sport.rollTeamQuality(null, rng);
          sport.assignRole(c, teamQuality, rng);
          if (c.role === 'backup') continue;
          sport.draftNightInbox(c);
          return JSON.stringify({ c, phase: 'season', teamQuality, coach: null });
        }
        throw new Error('The fixture needs a quarterback who earned a starting role.');
      }
    `, resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
}

async function newContext(browser) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 920 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(fixture, route => route.fulfill({ contentType: 'text/html', body: '<title>Career lock fixture</title>' }));
  await context.addInitScript(site => {
    if (window.top === window && location.origin === site) localStorage.setItem('cookie-consent', 'essential');
  }, origin);
  return context;
}

async function newCareer(page, game, name, athleteFixtures) {
  page.setDefaultTimeout(15000);
  if (game.athlete) {
    await page.goto(fixture);
    const bytes = athleteFixtures.opening(name);
    await page.evaluate(({ key, route, bytes }) => {
      localStorage.setItem('rules-gate-seen:' + route, '1');
      localStorage.setItem(key, bytes);
    }, { key: game.key, route: game.route, bytes });
  }
  await page.goto(origin + game.route);
  const help = page.getByRole('button', { name: /let.s play|close the help/i }).first();
  if (await help.isVisible()) await help.click();
  if (!game.athlete) {
    const team = game.frontOffice ? `^${name}` : `^${name} Prestige`;
    await page.getByRole('button', { name: new RegExp(team, 'i') }).first().click();
  }
  await page.waitForFunction(key => Boolean(localStorage.getItem(key)), game.key);
  const raw = await read(page, game.key);
  assert.equal(positionOf(JSON.parse(raw)).round, 1);
  if (game.athlete) await turn(page, game, positionOf(JSON.parse(raw))).waitFor();
  return raw;
}

async function holdLock(holder, name) {
  await holder.evaluate(name => new Promise((resolve, reject) => {
    void navigator.locks.request(name, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseCareerLock = release;
      resolve();
    })).catch(reject);
  }), name);
}

function waitForQueue(holder, name, queued) {
  return holder.waitForFunction(async ({ name, queued }) => {
    const { held, pending } = await navigator.locks.query();
    return held.filter(lock => lock.name === name).length === 1 && pending.filter(lock => lock.name === name).length === queued;
  }, { name, queued });
}

async function captureRound(page, game) {
  await page.evaluate(({ name, key, control }) => {
    const locks = navigator.locks;
    const nativeRequest = locks.request.bind(locks);
    window.acceptedCareerRounds = [];
    window.bypassedCareerRequests = 0;
    locks.request = (requested, ...args) => {
      if (requested !== name) return nativeRequest(requested, ...args);
      const action = args.pop();
      const capture = async lock => {
        const before = localStorage.getItem(key);
        const result = await action(lock);
        const after = localStorage.getItem(key);
        if (after !== before) window.acceptedCareerRounds.push(after);
        return result;
      };
      if (control) {
        window.bypassedCareerRequests++;
        return capture({ name, mode: 'exclusive' });
      }
      return nativeRequest(requested, ...args, capture);
    };
  }, { name: lockFor(game), key: game.key, control: control === 'unlocked-round' });
}

function acceptedResult(game, position, save) {
  if (game.athlete) {
    const season = save.c.seasons.at(-1);
    assert.equal(season.year, position.year);
    assert(Number.isInteger(season.games) && season.games > 0);
    assert(Number.isInteger(season.passYds) && season.passYds > 0);
    return `${season.team}, ${season.games} games, ${season.passYds} passing yards`;
  }
  if (game.frontOffice && game.round === 'Week') {
    assert.equal(save.gameLog.games.length, 1);
    const [result] = save.gameLog.games;
    assert([result.home, result.away].includes(position.myTeam));
    assert(Number.isInteger(result.homeScore) && Number.isInteger(result.awayScore));
    return `${result.away} ${result.awayScore}, ${result.home} ${result.homeScore}`;
  }
  if (game.frontOffice) {
    const round = save.lastRound;
    assert.equal(round.team, position.myTeam);
    assert.equal(round.round, position.round);
    assert.equal(round.wins + round.losses + (round.otLosses ?? 0), game.gamesPerRound);
    return `${round.wins}-${round.losses}${round.otLosses ? `-${round.otLosses}` : ''} round record`;
  }
  const played = save.st.mySlate.filter(match => match.round === position.round);
  assert.equal(played.length, game.gamesPerRound);
  assert(played.every(({ us, them }) => Number.isInteger(us) && Number.isInteger(them) && us !== them));
  return played.map(match => `${match.us}-${match.them}`).join(', ');
}

async function checkRestore({ holder, writer, restore, game, old, whileHeld }) {
  await restore.goto(origin + game.route);
  const offer = restore.getByRole('button', { name: 'Put that save back', exact: true });
  await offer.waitFor();
  const start = await read(writer, game.key);
  const position = positionOf(JSON.parse(start));
  assert.notEqual(position.myTeam, positionOf(JSON.parse(old)).myTeam);
  await captureRound(writer, game);

  await holdLock(holder, lockFor(game));
  await turn(writer, game, position).click();
  if (control) {
    await writer.waitForFunction(() => window.acceptedCareerRounds.length === 1);
    assert.equal(await writer.evaluate(() => window.bypassedCareerRequests), 1);
    const escaped = positionOf(JSON.parse(await read(writer, game.key)));
    assert.equal(escaped.round, position.round + 1);
    console.log(`CONTROL FIRED: ${game.route} wrote ${game.round} ${escaped.year ?? escaped.round} while the native lock was still held.`);
  } else {
    await waitForQueue(holder, lockFor(game), 1);
  }
  assert.equal(await read(writer, game.key) === start, true, `${game.route} cannot commit a round behind its held lock.`);
  await whileHeld?.();

  await offer.click({ noWaitAfter: true });
  await waitForQueue(holder, lockFor(game), 2);
  const journal = JSON.parse(await read(holder, 'dukb-save-pending'));
  assert.equal(journal.path, game.route);
  assert.equal(journal.backupKey, backupFor(game));
  assert.equal(await read(holder, game.key) === start, true, 'Staging does not replace the active career.');
  assert.equal(await writer.evaluate(() => window.acceptedCareerRounds.length), 0);

  await holder.evaluate(() => window.releaseCareerLock());
  await restore.locator('[data-dukb-put-back="done"]').waitFor();
  const writes = await writer.evaluate(() => window.acceptedCareerRounds);
  assert.equal(writes.length, 1);
  const acceptedSave = JSON.parse(writes[0]);
  const accepted = positionOf(acceptedSave);
  assert.equal(accepted.myTeam, position.myTeam);
  assert.equal(accepted.round, position.round + 1);
  const result = acceptedResult(game, position, acceptedSave);
  assert.equal(await read(restore, game.key) === old, true, 'The exact chosen backup is now active.');
  assert.equal(await read(restore, backupFor(game)) === old, true, 'The original recovery bytes remain available.');
  assert.equal(await read(restore, 'dukb-save-pending'), null);
  const copies = await restore.evaluate(({ key, accepted }) => Object.keys(localStorage).filter(name =>
    name.startsWith(key + '.broken-') && localStorage.getItem(name) === accepted), { key: game.key, accepted: writes[0] });
  assert.equal(copies.length, 1, 'The accepted newer career is kept byte for byte in exactly one copy.');
  console.log(`${game.route}: ${game.active} ${game.round} ${position.year ?? position.round} (${result}) survived the queued ${game.old} restore in one exact recovery copy.`);
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
  });
  browser = await chromium.launch();
  const athleteFixtures = games.some(game => game.athlete) ? await nflAthleteFixtures() : null;
  const archive = await newContext(browser);
  const oldPage = await archive.newPage();
  const backups = new Map();
  for (const game of games) backups.set(game, await newCareer(oldPage, game, game.old, athleteFixtures));
  await archive.close();

  const context = await newContext(browser);
  const errors = [];
  context.on('page', page => {
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
  });
  const holder = await context.newPage();
  await holder.goto(fixture);
  const restore = await context.newPage();
  const openWriter = async game => {
    const writer = await context.newPage();
    await newCareer(writer, game, game.active, athleteFixtures);
    await writer.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key: backupFor(game), bytes: backups.get(game) });
    if (!game.athlete) await writer.getByText(game.openTile ?? 'Play', { exact: true }).first().click();
    return writer;
  };
  const [cfb, cbb] = allGames;
  const cbbWriter = games.includes(cfb) && games.includes(cbb) ? await openWriter(cbb) : null;
  const checkIndependentKey = async () => {
    await turn(cbbWriter, cbb, { round: 1 }).click();
    await turn(cbbWriter, cbb, { round: 2 }).waitFor();
    assert.equal(JSON.parse(await read(cbbWriter, cbb.key)).st.round, 2);
    await waitForQueue(holder, lockFor(cfb), 1);
    console.log('Duke Round 1 committed while the unrelated Alabama save lock was held.');
  };
  for (const game of games) {
    const writer = game === cbb && cbbWriter ? cbbWriter : await openWriter(game);
    await checkRestore({ holder, writer, restore, game, old: backups.get(game),
      whileHeld: game === cfb && cbbWriter ? checkIndependentKey : undefined });
    await writer.close();
  }
  assert.deepEqual(errors, []);
  await context.close();
} finally {
  await browser?.close();
  server.kill();
}
