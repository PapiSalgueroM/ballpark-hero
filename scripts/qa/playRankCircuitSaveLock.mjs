import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const key = 'rank-em-legends-circuit-v1';
const lockName = 'dukb-career-save:' + key;
const path = '/rank-em';
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + path, value: '1' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const first = await context.newPage();
      const second = await context.newPage();
      const errors = [];
      for (const page of [first, second]) {
        page.setDefaultTimeout(12000);
        page.on('pageerror', error => errors.push(error.message));
      }
      const open = async page => {
        await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
        await page.getByRole('button', { name: 'Legends circuit', exact: true }).click();
      };
      const raw = page => page.evaluate(key => localStorage.getItem(key), key);
      const button = (page, name) => page.getByRole('button', { name, exact: true });
      const options = page => page.locator('[data-rank-circuit] button[data-rank-player]:not([disabled])');
      await open(first);
      await button(first, 'Start circuit').click();
      for (let count = 0; count < 4; count++) await options(first).first().click();
      await first.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.drafts[0]?.length === 4, key);
      await open(second);
      assert.equal(await options(second).count(), 1);
      await options(first).first().click();
      await button(first, 'Lock order').click();
      await first.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'reveal', key);
      const accepted = await raw(first);

      await first.evaluate(lock => new Promise(ready => {
        void navigator.locks.request(lock, () => new Promise(release => {
          window.releaseCircuitLock = release;
          ready();
        }));
      }), lockName);
      try {
        await options(second).first().click();
        assert.equal(await raw(second), accepted, 'A stale circuit edit must not overwrite the accepted reveal while the lock is held.');
      } finally {
        await first.evaluate(() => window.releaseCircuitLock());
      }
      await second.getByText('Another tab updated this circuit. The latest order is open.').waitFor();
      assert.equal(await raw(second), accepted);
      await button(second, 'Next sport').click();
      await second.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.index === 1, key);
      const next = await raw(second);
      assert.deepEqual(JSON.parse(next).orders[0], JSON.parse(accepted).orders[0]);
      await second.reload({ waitUntil: 'domcontentloaded' });
      await button(second, 'Legends circuit').click();
      await second.locator('[data-rank-circuit][data-circuit-sport="NHL"]').waitFor();
      assert.equal(await raw(second), next);
      assert.deepEqual(errors, []);
      console.log(width + 'px kept the accepted NBA reveal while locked and reopened the next sport byte for byte.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
