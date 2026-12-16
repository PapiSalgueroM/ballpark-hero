import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.ROUTE_LOADING_PORT || 45453);
const base = 'http://127.0.0.1:' + port;
const html = await readFile('dist/index.html', 'utf8');
const host = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { windowsHide: true, stdio: 'ignore' });
let browser;

try {
  let served;
  for (let i = 0; i < 50 && served !== html; i++) {
    served = await fetch(base + '/').then(r => r.text()).catch(() => null);
    if (served !== html) await delay(150);
  }
  assert.equal(served, html, 'Use the exact local build.');
  console.log('entry ' + served.match(/\/assets\/index-[\w-]+\.js/)?.[0]);
  browser = await chromium.launch();
  for (const width of process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    let release;
    let requested;
    const blocked = new Promise(resolve => { release = resolve; });
    const reached = new Promise(resolve => { requested = resolve; });
    try {
      await context.routeWebSocket('**/*', socket => socket.close());
      await context.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== base) return route.abort();
        if (/^\/assets\/SportHub-[\w-]+\.js$/.test(url.pathname)) { requested(); await blocked; }
        return route.continue();
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(base + '/pro-football', { waitUntil: 'domcontentloaded' });
      await Promise.race([reached, delay(7000, undefined, { ref: false }).then(() => {
        throw Error('The actual NFL hub chunk must reach the gate.');
      })]);
      await page.locator('[aria-label="Loading"], [role="status"]').filter({ visible: true }).first().waitFor();
      const status = page.getByRole('status').filter({ hasText: /^Loading\.\.\.$/ });
      assert.equal(await status.count(), 1, 'A pending route must show its loading status.');
      assert.equal(await status.isVisible(), true);
      assert.equal(await page.locator('#root h1').count(), 0);
      release();
      await page.getByRole('heading', { name: 'NFL Football Games', exact: true }).waitFor();
      assert.equal(await status.count(), 0);
      assert.deepEqual(errors, []);
      console.log(width + 'px: the delayed NFL hub showed its loading status, then opened and removed it.');
    } finally {
      release();
      await context.close();
    }
  }
} finally {
  await browser?.close();
  host.kill();
}
