// Run with PORT pointing at a local Vite production preview. Uses a new
// career in an isolated context. No live saves, accounts or outbound calls.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createFixture } from './clubManagerPotentialFixture.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const { key, save, a, formSave, players } = await createFixture();
assert.deepEqual(players.map(p => p.sale), [58.5, 33.8, 45]);
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) for (const form of [true, false]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    }, { key, save: form ? formSave : save });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = el => touch ? el.tap() : el.click();
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
      await page.getByTestId('cm-show-slots').waitFor();
    };
    const row = p => page.locator('[data-cm-squad-row="' + p.id + '"]');
    const check = async () => {
      const saved = JSON.parse(await read());
      const p = saved.squad.find(player => player.id === a.id);
      assert.equal(p.rating, 78);
      assert.equal(p.potential, 86);
      assert.equal(p.potentialReview.reason, 'breakthrough');
    };
    try {
      await resume();
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      if (form) {
        const fit = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        const expected = [80, 76, 78];
        await press(page.getByRole('button', { name: 'Last five', exact: true }));
        const listed = await page.locator('[data-cm-squad-row]').evaluateAll(nodes => nodes.map(n => n.dataset.cmSquadRow));
        assert(listed.indexOf(players[0].id) < listed.indexOf(players[1].id));
        for (const [i, p] of players.entries()) {
          const r = row(p);
          assert.equal(await r.getAttribute('data-cm-rating'), String(expected[i]));
          await press(r.locator('button[aria-expanded]').first());
          const details = r.locator('[data-cm-squad-detail]');
          await details.getByText('Match OVR ' + expected[i] + ' · Base 78', { exact: true }).waitFor();
          await details.getByText('Value from form ' + ['+30%', '-25%', '0%'][i], { exact: true }).waitFor();
          await fit();
          if (!i && process.env.SHOTS) {
            await details.evaluate(n => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await page.screenshot({ path: join(process.env.SHOTS, 'club-form-' + width + '.png'), animations: 'disabled' });
          }
        }
        await press(page.getByRole('tab', { name: 'Tactics', exact: true }));
        for (const [i, p] of players.entries()) {
          const slot = page.locator('[data-cm-slot][data-cm-pid="' + p.id + '"]');
          await slot.getByText(String(expected[i]), { exact: true }).waitFor();
        }
        await fit();
        await resume();
        const stored = JSON.parse(await read());
        for (const wanted of players) {
          const p = stored.squad.find(item => item.id === wanted.id);
          assert.equal(p.rating, 78);
          assert.equal(p.value, 50);
          assert.deepEqual(p.recentGrades, wanted.grades);
        }
        assert.deepEqual(errors, []);
        console.log(width, 'hot and cold form, short sample, match OVR in Squad and Tactics, unchanged base values after reload');
        continue;
      }
      await press(row(a).locator('button[aria-expanded]').first());
      const report = row(a).locator('[data-potential-review]');
      await report.waitFor();
      await check();
      assert.match(await report.innerText(), /Outlook raised.*24 appearances at 7.5/);
      assert.doesNotMatch(await report.innerText(), /86/);
      assert.equal(await report.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      await report.evaluate(el => el.scrollIntoView({ block: 'center' }));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'potential-' + width + '.png') });
      await resume();
      await check();
      assert.deepEqual(errors, []);
      console.log(width, 'summer review, hidden ceiling, base OVR and reload passed');
    } catch (error) {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'club-form-failed-' + width + '.png') });
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
