/** Built NBA Career Log proof for recorded injury versus scheduled rest and reconstructed games. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { NBA_CAREER_SPORT as sport } from './src/lib/nbaCareerSport';
    import { setNbaRestPlan, simNbaSeason } from './src/lib/nbaMyCareer';

    const teamQuality = 76;
    function play(year, draws) {
      const c = sport.startCareer('Availability Audit Athlete', 'PG', sport.create.archetypes.PG[0], keyedRng('availability nba'), null, year < 2026 ? 'y2004' : 'now');
      c.year = year - 1;
      const earlier = simNbaSeason(c, teamQuality, () => 0.8).line;
      sport.progress(c, keyedRng('first healthy winter'), earlier.seasonRating);
      delete c.rival;
      delete c.pendingRivalryChoice;
      delete c.pendingRivalryEvent;
      Object.assign(c, { role: 'starter', health: 69, ovr: 92, contractYears: 3, pot: 95, purchased: [] });
      const booked = setNbaRestPlan(c, true);
      const opening = structuredClone({ c: booked, phase: 'season', teamQuality, coach: null });
      const rng = () => draws.shift() ?? 0.7;
      sport.campBattle(booked, teamQuality, rng);
      const { line, notes } = simNbaSeason(booked, teamQuality, rng, true);
      sport.progress(booked, keyedRng('second winter'), line.seasonRating);
      return { opening, fixture: { c: booked, phase: 'season', teamQuality, coach: null }, line, notes };
    }
    export const modern = play(2029, [0.8, 0, 0.139]);
    export const shortened = play(2020, [0.8, 0, 0.999]);
    export const key = sport.saveKey;
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { modern, shortened, key } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const year = modern.line.year;
const earlier = modern.fixture.c.seasons[0];
const numbers = ({ year, games, restGames, injuryGamesMissed }) => [year, games, restGames, injuryGamesMissed];
assert.deepEqual(numbers(modern.line), [2029, 62, 8, 12]);
assert.deepEqual(numbers(shortened.line), [2020, 28, 7, 37]);
assert.equal(earlier.injuryGamesMissed, undefined);
assert(modern.notes.some(note => /Missed 12 games hurt/.test(note)));
assert(shortened.notes.some(note => /Missed 37 games hurt/.test(note)));
const valid = JSON.stringify(modern.fixture);
const damaged = structuredClone(modern.fixture);
damaged.c.seasons.at(-1).injuryGamesMissed = 13;
const malformed = JSON.stringify(damaged);
assert.notEqual(malformed, valid);
const control = process.argv.includes('--without-injury');
if (control) delete modern.line.injuryGamesMissed;
const initial = JSON.stringify(modern.fixture);
assert.equal(initial === valid, !control);
const playSeason = process.argv.includes('--play');
console.log('NBA injury fixtures: 2029 (62 games, 8 rested, 12 injured), 2020 (28 games, 7 rested, 37 injured).');
if (process.argv.includes('--fixture-only')) process.exit(0);

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_CAREER_INJURY_HISTORY_PORT || 45367);
const origin = 'http://127.0.0.1:' + port;
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert(entry, 'Exact built entry required.');
const { chromium } = await import('../lib/playwrightLoader.mjs');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'ignore', windowsHide: true });
let browser;
let context;
try {
  let served;
  for (let attempt = 0; attempt < 50 && served !== html; attempt++) {
    served = await fetch(origin + '/').then(response => response.text(), () => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Loopback must serve the exact built manifest.');
  console.log(`NBA career injury history build ${entry}, ${width}px`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: key, value: playSeason ? JSON.stringify(modern.opening) : initial }, { name: 'cookie-consent', value: 'essential' },
    ] }] },
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(key => {
    const put = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    window.nbaInjuryWrites = [];
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) window.nbaInjuryWrites.push(['write', name]);
      return put.call(this, name, value);
    };
    Storage.prototype.removeItem = function (name) {
      if (this === localStorage && name === key) window.nbaInjuryWrites.push(['remove', name]);
      return remove.call(this, name);
    };
  }, key);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const injury = page.locator('[data-season-stat="Games missed with injury"] dd');
  async function checkExact(raw) {
    assert.deepEqual(await page.evaluate(key => ({
      raw: localStorage.getItem(key), writes: window.nbaInjuryWrites,
    }), key), { raw, writes: [] });
  }
  async function review(selectedYear, appearances) {
    await button(/Career Log/).click();
    await button(`Review ${selectedYear} season`).click();
    assert.equal(await page.locator('[data-season-games]').innerText(), String(appearances));
    await button('Regular season').click();
    await page.locator('[data-season-stat="Points per game"]').waitFor();
  }
  async function install(bytes) {
    await page.evaluate(([key, bytes]) => localStorage.setItem(key, bytes), [key, bytes]);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }

  await page.goto(origin + '/nba-my-career', { waitUntil: 'domcontentloaded' });
  await button("Let's Play!").click();
  let accepted = initial;
  if (playSeason) {
    await button(`Play the ${modern.opening.c.year} season`).waitFor();
    await page.evaluate(() => {
      const draws = [0.8, 0, 0.139];
      Math.random = () => draws.shift() ?? 0.7;
    });
    await button(`Play the ${modern.opening.c.year} season`).click();
    await page.getByText(/Missed 12 games hurt/).waitFor();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).c.seasons.length === 2, key);
    accepted = await page.evaluate(key => localStorage.getItem(key), key);
    const seasons = JSON.parse(accepted).c.seasons;
    assert.deepEqual(seasons[0], earlier);
    assert.deepEqual(numbers(seasons[1]).slice(0, 3), [year, 62, 8]);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await review(year, 62);
  assert.equal(await page.locator('[data-season-stat="Rest plan"] dd').innerText(), '8 planned games');
  await checkExact(accepted);
  assert.deepEqual(await injury.allTextContents(), ['12'], 'The selected NBA season must show the recorded 12-game injury absence.');
  await page.getByText(/Individual scores and quarters are estimates/).waitFor();
  await button('Watch reconstructed games').waitFor();
  if (playSeason) assert.deepEqual(numbers(JSON.parse(accepted).c.seasons[1]), [year, 62, 8, 12]);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(earlier.year, earlier.games);
  assert.equal(await injury.count(), 0);
  await checkExact(accepted);

  await install(malformed);
  await review(year, 62);
  assert.equal(await injury.count(), 0);
  assert.equal(await page.locator('[data-season-stat="Rest plan"] dd').innerText(), '8 planned games');
  await checkExact(malformed);

  const shortBytes = JSON.stringify(shortened.fixture);
  await install(shortBytes);
  const restSummer = button(/Rest this summer/);
  await restSummer.waitFor();
  await checkExact(shortBytes);
  await restSummer.click();
  await page.waitForFunction(({ key, shortBytes }) => localStorage.getItem(key) !== shortBytes, { key, shortBytes });
  const acceptedSummer = await page.evaluate(key => localStorage.getItem(key), key);
  assert.deepEqual(JSON.parse(acceptedSummer).c.seasons, shortened.fixture.c.seasons);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(shortened.line.year, 28);
  assert.equal(await injury.innerText(), '37');
  assert.equal(await page.locator('[data-season-stat="Rest plan"] dd').innerText(), '7 planned games');
  await checkExact(acceptedSummer);
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px: modern and shortened injury rows, earlier and damaged records, separate rest and exact save bytes.`);
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
