/* Run against a built site. NRL_LOCK_CONTROL=unlocked-turn bypasses the live tab's native lock.
 * NRL_WORLD_ID=1 also verifies new club worlds, with NRL_LOCK_CONTROL=drop-world-id as its control.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from './lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.NRL_LOCK_PORT || 45048);
const base = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const control = process.env.NRL_LOCK_CONTROL;
const worldIdentity = process.env.NRL_WORLD_ID === '1';
const width = Number(process.env.WIDTH || 390);
assert.ok(!control || control === (worldIdentity ? 'drop-world-id' : 'unlocked-turn'), 'Unknown NRL lock control');

const clubRoute = '/nrl-team-manager?slot=2';
const savesRoute = clubRoute + '&view=saves';
const fixturePath = '/__nrl_lock_fixture__';
const primary = 'nrl-manager-save-v1';
const key = primary + '-slot-2';
const fenceKey = 'dukb-fence:' + key;
const checkpointKey = 'dukb-nrl-checkpoint:' + key;
const lockName = 'dukb-nrl-save:' + key;
const read = (page, name = key) => page.evaluate(name => localStorage.getItem(name), name);

async function makeFixture() {
  const { outputFiles } = await build({
    bundle: true, platform: 'node', format: 'esm', write: false,
    alias: { '@': path.join(root, 'src') },
    stdin: {
      resolveDir: root,
      contents: "export { createNrlCareer, readNrlCareerSave, reduceNrlCareer } from './src/lib/nrlCareer';",
    },
  });
  const { createNrlCareer, readNrlCareerSave, reduceNrlCareer } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
  const opening = createNrlCareer('storm', 17, 2026);
  const active = JSON.stringify(reduceNrlCareer(opening, { type: 'advance' }));
  return {
    active,
    checkpoint: JSON.stringify(opening),
    expectedTurn: JSON.stringify(reduceNrlCareer(readNrlCareerSave(active), { type: 'advance' })),
    otherSlot: JSON.stringify(createNrlCareer('bears', 19, 2027)),
  };
}

async function open(page, route) {
  await page.goto(base.origin + route, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').filter({ hasText: /^NRL Team Manager$/ }).waitFor();
  const help = page.getByRole('button', { name: "Let's Play!", exact: true });
  if (await help.waitFor({ timeout: 1000 }).then(() => true, () => false)) await help.click();
}

function waitForQueue(page, count) {
  return page.waitForFunction(async ({ lockName, count }) => {
    const locks = await navigator.locks.query();
    return locks.held.filter(lock => lock.name === lockName).length === 1
      && locks.pending.filter(lock => lock.name === lockName).length === count;
  }, { lockName, count });
}

function gateSlot(page) {
  return page.evaluate(({ lockName, bypass }) => new Promise((ready, reject) => {
    const locks = navigator.locks;
    const nativeRequest = locks.request.bind(locks);
    void nativeRequest(lockName, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseNrlSaveLock = release;
      if (bypass) locks.request = (name, ...args) => name === lockName
        ? Promise.resolve(args.at(-1)({ name, mode: 'exclusive' }))
        : nativeRequest(name, ...args);
      ready();
    })).catch(reject);
  }), { lockName, bypass: control === 'unlocked-turn' });
}

async function verifyWorldOwnership(page, otherSlot) {
  await page.goto(base.origin + fixturePath);
  await page.evaluate(keys => keys.forEach(key => localStorage.removeItem(key)), [key, checkpointKey, fenceKey]);
  await page.addInitScript(({ origin, key, drop }) => {
    if (location.origin !== origin || location.pathname !== '/nrl-team-manager') return;
    Math.random = () => 17 / 2 ** 32;
    const proof = { refused: null, removed: null };
    window.nrlWorldIdProof = proof;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (this === localStorage && name === key && localStorage.getItem(key) === null) {
        if (!proof.refused) {
          proof.refused = value;
          throw new DOMException('Proof quota refusal', 'QuotaExceededError');
        }
        if (drop && !proof.removed) {
          const candidate = JSON.parse(value);
          if (typeof candidate.worldId !== 'string') throw new Error('The control requires a real world ID to remove.');
          proof.removed = candidate.worldId;
          delete candidate.worldId;
          value = JSON.stringify(candidate);
        }
      }
      return set.call(this, name, value);
    };
  }, { origin: base.origin, key, drop: control === 'drop-world-id' });
  const button = name => page.getByRole('button', { name, exact: true });
  const slot = page.getByRole('heading', { name: 'Slot 2', exact: true }).locator('..');
  const slotButton = name => slot.getByRole('button', { name, exact: true });
  const waitBytes = (name, raw) => page.waitForFunction(([name, raw]) => localStorage.getItem(name) === raw, [name, raw]);
  await open(page, clubRoute);
  await gateSlot(page);
  await button('Manage Melbourne Storm').click();
  await waitForQueue(page, 1);
  assert.equal(await read(page), null, 'The opening write must wait for the native lock.');
  assert.equal(await page.evaluate(() => window.nrlWorldIdProof.refused), null);
  await page.evaluate(() => window.releaseNrlSaveLock());

  const retry = button('Retry save');
  await retry.waitFor();
  assert.equal(await read(page), null, 'A refused first write leaves the slot empty.');
  const prepared = await page.evaluate(() => window.nrlWorldIdProof.refused);
  const first = JSON.parse(prepared);
  assert.match(first.worldId, /^[a-f0-9]{32}$/);
  assert.equal(first.season.seed, 17);
  await retry.click();
  await page.waitForFunction(key => localStorage.getItem(key) !== null, key);
  const accepted = await read(page);
  if (control === 'drop-world-id') {
    assert.equal(await page.evaluate(() => window.nrlWorldIdProof.removed), first.worldId);
    assert.notEqual(accepted, prepared);
    assert.equal(JSON.parse(accepted).worldId, undefined);
    console.error('CONTROL FIRED: removed the real world ID from the accepted opening write.');
  }
  assert.equal(JSON.parse(accepted).worldId, first.worldId, 'The accepted opening must retain its prepared world ID.');
  assert.equal(accepted, prepared, 'The retry must use the exact refused opening bytes.');
  console.log('ok native admission waits for its slot lock and retries the same world bytes');

  await button('Career saves').click();
  await slotButton('Save checkpoint').click();
  await waitBytes(checkpointKey, prepared);
  await slotButton('Resume slot 2').click();
  await page.locator('[data-nrl-advance]').click();
  await page.waitForFunction(([name, round]) => JSON.parse(localStorage.getItem(name)).season.round === round,
    [key, first.season.round + 1]);
  await button('Career saves').click();
  await slotButton('Restore checkpoint').click();
  await slotButton('Restore saved checkpoint').click();
  await waitBytes(key, prepared);
  console.log('ok a real turn rolled back to the byte-exact checkpoint of its own world');

  await slotButton('Delete slot 2').click();
  await slotButton('Delete career').click();
  await waitBytes(key, null);
  assert.equal(await read(page, checkpointKey), prepared);
  await slotButton('New career in slot 2').click();
  await page.getByRole('checkbox', { name: /Board challenge/i }).check();
  await button('Manage Melbourne Storm').click();
  await page.waitForFunction(key => localStorage.getItem(key) !== null, key);
  const replacement = await read(page);
  const fresh = JSON.parse(replacement);
  assert.equal(fresh.boardChallenge, true);
  assert.equal(fresh.season.seed, first.season.seed);
  assert.equal(fresh.season.clubId, first.season.clubId);
  assert.match(fresh.worldId, /^[a-f0-9]{32}$/);
  assert.notEqual(fresh.worldId, first.worldId);
  await button('Career saves').click();
  await slot.getByText('Checkpoint belongs to another career.', { exact: true }).waitFor();
  assert.equal(await slotButton('Restore checkpoint').count(), 0);
  assert.equal(await read(page, checkpointKey), prepared);
  assert.equal(await read(page), replacement);
  console.log('ok same-seed replacement cannot restore the first world checkpoint');

  await open(page, clubRoute);
  await page.locator('[data-nrl-advance]').waitFor();
  assert.equal(await read(page), replacement);
  await open(page, '/nrl-team-manager');
  await page.locator('[data-nrl-advance]').waitFor();
  assert.equal(JSON.parse(otherSlot).worldId, undefined);
  assert.equal(await read(page, primary), otherSlot);
  assert.equal(await read(page), replacement);
  console.log(`PASS NRL world ownership at ${width}px, native admission, exact retry, checkpoint ownership and legacy sibling.`);
}

let browser;
let server;
try {
  const { active, checkpoint, expectedTurn, otherSlot } = await makeFixture();
  if (!process.env.BASE) {
    server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', process.env.NRL_LOCK_DIST || 'dist', String(port)], {
      cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    });
    await new Promise((resolve, reject) => {
      server.stdout.once('data', resolve);
      server.once('error', reject);
      server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
    });
  }
  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width, height: 844 }, isMobile: width < 640, hasTouch: width < 640, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === base.origin && ['GET', 'HEAD'].includes(request.method())
      ? route.continue() : route.abort();
  });
  await context.route(base.origin + fixturePath, route => route.fulfill({ contentType: 'text/html', body: '<title>NRL save fixture</title>' }));
  await context.routeWebSocket('**/*', socket => socket.close());
  const errors = [];
  const live = await context.newPage();
  const restore = await context.newPage();
  for (const page of [live, restore]) {
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
  }
  await live.goto(base.origin + fixturePath);
  await live.evaluate(records => {
    for (const [name, raw] of Object.entries(records)) localStorage.setItem(name, raw);
    localStorage.setItem('cookie-consent-v2', JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() }));
  }, { [key]: active, [checkpointKey]: checkpoint, [fenceKey]: '7', [primary]: otherSlot });
  await open(live, clubRoute);
  await open(restore, savesRoute);
  const slot = restore.getByRole('heading', { name: 'Slot 2', exact: true }).locator('..');
  const pressRestore = slot.getByRole('button', { name: 'Restore checkpoint', exact: true });
  assert.equal(await read(live), active, 'Opening both pages must leave the chosen save intact');

  await gateSlot(live);
  const advance = live.locator('[data-nrl-advance]');
  await advance.click();
  if (control === 'unlocked-turn') {
    await live.waitForFunction(({ key, active }) => localStorage.getItem(key) !== active, { key, active });
    await waitForQueue(live, 0);
    assert.equal(await read(live), expectedTurn);
    throw new Error('CONTROL FIRED: the NRL turn wrote before the native slot lock was released');
  }
  await waitForQueue(live, 1);
  assert.equal(await read(live), active, 'The live round must wait for the slot lock');
  assert.equal(await live.getByRole('button', { name: 'Career saves', exact: true }).isDisabled(), true);
  await pressRestore.click();
  await slot.getByRole('button', { name: 'Restore saved checkpoint', exact: true }).click();
  await waitForQueue(restore, 2);
  assert.equal(await read(restore), active, 'The checkpoint restore must queue on the same slot lock');
  await live.evaluate(() => window.releaseNrlSaveLock());

  await restore.getByText('This slot changed in another tab.', { exact: true }).waitFor();
  assert.equal(await read(live), expectedTurn, 'The newer turn remains active byte for byte');
  assert.equal(await read(restore), expectedTurn, 'Both tabs see the same committed turn');
  assert.equal(await read(restore, fenceKey), '8', 'Only the turn claims a new generation');
  assert.equal(await read(restore, checkpointKey), checkpoint);
  assert.equal(await read(restore, primary), otherSlot);
  assert.deepEqual(errors, []);
  console.log('PASS NRL Career two-tab lock: a live round and manual restore queued on one browser lock, and the stale restore preserved the exact new turn.');
  if (worldIdentity) {
    await restore.close();
    await verifyWorldOwnership(live, otherSlot);
    assert.deepEqual(errors, []);
  }
} finally {
  await browser?.close();
  server?.kill();
}
