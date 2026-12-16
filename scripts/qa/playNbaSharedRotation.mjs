/** Prove one deliberate linked NBA rotation change and its historical record in native storage. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_ROTATION_PORT || 45278);
const origin = `http://127.0.0.1:${port}`;
const career = origin + '/nba-my-career?season=shared';
const office = origin + '/nba-front-office?season=shared';
const target = 'slot-2';
const control = process.env.NBA_ROTATION_CONTROL;
assert(!control || control === 'drop-receipt', 'Unknown rotation proof control.');
const receiptCheck = 'The accepted rotation must keep its RotationChanged receipt';
const bytes = JSON.stringify;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = (page, key) => page.evaluate(key => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const transaction = db.transaction('worlds', 'readonly');
    const request = transaction.objectStore('worlds').get(key);
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}), key);

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
let browser;
let context;
let controlFired = false;
try {
  for (let tries = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); tries++) {
    if (tries === 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ site, control, target }) => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    const proof = { refuse: true, refused: 0, dropped: 0, writes: [] };
    window.rotationProof = proof;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (record, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, record, key);
      const choice = key === target && record.revision === 1 && record.rotationEvents?.length === 1;
      if (choice && proof.refuse) {
        proof.refused++;
        throw new DOMException('Proof quota refusal', 'QuotaExceededError');
      }
      if (choice && control === 'drop-receipt') {
        record = { ...record };
        delete record.rotationEvents;
        proof.dropped++;
      }
      const request = put.call(this, record, key);
      this.transaction.addEventListener('complete', () => proof.writes.push([key, record.revision]), { once: true });
      return request;
    };
  }, { site: origin, control, target });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(25000);
  const history = page.getByText('Rotation history', { exact: true });
  const firstChoice = page.getByText('Dana Orbit takes Starter 1', { exact: true });
  const secondChoice = page.getByText('Dana Orbit takes Starter 5', { exact: true });
  async function create(name) {
    await page.getByLabel('Player name').fill(name);
    await page.getByLabel('Team').selectOption('BOS');
    await button(page, 'Start shared season').click();
    await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 1 of 41/ }).waitFor();
  }
  async function switchRole(name, route) {
    const link = page.getByRole('navigation', { name: 'Season role' }).getByRole('link', { name, exact: true });
    await link.click();
    await page.waitForURL(route + '&slot=2');
    await link.and(page.locator('[aria-current="page"]')).waitFor();
  }
  await page.goto(office);
  await create('Riley Mercer');
  const sibling = bytes(await read(page, 'active'));
  await page.getByRole('navigation', { name: 'Shared NBA worlds' }).getByRole('link', { name: 'World 2', exact: true }).click();
  await page.waitForURL(office + '&slot=2');
  await create('Dana Orbit');
  const opening = await read(page, target);
  const athleteId = opening.athleteId;
  await button(page, 'Rotation').click();
  const starter = page.getByLabel(/^Starter 1 /);
  const former = await starter.inputValue();
  await starter.selectOption(athleteId);
  await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
  assert.equal(await page.evaluate(() => window.rotationProof.refused), 1);
  assert.equal(bytes(await read(page, target)), bytes(opening));
  assert.equal(bytes(await read(page, 'active')), sibling);
  assert.equal(await history.count(), 0);
  await page.evaluate(() => { window.rotationProof.refuse = false; });
  await starter.selectOption(athleteId);
  await page.waitForFunction(() => window.rotationProof.writes.some(([key, revision]) => key === 'slot-2' && revision === 1));
  const accepted = await read(page, target);
  assert.equal(accepted.league.teams.BOS.rotation[0], athleteId);
  assert.equal(accepted.league.teams.BOS.rotation[4], former);
  assert.deepEqual(accepted.results, opening.results);
  if (control) {
    assert.equal(await page.evaluate(() => window.rotationProof.dropped), 1);
    assert.equal(accepted.rotationEvents, undefined);
    controlFired = true;
  }
  assert.equal(accepted.rotationEvents?.[0]?.kind, 'RotationChanged', receiptCheck);
  assert.equal(accepted.rotationEvents.length, 1);
  assert.deepEqual(accepted.rotationEvents[0].timestamp, { season: 2026, round: 1 });
  assert.equal(accepted.rotationEvents[0].actor.id, `${opening.id}:front-office:BOS`);
  assert.deepEqual(accepted.rotationEvents[0].payload.moves.map(move => [move.slot, move.from.id, move.to.id]), [
    [0, former, athleteId], [4, athleteId, former],
  ]);
  await history.click();
  await firstChoice.waitFor();
  await starter.selectOption(athleteId);
  assert.equal(bytes(await read(page, target)), bytes(accepted));
  assert.equal((await page.evaluate(() => window.rotationProof.writes)).filter(([key]) => key === target).length, 2);

  await switchRole('Player career', career);
  await history.click();
  await firstChoice.waitFor();
  assert.equal(await button(page, 'Rotation').count(), 0);
  assert.equal(bytes(await read(page, target)), bytes(accepted));
  await button(page, 'Play next round').click();
  await page.locator('[data-shared-season-phase]').filter({ hasText: /^Round 2 of 41/ }).waitFor();
  const played = await read(page, target);
  assert.deepEqual(played.games.map(game => game.minutes[athleteId]), [36, 36]);
  assert.deepEqual(played.rotationEvents, accepted.rotationEvents);
  await switchRole('Front office', office);
  await button(page, 'Rotation').click();
  await page.getByLabel(/^Starter 5 /).selectOption(athleteId);
  await history.click();
  await secondChoice.waitFor();
  const restored = await read(page, target);
  assert.deepEqual(restored.league.teams.BOS.rotation, opening.league.teams.BOS.rotation);
  assert.deepEqual(restored.games, played.games);
  assert.deepEqual(restored.results, played.results);
  await button(page, 'Back to season').click();
  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor();
  const complete = await read(page, target);
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const next = await read(page, target);
  assert.deepEqual(next.seasonArchive[0].rotationEvents, restored.rotationEvents);
  assert.deepEqual(next.seasonArchive[0].results, complete.results);
  assert.equal(next.rotationEvents, undefined);
  for (const route of [career, office]) {
    await page.goto(route + '&slot=2');
    await button(page, 'Season archive').click();
    await history.click();
    await firstChoice.waitFor();
    await secondChoice.waitFor();
    assert.equal(bytes(await read(page, target)), bytes(next));
    assert.equal(bytes(await read(page, 'active')), sibling);
    assert.deepEqual(await page.evaluate(() => window.rotationProof.writes), []);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS linked NBA rotation at ${width}px. Quota retry saved one swap, both boxes gave the athlete 36 minutes, and both roles reopened both choices after rollover.`);
} catch (error) {
  const fired = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(receiptCheck);
  if (fired) console.error('CONTROL FIRED: native storage kept the changed lineup after its rotation receipt was removed.');
  console.error(error);
  process.exitCode = control && !fired ? 2 : 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
