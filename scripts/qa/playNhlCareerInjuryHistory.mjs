/** Play a real NHL tandem season in the built hub, then verify its accepted injury in Career Log. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';

const tape = [0.8, 0.9, 0, 0.4];
const { outputFiles } = await build({
  stdin: { contents: `
    import { keyedRng } from './src/lib/keyedRng';
    import { NHL_CAREER_SPORT as sport } from './src/lib/nhlCareerSport';
    import { setNhlTandem, simNhlSeason } from './src/lib/nhlMyCareer';

    const teamQuality = 76;
    const c = sport.startCareer('Availability Audit Athlete', 'G', sport.create.archetypes.G[0], keyedRng('availability nhl'), null, 'now');
    const { line: earlier } = simNhlSeason(c, teamQuality, () => 0.8);
    sport.progress(c, keyedRng('first healthy winter'), earlier.seasonRating);
    delete c.rival;
    delete c.pendingRivalryChoice;
    delete c.pendingRivalryEvent;
    Object.assign(c, { role: 'starter', health: 65, ovr: 92, contractYears: 3, pot: 95, purchased: [] });
    export const initial = { c: structuredClone(c), phase: 'season', teamQuality, coach: null };
    export const key = sport.saveKey;
    const booked = setNhlTandem(c, true);
    const tape = ${JSON.stringify(tape)};
    const rng = () => tape.shift() ?? 0.7;
    sport.campBattle(booked, teamQuality, rng);
    export const turn = simNhlSeason(booked, teamQuality, rng, true);
  `, loader: 'ts', resolveDir: process.cwd() },
  tsconfig: 'tsconfig.app.json', platform: 'node', bundle: true, write: false, format: 'esm',
});
const { initial, key, turn } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const year = initial.c.year;
const earlier = initial.c.seasons.at(-1);
assert.deepEqual([year, turn.line.games, turn.line.tandemStarts, turn.line.injuryReported], [2027, 32, 54, true]);
assert.equal(earlier.injuryReported, undefined);
assert(turn.notes.includes('🚑 Injuries bit into the season.'));
const control = process.argv.includes('--without-injury');
if (control) {
  const held = { ...turn.line };
  delete held.injuryReported;
  assert.notEqual(JSON.stringify(held), JSON.stringify(turn.line));
}
console.log('NHL fixture: actual 2027 tandem policy yields 54 planned, 32 played and an injury.');
if (process.argv.includes('--fixture-only')) process.exit(0);

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NHL_CAREER_INJURY_HISTORY_PORT || 45372);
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
  console.log(`NHL career injury history build ${entry}, ${width}px`);
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({
    viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: key, value: JSON.stringify(initial) }, { name: 'cookie-consent', value: 'essential' },
    ] }] },
  });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(key => {
    const put = Storage.prototype.setItem;
    const remove = Storage.prototype.removeItem;
    window.nhlInjuryWrites = [];
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key) window.nhlInjuryWrites.push(['write', name]);
      return put.call(this, name, value);
    };
    Storage.prototype.removeItem = function (name) {
      if (this === localStorage && name === key) window.nhlInjuryWrites.push(['remove', name]);
      return remove.call(this, name);
    };
  }, key);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const injury = page.locator('[data-season-stat="Availability"] dd');
  const raw = () => page.evaluate(key => localStorage.getItem(key), key);
  async function checkExact(bytes) {
    assert.equal(await raw(), bytes);
    assert.deepEqual(await page.evaluate(() => window.nhlInjuryWrites), []);
  }
  async function review(selectedYear, starts) {
    await button(/Career Log/).click();
    await button(`Review ${selectedYear} season`).click();
    assert.equal(await page.locator('[data-season-games]').innerText(), String(starts));
    await button('Regular season').click();
    await page.locator('[data-season-stat="Save percentage"]').waitFor();
  }
  async function install(bytes) {
    await page.evaluate(([key, bytes]) => localStorage.setItem(key, bytes), [key, bytes]);
    await page.reload({ waitUntil: 'domcontentloaded' });
  }

  await page.goto(origin + '/nhl-my-career', { waitUntil: 'domcontentloaded' });
  await button("Let's Play!").click();
  await page.getByRole('combobox', { name: /Goalie workload for this season/ }).selectOption('tandem');
  await page.waitForFunction(({ key, year }) => JSON.parse(localStorage.getItem(key))?.c?.goalieTandem?.year === year, { key, year });
  const play = button(`Play the ${year} season`);
  await play.evaluate((element, draws) => {
    element.addEventListener('click', () => {
      Math.random = () => draws.shift() ?? 0.7;
    }, { capture: true, once: true });
  }, tape);
  await play.click();
  await page.getByText(/Injuries bit into the season/).waitFor({ state: 'attached' });
  await page.waitForFunction(({ key, year }) => JSON.parse(localStorage.getItem(key))?.c?.seasons?.at(-1)?.year === year, { key, year });
  const accepted = await raw();
  const played = JSON.parse(accepted);
  const current = played.c.seasons.at(-1);
  assert.deepEqual(played.c.seasons.slice(0, -1), initial.c.seasons);
  assert.deepEqual([current.games, current.tandemStarts], [32, 54]);
  assert.equal(played.c.goalieTandem, undefined);
  const broken = structuredClone(played);
  broken.c.seasons.at(-1).injuryReported = 'true';
  if (control) {
    assert.equal(current.injuryReported, true);
    delete current.injuryReported;
    const without = JSON.stringify(played);
    assert.notEqual(without, accepted);
    await install(without);
  } else {
    await page.reload({ waitUntil: 'domcontentloaded' });
  }
  await review(year, 32);
  assert.equal(await page.locator('[data-season-stat="Planned starts"] dd').innerText(), '54');
  await checkExact(control ? JSON.stringify(played) : accepted);
  assert.deepEqual(await injury.allTextContents(), ['Injury reported'], 'The accepted injured NHL season must show its injury.');
  assert.equal(current.injuryReported, true);
  await page.getByText(/Individual scores, shots and saves are simulated/).waitFor();
  await button('Watch reconstructed games').waitFor();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await review(earlier.year, earlier.games);
  assert.equal(await injury.count(), 0);
  await checkExact(accepted);
  const malformed = JSON.stringify(broken);
  await install(malformed);
  await review(year, 32);
  assert.equal(await injury.count(), 0);
  assert.equal(await page.locator('[data-season-stat="Planned starts"] dd').innerText(), '54');
  await checkExact(malformed);
  assert.deepEqual(errors, []);
  console.log(`PASS ${width}px: actual season accepted, injury shown after reload, earlier and damaged records held byte-for-byte.`);
} finally {
  await context?.close();
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
