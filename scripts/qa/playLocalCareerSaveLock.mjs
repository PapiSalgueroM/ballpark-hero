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
  { route: '/fight-gym', key: 'fight-gym-save-v1', active: 'Oakford Gym', old: 'Fenwick Gym',
    round: 'Week', fixture: 'gym', action: 'Nothing this week, pay the bills' },
  { route: '/fight-promoter?mode=boxing', key: 'fight-promoter-save-v1', active: 'Oakford Boxing', old: 'Fenwick Boxing',
    round: 'Show', fixture: 'boxing', action: 'Put the show on' },
  { route: '/fight-promoter?mode=mma', key: 'dukb-mma-promoter-v1', active: 'Oakford MMA', old: 'Fenwick MMA',
    round: 'Month', fixture: 'mma', action: /^Rest a month/ },
  { route: '/aussie-rules-manager', key: 'aussie-rules-manager-save-v2', active: 'club-00', old: 'club-07',
    round: 'Round', fixture: 'aussie', action: 'Play the whole match' },
];
const only = process.env.ONLY?.split(',').map(route => route.trim());
assert(!only || only.every(route => allGames.some(game => game.route === route)), 'ONLY must name a supported route.');
const games = allGames.filter(game => !only || only.includes(game.route));
const lockFor = game => 'dukb-career-save:' + game.key;
const backupFor = game => game.key + '.broken-2026-12-01T10-00-00';
const turn = (page, game, position) => page.getByRole('button', {
  name: game.action ?? (game.athlete ? `Play the ${position.year} season` : `Play ${game.round} ${position.round}`), exact: true,
});
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
function positionOf(save, game) {
  if (game.fixture === 'gym') return { round: save.g.week, myTeam: save.g.name, cash: save.g.money };
  if (game.fixture === 'boxing') return { round: save.st.show, myTeam: save.st.name, cash: save.st.money };
  if (game.fixture === 'mma') return { round: save.state.month, myTeam: save.state.name, cash: save.state.cash };
  if (game.fixture === 'aussie') return { round: save.results.length / 9 + 1, myTeam: save.myClub };
  if (game.athlete) return { round: save.c.seasons.length + 1, year: save.c.year, myTeam: save.c.name };
  return save.st ?? { round: save.league.round ?? save.league.week, myTeam: save.myTeam };
}

