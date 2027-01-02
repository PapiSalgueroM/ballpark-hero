import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, webkit } from '../lib/playwrightLoader.mjs';

// Run through clubManagerFreeAgentInterest.mjs --browser with the earned title save.
export async function checkFreeAgentDesk({ key, save, free, quote, eligible, runnerUp, capExample, released }) {
  const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
  const engine = process.argv.includes('--webkit') ? webkit : chromium;
  const browser = await engine.launch(engine === webkit && process.env.WEBKIT_PATH
    ? { executablePath: process.env.WEBKIT_PATH } : {});
  try {
    for (const [width, height] of [[1300, 609], [320, 568]]) {
      const touch = width === 320;
      // Isolate each save. Switching to a blank document during a lazy
      // import can trigger a recovery reload and cancel WebKit's navigation.
      // Within each case, reload the same tab without reseeding its storage.
      const runCase = async (initial, check) => {
        const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block',
          hasTouch: touch, isMobile: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
        await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
          ? r.continue() : r.abort());
        await context.addInitScript(({ key, save, origin }) => {
          if (window !== window.top || location.origin !== origin || sessionStorage.getItem('seeded')) return;
          sessionStorage.setItem('seeded', 'yes');
          localStorage.setItem('cookie-consent', 'essential');
          localStorage.setItem(key, save);
        }, { key, save: initial, origin });
        const page = await context.newPage();
        page.setDefaultTimeout(45000);
        const errors = [];
        page.on('pageerror', err => errors.push(String(err)));
        const press = el => touch ? el.tap() : el.click();
        const resume = async () => {
          if (page.url() === 'about:blank') await page.goto(origin + '/club-manager');
          else await page.reload();
          await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
          await page.getByTestId('cm-show-slots').waitFor();
          await page.getByRole('tab', { name: 'Market', exact: true }).waitFor();
        };
        const desk = page.getByRole('region', { name: 'Free agents' });
        const snap = async name => {
          if (process.env.SHOTS) await page.screenshot({
            path: join(process.env.SHOTS, 'interest-' + name + '-' + engine.name() + '-' + width + '.png'),
          });
        };
        try {
          const length = desk.getByLabel('Contract length for ' + free.name);
          const sign = desk.getByRole('button', { name: /^Sign ·/ });
          await resume();
          await check({ page, press, resume, desk, length, sign, snap });
          assert.deepEqual(errors, []);
        } catch (err) {
          await snap('error');
          console.log((await page.locator('body').innerText()).slice(0, 500), errors.slice(0, 2));
          throw err;
        } finally { await context.close(); }
      };
      await runCase(save, async ({ page, press, resume, desk, length, sign, snap }) => {
        await press(page.getByRole('tab', { name: 'Market', exact: true }));
        await press(page.getByRole('button', { name: /^Free agents [(]/ }));
        await desk.getByText(/As league champs/).waitFor();
        const filter = desk.getByRole('button', { name: 'Can sign now (' + eligible + ')', exact: true });
        await press(filter);
        await desk.getByRole('button', { name: /^Show all/ }).waitFor();
        assert.equal(await desk.locator('[data-sign-index]').count(), eligible);
        assert.equal(await desk.locator('[data-sign-index]:disabled').count(), 0);
        await desk.getByRole('searchbox').fill(free.name);
        await length.selectOption('4');
        assert.equal(await length.inputValue(), '4');
        assert.ok(await length.evaluate(el => getComputedStyle(el).appearance === 'none' && el.clientHeight >= 42));
        assert.match(await sign.innerText(), /4y/);
        await sign.evaluate(el => el.scrollIntoView({ block: 'center' }));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await snap('offer');
        await press(sign);
        await page.waitForFunction(({ key, name }) => JSON.parse(localStorage.getItem(key)).squad.some(p => p.name === name),
          { key, name: free.name });
        await resume();
        const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        const signed = after.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
        assert.equal(signed.length, 1);
        assert.equal(signed[0].contractYears, 4);
        assert.equal(signed[0].wage, quote.wage);
        assert.equal(after.budget, Math.round((JSON.parse(save).budget - quote.fee) * 100) / 100);
        assert.ok(!after.freeAgents.some(p => p.name === free.name));
        console.log(engine.name(), width, height, free.name, quote, 'single registration after reload');
      });
      // A manager can change the plan without signing or paying today.
      // Preserve the separate immediate signing and refusal cases.
      if (capExample) await runCase(save, async ({ page, press, resume, desk, length, snap }) => {
        const open = async () => {
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await press(page.getByRole('button', { name: /^Free agents [(]/ }));
        };
        const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        await open();
        await desk.getByRole('searchbox').fill(free.name);
        await length.selectOption('4');
        await press(desk.getByRole('button', { name: 'Offer next summer' }));
        const limit = desk.getByLabel('Spending limit');
        assert.equal(await limit.inputValue(), '0');
        if (touch) await limit.selectOption('25');
        // WebKit can paint a white native control under the light label.
        assert.ok(await limit.evaluate(el => {
          const style = getComputedStyle(el);
          return style.appearance === 'none' && style.color !== style.backgroundColor
            && el.clientHeight >= 42 && el.scrollWidth <= el.clientWidth + 1;
        }));
        const send = desk.getByRole('button', { name: 'Send summer offer' });
        await send.evaluate(el => el.scrollIntoView({ block: 'center' }));
        assert.equal((await read()).summerOffer, undefined);
        assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await snap('summer-terms');
        await press(send);
        const cancel = desk.getByRole('button', { name: 'Withdraw offer' });
        await cancel.waitFor();
        assert.ok(await cancel.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight + 1));
        await snap('summer-sent');
        await resume();
        await open();
        await cancel.waitFor();
        const saved = await read();
        assert.equal(saved.summerOffer.name, free.name);
        assert.equal(saved.summerOffer.years, 4);
        assert.equal(saved.summerOffer.wage, quote.wage);
        assert.equal(saved.summerOffer.fee, quote.fee);
        assert.equal(saved.summerOffer.extra, touch ? 25 : undefined);
        assert.equal(saved.budget, JSON.parse(save).budget);
        assert.ok(!saved.squad.some(p => p.name === free.name));
        const forecast = desk.locator('details').filter({ hasText: 'Summer budget forecast' });
        await press(forecast.locator('summary'));
        const receipt = forecast.locator('[data-cm-forecast-offer]');
        await receipt.waitFor();
        assert.ok((await receipt.innerText()).includes(free.name));
        const rows = forecast.locator('[data-offer-budget]');
        assert.equal(await rows.count(), touch ? 2 : 1);
        const amount = text => Number(text.replace(/[^0-9]/g, '')) * (text.includes('short') ? -1 : 1);
        const numbers = async cells => (await cells.allTextContents()).map(amount);
        const left = forecast.getByRole('row', { name: /^Opening budget/ }).locator('td');
        const checkBalances = async () => {
          const opening = await numbers(left);
          assert.equal(opening.length, 2);
          const expected = Math.round(quote.fee * 1_000_000);
          assert.deepEqual(await numbers(rows.first().locator('td')), opening.map(n => n - expected));
          if (touch) assert.deepEqual(await numbers(rows.last().locator('td')), opening.map(n => n - Math.floor(expected * 1.25)));
        };
        await checkBalances();
        await forecast.getByLabel('First league finish').selectOption('1');
        await checkBalances();
        assert.equal(await read().then(value => value.budget), saved.budget);
        assert.ok(await forecast.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await receipt.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await snap('summer-budget');
        await press(cancel);
        await receipt.waitFor({ state: 'detached' });
        await cancel.waitFor({ state: 'detached' });
        await resume();
        assert.equal((await read()).summerOffer, undefined);
        console.log(engine.name(), width, height, free.name, 'summer offer, reload, withdrawal and reload');
      });
      if (released) {
        const { agent, roles, terms } = released;
        await runCase(released.save, async ({ page, press, resume, desk, sign, snap }) => {
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await press(page.getByRole('button', { name: /^Free agents [(]/ }));
          await desk.getByRole('searchbox').fill(agent.name);
          await sign.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await desk.getByText('Also plays ' + roles.join(', '), { exact: true }).waitFor();
          assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await snap('released');
          await press(sign);
          await page.waitForFunction(({ key, name }) => JSON.parse(localStorage.getItem(key)).squad.some(p => p.name === name),
            { key, name: agent.name });
          await resume();
          const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          const arrivals = after.squad.filter(p => p.name === agent.name);
          assert.equal(arrivals.length, 1);
          assert.equal(arrivals[0].worldRosterKey, agent.worldRosterKey);
          assert.equal(arrivals[0].position, agent.position);
          assert.deepEqual(arrivals[0].verifiedPositions, roles);
          assert.equal(arrivals[0].contractYears, terms.years);
          assert.equal(arrivals[0].wage, terms.wage);
          assert.equal(after.budget, Math.round((JSON.parse(released.save).budget - terms.fee) * 100) / 100);
          assert.ok(!after.freeAgents.some(p => p.name === agent.name));
          console.log(engine.name(), width, height, agent.name, roles.join('/'), 'one paid registration after reload');
        });
      }
      // Leading after one match does not earn last year's title.
      await runCase(runnerUp.save, async ({ page, press, desk, snap }) => {
        await press(page.getByRole('tab', { name: 'Market', exact: true }));
        await press(page.getByRole('button', { name: /^Free agents [(]/ }));
        const willing = desk.getByRole('button', { name: 'Can sign now (' + runnerUp.eligible + ')', exact: true });
        await willing.waitFor();
        assert.ok(await desk.locator('[data-sign-index]:disabled').count() > 0);
        await press(willing);
        await desk.getByRole('button', { name: /^Show all/ }).waitFor();
        assert.equal(await desk.locator('[data-sign-index]').count(), runnerUp.eligible);
        await desk.getByRole('searchbox').fill(runnerUp.name);
        await desk.getByText(/Show all to see/).waitFor();
        await press(desk.getByRole('button', { name: 'Show all (1)', exact: true }));
        assert.ok(await desk.getByText('1 player declined in this search.', { exact: true }).isVisible());
        const reason = desk.getByText(runnerUp.reason, { exact: true });
        await reason.waitFor();
        assert.ok(await desk.locator('[data-sign-index]').isDisabled());
        await reason.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await snap('refusal');
      });
      const limited = { ...JSON.parse(save), budget: quote.fee };
      await runCase(JSON.stringify(limited), async ({ page, press, resume, desk, length, sign, snap }) => {
        await press(page.getByRole('tab', { name: 'Market', exact: true }));
        await press(page.getByRole('button', { name: /^Free agents [(]/ }));
        await desk.getByRole('searchbox').fill(free.name);
        await press(desk.getByRole('button', { name: 'Can sign now (1)', exact: true }));
        const beforeEdit = await page.evaluate(k => localStorage.getItem(k), key);
        await length.selectOption('10');
        await desk.getByText(/4-year deal fits your budget/).waitFor();
        assert.equal(await length.inputValue(), '10');
        assert.ok(await desk.locator('[data-sign-index]').isDisabled());
        assert.equal(await page.evaluate(k => localStorage.getItem(k), key), beforeEdit);
        assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
        await length.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await snap('shorter');
        await length.selectOption('4');
        await press(sign);
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).budget === 0, key);
        await resume();
        const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
        const kept = saved.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
        assert.equal(kept.length, 1);
        assert.equal(kept[0].contractYears, 4);
        assert.equal(kept[0].wage, quote.wage);
        assert.equal(saved.budget, 0);
        assert.ok(!saved.freeAgents.some(p => p.name === free.name));
        console.log(engine.name(), width, height, free.name, 'kept selector and signed at budget boundary');
      });
      if (capExample) {
        await runCase(capExample.save, async ({ page, press, resume, desk, length, snap }) => {
          // Separate wage ceiling boundary. Opening the suggestion must
          // leave both balances alone until the manager confirms.
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await press(page.getByRole('button', { name: /^Free agents [(]/ }));
          await desk.getByRole('searchbox').fill(free.name);
          const advice = desk.getByText(/11k more a week.*2 steps cost .1,040,000/);
          await advice.waitFor();
          const beforeFilter = await page.evaluate(k => localStorage.getItem(k), key);
          await press(desk.getByRole('button', { name: 'Over wage cap (1)' }));
          await desk.getByText(/These players are open to talks/).waitFor();
          assert.equal(await desk.locator('[data-sign-index]').count(), 1);
          assert.equal(await page.evaluate(k => localStorage.getItem(k), key), beforeFilter);
          await desk.getByRole('group', { name: 'Free agent filters' }).evaluate(el => el.scrollIntoView({ block: 'center' }));
          await snap('filter');
          await press(desk.getByRole('button', { name: 'Show all (1)' }));
          assert.equal(await page.evaluate(k => localStorage.getItem(k), key), beforeFilter);
          assert.ok(await desk.getByRole('button', { name: 'Over the cap' }).isDisabled());
          assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await advice.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await snap('wages');
          const originalSave = await page.evaluate(k => localStorage.getItem(k), key);
          assert.equal(await length.inputValue(), String(capExample.terms.years));
          await length.selectOption('10');
          const best = quote.fee <= capExample.terms.fee ? 4 : 3;
          const costs = desk.getByText(new RegExp('also short .* on the bonus.*At ' + best + ' years, you could pay for both'));
          await costs.waitFor();
          assert.ok(await desk.getByRole('button', { name: 'Over the cap' }).isDisabled());
          assert.ok(await desk.getByRole('button', { name: 'Can sign now (0)' }).isVisible());
          assert.equal(await desk.getByText(/Adjust wage budget/).count(), 0);
          assert.ok(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await costs.evaluate(el => el.scrollIntoView({ block: 'center' }));
          await snap('combined');
          await length.selectOption(String(capExample.terms.years));
          await advice.waitFor();
          assert.equal(await page.evaluate(k => localStorage.getItem(k), key), originalSave);
          console.log(engine.name(), width, height, 'checked both costs at 10 years, then restored the original terms');
          await press(page.getByRole('tab', { name: 'Home', exact: true }));
          await press(page.locator('[data-cm-hub-tiles]').getByText('Finances', { exact: true }));
          await press(page.getByRole('button', { name: 'Adjust wage budget', exact: true }));
          const adjust = page.locator('#wage-room-quote');
          await adjust.getByRole('spinbutton').fill('2');
          await adjust.getByText(/Move .1,040,000/).waitFor();
          const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          assert.equal(before.budget, JSON.parse(capExample.save).budget);
          assert.equal(before.purchasedWageRoom ?? 0, 0);
          await press(adjust.getByRole('button', { name: 'Confirm wage adjustment' }));
          await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).purchasedWageRoom === 20, key);
          await resume();
          await press(page.getByRole('tab', { name: 'Market', exact: true }));
          await press(page.getByRole('button', { name: /^Free agents [(]/ }));
          await desk.getByRole('searchbox').fill(free.name);
          await press(desk.getByRole('button', { name: /^Sign ·/ }));
          await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).budget === 0, key);
          await resume();
          const result = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
          assert.equal(result.purchasedWageRoom, 20);
          assert.equal(result.budget, 0);
          const registrations = result.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
          assert.equal(registrations.length, 1);
          assert.equal(registrations[0].contractYears, capExample.terms.years);
          assert.equal(registrations[0].wage, capExample.terms.wage);
          console.log(engine.name(), width, height, 'confirmed two wage steps and signed once after reload');
        });
      }
    }
  } finally { await browser.close(); }
}
