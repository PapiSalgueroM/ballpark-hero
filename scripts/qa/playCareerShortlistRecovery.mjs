import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { chromium } from '../lib/playwrightLoader.mjs';

const site = new URL(process.env.BASE ?? 'http://127.0.0.1:4173');
assert(site.protocol === 'http:' && site.hostname === '127.0.0.1');
const browser = await chromium.launch({ args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
try {
  for (const [sport, path, width] of [['nfl', '/nfl-career', 390], ['mlb', '/baseball-career', 1280]]) {
    const key = 'dukb-career-shortlist-v1:' + sport;
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:' + path, value: '1' },
        ...(sport === 'mlb' ? [{ name: 'bbc-rules-seen', value: '1' }] : []),
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      const errors = [];
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      const raw = () => page.evaluate(key => localStorage.getItem(key), key);
      const button = name => page.getByRole('button', { name, exact: true });
      await page.goto(new URL(path, site).href, { waitUntil: 'domcontentloaded' });
      await button('Scout’s Shortlist').click();
      await button('Open the first case').click();
      await page.waitForFunction(key => localStorage.getItem(key) !== null, key);
      const opened = await raw();
      const firstCase = JSON.parse(opened).cases[0];
      await page.evaluate(key => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(name, value) {
          if (name === key && this === localStorage) {
            Storage.prototype.setItem = write;
            throw new DOMException('Scout clue quota control', 'QuotaExceededError');
          }
          return write.call(this, name, value);
        };
      }, key);
      await page.getByRole('group', { name: 'Buy a clue' }).locator('button:not([disabled])').first().click();
      await page.getByText(/Your browser could not save these choices/).waitFor();
      assert.equal(await raw(), opened);
      const name = firstCase.names[0].name;
      await button(name).click();
      await button('Lock in ' + name).click();
      await button('Open the next case').waitFor();
      const accepted = await raw();
      assert.notEqual(accepted, opened, 'A recovered write must save the scouting clue and accepted pick.');
      const selected = JSON.parse(accepted).cases[0];
      assert.equal(selected.pick, 0);
      assert.equal(selected.bought.length, 1);
      assert.deepEqual(selected.names, firstCase.names);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button('Resume Scout’s Shortlist').click();
      await button('Open the next case').waitFor();
      assert.equal(await raw(), accepted);
      assert.deepEqual(errors, []);
      console.log(sport + ' ' + width + 'px recovered the clue and pick in one accepted write and kept the original pool on reload.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
