/** Qualify two actual signed-out F1 Daily tabs on the same date. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.CLUE_SAME_DATE_PORT || 45342);
const control = process.env.CLUE_SAME_DATE_CONTROL || '';
assert(['', 'mask-checkpoint'].includes(control));
const origin = 'http://127.0.0.1:' + port;
const path = '/f1-driver';
const date = '2026-12-12';
const now = Date.parse(date + 'T15:00:00Z');
const key = 'f1-driver-daily-' + date;
const entry = (await readFile('dist/index.html', 'utf8')).match(/assets\/index-[^"']+\.js/)?.[0];
assert(entry, 'Expected an exact Vite build.');
const button = (page, name) => page.getByRole('button', { name });
const raw = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
const hint = page => button(page, /^💡 Hint/);
const result = page => page.getByText(/Guessed in 2 clues: 800 pts/).first();
const errors = [];
const contexts = [];
let browser;

async function prepare(blockNotification) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin, localStorage: [
      { name: 'cookie-consent', value: 'essential' },
      { name: 'rules-gate-seen:' + path, value: '1' },
    ] }] },
  });
  contexts.push(context);
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.clock.setFixedTime(now);

  async function open(stale) {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', error => errors.push(error.message));
    if (stale) {
      await page.addInitScript(({ key, blockNotification }) => {
        window.clueTabProbe = { writes: 0, notifications: [] };
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (address, value) {
          if (this === localStorage && address === key) window.clueTabProbe.writes += 1;
          return set.call(this, address, value);
        };
        window.addEventListener('storage', event => {
          if (event.key !== key) return;
          window.clueTabProbe.notifications.push(event.newValue);
          if (blockNotification) event.stopImmediatePropagation();
        }, true);
      }, { key, blockNotification });
    }
    const loaded = page.waitForResponse(origin + '/' + entry);
    await page.goto(origin + path);
    assert.equal((await loaded).status(), 200);
    await button(page, /Daily Challenge/).click();
    return page;
  }
  return { context, open };
}

async function exercise(blockNotification) {
  const { context, open } = await prepare(blockNotification);
  const stale = await open(true);
  await hint(stale).waitFor();
  const previous = await raw(stale, key);
  assert.deepEqual(JSON.parse(previous), {
    puzzleId: 'tsunoda', revealedClues: 1, guesses: [], gameStatus: 'playing', score: 0, v: 1, date,
  });
  const winner = await open(false);
  await stale.evaluate(() => { window.clueTabProbe.writes = 0; });
  await hint(winner).click();
  await winner.getByRole('combobox', { name: 'Search F1 drivers' }).fill('Yuki Tsunoda');
  await winner.getByRole('listbox', { name: 'F1 driver suggestions' }).getByRole('option', { name: /Yuki Tsunoda$/ }).click();
  await result(winner).waitFor();
  const accepted = await raw(winner, key);
  assert.deepEqual(JSON.parse(accepted), {
    puzzleId: 'tsunoda', revealedClues: 2, guesses: ['Yuki Tsunoda'], gameStatus: 'won', score: 800, v: 1, date,
  });
  await stale.waitForFunction(bytes => window.clueTabProbe.notifications.includes(bytes), accepted);

  if (control) {
    await stale.evaluate(({ key, previous }) => {
      const get = Storage.prototype.getItem;
      Storage.prototype.getItem = function (address) {
        if (this === localStorage && address === key) {
          window.clueTabProbe.masked = true;
          Storage.prototype.getItem = get;
          return previous;
        }
        return get.call(this, address);
      };
    }, { key, previous });
  }
  if (blockNotification) {
    await hint(stale).waitFor();
    await hint(stale).click();
  }
  if (control) {
    await winner.waitForFunction(key => JSON.parse(localStorage.getItem(key) ?? '{}').gameStatus === 'playing', key);
    assert(await stale.evaluate(() => window.clueTabProbe.masked === true));
    assert.equal(await stale.evaluate(() => window.clueTabProbe.writes), 1);
    assert.notEqual(await raw(winner, key), accepted);
    console.log('Effective control: a masked checkpoint allowed an obsolete hint to replace the 800-point finish.');
  } else {
    await result(stale).waitFor();
    assert.equal(await raw(winner, key), accepted);
    assert.equal(await stale.evaluate(() => window.clueTabProbe.writes), 0);
    await winner.reload();
    await button(winner, /Daily Challenge/).click();
    await result(winner).waitFor();
    assert.equal(await raw(winner, key), accepted);
    console.log(JSON.stringify({ blockNotification, score: 800, exactRecord: true, obsoleteWrites: 0 }));
  }
  await context.close();
}

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
try {
  for (let attempt = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); attempt++) {
    if (attempt >= 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  console.log(JSON.stringify({ entry, width, control, date }));
  if (!control) await exercise(false);
  await exercise(true);
  assert.deepEqual(errors, []);
} finally {
  for (const context of contexts) await context.close();
  await browser?.close();
  if (server.exitCode === null) {
    const closed = once(server, 'exit');
    server.kill();
    await closed;
  }
}
