import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert.equal(site.protocol, 'http:');
assert.equal(site.hostname, '127.0.0.1');
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const sport of ['cfb', 'f1']) for (const width of [390, 1280]) {
    const path = '/' + sport + '-higher-lower';
    const key = 'dukb-higher-lower-confidence-v1:' + sport;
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
      const visit = page => page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
      const raw = page => page.evaluate(key => localStorage.getItem(key), key);
      const button = (page, name) => page.getByRole('button', { name, exact: true });
      const pick = (page, name) => page.getByRole('dialog', { name: 'Confidence challenge' })
        .getByRole('button').filter({ has: page.getByText(name, { exact: true }) });
      await visit(first);
      await button(first, 'Confidence challenge').click();
      await button(first, 'Play eight matchups').click();
      await first.waitForFunction(key => localStorage.getItem(key) !== null, key);
      const original = await raw(first);
      const { cards } = JSON.parse(original);
      assert.equal(cards.length, 16);
      await visit(second);
      await button(second, 'Resume confidence challenge').click();
      await first.evaluate(key => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(name, value) {
          if (name === key && this === localStorage) {
            Storage.prototype.setItem = write;
            throw new DOMException('Confidence draft quota control', 'QuotaExceededError');
          }
          return write.call(this, name, value);
        };
      }, key);
      await first.getByRole('button', { name: /^Use a boost/ }).click();
      await first.getByText(/You can keep playing in this tab/).waitFor();
      assert.equal(await raw(first), original);

      await pick(second, cards[1].name).click();
      await button(second, 'Next matchup').waitFor();
      const accepted = await raw(second);
      assert.deepEqual(JSON.parse(accepted).answers, [{ side: 1, boosted: false }]);
      await pick(first, cards[0].name).click();
      await button(first, 'Next matchup').waitFor();
      assert.equal(await raw(first), accepted, 'A refused boost must not overwrite the other tab’s accepted guess.');
      await first.getByText('Another tab played on. Your latest round is here.').waitFor();
      await button(first, 'Next matchup').click();
      await first.getByText('Matchup 2 of 8', { exact: true }).waitFor();
      const resumed = await raw(first);
      assert.deepEqual(JSON.parse(resumed), { ...JSON.parse(accepted), reveal: false });
      await first.reload({ waitUntil: 'domcontentloaded' });
      await button(first, 'Resume confidence challenge').click();
      await first.getByText('Matchup 2 of 8', { exact: true }).waitFor();
      assert.equal(await raw(first), resumed);
      assert.deepEqual(errors, []);
      console.log(sport + ' ' + width + 'px kept the other tab’s accepted guess, advanced once and reopened the next matchup.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
