// Use a disposable saved negotiation. Change only the cash available to
// separate an exact match from a shortfall by one penny or by £20,000.
// Two additional runs begin one step earlier so the player can set two due dates.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import { startCareer, buildMarket, startNegotiation, makeOffer, SAVE_KEY } from './src/lib/clubManager';
    import { keyedRng } from './src/lib/keyedRng';
    const original = Math.random;
    Math.random = keyedRng('cash-terms-94');
    const career = startCareer('Brentford', 'now', undefined, undefined, undefined, undefined, {
      marketFit: true, exactSaleBalance: 1, exactTransferCosts: 1,
    });
    const player = buildMarket(career).find(p => p.name === 'Castello Lukeba');
    Math.random = () => 0.61;
    export const negotiating = startNegotiation(career, player);
    export const save = makeOffer(negotiating, 45.2);
    export const key = SAVE_KEY;
    Math.random = original;
  ` },
  bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'error',
});
const { save, key, negotiating } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
assert.equal(save.negotiation.agreedFee, 45.2);
assert.equal(save.negotiation.terms.want.bonus, 11.2);
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch();
try {
  const cash = [
    [320, 568, 56.39999999, '£0.01'], [320, 568, 56.38, '£20,000'],
    [320, 568, 56.4], [1408, 791, 56.4], [1408, 791, 56.42],
  ];
  const split = [[320, 568, 56.42, undefined, 3], [1408, 791, 56.42, undefined, 1.5]];
  for (const [width, height, budget, gap, later] of [...cash, ...split]) {
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch,
      deviceScaleFactor: touch ? 1 : 2, reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await context.newPage();
    const errors = [];
    const image = async label => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, (later ? 'split-' : 'terms-') + width + '-' + budget + '-' + label + '.png') });
    };
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career' }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    try {
      page.on('pageerror', err => errors.push(err.message));
      await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
        ? r.continue() : r.abort());
      await context.addInitScript(({ key, raw }) => {
        if (localStorage.getItem(key) !== null) return;
        localStorage.setItem('cookie-consent', 'essential');
        localStorage.setItem(key, raw);
      }, { key, raw: JSON.stringify({ ...(later ? negotiating : save), budget }) });
      await resume();
      const before = await read();
      assert.equal(before.budget, budget);
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      const currency = n => '£' + (n * 1e6).toLocaleString('en-GB');
      const market = () => press(page.getByRole('tab', { name: 'Market', exact: true }));
      if (later) {
        const group = page.getByRole('group', { name: 'Transfer add-ons' });
        await press(group.getByRole('button', { name: '£5m', exact: true }));
        const timing = page.getByLabel('When the add-on is paid');
        await timing.selectOption('split');
        const split = page.getByLabel('Payment split');
        assert.equal(await split.inputValue(), '2.5');
        await split.selectOption(String(later));
        const cash = page.getByLabel('Your bid in millions');
        await cash.fill('45.2');
        await split.evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}));
        for (const select of [timing, split]) {
          assert.ok(await select.evaluate(el => el.offsetWidth >= 44 && el.offsetHeight >= 44));
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await image('dates');
        await press(page.locator('summary').filter({ hasText: 'Compare cash and instalments' }));
        const forecast = page.getByRole('region', { name: 'Compare cash and instalments' });
        const row = name => forecast.getByRole('row').filter({ hasText: name });
        for (const [label, n] of [['Fee at signing', 45.2], ['Fee next summer', 5 - later], ['Due in season 3', later]]) {
          const value = row(label).getByRole('cell').last();
          await value.waitFor();
          assert.equal(await value.innerText(), currency(n));
        }
        await row('Due in season 3').evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await image('comparison');
        await press(forecast.locator('summary').filter({ hasText: 'Who gets paid next summer?' }));
        const payments = forecast.getByRole('region', { name: 'Projected transfer payments' });
        assert.equal(await payments.locator('li').count(), 1);
        assert.match(await payments.innerText(), /This offer/);
        assert.equal(await payments.locator('dd').first().innerText(), 'No bill');
        assert.equal(await payments.locator('dd').last().innerText(), currency(5 - later) + ' paid\nPaid in full');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        await image('breakdown');
        await press(page.getByRole('button', {name: 'Offer it', exact: true}));
        await page.getByLabel('Signing bonus in millions').waitFor();
        const held = await read();
        assert.equal(held.budget, budget);
        assert.equal(held.transferInstalments, undefined);
        assert.deepEqual(held.negotiation.agreedExtras, {addOn: 5, guaranteedNextSummer: true, secondSummer: later});
        await resume();
        await market();
        const promise = page.getByText('Another £' + later + 'm is due at the start of season 3.', {exact: false});
        await promise.waitFor();
        assert.match(await promise.innerText(), /Guaranteed transfer fee totals £50.2m/);
      }
      const submit = page.getByRole('button', { name: 'Put it to him', exact: true });
      const bonus = page.getByLabel('Signing bonus in millions', { exact: true });
      await submit.waitFor();
      assert.equal(await bonus.inputValue(), '11.2');
      assert.equal(await bonus.getAttribute('step'), '0.1');
      for (const control of [submit, bonus, page.getByLabel('Weekly wage in thousands')]) {
        assert.ok(await control.evaluate(el => el.clientHeight + 2 >= 44 && el.clientWidth >= 44));
      }
      await submit.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      assert.equal(await submit.isDisabled(), Boolean(gap));
      await image('offer');
      if (gap) {
        const note = page.getByText(gap + ' short for the fee and bonus.', { exact: false });
        assert.ok(await note.isVisible());
        assert.equal((await read()).budget, before.budget);
        await bonus.fill('11.1');
        assert.equal(await note.count(), 0);
        assert.ok(await submit.isEnabled());
        await press(page.getByRole('button', { name: 'Give him what he wants', exact: true }));
        assert.ok(await submit.isDisabled());
        await resume();
        const saved = await read();
        assert.equal(saved.budget, before.budget);
        assert.equal(saved.negotiation.status, 'open');
        assert.deepEqual(saved.seasonSignings, before.seasonSignings);
      } else {
        await press(submit);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).seasonSignings.some(s => s.name === 'Castello Lukeba'), key);
        const after = await read();
        assert.equal(after.budget, budget === 56.4 ? 0 : 0.02);
        assert.equal(after.seasonSignings.length, before.seasonSignings.length + 1);
        const { name, fee, bonus } = after.seasonSignings.at(-1);
        assert.deepEqual([name, fee, bonus], ['Castello Lukeba', 45.2, 11.2]);
        await resume();
        const saved = await read();
        assert.equal(saved.budget, after.budget);
        assert.deepEqual(saved.seasonSignings, after.seasonSignings);
        assert.equal(saved.squad.filter(p => p.name === name).length, 1);
        if (later) {
          assert.deepEqual(saved.transferInstalments, after.transferInstalments);
          assert.deepEqual(saved.transferInstalments.map(r => [r.part, r.due.season, r.amount, r.paid]), [[1, 2, 5 - later, 0], [2, 3, later, 0]]);
          await press(page.locator('[data-cm-hub-tiles] button').filter({hasText: 'Finances'}));
          await press(page.locator('summary').filter({hasText: 'Transfer instalments'}));
          const desk = page.getByRole('region', {name: 'Transfer instalments'});
          for (const [season, amount] of [[2, 5 - later], [3, later]]) {
            const part = desk.getByRole('button', {name: 'Season ' + season + ' · ' + currency(amount) + ' · Scheduled', exact: true});
            await press(part);
            assert.equal(await part.getAttribute('aria-pressed'), 'true');
            assert.ok((await desk.innerText()).includes(currency(amount) + ' at the start of season ' + season));
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          }
          await image('ledger');
          assert.deepEqual((await read()).transferInstalments, saved.transferInstalments);
          console.log(width, 'held, signed and reopened two dates', 5 - later, later);
        }
      }
      assert.deepEqual(errors, []);
      console.log(width, 'signed or refused once and reopened', budget, (await read()).budget);
    } catch (err) {
      await image('error');
      console.log((await page.locator('body').innerText()).slice(0, 1980), errors);
      throw err;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