async function savedCareerFixtures() {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { NFL_CAREER_SPORT as sport } from './src/lib/nflCareerSport';
      import { defaultAppearance } from './src/lib/soccerCareerAppearance';
      import { keyedRng } from './src/lib/keyedRng';
      import { newGym, weeklyCost } from './src/lib/fightGym';
      import { legalMatch, newPromoter } from './src/lib/fightPromoter';
      import { MMA_REST_COST, newMmaPromotion } from './src/lib/mmaPromotion';
      import { createLeague, CURRENT_CLUB_SET, reduceLeague } from './src/lib/aussieRulesLeague';
      export { MMA_REST_COST, weeklyCost };
      export function opening(name, mode) {
        if (mode === 'gym') return JSON.stringify({ g: newGym(name, name) });
        if (mode === 'boxing') return JSON.stringify({ st: newPromoter(name, name) });
        if (mode === 'mma') return JSON.stringify({ version: 1, state: newMmaPromotion(name, name),
          plan: { venueId: 'club', ticketPrice: 25, bookings: [] }, view: 'dashboard', resultIndex: null });
        if (mode === 'aussie') {
          const seed = name === 'club-00' ? 57 : 199;
          return JSON.stringify(reduceLeague(createLeague(seed, name, CURRENT_CLUB_SET, true), { type: 'prepare', choice: 'train' }));
        }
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
      export function boxers(raw) {
        const { st } = JSON.parse(raw);
        const first = st.pool.find(f => st.pool.some(opponent => legalMatch(f, opponent)));
        return [first.name, st.pool.find(opponent => legalMatch(first, opponent)).name];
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

async function newCareer(page, game, name, fixtures) {
  page.setDefaultTimeout(15000);
  if (game.athlete || game.fixture) {
    await page.goto(fixture);
    const bytes = fixtures.opening(name, game.fixture);
    await page.evaluate(({ key, route, bytes }) => {
      localStorage.setItem('rules-gate-seen:' + route, '1');
      localStorage.setItem(key, bytes);
    }, { key: game.key, route: game.route.split('?')[0], bytes });
  }
  await page.goto(origin + game.route);
  const help = page.getByRole('button', { name: /let.s play|close the help/i }).first();
  if (await help.isVisible()) await help.click();
  if (!game.athlete && !game.fixture) {
    const team = game.frontOffice ? `^${name}` : `^${name} Prestige`;
    await page.getByRole('button', { name: new RegExp(team, 'i') }).first().click();
  }
  await page.waitForFunction(key => Boolean(localStorage.getItem(key)), game.key);
  const raw = await read(page, game.key);
  assert.equal(positionOf(JSON.parse(raw), game).round, 1);
  if (game.athlete || game.fixture === 'gym' || game.fixture === 'mma') await turn(page, game, positionOf(JSON.parse(raw), game)).waitFor();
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

function acceptedResult(game, position, save, starting, fixtures) {
  if (game.fixture === 'gym') {
    assert.equal(save.g.money, Math.round((position.cash - fixtures.weeklyCost(starting.g)) * 1000) / 1000);
    return `cash ${save.g.money}m`;
  }
  if (game.fixture === 'boxing') {
    assert.equal(save.st.history.length, 1);
    const [show] = save.st.history;
    assert(show.attendance > 0);
    assert.equal(save.st.money, Math.round((position.cash + show.profit) * 1000) / 1000);
    return `${show.attendance} tickets, cash ${save.st.money}m`;
  }
  if (game.fixture === 'mma') {
    assert.equal(save.state.cash, position.cash - fixtures.MMA_REST_COST);
    assert.equal(save.state.history.length, starting.state.history.length);
    return `cash $${save.state.cash}`;
  }
  if (game.fixture === 'aussie') {
    assert.equal(save.results.length, 9);
    assert.equal(save.phase, 'report');
    assert.equal(save.match.quarter, 4);
    assert([save.match.homeId, save.match.awayId].includes(position.myTeam));
    return 'all nine scores and the full-time report';
  }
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

async function checkRestore({ holder, writer, restore, game, old, whileHeld, fixtures }) {
  await restore.goto(origin + game.route);
  const offer = restore.getByRole('button', { name: 'Put that save back', exact: true });
  await offer.waitFor();
  const start = await read(writer, game.key);
  const starting = JSON.parse(start);
  const position = positionOf(starting, game);
  assert.notEqual(position.myTeam, positionOf(JSON.parse(old), game).myTeam);
  await captureRound(writer, game);

  await holdLock(holder, lockFor(game));
  await turn(writer, game, position).click();
  if (control) {
    await writer.waitForFunction(() => window.acceptedCareerRounds.length === 1);
    assert.equal(await writer.evaluate(() => window.bypassedCareerRequests), 1);
    const escaped = positionOf(JSON.parse(await read(writer, game.key)), game);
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
  const accepted = positionOf(acceptedSave, game);
  assert.equal(accepted.myTeam, position.myTeam);
  assert.equal(accepted.round, position.round + 1);
  const result = acceptedResult(game, position, acceptedSave, starting, fixtures);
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
  const fixtures = games.some(game => game.athlete || game.fixture) ? await savedCareerFixtures() : null;
  const archive = await newContext(browser);
  const oldPage = await archive.newPage();
  const backups = new Map();
  for (const game of games) backups.set(game, await newCareer(oldPage, game, game.old, fixtures));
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
    const starting = await newCareer(writer, game, game.active, fixtures);
    await writer.evaluate(({ key, bytes }) => localStorage.setItem(key, bytes), { key: backupFor(game), bytes: backups.get(game) });
    if (game.fixture === 'aussie') await writer.getByRole('button', { name: /Next match/ }).first().click();
    else if (game.fixture === 'boxing') {
      for (const name of fixtures.boxers(starting)) {
        await writer.getByText(name, { exact: true }).first().click();
      }
    } else if (!game.athlete && !game.fixture) await writer.getByText(game.openTile ?? 'Play', { exact: true }).first().click();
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
    await checkRestore({ holder, writer, restore, game, old: backups.get(game), fixtures,
      whileHeld: game === cfb && cbbWriter ? checkIndependentKey : undefined });
    await writer.close();
  }
  assert.deepEqual(errors, []);
  await context.close();
} finally {
  await browser?.close();
  server.kill();
}
