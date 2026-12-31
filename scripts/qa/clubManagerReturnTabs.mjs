// Two isolated tabs and a deliberately full local slot. Neither browser
// context can send requests to the public site or reuse a player's storage.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function inspectReturnTabs(key, cases) {
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch({
    ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
  });
  console.log('Job recovery', engine.name(), browser.version());
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  try {
    for (const [width, height] of [[320, 568], [1408, 791]]) for (const summer of [false, true]) {
      const state = cases.find(x => x.returnJob === (summer ? 'review' : 'now')).closing;
      const touch = width === 320;
      const context = await browser.newContext({
        viewport: { width, height }, deviceScaleFactor: 2, timezoneId: 'America/New_York',
        hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', serviceWorkers: 'block',
      });
      const errors = [];
      const press = async button => {
        await button.waitFor();
        await button.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (touch) await button.tap(); else await button.press('Enter');
      };
      const bytes = page => page.evaluate(k => localStorage.getItem(k), key);
      const resume = async page => {
        await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career' }));
        await page.locator('[data-testid="cm-show-slots"],[data-testid="cm-show-slots-end"]').first().waitFor();
      };
      const open = async () => {
        const page = await context.newPage();
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
        await resume(page);
        if (!summer) await press(page.locator('[data-cm-hub-tiles] button').filter({ hasText: 'Manager' }));
        const job = page.getByRole('button', { name: summer ? /Start Season 3 at Freiburg/ : /Join Freiburg now/ }).first();
        await job.waitFor();
        return { page, job };
      };
      const money = s => [s.clubName, s.season, s.week, s.budget, s.appearanceFees, s.transferInstalments,
        s.history, s.transferLog, s.squad.map(p => [p.worldRosterKey, p.name, p.contractYears])];
      try {
        await context.routeWebSocket('**/*', ws => ws.close());
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ key, raw }) => {
          if (localStorage.getItem(key) !== null) return;
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem(key, raw);
        }, { key, raw: JSON.stringify(state) });
        const stale = await open();
        const old = await stale.job.elementHandle();
        const { page, job } = await open();
        const before = await bytes(page);
        assert.equal(JSON.parse(before).clubName, 'Lazio');
        // Reject the normal and compact writes of this appointment. Keep a
        // copy of the first attempted result so retry cannot silently reroll it.
        await page.evaluate(k => {
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (name, value) {
            if (this === localStorage && name === k && JSON.parse(value).clubName === 'Freiburg') {
              if (!sessionStorage.getItem('refused')) set.call(sessionStorage, 'refused', value);
              throw new DOMException('Test slot is full', 'QuotaExceededError');
            }
            return set.call(this, name, value);
          };
          window.allowSlot = () => { Storage.prototype.setItem = set; };
        }, key);
        await press(job);
        const alert = page.getByTestId('cm-save-failed');
        await alert.waitFor();
        const retry = alert.getByRole('button', { name: 'Retry saving', exact: true });
        await retry.waitFor();
        const attempted = await page.evaluate(() => JSON.parse(sessionStorage.getItem('refused')));
        assert.equal((await bytes(page)) === before, true);
        assert.deepEqual([attempted.clubName, attempted.season, attempted.budget], ['Freiburg', summer ? 3 : 2, 5]);
        assert.ok(attempted.appearanceFees[0].paid > state.appearanceFees[0].paid);
        assert.deepEqual(attempted.transferInstalments, state.transferInstalments);
        if (summer) assert.equal(attempted.appearanceFees[0].paid, 6.57);
        // No scroll helper between the failed write and the retry. Check
        // the button is still visible and on top after panel effects settle.
        await page.evaluate(() => new Promise(done =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))));
        const box = await retry.boundingBox();
        console.log('Retry saving position', width, summer, box?.y);
        assert.ok(box && box.y >= 0 && box.y + box.height <= height && box.height >= 44);
        assert.ok(await retry.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return document.activeElement === el && el.contains(document.elementFromPoint(
            rect.x + rect.width / 2, rect.y + rect.height / 2));
        }));
        if (process.env.SHOTS) {
          await page.screenshot({ path: process.env.SHOTS + '/retry-' + engine.name() + '-' + width + (summer ? '-summer' : '-now') + '.png' });
        }
        await page.evaluate(() => window.allowSlot());
        if (touch) await retry.tap();
        else await page.keyboard.press('Enter');
        await alert.waitFor({ state: 'detached' });
        const saved = await bytes(page);
        assert.deepEqual(money(JSON.parse(saved)), money(attempted));
        await stale.page.bringToFront();
        const notice = stale.page.getByTestId('save-moved-notice');
        await notice.waitFor();
        assert.ok(await old.evaluate(el => {
          el.focus();
          return el.isConnected && el.closest('[inert]') !== null && document.activeElement !== el;
        }));
        assert.equal((await bytes(stale.page)) === saved, true);
        await Promise.all([stale.page.waitForEvent('domcontentloaded'),
          press(notice.getByRole('button', { name: 'Reload', exact: true }))]);
        await resume(stale.page);
        assert.deepEqual(money(JSON.parse(await bytes(stale.page))), money(attempted));
        assert.deepEqual(errors, []);
        console.log('Recovered appointment', width, summer ? 'summer' : 'now', 'paid once after refused storage and stale tab');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
