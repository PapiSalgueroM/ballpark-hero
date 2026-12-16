/* Run against a built site with Chromium. CLUB_LOCK_CONTROL=unlocked-turn must go red. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from './lib/playwrightLoader.mjs';
import { answerConsent } from './lib/answerConsent.mjs';
import { fixtureFlagImages } from './lib/fixtureFlagImages.mjs';
import { hashName, pageSeedOf, seedPages } from './lib/pageSeed.mjs';
import { decodeManager, MANAGER_SAVE_KEY as saveKey } from './lib/clubManagerGoldenPath.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.env.CLUB_LOCK_PORT || 45049);
const base = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback build');
const control = process.env.CLUB_LOCK_CONTROL;
assert.ok(control === undefined || control === 'unlocked-turn', 'Unknown Club Manager lock control');
const route = '/club-manager?resume=active';
const fixtureRoute = '/__club_lock_fixture__';
const lockName = 'dukb-cm-save:dukb-club-manager-save';
const backupKey = saveKey + '.broken-2026-12-01T10-00-00';
const generationKey = 'dukb-fence:' + saveKey;
const raw = (page, key = saveKey) => page.evaluate(key => localStorage.getItem(key), key);
const quick = page => page.locator('[data-cm-way="quick"]');

async function lockCareer(page, observe = false) {
  await page.evaluate(({ lockName, saveKey, observe, bypass }) => new Promise((ready, reject) => {
    const locks = navigator.locks;
    const nativeRequest = locks.request.bind(locks);
    window.clubTurnWrites = [];
    void nativeRequest(lockName, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseClubSave = release;
      if (observe) locks.request = (name, ...args) => {
        if (name !== lockName) return nativeRequest(name, ...args);
        const run = args.pop();
        const capture = lock => {
          const before = localStorage.getItem(saveKey);
          const result = run(lock);
          const after = localStorage.getItem(saveKey);
          if (after !== before) window.clubTurnWrites.push(after);
          return result;
        };
        return bypass ? Promise.resolve(capture({ name, mode: 'exclusive' }))
          : nativeRequest(name, ...args, capture);
      };
      ready();
    })).catch(reject);
  }), { lockName, saveKey, observe, bypass: control === 'unlocked-turn' });
}

function waitForLockQueue(page, pending) {
  return page.waitForFunction(async ({ lockName, pending }) => {
    const snapshot = await navigator.locks.query();
    return snapshot.held.filter(lock => lock.name === lockName).length === 1
      && snapshot.pending.filter(lock => lock.name === lockName).length === pending;
  }, { lockName, pending });
}

const fixtures = await build({
  stdin: {
    contents: "export { startCareer } from './src/lib/clubManager'; export { restoreNow } from './src/lib/saveKeeper'; export { routeSaveEntry } from './src/lib/brokenSaveRecovery';",
    resolveDir: root, loader: 'ts',
  },
  bundle: true, format: 'iife', globalName: 'clubLockFixture', platform: 'browser', write: false,
  alias: { '@': path.join(root, 'src') },
});

async function openFixture(page) {
  await page.goto(base.origin + fixtureRoute);
  await page.addScriptTag({ content: fixtures.outputFiles[0].text });
}

async function checkClockResume(holder, player) {
  await holder.goto(base.origin + fixtureRoute);
  await player.locator('[data-cm-way="live"]').click();
  const openClock = player.locator('[data-cm-live-minute]');
  await openClock.waitFor({ state: 'attached' });
  const closeHelp = player.getByRole('button', { name: 'Close the help' });
  if (await closeHelp.isVisible()) await closeHelp.click();
  await player.getByRole('button', { name: '4x', exact: true }).click();
  await player.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.live, saveKey);
  await player.waitForFunction(() => Number(document.querySelector('[data-cm-live-minute]')?.getAttribute('data-cm-live-minute')) >= 8);
  const reached = Number(await openClock.getAttribute('data-cm-live-minute'));
  await lockCareer(holder);
  const anchor = await raw(holder);
  const generation = await raw(holder, generationKey);
  assert.match(generation, /^\d+$/, 'The active career was committed with a save generation');
  const signature = hashName(anchor);
  const clockKey = 'dukb-cm-live-clock:1:' + generation + ':' + anchor.length + ':' + signature;
  const before = decodeManager(anchor).live;
  const previousClock = JSON.parse(await raw(holder, clockKey));
  assert.ok((before.minute ?? 0) < reached, 'The active save has not caught up with the running clock');
  assert.ok(previousClock === null || previousClock.minute < reached, 'The close must record a newly reached minute');
  await player.close();
  await holder.waitForFunction(({ clockKey, reached }) => JSON.parse(localStorage.getItem(clockKey))?.minute >= reached, { clockKey, reached });
  const receipt = JSON.parse(await raw(holder, clockKey));
  assert.ok(await raw(holder) === anchor, 'The real close must not change the locked active career');
  assert.equal(receipt.length, anchor.length);
  assert.equal(receipt.signature, signature);
  assert.equal(receipt.generation, generation);
  assert.deepEqual([receipt.week, receipt.opponent], [before.week, before.opponent]);
  await holder.evaluate(() => window.releaseClubSave());
  await holder.goto(base.origin + route, { waitUntil: 'domcontentloaded' });
  await holder.getByRole('button', { name: 'Resume match', exact: true }).click();
  await holder.waitForFunction(({ receipt }) =>
    Number(document.querySelector('[data-cm-live-minute]')?.getAttribute('data-cm-live-minute')) >= receipt.minute, { receipt });
  const resumed = decodeManager(await raw(holder)).live;
  assert.deepEqual([resumed.week, resumed.opponent], [receipt.week, receipt.opponent]);
  console.log('PASS Club Manager live clock: closing behind an active save lock kept a match-bound receipt and resumed at minute ' + receipt.minute + '.');
}

let server;
let browser;
try {
  if (!process.env.BASE) {
    server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', process.env.CLUB_LOCK_DIST || 'dist', String(port)], {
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
  await context.route('**/*', request => new URL(request.request().url()).origin === base.origin ? request.continue() : request.abort());
  await context.route(base.origin + fixtureRoute, request => request.fulfill({ contentType: 'text/html', body: '<title>Manager fixture</title>' }));
  await context.routeWebSocket('**/*', socket => socket.close());
  await fixtureFlagImages(context);
  const seed = pageSeedOf(import.meta.url, process.env.PLAY_CM_LOCK_SEED);
  await seedPages(context, seed);
  console.log('Club Manager lock seed: ' + seed);
  const live = await context.newPage();
  const restore = await context.newPage();
  const errors = [];
  for (const page of [live, restore]) {
    page.setDefaultTimeout(16000);
    page.on('pageerror', error => errors.push(error.message));
  }

  await openFixture(live);
  const older = await live.evaluate(({ saveKey, backupKey }) => {
    const active = JSON.stringify(clubLockFixture.startCareer('Everton'));
    const older = JSON.stringify(clubLockFixture.startCareer('Brighton'));
    localStorage.setItem(saveKey, active);
    localStorage.setItem(backupKey, older);
    return older;
  }, { saveKey, backupKey });
  await live.goto(base.origin + route, { waitUntil: 'domcontentloaded' });
  await answerConsent(live);
  await quick(live).waitFor();
  await live.waitForFunction(key => localStorage.getItem(key) !== null, generationKey);
  const before = await raw(live);
  assert.equal(decodeManager(before).clubName, 'Everton');

  await lockCareer(live, true);
  await quick(live).click();
  if (control) {
    await live.waitForFunction(() => window.clubTurnWrites.length > 0);
    await waitForLockQueue(live, 0);
    assert.ok(decodeManager(await raw(live)).resultLog.length > decodeManager(before).resultLog.length,
      'The bypass let a real result write while the native lock was held');
    throw new Error('CONTROL FIRED: Quick Sim wrote before the Club Manager save lock was released');
  }
  await waitForLockQueue(live, 1);
  assert.ok(await raw(live) === before, 'Quick Sim must not write while the career lock is held');
  await openFixture(restore);
  assert.deepEqual(await restore.evaluate(backupKey => {
    const entry = clubLockFixture.routeSaveEntry('/club-manager');
    return clubLockFixture.restoreNow(entry, backupKey);
  }, backupKey), { ok: true });
  await restore.goto(base.origin + route, { waitUntil: 'domcontentloaded' });
  await waitForLockQueue(live, 2);
  assert.ok(await raw(live) === before, 'Boot must wait for the shared Club Manager lock');
  await live.evaluate(() => window.releaseClubSave());
  const receipt = restore.locator('[data-dukb-put-back="done"]');
  await receipt.waitFor();
  const writes = await live.evaluate(() => window.clubTurnWrites);
  assert.equal(writes.length, 1, 'The live tab should write one changed career');
  const settled = decodeManager(writes[0]);
  assert.equal(settled.clubName, 'Everton');
  assert.equal(settled.resultLog.length, decodeManager(before).resultLog.length + 1);
  assert.equal(decodeManager(await raw(restore)).clubName, 'Brighton');
  assert.ok(await raw(restore, backupKey) === older, 'The original recovery copy remains byte for byte');
  const backups = await restore.evaluate(prefix => Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
    .filter(key => key.startsWith(prefix)).map(key => localStorage.getItem(key)), saveKey + '.broken-');
  assert.equal(backups.filter(copy => copy === writes[0]).length, 1, 'The just-played match survives byte for byte in one recovery copy');
  assert.equal(await raw(restore, 'dukb-save-pending'), null);
  await receipt.getByRole('button', { name: 'OK' }).click();
  console.log('PASS Club Manager two-tab lock: Quick Sim and restore queued, and the restore kept the exact completed match.');
  await checkClockResume(live, restore);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server?.kill();
}
