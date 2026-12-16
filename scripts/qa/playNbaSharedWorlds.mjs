/** Exercise native save-slot navigation and rollover using a disposable loopback build. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.NBA_WORLDS_PORT || 45270);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.NBA_WORLDS_CONTROL;
assert(!control || control === 'wrong-key', 'Unknown world-slot proof control.');
const width = Number(process.env.WIDTH || 390);
const holder = new URL('/__nba_world_slots_fixture', site).href;
const office = '/nba-front-office?season=shared';
const career = '/nba-my-career?season=shared';
const checkLegacy = 'Creating another world must leave the original active save exact';

const { outputFiles } = await build({ entryPoints: ['src/lib/nbaSharedSeason.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { createNbaSharedSeason, advanceNbaSharedSeason } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
const { calendar: _calendar, ...oldOpening } = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219 });
const legacy = advanceNbaSharedSeason(oldOpening, 2);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = (page, key) => page.evaluate(key => window.worldSlotsProof.read(key), key);
const phase = page => page.locator('[data-shared-season-phase]');
const selection = (page, slot) => page.getByRole('navigation', { name: 'Shared NBA worlds' }).getByRole('link', { name: `World ${slot}`, exact: true });

async function create(page, slot) {
  await page.getByLabel('Player name').fill('Dana Orbit');
  await page.getByLabel('Team').selectOption('NYK');
  await button(page, 'Start shared season').click();
  await page.getByText(/^Dana Orbit · G/).waitFor();
  assert.equal(await selection(page, slot).getAttribute('aria-current'), 'page');
}

const server = process.env.BASE ? null : spawn(process.execPath,
  ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { cwd: root, stdio: 'inherit', windowsHide: true });
let browser;
let wrongKeyFired = false;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', request => new URL(request.request().url()).origin === site.origin ? request.continue() : request.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(holder, request => request.fulfill({ contentType: 'text/html', body: '<title>NBA world fixture</title>' }));
  await context.addInitScript(({ origin, control }) => {
    if (location.origin !== origin) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = words => {
      if (words instanceof Uint32Array && words.length === 1) { words[0] = 48219; return words; }
      return random(words);
    };
    const database = 'dukb-nba-shared-season';
    const proof = { writes: [], redirected: 0 };
    window.worldSlotsProof = proof;
    let connection;
    const open = () => connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('worlds');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    proof.seed = async world => {
      const db = await open();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('worlds', 'readwrite');
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
        transaction.objectStore('worlds').put(world, 'active');
      });
    };
    proof.read = async key => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const request = db.transaction('worlds', 'readonly').objectStore('worlds').get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== database) return put.call(this, record, key);
      const redirect = control === 'wrong-key' && key === 'slot-2' && record.revision === 0;
      if (redirect) proof.redirected++;
      const savedTo = redirect ? 'active' : key;
      const request = put.call(this, record, savedTo);
      this.transaction.addEventListener('complete', () => proof.writes.push({ key: savedTo, revision: record.revision }), { once: true });
      return request;
    };
  }, { origin: site.origin, control });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.goto(holder);
  await page.evaluate(world => window.worldSlotsProof.seed(world), legacy);
  await page.goto(new URL(office, site).href);
  await phase(page).filter({ hasText: /^Round 3 of 41/ }).waitFor();
  assert.deepEqual(await read(page, 'active'), legacy);
  await selection(page, 2).click();
  await page.waitForURL(new URL(`${office}&slot=2`, site).href);
  await create(page, 2);
  wrongKeyFired = await page.evaluate(() => window.worldSlotsProof.redirected === 1);
  assert.ok(JSON.stringify(await read(page, 'active')) === JSON.stringify(legacy), checkLegacy);
  const second = await read(page, 'slot-2');
  assert.equal(second.slot, 2);
  assert.deepEqual(await page.evaluate(() => window.worldSlotsProof.writes), [{ key: 'slot-2', revision: 0 }]);

  await page.getByRole('link', { name: 'Player career', exact: true }).click();
  await page.waitForURL(new URL(`${career}&slot=2`, site).href);
  await page.getByText(/^Dana Orbit · G/).waitFor();
  assert.deepEqual(await read(page, 'slot-2'), second);
  await button(page, 'Play next round').click();
  await phase(page).filter({ hasText: /^Round 2 of 41/ }).waitFor();
  const played = await read(page, 'slot-2');
  assert.equal(played.results.length, 30);
  assert(played.matchEvents.every(event => event.worldId === second.id && event.actor.kind === 'athlete'));
  await selection(page, 3).click();
  await create(page, 3);
  const third = await read(page, 'slot-3');
  assert.equal(third.seed, second.seed);
  assert.notEqual(third.id, second.id);
  assert.equal(third.results.length, 0);
  assert.deepEqual(await read(page, 'slot-2'), played);

  await selection(page, 1).click();
  await page.waitForURL(new URL(career, site).href);
  await phase(page).filter({ hasText: /^Round 3 of 41/ }).waitFor();
  assert.ok(JSON.stringify(await read(page, 'active')) === JSON.stringify(legacy), checkLegacy);
  await selection(page, 2).click();
  await phase(page).filter({ hasText: /^Round 2 of 41/ }).waitFor();
  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor();
  const finished = await read(page, 'slot-2');
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const next = await read(page, 'slot-2');
  assert.equal(next.id, second.id);
  assert.equal(next.slot, 2);
  assert.deepEqual(next.seasonArchive[0].results, finished.results);
  assert(next.seasonArchive[0].matchEvents.every(event => event.worldId === second.id));
  assert.ok(JSON.stringify(await read(page, 'active')) === JSON.stringify(legacy), checkLegacy);
  assert.deepEqual(await read(page, 'slot-3'), third);
  assert.deepEqual(errors, []);
  console.log(`PASS linked NBA worlds at ${width}px. Both roles reopened World 2, its ${finished.results.length} results archived, and Worlds 1 and 3 stayed exact.`);
} catch (error) {
  const fired = control === 'wrong-key' && wrongKeyFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(checkLegacy);
  if (fired) console.error('CONTROL FIRED: the World 2 write was redirected to the legacy active key.');
  console.error(error);
  process.exitCode = control && !fired ? 2 : 1;
} finally {
  await browser?.close();
  server?.kill();
}
