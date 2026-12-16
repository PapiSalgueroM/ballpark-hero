/** Read an accepted injury season, a healthy earlier year and a damaged optional receipt on the built NFL route. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { NFL_CAREER_SPORT as sport } from './src/lib/nflCareerSport';
    import { simSeason } from './src/lib/nflMyCareer';
    import { NFL_SEASON, recordNflPlayedSeason } from './src/lib/season/nfl';
    import { readNflCareerReplay } from './src/lib/season/nflCareerReplay';

    const c = sport.startCareer('Fixture Quarterback', 'QB', sport.create.archetypes.QB[0], keyedRng('now'), null, 'now');
    const teamQuality = 75;
    const earlier = simSeason(c, teamQuality, () => 0.8);
    recordNflPlayedSeason(c, earlier.line);
    sport.progress(c, keyedRng('first winter'), earlier.line.seasonRating);
    delete c.rival;
    delete c.pendingRivalryEvent;
    delete c.pendingRivalryChoice;
    Object.assign(c, { role: 'starter', ovr: 96, pot: 96, health: 100, contractYears: 3, purchased: [] });
    export const opening = structuredClone({ c, phase: 'season', teamQuality, coach: null });
    const draws = [0, 0.6];
    const turn = simSeason(c, teamQuality, () => draws.shift() ?? 0.7);
    recordNflPlayedSeason(c, turn.line);
    sport.progress(c, keyedRng('second winter'), turn.line.seasonRating);
    export const fixture = { c, phase: 'season', teamQuality, coach: null };
    export const note = turn.notes.find(note => note.includes('games hurt'));
    export const replay = readNflCareerReplay(turn.line, NFL_SEASON);
    export const key = sport.saveKey;
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { fixture, opening, note, replay, key } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const [earlier, injured] = fixture.c.seasons;
assert.equal(fixture.c.seasons.length, 2);
assert.equal(earlier.injuryGamesMissed, undefined);
assert.equal(injured.year, earlier.year + 1);
assert.equal(injured.injuryGamesMissed, 7);
assert.equal(injured.games, 10);
assert.match(note, /Missed 7 games hurt/);
assert.equal(replay.season.games.length, 17);
assert.equal(replay.season.games.filter(game => !game.played).length, 7);
assert.equal(replay.season.games.some(game => game.why === 'injured'), false);
const valid = JSON.stringify(fixture);
const damaged = structuredClone(fixture);
damaged.c.seasons.at(-1).injuryGamesMissed = 8;
const altered = JSON.stringify(damaged);
assert.notEqual(altered, valid);
if (process.argv.includes('--without-injury')) delete fixture.c.seasons.at(-1).injuryGamesMissed;
const initial = JSON.stringify(fixture);
if (process.argv.includes('--without-injury')) assert.notEqual(initial, valid);
const playSeason = process.argv.includes('--play');
console.log(`Accepted NFL injury fixture: ${injured.year}, 7 games missed, 10 appearances, 17 saved team fixtures.`);
if (process.argv.includes('--fixture-only')) process.exit(0);

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NFL_INJURY_HISTORY_PORT || 45357);
const origin = 'http://127.0.0.1:' + port;
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact build entry required.');
const siblingKey = key + '-proof-sibling';
const sibling = 'unrelated save bytes';
const { chromium } = await import('../lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'ignore', windowsHide: true,
});
let browser;
let context;
try {
  let served;
  for (let attempt = 0; attempt < 50 && served !== html; attempt++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Loopback must serve the exact built manifest.');
  console.log(`NFL injury history build ${entry}, ${width}px`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: key, value: playSeason ? JSON.stringify(opening) : initial }, { name: siblingKey, value: sibling }, { name: 'cookie-consent', value: 'essential' },
    ] }] },
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ key, siblingKey }) => {
    const put = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    window.injuryHistoryWrites = [];
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && (name === key || name === siblingKey)) window.injuryHistoryWrites.push(['write', name]);
      return put.call(this, name, value);
    };
    Storage.prototype.removeItem = function (name) {
      if (this === localStorage && (name === key || name === siblingKey)) window.injuryHistoryWrites.push(['remove', name]);
      return remove.call(this, name);
    };
  }, { key, siblingKey });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const injuryRow = page.locator('[data-season-stat="Games missed with injury"] dd');
  async function checkBytes(raw) {
    assert.deepEqual(await page.evaluate(({ key, siblingKey }) => ({
      raw: localStorage.getItem(key), sibling: localStorage.getItem(siblingKey), writes: window.injuryHistoryWrites,
    }), { key, siblingKey }), { raw, sibling, writes: [] });
  }
  async function review(year) {
    await button(/Career Log/).click();
    await button(`Review ${year} season`).click();
    await button('Regular season').click();
  }

  await page.goto(origin + '/nfl-my-career', { waitUntil: 'domcontentloaded' });
  await button("Let's Play!").click();
  let accepted = initial;
  if (playSeason) {
    await button(`Play the ${opening.c.year} season`).waitFor();
    await page.evaluate(() => {
      const draws = [0.8, 0, 0.6];
      Math.random = () => draws.shift() ?? 0.7;
    });
    await button(`Play the ${opening.c.year} season`).click();
    await page.getByText(/Missed 7 games hurt/).waitFor();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).c.seasons.length === 2, key);
    accepted = await page.evaluate(key => localStorage.getItem(key), key);
    const seasons = JSON.parse(accepted).c.seasons;
    assert.deepEqual(seasons[0], earlier);
    assert.deepEqual([seasons[1].year, seasons[1].games, seasons[1].injuryGamesMissed], [injured.year, 10, 7]);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await review(injured.year);
  await checkBytes(accepted);
  assert.deepEqual(await injuryRow.allTextContents(), ['7'], 'The selected accepted season must render the seven-game absence.');
  await button('Watch saved games').click();
  const kickoff = page.locator('[data-kickoff]');
  assert.match(await kickoff.locator('[data-frame-line]').innerText(), /saved simulated fixtures and results/);
  assert((await kickoff.innerText()).includes(String(injured.year)));
  await checkBytes(accepted);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(earlier.year);
  await page.locator('[data-season-stat="Passing yards"]').waitFor();
  assert.equal(await injuryRow.count(), 0);
  await checkBytes(accepted);

  await page.evaluate(([name, value]) => localStorage.setItem(name, value), [key, altered]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(injured.year);
  await page.locator('[data-season-stat="Passing yards"]').waitFor();
  assert.equal(await injuryRow.count(), 0);
  await button('Watch saved games').waitFor();
  await checkBytes(altered);
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px: ${playSeason ? 'real played injury season, ' : ''}injury edition, admitted replay, earlier year, damaged optional count and exact stored bytes.`);
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
