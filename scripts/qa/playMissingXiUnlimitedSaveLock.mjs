/* Hold the shared Unlimited draft lock while two real boards try to play. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const key = 'dukb-missing-xi-unlimited-v1';
const legacy = { lineupId: 'cl-2011-final-barca', slotIndex: 3, misses: ['Gianluigi Buffon'], active: true };
const before = JSON.stringify(legacy);
const accepted = JSON.stringify({ ...legacy, misses: [...legacy.misses, 'Andrea Pirlo'] });
const port = Number(process.env.MISSING_XI_UNLIMITED_PORT || 45451);
const ignoreRemoval = process.env.MISSING_XI_IGNORE_REMOVE === '1';
const dist = process.env.MISSING_XI_DIST || 'dist';
const site = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname),
  'Use a loopback build.');
const html = await readFile(join(dist, 'index.html'), 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry, 'Expected a compiled entry in dist.');
const host = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', dist, String(port)],
  { windowsHide: true, stdio: 'ignore' });
const heading = (page, text) => page.getByText(text, { exact: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const wrong = async (page, name) => {
  const field = page.getByRole('combobox');
  await field.fill(name);
  await page.getByRole('option', { name: new RegExp('^' + name + '(?:\\s|$)') }).click();
  assert.equal(await field.inputValue(), name);
  await button(page, 'Lock in guess').click();
};
const missed = page => heading(page, 'Missed it this time.');
const refusal = page => heading(page, 'Your Unlimited move could not be saved. Try again.');

let browser;
try {
  let served = null;
  for (let attempt = 0; attempt < 50 && served !== html; attempt++) {
    served = await fetch(new URL('/', site), { redirect: 'error' }).then(r => r.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served === html, true, 'The loopback index must equal the exact build.');
  console.log('entry ' + entry);
  browser = await chromium.launch({ args: ['--disk-cache-size=1048576', '--media-cache-size=1048576'] });
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: key, value: before }, { name: 'cookie-consent', value: 'essential' },
        { name: 'rules-gate-seen:/missing-xi', value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const first = await context.newPage(), second = await context.newPage();
      const errors = [];
      for (const page of [first, second]) {
        page.setDefaultTimeout(15000);
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(new URL('/missing-xi', site).href, { waitUntil: 'domcontentloaded' });
        await heading(page, 'Guess 2 of 3').waitFor();
        await heading(page, 'Already tried: Gianluigi Buffon').waitFor();
        assert.equal(await raw(page), before, 'Opening an earlier v1 save preserves its exact bytes.');
      }
      await second.evaluate(key => {
        void navigator.locks.request(key, { mode: 'exclusive' }, () => new Promise(resolve => {
          window.releaseUnlimited = resolve;
        }));
      }, key);
      await second.waitForFunction(() => typeof window.releaseUnlimited === 'function');
      const queued = count => second.waitForFunction(({ key, count }) => navigator.locks.query().then(state =>
        state.pending.filter(row => row.name === key).length === count), { key, count });

      await wrong(first, 'Andrea Pirlo');
      assert.equal(await raw(second), before, 'A held browser lock must prevent an early Unlimited save.');
      await queued(1);
      await button(second, 'Give up').click();
      await button(second, 'Yes, reveal it').click();
      await queued(2);
      await heading(first, 'Guess 2 of 3').waitFor();
      assert.equal(await missed(second).count(), 0);
      assert.equal(await raw(second), before);
      await second.evaluate(() => window.releaseUnlimited());
      await heading(second, 'Your Unlimited round changed in another tab.').waitFor();
      assert.equal(await raw(second), accepted, 'The earlier queued guess is the only accepted write.');
      assert.equal(await missed(second).count(), 0);
      await button(second, 'Reload Unlimited round').click();
      await heading(second, 'Guess 3 of 3').waitFor();
      await second.reload({ waitUntil: 'domcontentloaded' });
      await heading(second, 'Already tried: Gianluigi Buffon, Andrea Pirlo').waitFor();
      assert.equal(await raw(second), accepted);

      await second.evaluate(({ key, ignoreRemoval }) => {
        const request = navigator.locks.request.bind(navigator.locks), remove = Storage.prototype.removeItem;
        window.refusedUnlimitedRemovals = 0;
        navigator.locks.request = function(name, ...args) {
          if (name === key) {
            navigator.locks.request = request;
            return Promise.reject(new DOMException('Unlimited lock control', 'AbortError'));
          }
          return request(name, ...args);
        };
        Storage.prototype.removeItem = function(storageKey) {
          if (this === localStorage && storageKey === key && window.refusedUnlimitedRemovals++ === 0) {
            if (ignoreRemoval) return;
            throw new DOMException('Unlimited storage control', 'QuotaExceededError');
          }
          return remove.call(this, storageKey);
        };
      }, { key, ignoreRemoval });
      await wrong(second, 'Cristiano Ronaldo');
      await refusal(second).waitFor();
      assert.equal(await raw(second), accepted, 'A refused lock leaves the old draft exact.');
      assert.equal(await missed(second).count(), 0);
      assert.equal(await second.getByRole('combobox').inputValue(), 'Cristiano Ronaldo');
      await button(second, 'Lock in guess').click();
      await second.waitForFunction(() => window.refusedUnlimitedRemovals === 1);
      await refusal(second).waitFor();
      assert.equal(await raw(second), accepted, 'A refused cleanup leaves the old draft exact.');
      assert.equal(await missed(second).count(), 0);
      await button(second, 'Lock in guess').click();
      await missed(second).waitFor();
      assert.equal(await raw(second), null, 'The same third miss settles and clears the accepted draft once.');
      assert.deepEqual(errors, []);
      console.log(width + 'px: v1 reload, native FIFO, stale reveal, exact lock and storage refusal, and third guess retry passed.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  host?.kill();
}
