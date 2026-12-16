/** Built MLB career history proof for an injured starter and a healthy backup with the same starts. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { MLB_CAREER_SPORT as sport } from './src/lib/mlbCareerSport';
    import { simMlbSeason } from './src/lib/mlbMyCareer';

    const teamQuality = 76;
    function play(role, draws) {
      const c = sport.startCareer('Availability Audit Athlete', 'SP', sport.create.archetypes.SP[0], keyedRng('availability mlb'), null, 'now');
      const older = simMlbSeason(c, teamQuality, () => 0.8).line;
      sport.progress(c, keyedRng('first healthy winter'), older.seasonRating);
      delete c.rival;
      delete c.pendingRivalryChoice;
      delete c.pendingRivalryEvent;
      Object.assign(c, { role, health: role === 'starter' ? 75 : 100, ovr: role === 'starter' ? 92 : 62, contractYears: 3, pot: 95, purchased: [] });
      const opening = structuredClone({ c, phase: 'season', teamQuality, coach: null });
      const rng = () => draws.shift() ?? 0.7;
      sport.campBattle(c, teamQuality, rng);
      const { line, notes } = simMlbSeason(c, teamQuality, rng, true);
      sport.progress(c, keyedRng('second winter'), line.seasonRating);
      return { opening, fixture: { c, phase: 'season', teamQuality, coach: null }, line, notes };
    }
    export const injured = play('starter', [0.8, 0, 0.125, 0.2]);
    export const backup = play('backup', [0.8, 0.8, 0.8]);
    export const key = sport.saveKey;
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { injured, backup, key } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const year = injured.line.year;
const earlier = injured.fixture.c.seasons[0];
assert.deepEqual([injured.line.games, backup.line.games, earlier.year, backup.line.year], [13, 13, year - 1, year]);
assert.equal(injured.line.injuryReported, true);
assert.equal(backup.line.injuryReported, undefined);
assert.equal(earlier.injuryReported, undefined);
assert(injured.notes.some(note => /Season shortened/.test(note)));
assert(backup.notes.some(note => /Long relief and spot duty: 13 starts/.test(note)));
const valid = JSON.stringify(injured.fixture);
const damaged = structuredClone(injured.fixture);
damaged.c.seasons.at(-1).injuryReported = 'true';
const malformed = JSON.stringify(damaged);
assert.notEqual(malformed, valid);
if (process.argv.includes('--without-injury')) delete injured.line.injuryReported;
const initial = JSON.stringify(injured.fixture);
assert.equal(initial === valid, !process.argv.includes('--without-injury'));
const playSeason = process.argv.includes('--play');
console.log(`MLB ${year}: admitted injured starter and healthy backup each with 13 starts.`);
if (process.argv.includes('--fixture-only')) process.exit(0);

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.MLB_INJURY_HISTORY_PORT || 45361);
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
  console.log(`MLB injury history build ${entry}, ${width}px`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: key, value: playSeason ? JSON.stringify(injured.opening) : initial }, { name: 'cookie-consent', value: 'essential' },
    ] }] },
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(key => {
    const put = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    window.mlbInjuryWrites = [];
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) window.mlbInjuryWrites.push(['write', name]);
      return put.call(this, name, value);
    };
    Storage.prototype.removeItem = function (name) {
      if (this === localStorage && name === key) window.mlbInjuryWrites.push(['remove', name]);
      return remove.call(this, name);
    };
  }, key);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const injury = page.locator('[data-season-stat="Availability"] dd');
  async function checkExact(raw) {
    assert.deepEqual(await page.evaluate(key => ({
      raw: localStorage.getItem(key), writes: window.mlbInjuryWrites,
    }), key), { raw, writes: [] });
  }
  async function review(selectedYear, starts) {
    await button(/Career Log/).click();
    await button(`Review ${selectedYear} season`).click();
    assert.equal(await page.locator('[data-season-games]').innerText(), String(starts));
    await button('Regular season').click();
    await page.locator('[data-season-stat="Strikeouts"]').waitFor();
  }

  await page.goto(origin + '/mlb-my-career', { waitUntil: 'domcontentloaded' });
  await button("Let's Play!").click();
  let accepted = initial;
  if (playSeason) {
    await button(`Play the ${injured.opening.c.year} season`).waitFor();
    await page.evaluate(() => {
      const draws = [0.8, 0, 0.125, 0.2];
      Math.random = () => draws.shift() ?? 0.7;
    });
    await button(`Play the ${injured.opening.c.year} season`).click();
    await page.getByText(/Season shortened/).waitFor();
    await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).c.seasons.length === 2, key);
    accepted = await page.evaluate(key => localStorage.getItem(key), key);
    const seasons = JSON.parse(accepted).c.seasons;
    assert.deepEqual(seasons[0], earlier);
    assert.deepEqual([seasons[1].year, seasons[1].games], [year, 13]);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await review(year, 13);
  await checkExact(accepted);
  assert.deepEqual(await injury.allTextContents(), ['Injury reported'], 'Only the recorded injured season must show its injury.');
  await page.getByText(/Individual scores and pitching lines are simulated/).waitFor();
  await button('Watch reconstructed games').waitFor();
  if (playSeason) assert.equal(JSON.parse(accepted).c.seasons[1].injuryReported, true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(earlier.year, earlier.games);
  assert.equal(await injury.count(), 0);
  await checkExact(accepted);

  for (const bytes of [JSON.stringify(backup.fixture), malformed]) {
    await page.evaluate(([key, bytes]) => localStorage.setItem(key, bytes), [key, bytes]);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await review(year, 13);
    assert.equal(await injury.count(), 0);
    await checkExact(bytes);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px: saved injury, healthy same-start role, earlier/damaged rows, reconstructed-game label and exact savings.`);
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
