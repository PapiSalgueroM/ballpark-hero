// Disposable local saves. Load real era bundles only when a comparison opens.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'dukb-club-manager-save';
const browser = await chromium.launch({ timeout: 120000 });
try {
  for (const width of [320, 1366]) for (const direct of [true, false]) {
    const name = direct ? '1860 München' : 'Hamburg';
    const label = direct ? '2015-16' : '2020-21';
    const touch = width === 320;
    const context = await browser.newContext({ viewport: { width, height: 820 }, hasTouch: touch, reducedMotion: 'reduce',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'seasonCentre:help', value: '1' },
      ] }] } });
    const loads = new Set();
    await context.route('**/*', request => {
      const url = new URL(request.request().url());
      if (url.origin !== origin || request.request().method() !== 'GET') return request.abort();
      const era = url.pathname.match(/clubManagerEra(20\d\d)-/);
      if (era) loads.add(era[1]);
      return request.continue();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(55000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const button = name => page.getByRole('button', { name }).first();
    const press = async node => {
      await node.waitFor();
      await node.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
      if (touch) await node.tap(); else await node.press('Enter');
    };
    const fit = async node => {
      assert.ok(await node.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    };
    const dialog = page.getByRole('dialog');
    const season = dialog.getByRole('combobox', { name: 'Compare with season' });
    try {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(button(label));
      await press(button(/Germany/));
      await press(button(/2\. Bundesliga/));
      await page.getByText(/Play 34 rounds/).waitFor();
      await press(button(new RegExp('^' + name + '\\b')));
      const row = page.locator('[data-cm-job-row]');
      await row.getByText(name, { exact: true }).waitFor();
      await fit(row);
      await page.getByText(new RegExp((direct ? 25 : 23) + ' players recorded in the ' + label)).waitFor();
      assert.equal(await read(), null);
      await press(button('Compare eras'));
      await season.selectOption('era2005');
      await dialog.getByRole('region', { name: '2005-06' }).waitFor();
      const current = dialog.getByRole('region', { name: label });
      await current.getByText(direct ? '3 league subs' : '5 league subs', { exact: true }).waitFor();
      const target = dialog.getByRole('region', { name: '2005-06' });
      await target.getByText('3 league subs', { exact: true }).waitFor();
      await target.getByText(direct ? '2. Bundesliga' : 'Bundesliga', { exact: true }).waitFor();
      const aligned = async () => {
        const [left, right] = await dialog.getByRole('region').evaluateAll(sections =>
          sections.map(section => [...section.querySelectorAll('p, li')].map(e => e.getBoundingClientRect().top)));
        const count = Math.min(left.length, right.length);
        assert.ok(count >= 7);
        for (let i = 0; i < count; i++) assert.ok(Math.abs(left[i] - right[i]) <= 1, 'Mismatched row ' + i);
      };
      await fit(dialog);
      await aligned();
      assert.equal(await dialog.getByText(/positions are estimates/).count(), 1);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, (direct ? 'munich' : 'hamburg') + '-' + width + '.png') });
      await press(button('See both squads'));
      await current.getByText(direct ? 'Christopher Schindler' : 'Amadou Onana', { exact: true }).waitFor();
      if (direct) {
        assert.equal(await dialog.getByRole('listitem').count(), 47);
        await target.getByText('Daniel Baier', { exact: true }).waitFor();
      }
      await fit(dialog);
      await aligned();
      await press(button(/Select 2005-06 instead/));
      await dialog.waitFor({ state: 'hidden' });
      await page.getByText('2005-06 · ' + (direct ? '6 leagues · 116 clubs' : '5 leagues · 98 clubs'), { exact: true }).waitFor();
      await row.getByText(name, { exact: true }).waitFor();
      await fit(row);
      assert.equal(await read(), null);
      await press(button('Take the job'));
      await press(button('Skip: just manage'));
      await page.getByTestId('cm-show-slots').waitFor();
      const state = JSON.parse(await read());
      assert.equal(state.clubName, name);
      assert.equal(state.eraId, 'era2005');
      assert.equal(state.historicalGermanPyramid, 1);
      assert.equal(state.historicalGermanOpening, direct ? 1 : undefined);
      assert.equal(state.calendar.filter(e => e.type === 'league').length, 34);
      if (direct) {
        assert.equal(state.leagueOverrides.zweite2005.length, 18);
        assert.equal(state.world.bundesliga2005.table.length, 18);
        assert.ok(state.squad.some(p => p.name === 'Daniel Baier'));
        assert.ok(!state.squad.some(p => p.name === 'Christopher Schindler'));
      } else {
        assert.equal(state.leagueOverrides, undefined);
        assert.ok(!state.squad.some(p => p.name === 'Amadou Onana'));
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      const saved = JSON.parse(await read());
      assert.equal(saved.eraId, state.eraId);
      assert.deepEqual(saved.leagueOverrides, state.leagueOverrides);
      assert.deepEqual(saved.squad.map(p => [p.id, p.name]), state.squad.map(p => [p.id, p.name]));
      await press(page.getByRole('tab', { name: 'Table', exact: true }));
      const card = page.getByRole('region', { name: 'German promotion race' });
      await card.getByText(/No playoff this season/).waitFor();
      await fit(card);
      assert.deepEqual(errors, []);
      console.log(name, width, label, 'to 2005, took the job, reloaded and checked promotion', saved.squad.length);
    } catch (err) {
      console.log('Comparison failed', width, [...loads], errors, (await page.locator('body').innerText()).slice(0, 890));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
