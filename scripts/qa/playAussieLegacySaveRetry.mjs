import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { loader: 'ts', resolveDir: process.cwd(), contents: `
    import { createManager, reduceManager, SAVE_KEY as key } from './src/lib/aussieRulesManager';
    const seed = 1343886349;
    const clubId = 'club-0';
    let state = createManager(seed, clubId);
    const actions = [];
    while (state.phase !== 'report' || state.round !== 9) {
      const action = state.phase === 'prepare' ? { type: 'prepare', choice: 'rest' }
        : state.phase === 'quarter' ? { type: 'play', tactic: 'direct' } : { type: 'next' };
      const next = reduceManager(state, action);
      if (state === next || actions.length >= 95) throw Error('Did not reach the final report');
      actions.push(action);
      state = next;
    }
    const old = { version: 1, seed, clubId, actions };
    export const before = JSON.stringify(old);
    export const accepted = JSON.stringify({ ...old, actions: [...actions, { type: 'next' }] });
    export const newer = JSON.stringify({ ...old, seed: seed + 1, actions: [] });
    export const results = reduceManager(state, { type: 'next' }).results;
    export { key };
  ` }, bundle: true, platform: 'node', format: 'esm', write: false, tsconfig: 'tsconfig.app.json',
});
const { before, accepted, newer, results, key } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
assert.equal(results.length, 30);
assert.notEqual(before, accepted);
assert.notEqual(newer, accepted);

const port = Number(process.env.AUSSIE_LEGACY_RETRY_PORT || 45499);
const origin = 'http://127.0.0.1:' + port;
const path = '/aussie-rules-manager';
const html = await readFile('dist/index.html', 'utf8');
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
assert.ok(entry);
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'ignore', windowsHide: true });
const raw = page => page.evaluate(key => localStorage.getItem(key), key);
const button = (page, name) => page.getByRole('button', { name, exact: true });
let browser;

try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(origin, { redirect: 'error' }).then(response => response.text(), () => null);
    if (served !== html) await delay(150);
  }
  assert.ok(served === html, 'The loopback index must match the built app.');
  console.log('entry ' + entry);
  browser = await chromium.launch();
  for (const width of [390, 1280]) {
    for (const moved of [false, true]) {
      const context = await browser.newContext({
        viewport: { width, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block',
        storageState: { cookies: [], origins: [{ origin, localStorage: [
          { name: key, value: before }, { name: 'cookie-consent', value: 'essential' },
          { name: 'rules-gate-seen:' + path, value: '1' },
        ] }] },
      });
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
        await context.routeWebSocket('**/*', socket => socket.close());
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
        const finish = button(page, 'Finish the season');
        await finish.waitFor();
        await page.evaluate(key => {
          const put = Storage.prototype.setItem;
          Storage.prototype.setItem = function(name, value) {
            if (this === localStorage && name === key && !window.aussieRetryAttempt) {
              window.aussieRetryAttempt = value;
              throw new DOMException('Aussie season storage proof', 'QuotaExceededError');
            }
            return put.call(this, name, value);
          };
        }, key);
        await finish.click();
        await page.locator('[data-arm-phase="complete"]').waitFor();
        assert.equal(await raw(page), before);
        assert.equal(await page.evaluate(() => window.aussieRetryAttempt), accepted);
        const retry = button(page, 'Retry save');
        assert.equal(await retry.count(), 1, 'A finished short season must have a retry action.');
        if (moved) {
          const sibling = await context.newPage();
          await sibling.goto(origin + '/robots.txt');
          await sibling.evaluate(({ key, newer }) => localStorage.setItem(key, newer), { key, newer });
          await sibling.close();
          await retry.click();
          await page.getByText(/another tab saved a different season/i).waitFor();
          assert.equal(await raw(page), newer);
          assert.equal(await retry.count(), 0);
        } else {
          await retry.click();
          await page.waitForFunction(({ key, accepted }) => localStorage.getItem(key) === accepted, { key, accepted });
          await page.reload({ waitUntil: 'domcontentloaded' });
          await page.locator('[data-arl-club]').first().waitFor();
          await button(page, 'Review the finished short season').click();
          await page.locator('[data-arm-phase="complete"] [data-arm-winner]').waitFor();
          assert.equal(await raw(page), accepted);
        }
        assert.deepEqual(errors, []);
        console.log(width + 'px: ' + (moved ? 'newer tab bytes retained' : 'all 30 results retried and reopened'));
      } finally { await context.close(); }
    }
  }
} finally {
  await browser?.close();
  if (host.exitCode === null && host.signalCode === null) {
    const exited = once(host, 'exit');
    host.kill();
    await exited;
  }
}
