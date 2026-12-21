// PORT points at the local production build. Only the opening season review
// is seeded. Actions, results, the summer payment and reloads use the UI.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';
import { tourEngine } from './clubManagerSummerCupAudit.mjs';

const { review, key, firstWon, play, summerCupResult } = await tourEngine();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const end = review('OB');
function fixture(id, winFirst) {
  for (let worldSeed = 1; worldSeed <= 100; worldSeed++) {
    const career = { ...end, worldSeed };
    const first = play(career, id, 'semi', 'defensive');
    const cup = first.offseasonFriendlies.cup;
    if (firstWon(cup.semi.mine) !== winFirst || !cup.semi.mine.penalties) continue;
    const complete = play(first, id, 'decider', 'attacking').offseasonFriendlies.cup;
    return { save: JSON.stringify(career), cup, complete };
  }
  throw Error('No semifinal shootout for fixture');
}

const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [320, 360, 1366]) {
    const touch = width < 600, id = width === 360 ? 'summit' : 'harbour';
    const { save, cup, complete } = fixture(id, width !== 320);
    const result = summerCupResult(end.clubName, complete);
    const context = await browser.newContext({ viewport: { width, height: 840 }, hasTouch: touch,
      serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save, origin }) => {
      if (window !== window.top || location.origin !== origin || localStorage.getItem('cup-fixture')) return;
      localStorage.setItem('cookie-consent', 'essential');
      localStorage.setItem(key, save);
      localStorage.setItem('cup-fixture', '1');
    }, { key, save, origin });
    const page = await context.newPage();
    page.setDefaultTimeout(75000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const press = async el => {
      await el.waitFor();
      await el.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await el.tap(); else await el.press('Enter');
    };
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    };
    const panel = page.locator('[data-cm-preseason-cup]');
    const open = () => press(panel.locator('summary'));
    const select = panel.getByLabel('Tournament tactics');
    const inspect = async phase => {
      await panel.evaluate(node => node.scrollIntoView({ block: 'start', behavior: 'instant' }));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1 &&
        [...el.querySelectorAll('button, select, fieldset label')].every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44)));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'tour-' + phase + '-' + width + '.png') });
    };
    try {
      await resume();
      await open();
      await select.waitFor();
      if (id === 'summit') await press(panel.getByText('Summit Trophy', { exact: true }));
      await select.selectOption('defensive');
      await inspect('invitation');
      const semi = panel.getByRole('button', { name: 'Play semifinal against ' + cup.opponents[0], exact: true });
      const original = await read();
      if (width === 360) {
        await page.evaluate(key => {
          const write = Storage.prototype.setItem;
          window.restoreSave = () => { Storage.prototype.setItem = write; };
          Storage.prototype.setItem = function(k, value) {
            if (k === key) throw new DOMException('Storage full', 'QuotaExceededError');
            return write.call(this, k, value);
          };
        }, key);
        await press(semi);
        await panel.getByText('Could not save this round. Try again.').waitFor();
        assert.deepEqual(await read(), original);
        await page.evaluate(() => window.restoreSave());
      }
      await press(semi);
      await panel.getByText(/Semifinals complete/).waitFor();
      const first = await read();
      assert.deepEqual(first.offseasonFriendlies.cup, cup);
      assert.equal(first.budget, original.budget);
      assert.deepEqual(first.trophies, original.trophies);
      await resume();
      await open();
      await panel.getByText(/Semifinals complete/).waitFor();
      assert.ok((await panel.innerText()).includes('Penalties · ' + cup.semi.mine.penalties.join('–')));
      await select.selectOption('attacking');
      await inspect('decider');
      await press(panel.getByRole('button', { name: width === 320 ? /^Play third-place match/ : /^Play final/ }));
      await panel.getByText(/Full time/).waitFor();
      assert.deepEqual((await read()).offseasonFriendlies.cup, complete);
      assert.equal(await panel.getByRole('button').count(), 0);
      await inspect('result');
      await press(page.locator('summary').filter({ hasText: 'Summer budget forecast' }).first());
      const prize = page.getByRole('row', { name: /Preseason prize/ });
      await prize.waitFor();
      const digits = text => Number(text.replace(/[^0-9]/g, ''));
      for (const value of await prize.getByRole('cell').allInnerTexts()) assert.equal(digits(value), Math.round(result.prize * 1e6));
      await press(page.getByRole('button', { name: /Continue to Season 2/ }).first());
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).season === 2, key);
      const next = await read();
      assert.equal(next.summerBudget.preseasonPrize, result.prize);
      assert.equal(next.budget, next.summerBudget.opening);
      assert.deepEqual(next.resultLog, []);
      assert.ok(next.table.every(row => !row.w && !row.l && !row.d));
      const line = page.locator('[data-cm-summer-budget] dt').filter({ hasText: 'Preseason prize' });
      await line.waitFor();
      assert.equal(digits(await line.locator('..').locator('dd').innerText()), Math.round(result.prize * 1e6));
      await resume();
      await open();
      await panel.getByText(/paid into the summer budget/).waitFor();
      assert.ok((await panel.innerText()).includes(result.winner + ' win the '));
      assert.equal((await read()).budget, next.budget);
      assert.deepEqual((await read()).offseasonFriendlies.cup, complete);
      assert.deepEqual(errors, []);
      console.log(width, id, 'semifinal pens', cup.semi.mine.penalties.join('-'), result, 'forecast, statement and reload agree');
    } catch (error) {
      console.error(width, errors, (await page.locator('body').innerText()).slice(-1400));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'tour-error-' + width + '.png') });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
