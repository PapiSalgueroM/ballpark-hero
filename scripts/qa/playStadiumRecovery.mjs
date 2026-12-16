/* Stadium Tycoon purchase and page lifecycle against an actual Save Keeper restore. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.STADIUM_RECOVERY_PORT || 4354);
const origin = `http://127.0.0.1:${port}`;
const fixturePage = origin + '/__stadium_recovery_fixture';
const route = '/stadium-tycoon';
const now = Date.parse('2026-12-12T14:00:00Z');
const control = process.env.STADIUM_RECOVERY_CONTROL;
assert(!control || control === 'unlocked-purchase', 'Unknown Stadium recovery control.');

async function fixtures() {
  const { outputFiles } = await build({
    stdin: { contents: `
      import { buy, clubNameOptions, deserializeTycoon, newTycoon, serializeTycoon, setClubName, TYCOON_SAVE_KEY } from './src/lib/stadiumTycoon';
      export { TYCOON_SAVE_KEY };
      export function saves(now) {
        const base = newTycoon(now);
        const [first, second] = clubNameOptions(base);
        const active = serializeTycoon(setClubName(base, first), now);
        const older = serializeTycoon(setClubName(base, second), now);
        return { active, older, accepted: serializeTycoon(buy(deserializeTycoon(active, now), 'tickets'), now) };
      }
    `, resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));
}

async function until(check, message) {
  for (let count = 0; count < 180; count++) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail(message);
}

function hold(page, name) {
  return page.evaluate(name => new Promise((resolve, reject) => {
    void navigator.locks.request(name, { mode: 'exclusive' }, () => new Promise(release => {
      window.releaseStadiumLock = release;
      resolve();
    })).catch(reject);
  }), name);
}

function waitForQueue(page, name, queued) {
  return until(async () => {
    const { held, pending } = await page.evaluate(() => navigator.locks.query());
    return held.filter(lock => lock.name === name).length === 1 && pending.filter(lock => lock.name === name).length === queued;
  }, `Stadium lock did not show one holder with ${queued} waiting.`);
}

async function checkRecovery(browser, key, saves, keeperFirst) {
  const name = 'dukb-career-save:' + key;
  const backup = key + '.broken-2026-12-12T13-30-00';
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const errors = [];
  try {
    await context.route('**/*', request => {
      const target = request.request();
      return new URL(target.url()).origin === origin && target.method() === 'GET' ? request.continue() : request.abort();
    });
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route(fixturePage, request => request.fulfill({ contentType: 'text/html', body: '<title>Stadium lock fixtures</title>' }));
    await context.clock.install({ time: now - 60000 });
    await context.clock.pauseAt(now);
    const writer = await context.newPage();
    const keeper = await context.newPage();
    for (const page of [writer, keeper]) {
      page.setDefaultTimeout(15000);
      page.on('pageerror', error => errors.push(error.message));
    }
    await keeper.goto(fixturePage);
    await keeper.evaluate(({ key, backup, saves, route }) => {
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem('rules-gate-seen:' + route, '1');
      localStorage.setItem(key, saves.active);
      localStorage.setItem(backup, saves.older);
    }, { key, backup, saves, route });
    await keeper.goto(origin + route);
    const restore = keeper.getByRole('button', { name: 'Put that save back', exact: true });
    await restore.waitFor();
    await writer.goto(origin + route);
    await writer.locator('[data-office-panel="upgrades"]').click();
    const purchase = writer.getByRole('button', { name: /Ticket Office/ });
    const raw = () => writer.evaluate(key => localStorage.getItem(key), key);
    const pagehide = () => writer.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    assert.equal(await raw(), saves.active, 'Opening the known club must keep the active bytes.');
    await hold(writer, name);

    if (control) {
      await writer.evaluate(name => {
        const request = navigator.locks.request.bind(navigator.locks);
        navigator.locks.request = (requested, ...args) => {
          if (requested !== name || args[0]?.ifAvailable) return request(requested, ...args);
          const callback = args.pop();
          return Promise.resolve(callback({ name, mode: 'exclusive' }));
        };
      }, name);
    }
    if (keeperFirst) await restore.click({ noWaitAfter: true });
    else await purchase.click();
    if (control) {
      await until(async () => await raw() === saves.accepted, 'The control did not write the real Ticket Office purchase.');
      console.log('CONTROL FIRED: Ticket Office wrote its exact accepted purchase behind a held native lock.');
    } else {
      await waitForQueue(writer, name, 1);
    }
    await pagehide();
    assert.equal(await raw() === saves.active, true, 'Ticket Office and pagehide must preserve active bytes while the lock is held.');
    if (keeperFirst) await purchase.click();
    else await restore.click({ noWaitAfter: true });
    await waitForQueue(writer, name, 2);

    await writer.evaluate(() => window.releaseStadiumLock());
    await keeper.locator('[data-dukb-put-back="done"]').waitFor();
    if (keeperFirst) await writer.getByRole('button', { name: 'Reload latest save' }).waitFor();
    const kept = await keeper.evaluate(key => Object.keys(localStorage)
      .filter(name => name.startsWith(key + '.broken-'))
      .map(name => localStorage.getItem(name)), key);
    assert.equal(kept.filter(bytes => bytes === saves.accepted).length, keeperFirst ? 0 : 1);
    assert.equal(kept.filter(bytes => bytes === saves.active).length, keeperFirst ? 1 : 0);
    assert.equal(await raw() === saves.older, true, 'Only the exact chosen older club should become active.');
    await pagehide();
    await writer.goto(fixturePage);
    assert.equal(await raw() === saves.older, true, 'Closing the stale page must preserve the restored club.');
    assert.deepEqual(errors, []);
    const settled = JSON.parse(saves.accepted);
    assert.equal(settled.levels.tickets, 1);
    assert.equal(settled.money, 15);
    console.log(keeperFirst
      ? 'Keeper first: late purchase declined and stale page close preserved the restored club.'
      : `Ticket Office first: ${settled.clubName} saved level 1 with $${settled.money}, and Keeper retained the exact purchase once.`);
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
  const engine = await fixtures();
  const saves = engine.saves(now);
  assert.notEqual(saves.active, saves.older);
  assert.notEqual(saves.active, saves.accepted);
  browser = await chromium.launch();
  await checkRecovery(browser, engine.TYCOON_SAVE_KEY, saves, false);
  if (control) assert.fail('The unlocked purchase control was not detected.');
  await checkRecovery(browser, engine.TYCOON_SAVE_KEY, saves, true);
} finally {
  await browser?.close();
  server.kill();
}
