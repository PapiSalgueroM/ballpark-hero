/* Run against a built site. NRL_LOCK_CONTROL=unlocked-turn bypasses the live tab's native lock. */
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
assert.ok(control === undefined || control === 'unlocked-turn', 'Unknown NRL lock control');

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
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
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
  if (control) {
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
} finally {
  await browser?.close();
  server?.kill();
}
