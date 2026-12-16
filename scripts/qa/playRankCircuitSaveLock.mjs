import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const key = 'rank-em-legends-circuit-v1';
const lockName = 'dukb-career-save:' + key;
const path = '/rank-em';
const peerControl = process.env.RANK_CIRCUIT_RETRY_CONTROL;
assert(!peerControl || peerControl === 'peer');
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
      const reserve = page => page.evaluate(lock => new Promise(ready => {
        void navigator.locks.request(lock, () => new Promise(release => {
          window.releaseCircuitLock = release;
          ready();
        }));
      }), lockName);
      const release = page => page.evaluate(() => window.releaseCircuitLock());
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

      await reserve(first);
      try {
        await options(second).first().click();
        assert.equal(await raw(second), accepted, 'A stale circuit edit must not overwrite the accepted reveal while the lock is held.');
      } finally {
        await release(first);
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

      for (const index of [1, 2]) {
        for (let count = 0; count < 5; count++) await options(second).first().click();
        await button(second, 'Lock order').click();
        await second.waitForFunction(({ key, index }) => {
          const save = JSON.parse(localStorage.getItem(key));
          return save?.index === index && save.phase === 'reveal';
        }, { key, index });
        if (index === 1) await button(second, 'Next sport').click();
      }
      const reveal = await raw(second);
      const final = JSON.stringify({ ...JSON.parse(reveal), phase: 'done' });
      await second.evaluate(key => {
        const original = Storage.prototype.setItem;
        const proof = { attempts: [], refuse: true };
        window.circuitRefusal = proof;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === key && JSON.parse(value).phase === 'done') {
            proof.attempts.push(value);
            if (proof.refuse) throw new DOMException('Circuit proof quota refusal', 'QuotaExceededError');
          }
          return original.call(this, name, value);
        };
      }, key);
      await button(second, 'View circuit results').click();
      await second.getByRole('heading', { name: 'Circuit complete' }).waitFor();
      await button(second, 'Retry save').waitFor();
      const attempts = () => second.evaluate(() => window.circuitRefusal.attempts);
      const total = await second.locator('[data-circuit-total]').textContent();
      assert.equal(await raw(second), reveal, 'A refused finish keeps the exact accepted MLB reveal.');
      assert.deepEqual(await attempts(), [final]);

      if (peerControl) {
        await open(first);
        await button(first, 'View circuit results').click();
        await first.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.phase === 'done', key);
        await button(first, 'Play another circuit').click();
        await first.waitForFunction(key => {
          const state = JSON.parse(localStorage.getItem(key));
          return state?.phase === 'playing' && state.index === 0;
        }, key);
        const peer = await raw(first);
        assert.notEqual(peer, reveal, 'The peer accepted a genuine fresh run.');
        await reserve(first);
        try {
          await button(second, 'Retry save').click();
          assert.equal(await raw(second), peer);
          assert.deepEqual(await attempts(), [final]);
        } finally {
          await release(first);
        }
        await second.getByText('Another tab updated this circuit. The latest order is open.').waitFor();
        assert.equal(await raw(second), peer, 'Retry preserves the peer’s exact accepted bytes.');
        assert.deepEqual(await attempts(), [final], 'Retry refuses a stale snapshot before any storage write.');
        await button(second, 'Retry save').waitFor({ state: 'detached' });
        console.log(`${width}px kept the peer’s exact accepted circuit after retry acquired the lock.`);
      } else {
        await button(second, 'Retry save').click();
        await second.waitForFunction(() => window.circuitRefusal.attempts.length === 2);
        assert.equal(await raw(second), reveal);
        await second.evaluate(() => { window.circuitRefusal.refuse = false; });
        await button(second, 'Retry save').click();
        await second.waitForFunction(({ key, final }) => localStorage.getItem(key) === final, { key, final });
        assert.deepEqual(await attempts(), [final, final, final], 'Retry saves the same completed circuit without replaying.');
        await button(second, 'Retry save').waitFor({ state: 'detached' });
        await second.reload({ waitUntil: 'domcontentloaded' });
        await button(second, 'Legends circuit').click();
        await second.getByRole('heading', { name: 'Circuit complete' }).waitFor();
        assert.equal(await second.locator('[data-circuit-total]').textContent(), total);
        assert.equal(await raw(second), final);
        console.log(`${width}px retried the refused final save and reopened the exact circuit result.`);
      }
      assert.deepEqual(errors, []);
      console.log(width + 'px kept the accepted NBA reveal while locked and reopened the next sport byte for byte.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
