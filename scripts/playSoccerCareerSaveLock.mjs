/* Run against a built site. Two tabs share the real Chromium lock manager and storage.
 * SOCCER_LOCK_CONTROL=unlocked-turn bypasses the lock only for the queued turn.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from './lib/playwrightLoader.mjs';
import { answerConsent } from './lib/answerConsent.mjs';
import { fixtureFlagImages } from './lib/fixtureFlagImages.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.SOCCER_LOCK_PORT || 45046);
const base = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const control = process.env.SOCCER_LOCK_CONTROL;
assert.ok(control === undefined || control === 'unlocked-turn', 'Unknown Soccer Career lock control');

const slot = '/soccer-career?slot=2';
const saveKey = 'soccerCareerSave-slot-2';
const lockName = 'dukb-soccer-save:' + saveKey;
const backupKey = saveKey + '.broken-2026-12-01T10-00-00';
const raw = (page, key = saveKey) => page.evaluate(key => localStorage.getItem(key), key);

async function seedRandom(page, initial) {
  await page.evaluate(initial => {
    let state = initial >>> 0;
    Math.random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let bits = Math.imul(state ^ (state >>> 15), 1 | state);
      bits = (bits ^ (bits + Math.imul(bits ^ (bits >>> 7), 61 | bits))) ^ bits;
      return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
    };
  }, initial);
}

async function createCareer(page, route, key, name) {
  await page.goto(base.origin + route, { waitUntil: 'domcontentloaded' });
  await answerConsent(page);
  await page.getByPlaceholder(/player name/i).fill(name);
  for (const [field, label] of [['Choose nationality', 'England'], ['Choose position', 'Striker (ST)'], ['Choose era', '2025 start']]) {
    await page.getByRole('combobox').filter({ hasText: field }).first().click();
    await page.getByRole('option').filter({ has: page.getByText(label, { exact: true }) }).first().click();
  }
  await seedRandom(page, 10);
  await page.getByRole('button', { name: /Generate Starting Potential/ }).click();
  await seedRandom(page, 12334);
  await page.getByRole('button', { name: /Begin Career/ }).click();
  await page.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  const saved = await raw(page, key);
  const career = JSON.parse(saved);
  assert.equal(career.playerName, name);
  assert.equal(career.phase, 'youth');
  assert.equal(career.age, 16);
  return saved;
}

function waitForLockQueue(page, count) {
  return page.waitForFunction(async ({ lockName, count }) => {
    const locks = await navigator.locks.query();
    return locks.held.filter(lock => lock.name === lockName).length === 1
      && locks.pending.filter(lock => lock.name === lockName).length === count;
  }, { lockName, count });
}

async function lockSlot(page) {
  await page.evaluate(({ lockName, saveKey, bypass }) => new Promise((ready, reject) => {
    const locks = navigator.locks;
    const nativeRequest = locks.request.bind(locks);
    window.soccerTurnWrites = [];
    void nativeRequest(lockName, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseSoccerSlot = release;
      locks.request = (name, ...args) => {
        if (name !== lockName) return nativeRequest(name, ...args);
        const run = args.pop();
        const observe = lock => {
          const before = localStorage.getItem(saveKey);
          const result = run(lock);
          const after = localStorage.getItem(saveKey);
          if (after !== before) window.soccerTurnWrites.push(after);
          return result;
        };
        return bypass ? Promise.resolve(observe({ name, mode: 'exclusive' }))
          : nativeRequest(name, ...args, observe);
      };
      ready();
    })).catch(reject);
  }), { lockName, saveKey, bypass: control === 'unlocked-turn' });
}

async function stageInSecondTab(page) {
  const keeper = await build({
    stdin: {
      contents: "export { restoreNow } from './src/lib/saveKeeper'; export { routeSaveEntry } from './src/lib/brokenSaveRecovery';",
      resolveDir: root, loader: 'ts',
    },
    bundle: true, format: 'iife', globalName: 'keeper', platform: 'browser', write: false,
    alias: { '@': path.join(root, 'src') },
  });
  await page.goto(base.origin + '/__soccer_lock_fixture__');
  await page.addScriptTag({ content: keeper.outputFiles[0].text });
  assert.deepEqual(await page.evaluate(({ slot, backupKey }) =>
    keeper.restoreNow(keeper.routeSaveEntry(slot), backupKey), { slot, backupKey }), { ok: true });
  // Boot the built game only after staging. Mounting the keeper tab earlier would adopt its own live save.
  await page.goto(base.origin + slot, { waitUntil: 'domcontentloaded' });
}

let server;
let browser;
try {
  if (!process.env.BASE) {
    server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', process.env.SOCCER_LOCK_DIST || 'dist', String(port)], {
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
  await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
  await context.route(base.origin + '/__soccer_lock_fixture__', route => route.fulfill({ contentType: 'text/html', body: '<title>Save fixture</title>' }));
  await context.routeWebSocket('**/*', socket => socket.close());
  await fixtureFlagImages(context);
  const live = await context.newPage();
  const restore = await context.newPage();
  const errors = [];
  for (const page of [live, restore]) {
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
  }

  await createCareer(live, '/soccer-career', 'soccerCareerSave', 'Restored Academy');
  // Use the bytes the app writes after its first load adds its usual defaults.
  await live.reload({ waitUntil: 'domcontentloaded' });
  await live.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });
  const older = await raw(live, 'soccerCareerSave');
  const active = await createCareer(live, slot, saveKey, 'Live Academy');
  assert.ok(older !== active, 'The recovery copy and the live career are separate saves');
  await live.evaluate(({ backupKey, older }) => localStorage.setItem(backupKey, older), { backupKey, older });
  await lockSlot(live);
  await seedRandom(live, 12309);
  await live.locator('[data-career-action-bar]').getByRole('button', { name: /^Next Year/ }).click();

  if (control) {
    await live.waitForFunction(() => window.soccerTurnWrites.length === 1);
    await waitForLockQueue(live, 0);
    assert.equal(JSON.parse(await raw(live)).age, 17, 'The bypass saved the next year while the native lock was still held');
    throw new Error('CONTROL FIRED: the live career wrote before the slot lock was released');
  }

  await waitForLockQueue(live, 1);
  assert.ok(await raw(live) === active, 'The turn must wait behind the native slot lock');
  await stageInSecondTab(restore);
  await waitForLockQueue(live, 2);
  assert.ok(await raw(live) === active, 'The boot-time restore must wait behind the same slot lock');
  await live.evaluate(() => window.releaseSoccerSlot());
  await restore.locator('[data-dukb-put-back="done"]').waitFor();
  await restore.locator('[data-soccer-admitted]').waitFor({ state: 'attached' });

  const writes = await live.evaluate(() => window.soccerTurnWrites);
  assert.equal(writes.length, 1, 'One changed save came from the live turn');
  assert.equal(JSON.parse(writes[0]).playerName, 'Live Academy');
  assert.equal(JSON.parse(writes[0]).age, 17);
  assert.ok(await raw(restore) === older, 'The explicitly restored save is active');
  assert.ok(await raw(restore, backupKey) === older, 'The original recovery copy remains exact');
  assert.ok(await raw(restore, 'soccerCareerSave') === older, 'The primary save is untouched by the slot 2 restore');
  const backups = await restore.evaluate(prefix => Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
    .filter(key => key.startsWith(prefix)).map(key => localStorage.getItem(key)), saveKey + '.broken-');
  assert.equal(backups.filter(backup => backup === writes[0]).length, 1, 'The just-played career survives byte for byte in one backup');
  assert.equal(await raw(restore, 'dukb-save-pending'), null);
  assert.deepEqual(errors, []);
  console.log('PASS Soccer Career two-tab lock: the live turn and restore queued, and the restore backed up the exact last turn.');
} finally {
  await browser?.close();
  server?.kill();
}
