// Set CM_PROMOTION_FIXTURES when running --promoted-board and pass the same
// folder to clubManagerLoanJobs.mjs --promoted-loan [--webkit].
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

export async function checkPromotedLoan(cm) {
  const raw = readFileSync(join(process.env.CM_PROMOTION_FIXTURES, 'cardiff.json'), 'utf8');
  const state = cm.loadCareer(raw);
  assert.equal(state.clubName, 'Cardiff City');
  assert.equal(cm.careerLeagueOf(state).id, 'premier2005');
  assert.equal(state.budget, 29.93);
  assert.equal(cm.wageCapOf(state) - cm.wageBill(state), 10);
  const name = 'Jermain Defoe';
  const player = cm.marketForScreen(state).find(p => p.name === name && p.club === 'Tottenham');
  const share = cm.loanWageQuotes(state, player).at(-1);
  assert.equal(share.wage - share.parentWage, 9);
  assert.equal(share.wage, 18);
  const expected = cm.loanIn(state, player, true, share.quote);
  assert.ok(expected);
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[320, 568], [1408, 791]]) {
      const touch = width === 320;
      const ctx = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch,
        reducedMotion: 'reduce', serviceWorkers: 'block', storageState: { cookies: [], origins: [
          { origin, localStorage: [{ name: cm.SAVE_KEY, value: raw }, { name: 'cookie-consent', value: 'essential' }] },
        ] } });
      try {
        await ctx.routeWebSocket('**/*', socket => socket.close());
        await ctx.route('**/*', route => route.request().method() === 'GET' && new URL(route.request().url()).origin === origin
          ? route.continue() : route.abort());
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(String(error)));
        const press = button => touch ? button.tap() : button.press('Enter');
        const read = async () => cm.loadCareer(await page.evaluate(k => localStorage.getItem(k), cm.SAVE_KEY));
        const resume = async () => {
          await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await page.getByRole('button', { name: 'Loans only', exact: true }).waitFor();
        };
        await resume();
        const before = await read();
        await page.getByLabel('Search player or club', { exact: true }).fill(name);
        const row = page.locator('[data-market-result]').filter({ hasText: name });
        await row.waitFor();
        assert.match(await row.locator('[data-loan-wage]').innerText(), /£8k over the weekly cap/);
        await press(page.getByRole('button', { name: 'Loans only', exact: true }));
        const hint = row.locator('[data-loan-advice]');
        const shareSelect = row.getByLabel('Your weekly share for ' + name);
        const confirm = row.getByRole('button', { name: /^Loan / });
        assert.equal(await shareSelect.inputValue(), '');
        assert.match(await hint.innerText(), /Choose £9k a week/);
        assert.ok((await hint.innerText()).includes(cm.money(share.fee)));
        const inspect = async label => {
          await hint.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          assert.ok(await hint.evaluate(el => {
            const r = el.getBoundingClientRect();
            return r.y >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth &&
              el.scrollWidth <= el.clientWidth + 1 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
          }));
          if (process.env.SHOTS && touch) await page.screenshot({ path: join(process.env.SHOTS, label + '-320.png') });
        };
        await inspect('split');
        const filter = page.getByLabel(/Maximum loan fee/);
        await filter.fill(String(cm.loanFeeOf(player)));
        assert.match(await hint.innerText(), /move £520,000 to wages/);
        await inspect('room');
        await filter.fill('');
        await shareSelect.selectOption(share.quote);
        assert.equal(await hint.count(), 0);
        assert.equal(await row.locator('[data-loan-cap]').innerText(), '£1k a week left under the cap.');
        assert.deepEqual(await read(), before);
        assert.ok(await confirm.isEnabled());
        await press(confirm);
        await page.waitForFunction(([key, cash]) => JSON.parse(localStorage.getItem(key)).budget === cash,
          [cm.SAVE_KEY, expected.budget]);
        await resume();
        const next = await read();
        assert.equal(next.budget, expected.budget);
        assert.equal(next.squad.filter(p => p.name === name && p.loanFrom === 'Tottenham').length, 1);
        assert.equal(cm.wageCapOf(next) - cm.wageBill(next), 1);
        assert.deepEqual(next.loanExtensions, expected.loanExtensions);
        assert.deepEqual(errors, []);
        console.log(engine.name(), width, 'Cardiff', name, share.fee, 'balance', next.budget, 'weekly', cm.wageBill(next), 'of', cm.wageCapOf(next));
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
}
