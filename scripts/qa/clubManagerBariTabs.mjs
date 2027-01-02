// TZ=UTC PORT=4173 node scripts/qa/clubManagerBariTabs.mjs [--webkit]
// This isolated loopback context holds a temporary career. No network writes.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { keyedRng } from './src/lib/keyedRng';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const { cm, ensureAllEraRosters, keyedRng } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await ensureAllEraRosters();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const engine = process.argv.includes('--webkit') ? webkit : chromium;
const mainz = process.argv.includes('--mainz');
const clubs = mainz ? [['Mainz', 320, 568], ['Getafe', 1408, 791]] : [['Bari', 320, 568], ['Chievo Verona', 1408, 791]];
const field = mainz ? 'mainzDeal' : 'bariExchange';
const callOff = mainz ? 'Call off Polanski deal' : 'Call off the swap';
const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
  ? { executablePath: process.env.WEBKIT_PATH } : {});
try {
  for (const [name, width, height] of clubs) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
      timezoneId: 'America/New_York', reducedMotion: 'reduce', serviceWorkers: 'block' });
    const errors = [];
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap();
      else await el.press('Enter');
    };
    const read = page => page.evaluate(k => localStorage.getItem(k), cm.SAVE_KEY);
    const plan = page => page.getByRole('region', { name: mainz ? 'Eugen Polanski deal' : 'January midfield loans' });
    const enter = async page => {
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career' }));
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      await press(page.getByRole('button', { name: /Contracts · Renew/ }));
      await plan(page).waitFor();
    };
    const open = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(45000);
      page.on('pageerror', err => errors.push(String(err)));
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await enter(page);
      return page;
    };
    try {
      await context.routeWebSocket('**/*', ws => ws.close());
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      const original = Math.random;
      Math.random = keyedRng('Bari tabs|' + name);
      let raw;
      try {
        const state = cm.startCareer(name, 'era2010', undefined, undefined, undefined, undefined,
          { historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, latestRosters: true });
        raw = JSON.stringify(cm.trimCareer(state));
      } finally { Math.random = original; }
      await context.addInitScript(({ key, raw }) => {
        if (window !== window.top || localStorage.getItem(key) !== null) return;
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, raw);
      }, { key: cm.SAVE_KEY, raw });
      const page = await open();
      const before = await read(page);
      assert.equal(JSON.parse(before)[field], 'scheduled');
      const cancel = plan(page).getByRole('button', { name: callOff });
      await page.evaluate(({ k, field }) => {
        const set = Storage.prototype.setItem;
        Storage.prototype.setItem = function (name, value) {
          if (this === localStorage && name === k && JSON.parse(value)[field] === 'declined') {
            throw new DOMException('Test slot is full', 'QuotaExceededError');
          }
          return set.call(this, name, value);
        };
        window.restoreSlot = () => { Storage.prototype.setItem = set; };
      }, { k: cm.SAVE_KEY, field });
      await press(cancel);
      await plan(page).getByRole('alert').waitFor();
      assert.equal(before === await read(page), true);
      assert.ok(await cancel.isVisible());
      await page.evaluate(() => window.restoreSlot());
      await press(page.getByTestId('cm-save-failed').getByRole('button', { name: 'Retry saving' }));
      // An uncommitted change is not part of Retry. Confirm it again.
      assert.equal(JSON.parse(await read(page))[field], 'scheduled');
      const stale = page;
      const old = await cancel.elementHandle();
      const writer = await open();
      const active = JSON.parse(await read(writer));
      assert.equal(active[field], 'scheduled');
      assert.equal(await writer.getByTestId('save-moved-notice').count(), 0);
      await press(plan(writer).getByRole('button', { name: callOff }));
      await plan(writer).getByText(mainz ? /The deal is off/ : /You called off/).waitFor();
      const saved = await read(writer);
      const declined = JSON.parse(saved);
      assert.equal(declined[field], 'declined');
      assert.equal(declined.budget, active.budget);
      assert.deepEqual(declined.squad, active.squad);
      await stale.bringToFront();
      const notice = stale.getByTestId('save-moved-notice');
      await notice.waitFor();
      assert.ok(await old.evaluate(el => {
        el.focus();
        return el.isConnected && el.closest('[inert]') !== null && document.activeElement !== el;
      }));
      assert.equal(saved === await read(stale), true);
      await Promise.all([stale.waitForEvent('domcontentloaded'),
        press(notice.getByRole('button', { name: 'Reload', exact: true }))]);
      await enter(stale);
      await press(plan(stale).getByRole('button', { name: mainz ? 'Restore Polanski deal' : 'Restore the swap' }));
      await plan(stale).getByText(mainz ? /On 5 November/ : /On 25 January/).waitFor();
      if (mainz) {
        assert.match(await plan(stale).innerText(), /estimate/);
        assert.ok(await stale.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (process.env.SHOTS) await stale.screenshot({
          path: process.env.SHOTS + '/deal-' + name + '-' + engine.name() + '-' + width + '.png',
        });
      }
      const restored = JSON.parse(await read(stale));
      assert.equal(restored[field], 'scheduled');
      assert.equal(restored.budget, active.budget);
      assert.deepEqual(restored.squad, active.squad);
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, name, 'quota recovery, stale tab, reload and restored deal', saved.length, 'characters');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
