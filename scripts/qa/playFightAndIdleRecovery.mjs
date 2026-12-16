/* Native Fight Career and Idle Arena saves, followed by real Save Keeper restores. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.FIGHT_IDLE_RECOVERY_PORT || 4353);
const origin = `http://127.0.0.1:${port}`;
const setupUrl = origin + '/__fight_idle_recovery_fixture';
const time = Date.parse('2026-12-12T14:00:00Z');
const routes = [
  { path: '/fight-career', key: 'fight-career-save-v1', action: 'Fight' },
  { path: '/idle-arena', key: 'dukb-idle-arena-v1', action: /^Sign 1 Ball Boy for / },
];
const only = process.env.ONLY;
const control = process.env.FIGHT_IDLE_RECOVERY_CONTROL;
assert(!only || routes.some(({ path }) => path === only), 'ONLY must name /fight-career or /idle-arena.');
assert(!control || ['unlocked-action', 'stale-idle-close'].includes(control), 'Unknown recovery control.');
assert(control !== 'stale-idle-close' || !only || only === '/idle-arena', 'The close control requires Idle Arena.');

const lockName = ({ key }) => 'dukb-career-save:' + key;
const backupKey = ({ key }) => key + '.broken-2026-12-01T10-00-00';
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const digest = raw => createHash('sha256').update(raw).digest('hex').slice(0, 16);

async function loadFixtures() {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { lifeNewCareer, lifeTakeFight } from './src/lib/fightCareerLifeFlow';
      import { applyOffline, buyGen, loadSave, newState, serialize, tap } from './src/lib/idleArena';
      export function opening(path, old, now) {
        if (path === '/fight-career') {
          const name = old ? 'Harris Rowan' : 'Mason Ward';
          const seed = old ? 'proof second fighter' : 'proof first fighter';
          return JSON.stringify({ st: lifeNewCareer(name, 'welter', 'outboxer', 'allround', 'family', seed), phase: 'hub' });
        }
        let arena = newState(now);
        for (let i = 0; i < (old ? 7 : 35); i++) arena = tap(arena);
        return serialize(arena);
      }
      export function result(path, raw, now) {
        if (path === '/fight-career') {
          const { st, offerId } = JSON.parse(raw);
          const bout = lifeTakeFight(st, offerId, ['box', 'press', 'counter']);
          return JSON.stringify({ st: bout.state, phase: 'hub' });
        }
        return serialize(buyGen(applyOffline(loadSave(raw, now), now).state, 'ballboy'));
      }
    `, resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
}

async function until(check, message) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail(message);
}

async function hold(page, name) {
  await page.evaluate(name => new Promise((resolve, reject) => {
    void navigator.locks.request(name, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseRecoveryLock = release;
      resolve();
    })).catch(reject);
  }), name);
}

const query = page => page.evaluate(() => navigator.locks.query());
function waitForQueue(page, name, queued) {
  return until(async () => {
    const { held, pending } = await query(page);
    return held.filter(lock => lock.name === name).length === 1 && pending.filter(lock => lock.name === name).length === queued;
  }, `${name} did not show one native holder and ${queued} waiter(s).`);
}

async function bypassAction(page, name) {
  await page.evaluate(name => {
    const request = navigator.locks.request.bind(navigator.locks);
    window.recoveryActionBypassed = 0;
    navigator.locks.request = (requested, ...args) => {
      if (requested !== name || args[0]?.ifAvailable) return request(requested, ...args);
      const callback = args.pop();
      window.recoveryActionBypassed++;
      return Promise.resolve(callback({ name, mode: 'exclusive' }));
    };
  }, name);
}

async function verifyIdleClosing(writer, keeper, game, accepted, older) {
  await writer.evaluate(({ name, key, accepted, corruptRead }) => {
    const request = navigator.locks.request.bind(navigator.locks);
    const get = Storage.prototype.getItem;
    window.recoveryCloseReceipts = [];
    navigator.locks.request = (requested, ...args) => {
      if (requested !== name || !args[0]?.ifAvailable) return request(requested, ...args);
      const [options, callback] = args;
      return request(requested, options, lock => {
        const before = get.call(localStorage, key);
        let masked = false;
        if (corruptRead && lock) {
          Storage.prototype.getItem = function (item) {
            if (this === localStorage && item === key && !masked) { masked = true; return accepted; }
            return get.call(this, item);
          };
        }
        try { return callback(lock); } finally {
          Storage.prototype.getItem = get;
          window.recoveryCloseReceipts.push({ granted: Boolean(lock), changed: get.call(localStorage, key) !== before, masked });
        }
      });
    };
  }, { name: lockName(game), key: game.key, accepted, corruptRead: control === 'stale-idle-close' });

  // Advance enough for the old tab's current snapshot to differ from both saved positions.
  await writer.clock.runFor(1500);
  await writer.locator('[aria-live="off"]').filter({ hasText: /^18$/ }).waitFor();
  for (const name of ['beforeunload', 'visibilitychange', 'pagehide']) {
    const results = () => writer.evaluate(() => window.recoveryCloseReceipts);
    const count = (await results()).length;
    await writer.evaluate(name => (name === 'visibilitychange' ? document : window).dispatchEvent(new Event(name)), name);
    await until(async () => (await results()).slice(count).some(row => row.granted), `No native close lock callback completed for ${name}.`);
    const receipt = (await results()).slice(count).find(row => row.granted);
    if (control === 'stale-idle-close') {
      assert.equal(receipt.masked && receipt.changed, true, 'The close control must change the exact active save.');
      const overwritten = JSON.parse(await read(keeper, game.key));
      assert.equal(overwritten.owned.ballboy, 2);
      assert(overwritten.lastTick > time);
      console.log(`CONTROL FIRED: ${name} replaced the older Idle Arena save with a real stale two-Ball-Boy clock snapshot.`);
    }
    assert.equal(await read(keeper, game.key) === older, true, `${name} must preserve the exact restored bytes.`);
    assert.equal(receipt.changed, false);
  }
  await writer.goto(setupUrl);
  assert.equal(await read(keeper, game.key) === older, true, 'Leaving the stale tab must preserve the exact restored position.');
}

async function verifyRestore(browser, fixtures, game) {
  const idle = game.path === '/idle-arena';
  const context = await browser.newContext({ viewport: { width: 1200, height: 920 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const errors = [];
  context.on('page', page => {
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
  });
  try {
    await context.route('**/*', route => {
      const request = route.request();
      return new URL(request.url()).origin === origin && request.method() === 'GET' ? route.continue() : route.abort();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route(setupUrl, route => route.fulfill({ contentType: 'text/html', body: '<title>Recovery fixture</title>' }));
    await context.clock.install({ time: time - 60_000 });
    await context.clock.pauseAt(time);
    const writer = await context.newPage();
    const keeper = await context.newPage();
    await writer.goto(setupUrl);
    const active = fixtures.opening(game.path, false, time);
    const older = fixtures.opening(game.path, true, time);
    assert.notEqual(active, older, 'Fixtures must represent distinct playable positions.');
    await writer.evaluate(({ path, key, backup, active, older }) => {
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('rules-gate-seen:' + path, '1');
      localStorage.setItem(key, active);
      localStorage.setItem(backup, older);
    }, { path: game.path, key: game.key, backup: backupKey(game), active, older });
    await writer.goto(origin + game.path);
    if (!idle) {
      await writer.getByText(JSON.parse(active).st.offers[0].label, { exact: true }).click();
      await writer.getByRole('button', { name: 'Finish camp', exact: true }).click();
      await writer.getByRole('checkbox', { name: 'Play the fight out round by round' }).uncheck();
    }
    const action = writer.getByRole('button', { name: game.action, exact: true });
    await action.waitFor();
    const start = await read(writer, game.key);
    assert.equal(idle ? JSON.parse(start).owned.ballboy : JSON.parse(start).phase, idle ? 1 : 'plan');
    const accepted = fixtures.result(game.path, start, time);
    assert.notEqual(start, accepted, 'The genuine player action must change the save.');
    const outcome = JSON.parse(accepted);
    if (idle) {
      assert.equal(outcome.owned.ballboy, 2);
      assert.equal(outcome.points, 17);
    } else {
      assert.equal(outcome.st.fighter.name, 'Mason Ward');
      assert.equal(outcome.st.fightNo, 1);
      assert.equal(outcome.st.history.length, 1);
    }

    await keeper.goto(origin + game.path);
    const restore = keeper.getByRole('button', { name: 'Put that save back', exact: true });
    await restore.waitFor();
    const name = lockName(game);
    await hold(writer, name);
    if (control === 'unlocked-action') await bypassAction(writer, name);
    await action.click();
    if (control === 'unlocked-action') {
      await until(async () => await read(keeper, game.key) === accepted, 'The bypass must write the exact accepted result.');
      assert.equal(await writer.evaluate(() => window.recoveryActionBypassed), 1);
      await waitForQueue(keeper, name, 0);
      console.log(`CONTROL FIRED: ${game.path} wrote accepted ${digest(accepted)} with its native lock held.`);
    } else {
      await waitForQueue(keeper, name, 1);
    }
    assert.equal(await read(keeper, game.key) === start, true, 'A writer must wait behind its held native lock.');

    await restore.click({ noWaitAfter: true });
    await waitForQueue(writer, name, 2);
    const journal = JSON.parse(await read(writer, 'dukb-save-pending'));
    assert.equal(journal.path, game.path);
    assert.equal(journal.backupKey, backupKey(game));
    assert.equal(await read(writer, game.key) === start, true, 'Staging must leave the active save untouched.');
    await writer.evaluate(() => window.releaseRecoveryLock());
    await keeper.locator('[data-dukb-put-back="done"]').waitFor();
    const copiesOfAccepted = () => keeper.evaluate(({ key, accepted }) => Object.keys(localStorage).filter(name =>
      name.startsWith(key + '.broken-') && localStorage.getItem(name) === accepted), { key: game.key, accepted });
    assert.equal(await read(keeper, game.key) === older, true, 'Keeper must restore the exact selected bytes.');
    assert.equal(await read(keeper, backupKey(game)) === older, true, 'The selected recovery source must remain available.');
    assert.equal(await read(keeper, 'dukb-save-pending'), null);
    assert.equal((await copiesOfAccepted()).length, 1, 'The accepted action must survive byte for byte in one recovery copy.');
    if (idle) {
      await verifyIdleClosing(writer, keeper, game, accepted, older);
      assert.equal((await copiesOfAccepted()).length, 1);
    }
    assert.deepEqual(errors, []);
    const detail = idle ? 'two Ball Boys and 17 points, with the older save surviving all three stale lifecycle callbacks' :
      `Mason Ward bout 1 by ${outcome.st.history[0].method}`;
    console.log(`${game.path}: ${detail}. Accepted ${digest(accepted)} is in one exact recovery copy.`);
  } finally {
    await context.close();
  }
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
  });
  const fixtures = await loadFixtures();
  browser = await chromium.launch();
  const selected = routes.filter(({ path }) => (!only || path === only) && (control !== 'stale-idle-close' || path === '/idle-arena'));
  for (const game of selected) await verifyRestore(browser, fixtures, game);
} finally {
  await browser?.close();
  server.kill();
}
