// Isolated production preview. Start and reopen a real save with no network posts.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'dukb-club-manager-save';
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(site => {
      if (window === window.top && location.origin === site) localStorage.setItem('cookie-consent', 'essential');
    }, origin);
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = el => touch ? el.tap() : el.click();
    const button = name => page.getByRole('button', { name }).first();
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'eras-' + name + '-' + width + '.png') });
    };
    const layout = async name => {
      await shot(name);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, name);
    };
    const check = async () => {
      const data = JSON.parse(await read());
      assert.equal(data.eraId, 'era2015');
      assert.equal(data.clubName, 'Arsenal');
      assert.equal(data.leagueClubs.length, 18);
      assert.equal(data.calendar.filter(row => row.type === 'league').length, 34);
      assert.ok(data.leagueClubs.includes('Borussia Dortmund'));
      assert.ok(!data.leagueClubs.includes('Bayern Munich'));
      assert.deepEqual(data.leagueClubs.slice().sort(), data.leagueOverrides.bundesliga2015.slice().sort());
      assert.equal(data.world.premier2015.table.length, 20);
      assert.ok(data.world.premier2015.table.some(row => row.club === 'Bayern Munich'));
      assert.ok(!data.world.premier2015.table.some(row => row.club === 'Arsenal'));
      return data.squad.map(p => p.name);
    };
    try {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(button(/2015/));
      const tile = page.getByTestId('cm-world-editor-tile');
      await press(tile);
      await page.getByLabel('Move Arsenal', { exact: true }).waitFor();
      await layout('open');
      const heading = page.locator('[data-cm-surface] h1').first();
      assert.ok((await heading.locator('..').innerText()).includes('5 leagues · 98 clubs'));
      assert.ok(await heading.evaluate(el => {
        const text = document.createRange();
        text.selectNodeContents(el);
        const rect = text.getBoundingClientRect();
        const title = el.getBoundingClientRect();
        return rect.right <= title.right + 1 && rect.left >= title.left - 1;
      }), 'title should fit between the help button gutters');
      await press(button(/^Move Arsenal$/));
      await page.getByLabel('League to swap into').selectOption('bundesliga2015');
      await press(button(/^Swap Arsenal with Bayern Munich$/));
      await press(button('See list'));
      const moves = page.getByTestId('cm-world-moves');
      assert.equal(await moves.locator('li').count(), 2);
      assert.ok((await moves.innerText()).includes('Bayern Munich'));
      await layout('swapped');
      await press(button('Play this world'));
      assert.ok((await tile.innerText()).includes('2 clubs moved'));
      await press(button(/Starting .*2015/));
      await press(button(/2010/));
      assert.ok(!(await tile.innerText()).includes('2 clubs moved'));
      await press(button(/Starting .*2010/));
      await press(button(/2015/));
      assert.ok((await tile.innerText()).includes('2 clubs moved'));
      await press(button(/Germany/));
      await press(button(/Bundesliga/));
      await press(button(/Arsenal/));
      assert.equal(await page.getByRole('button', { name: /Bayern Munich/ }).count(), 0);
      await layout('job');
      assert.equal(await read(), null);
      await press(button('Compare eras'));
      const comparison = page.getByRole('dialog');
      await comparison.getByText('Pick the season from the start screen to keep your league edits.').waitFor();
      assert.equal(await comparison.getByRole('button', { name: /Select .* instead/ }).count(), 0);
      assert.equal(await comparison.getByText('Premier League', { exact: true }).count(), 2);
      assert.equal(await read(), null);
      await page.keyboard.press('Escape');
      await comparison.waitFor({ state: 'hidden' });
      await press(button('Take the job'));
      await press(button('Skip: just manage'));
      await page.getByTestId('cm-show-slots').waitFor();
      await page.waitForFunction(k => !!localStorage.getItem(k), key);
      const squad = await check();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      assert.deepEqual(await check(), squad);
      assert.deepEqual(errors, []);
      console.log(width, '2015 swap, separate 2010 draft, Arsenal job, 34 league matches, Bayern in England, squad retained after reload');
    } catch (err) {
      await shot('error');
      console.log((await page.locator('body').innerText()).slice(0, 420));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
