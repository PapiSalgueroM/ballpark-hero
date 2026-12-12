/** Holds real IndexedDB transactions on a disposable loopback world to prove pause and resume.
 * NBA_BATCH_CONTROL=ignored-pause suppresses the tested click and must fail the single-revision check.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_BATCH_QA_PORT || 4278);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.NBA_BATCH_CONTROL;
assert(control === undefined || control === 'ignored-pause', 'Unknown NBA batch control.');
const width = Number(process.env.WIDTH || 390);
const batch = 5;
const pauseCheck = 'Pause must commit exactly one new revision';
const route = '/nba-front-office?season=shared';
const seedUrl = new URL('/__nba-batch-fixture', site).href;

const model = await build({ entryPoints: ['src/lib/nbaSharedSeason.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { createNbaSharedSeason, advanceNbaSharedSeason, NBA_SHARED_ROUNDS } =
  await import('data:text/javascript;base64,' + Buffer.from(model.outputFiles[0].text).toString('base64'));
const { calendar: _calendar, ...legacy } = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'OKC', seed: 1956 });
const opening = advanceNbaSharedSeason(legacy, 3);
const pausedModel = advanceNbaSharedSeason(opening, batch);
const finishedModel = advanceNbaSharedSeason(opening, NBA_SHARED_ROUNDS);
const firstRound = opening.league.round;
assert.equal(firstRound, 4);
assert.equal(opening.matchEvents, undefined, 'The starting save has real older scores and no event backfill.');

function checkScores(saved, expected) {
  assert.equal(saved.id, opening.id);
  assert.equal(saved.seed, opening.seed);
  assert.equal(saved.phase, expected.phase);
  assert.equal(saved.calendar, undefined, 'An older edition must remain undated when advancing the whole season.');
  assert.equal(saved.dateAdvance, undefined, 'A whole-season action must not create a paused date target.');
  assert.deepEqual(saved.league, expected.league, 'The scores, standings and simulation state should agree with the seeded engine.');
  assert.deepEqual(saved.results, expected.results);
  assert.deepEqual(saved.games, expected.games);
  assert.deepEqual(saved.results.slice(0, opening.results.length), opening.results, 'The pre-existing scores must stay exact.');
  assert.deepEqual(saved.postseason, []);
  assert.equal(saved.champion, null);
  const featured = saved.results.slice(opening.results.length).filter(row => row.home === saved.team || row.away === saved.team);
  const events = saved.matchEvents;
  assert.equal(events.length, featured.length);
  assert.equal(new Set(events.map(event => event.id)).size, featured.length);
  for (const [index, event] of events.entries()) {
    const row = featured[index];
    const start = firstRound + Math.floor((row.round - firstRound) / batch) * batch;
    assert.equal(event.source.commandId, `${saved.id}:nba-${saved.league.season}:round-${start}:sim-regular-season`);
    assert.equal(event.actor.kind, 'front-office');
    assert.deepEqual([event.payload.id, event.payload.homeScore, event.payload.awayScore], [row.id, row.homePoints, row.awayPoints]);
  }
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const pause = page => button(page, 'Pause after this batch');
const sim = page => button(page, 'Sim regular season');
const phase = page => page.locator('[data-shared-season-phase]');
const read = page => page.evaluate(() => window.nbaBatchProof.read());
const checkpoints = page => page.evaluate(() => window.nbaBatchProof.checkpoints);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit' });
let browser;
let ignoredClick = false;
let continuedAfterControl = false;
try {
  for (let attempt = 0; !(await fetch(site).then(response => response.ok, () => false)); attempt++) {
    if (attempt === 49) throw new Error('The built site did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', request => new URL(request.request().url()).origin === site.origin ? request.continue() : request.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route(seedUrl, request => request.fulfill({ contentType: 'text/html', body: '<title>NBA batch fixture</title>' }));
  await context.addInitScript(origin => {
    if (window.top !== window || location.origin !== origin) return;
    localStorage.setItem('cookie-consent', 'essential');
    const name = 'dukb-nba-shared-season', storeName = 'worlds', key = 'active';
    let connection;
    let gateDb;
    const database = () => connection ??= new Promise((resolve, reject) => {
      const open = indexedDB.open(name, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(storeName);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => resolve(open.result);
    });
    const proof = { checkpoints: [], holdAfterRound: null, gate: null, ignoredClicks: 0 };
    window.nbaBatchProof = proof;
    const hold = () => {
      const tx = gateDb.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const gate = { state: 'waiting', bytes: null, release: false };
      proof.gate = gate;
      // A new real request in every callback keeps this transaction active across the UI click.
      const getAgain = () => {
        const get = store.get(key);
        get.onsuccess = () => {
          if (gate.state === 'waiting') {
            gate.bytes = JSON.stringify(get.result);
            gate.state = 'held';
          }
          if (!gate.release) getAgain();
        };
      };
      tx.oncomplete = () => { gate.state = 'released'; };
      tx.onabort = () => { gate.state = 'failed'; };
      getAgain();
    };
    proof.holdNow = async () => { gateDb = await database(); hold(); };
    proof.seed = async value => {
      const db = await database();
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        transaction.oncomplete = resolve;
        transaction.onabort = () => reject(transaction.error);
        transaction.objectStore(storeName).put(value, key);
      });
    };
    proof.read = async () => {
      const db = await database();
      return new Promise((resolve, reject) => {
        const request = db.transaction(storeName, 'readonly').objectStore(storeName).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, storeKey) {
      const request = put.call(this, value, storeKey);
      if (this.name === storeName && this.transaction.db.name === name && storeKey === key && value?.league) {
        const entry = { revision: value.revision, round: value.league.round, results: value.results.length };
        this.transaction.addEventListener('complete', () => proof.checkpoints.push(entry), { once: true });
        if (proof.holdAfterRound === entry.round) {
          proof.holdAfterRound = null;
          // This separate connection queues ahead of any following app batch.
          hold();
        }
      }
      return request;
    };
  }, site.origin);

  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(seedUrl);
  await page.evaluate(value => window.nbaBatchProof.seed(value), opening);
  await page.goto(new URL(route, site).href, { waitUntil: 'domcontentloaded' });
  await sim(page).waitFor();
  assert.match(await phase(page).innerText(), /^Round 4 of 41/);
  assert.deepEqual(await read(page), opening);
  await page.evaluate(() => window.nbaBatchProof.holdNow());
  await page.waitForFunction(() => window.nbaBatchProof.gate?.state === 'held');

  await sim(page).click();
  await pause(page).waitFor();
  await page.getByText('Saving season…', { exact: true }).waitFor();
  assert.equal(await phase(page).innerText(), `Saved 3 of ${NBA_SHARED_ROUNDS} rounds`);
  assert(await button(page, 'Play next round').isDisabled());
  assert.deepEqual(await checkpoints(page), []);
  assert.equal(await page.evaluate(() => window.nbaBatchProof.gate.bytes), JSON.stringify(opening));
  if (control === 'ignored-pause') {
    await pause(page).evaluate(element => element.addEventListener('click', event => {
      window.nbaBatchProof.ignoredClicks++;
      event.stopPropagation();
    }, { once: true }));
  }
  await pause(page).click();
  ignoredClick = await page.evaluate(() => window.nbaBatchProof.ignoredClicks === 1);
  assert.equal(ignoredClick, control === 'ignored-pause');
  assert.deepEqual(await checkpoints(page), [], 'Pause must run while the real first batch is still queued.');
  await page.evaluate(() => { window.nbaBatchProof.gate.release = true; });
  await pause(page).waitFor({ state: 'hidden' });
  await page.getByText('Saving season…', { exact: true }).waitFor({ state: 'hidden' });
  const saved = await read(page);
  continuedAfterControl = saved.revision > opening.revision + 1 && saved.results.length > pausedModel.results.length;
  assert.equal(saved.revision, opening.revision + 1, pauseCheck);
  assert.match(await phase(page).innerText(), /^Round 9 of 41/);
  assert(await sim(page).isEnabled());
  assert.deepEqual(await checkpoints(page), [{ revision: saved.revision, round: 9, results: pausedModel.results.length }]);
  checkScores(saved, pausedModel);

  await page.evaluate(round => { window.nbaBatchProof.holdAfterRound = round; }, saved.league.round + batch);
  await sim(page).click();
  await page.waitForFunction(() => window.nbaBatchProof.gate?.state === 'held');
  const progress = `Saved 13 of ${NBA_SHARED_ROUNDS} rounds`;
  await page.getByText(progress, { exact: true }).waitFor();
  assert.equal(await phase(page).innerText(), progress);
  await page.getByText('Saving season…', { exact: true }).waitFor();
  assert(await pause(page).isEnabled());
  const resumeCheckpoint = JSON.parse(await page.evaluate(() => window.nbaBatchProof.gate.bytes));
  assert.equal(resumeCheckpoint.revision, saved.revision + 1);
  checkScores(resumeCheckpoint, advanceNbaSharedSeason(pausedModel, batch));
  await page.evaluate(() => { window.nbaBatchProof.gate.release = true; });
  await button(page, 'Play postseason').waitFor();
  await page.getByText('Saving season…', { exact: true }).waitFor({ state: 'hidden' });

  const finished = await read(page);
  checkScores(finished, finishedModel);
  assert.deepEqual(finished.matchEvents.slice(0, saved.matchEvents.length), saved.matchEvents);
  const expected = [], perRound = finishedModel.results.length / NBA_SHARED_ROUNDS;
  for (let played = firstRound - 1; played < NBA_SHARED_ROUNDS;) {
    played = Math.min(NBA_SHARED_ROUNDS, played + batch);
    expected.push({ revision: opening.revision + expected.length + 1, round: played + 1, results: played * perRound });
  }
  assert.deepEqual(await checkpoints(page), expected);
  assert.equal(finished.revision, expected.at(-1).revision);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await button(page, 'Play postseason').waitFor();
  assert.deepEqual(await read(page), finished);
  assert.deepEqual(await checkpoints(page), []);
  assert.deepEqual(pageErrors, []);
  console.log(`PASS NBA shared season batches at ${width}px. Paused after five rounds, showed the next saved batch and resumed to ${finished.results.length} scores in ${expected.length} revisions.`);
} catch (error) {
  const controlFired = control === 'ignored-pause' && ignoredClick && continuedAfterControl
    && error.code === 'ERR_ASSERTION' && error.message.startsWith(pauseCheck);
  if (controlFired) console.error('CONTROL FIRED: suppressing the real Pause click let more than one batch commit');
  console.error(error);
  process.exitCode = control && !controlFired ? 2 : 1;
} finally {
  await browser?.close();
  server?.kill();
}
