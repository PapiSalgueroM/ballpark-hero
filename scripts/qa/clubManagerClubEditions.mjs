// Disposable local saves. Load real era bundles only when a comparison opens.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from '../lib/playwrightLoader.mjs';

// Pass --original-2005 against the build before the September correction
// 20050902. Compare the names in each column, including shared players.
const original = process.argv.includes('--original-2005');
const madrid15 = [
  'Cristiano Ronaldo', 'Gareth Bale', 'James Rodríguez', 'Luka Modrić', 'Karim Benzema',
  'Toni Kroos', 'Isco', 'Sergio Ramos', 'Marcelo', 'Raphaël Varane', 'Daniel Carvajal',
  'Mateo Kovacic', 'Asier Illarramendi', 'Jesé', 'Keylor Navas', 'Pepe', 'Nacho Fernández',
  'Álvaro Arbeloa', 'Lucas Vázquez', 'Martin Ødegaard',
];
const original05 = [
  'Ronaldo', 'David Beckham', 'Sergio Ramos', 'Iker Casillas', 'Júlio Baptista', 'Raúl',
  'Robinho', 'Zinédine Zidane', 'Jonathan Woodgate', 'Roberto Carlos', 'Iván Helguera',
  'Guti', 'Míchel Salgado', 'Thomas Gravesen', 'Albert Celades', 'Carlos Diogo', 'Francisco Pavón',
  'Álvaro Mejía', 'Borja Fernández', 'César Sánchez', 'Raúl Bravo', 'Álex Pérez',
  'Álvaro Arbeloa', 'Javier Balboa', 'José Manuel Jurado', 'Jotha Pérez',
];
assert.equal(madrid15.length + original05.length, 46);
// Both sides of the free transfer and 34 Zaragoza starts are checked in
// clubManagerBackLines2005.py. The keeper belongs to Zaragoza in new saves.
const madrid05 = original ? original05 : original05.filter(name => name !== 'César Sánchez');

const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const key = 'dukb-club-manager-save';
const browser = await chromium.launch({ timeout: 120000 });
try {
  for (const width of [320, 1366]) {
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
      await press(button(/2015-16/));
      await press(button(/Spain/));
      await press(button(/La Liga/));
      await press(button(/^Real Madrid\b/));
      const row = page.locator('[data-cm-job-row]');
      await fit(row);
      await row.getByText('Real Madrid', { exact: true }).waitFor();
      assert.equal(await read(), null);
      assert.deepEqual([...loads], ['2015']);
      await press(button('Compare eras'));
      await dialog.getByText('Eden Hazard', { exact: true }).waitFor();
      await dialog.getByText('Cristiano Ronaldo', { exact: true }).waitFor();
      await dialog.getByText('5 league subs', { exact: true }).waitFor();
      await dialog.getByText('3 league subs', { exact: true }).waitFor();
      assert.deepEqual([...loads].sort(), ['2015', '2020']);
      await fit(dialog);
      await season.selectOption('era2010');
      await season.selectOption('era2005');
      await dialog.getByText('David Beckham', { exact: true }).waitFor();
      assert.equal(await dialog.getByText('Eden Hazard', { exact: true }).count(), 0);
      assert.equal(await dialog.getByText('Kaká', { exact: true }).count(), 0);
      await fit(dialog);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'comparison-' + width + '.png') });
      await press(button('See both squads'));
      if (original) {
        assert.equal(await dialog.getByRole('listitem').count(), 46);
      } else {
        assert.equal(await dialog.getByRole('listitem').count(), 45);
      }
      const lists = dialog.getByRole('list');
      assert.equal(await lists.count(), 2);
      for (const [i, players] of [madrid15, madrid05].entries()) {
        const names = await lists.nth(i).getByRole('listitem').evaluateAll(items =>
          items.map(item => item.firstElementChild.textContent));
        assert.deepEqual(names.sort(), [...players].sort());
      }
      await fit(dialog);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.equal(await read(), null);
      await press(button('Compare eras'));
      await season.selectOption('era2005');
      await press(button(/Select 2005-06 instead/));
      await dialog.waitFor({ state: 'hidden' });
      await page.getByText('2005-06 · 5 leagues · 98 clubs', { exact: true }).waitFor();
      await row.getByText('Real Madrid', { exact: true }).waitFor();
      assert.equal(await read(), null);
      await press(button('Take the job'));
      await press(button('Skip: just manage'));
      await page.getByTestId('cm-show-slots').waitFor();
      const state = JSON.parse(await read());
      assert.equal(state.clubName, 'Real Madrid');
      assert.equal(state.eraId, 'era2005');
      assert.equal(state.startYear, 2005);
      assert.ok(state.squad.some(p => p.name === 'David Beckham'));
      assert.ok(!state.squad.some(p => p.name === 'Cristiano Ronaldo'));
      assert.equal(state.europeanVisitorScorers, 1);
      // Keeping two goalkeepers adds academy cover after Sánchez leaves.
      assert.deepEqual(state.squad.filter(p => p.isYouth).map(p => p.position), original ? [] : ['GK']);
      assert.deepEqual(state.squad.filter(p => !p.isYouth).map(p => p.name).sort(), [...madrid05].sort());
      await page.reload({ waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
      const saved = JSON.parse(await read());
      assert.equal(saved.eraId, state.eraId);
      assert.deepEqual(saved.squad.map(p => p.name), state.squad.map(p => p.name));
      assert.deepEqual(errors, []);
      console.log('Real Madrid', width, [...loads], madrid15.length + madrid05.length, 'rows, changed 2015 to 2005, took the job and reloaded', saved.squad.length);
    } catch (err) {
      console.log('Comparison failed', width, [...loads], errors, (await page.locator('body').innerText()).slice(0, 460));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
