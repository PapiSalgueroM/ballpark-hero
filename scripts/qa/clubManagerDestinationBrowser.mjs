// PORT points to the local production build. Use --webkit for Safari's engine.
import assert from 'node:assert/strict';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

const engine = process.argv.includes('--webkit') ? webkit : chromium;
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'dukb-club-manager-save';
const browser = await engine.launch({
  ...(engine === webkit && process.env.WEBKIT_PATH && { executablePath: process.env.WEBKIT_PATH }),
});
try {
  for (const [width, height] of [[320, 568], [1408, 791]]) {
    const touch = width === 320;
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: 2, hasTouch: touch, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'dukb-theme', value: touch ? 'dark' : 'light' }, { name: 'cookie-consent', value: 'essential' },
      ] }] },
    });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const button = name => page.getByRole('button', { name }).first();
    const check = async name => {
      await page.getByLabel('Search player or club', { exact: true }).fill(name);
      const row = page.locator('[data-market-result]').filter({ hasText: name });
      await row.waitFor();
      await row.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok((await row.innerText()).includes("won't sign for Braunschweig"));
      assert.ok(await row.getByRole('button', { name: 'Won’t join' }).isDisabled());
      assert.ok(await row.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      return row;
    };
    try {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      assert.equal(await read(), null);
      for (const pick of [/2005-06/, /Germany/, /2\. Bundesliga/, /^Braunschweig\b/, 'Take the job', 'Play without a name']) {
        await press(button(pick));
      }
      await page.locator('[data-cm-hub]').waitFor();
      const first = await read();
      assert.equal(first.clubName, 'Braunschweig');
      assert.equal(first.budget, 3);
      assert.equal(first.playerDestinations, 1);
      assert.ok(first.marketFit);
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await check('Jens Lehmann');
      const clause = (await check('Michael Essien')).getByRole('button', { name: /^Clause / });
      assert.ok(await clause.isDisabled());
      assert.match(await clause.getAttribute('title'), /won't sign for Braunschweig/);
      const row = await check('Cristiano Ronaldo');
      const loan = row.getByRole('button', { name: /^Loan .*No buy option/ });
      assert.ok(await loan.isEnabled());
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/market-' + engine.name() + '-' + width + '.png' });
      assert.equal((await read()).budget, first.budget);
      await press(loan);
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.squad?.some(p => p.name === 'Cristiano Ronaldo'), key);
      const bought = await read();
      const player = bought.squad.find(p => p.name === 'Cristiano Ronaldo');
      assert.ok(player.onLoan && player.loanBreakFee > 0);
      assert.equal(player.loanOptionFee, undefined);
      assert.ok(bought.budget >= 0 && bought.budget < first.budget);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.locator('[data-cm-hub]').waitFor();
      const saved = await read();
      assert.equal(saved.playerDestinations, 1);
      assert.deepEqual(saved.squad.filter(p => p.name === player.name), [player]);
      assert.equal(saved.budget, bought.budget);
      assert.deepEqual(errors, []);
      console.log('Destinations', engine.name(), width, 'two refusals and a loan reloaded', first.budget, saved.budget);
    } catch (error) {
      console.error(errors, (await page.locator('body').innerText()).slice(0, 1570));
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
