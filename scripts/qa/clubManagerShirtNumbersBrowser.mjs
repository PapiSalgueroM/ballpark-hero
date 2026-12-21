// Run with PORT pointing at a local Vite production preview. Uses a new
// career in an isolated context. No live saves, accounts or outbound calls.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

async function createFixture() {
  const folder = await mkdtemp(join(tmpdir(), 'cm-shirts-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, loanOutPlayer, SAVE_KEY } from '@/lib/clubManager';
        import { assignShirtNumber } from '@/lib/clubManagerShirtNumbers';
        const initial = startCareer('Arsenal');
        const loan = initial.squad.find(p => p.position !== 'GK' && (p.contractYears ?? 0) > 1 && p.age < 24 && !initial.xiIds.includes(p.id));
        const state = loanOutPlayer(assignShirtNumber(initial, loan.id, 1), loan.id, 'Brentford');
        const [a, b] = state.xiIds.map(id => state.squad.find(p => p.id === id));
        a.shirtNumber = 7;
        b.shirtNumber = 10;
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state), a, b, loan };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, a, b, loan } = await createFixture();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save }) => {
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    }, { key, save });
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
      for (const [p, number] of [[a, 10], [b, 7]]) assert.equal(saved.squad.find(x => x.id === p.id).shirtNumber, number);
      assert.equal(saved.loanedOut.find(x => x.player.id === loan.id).player.shirtNumber, 1);
    };
    try {
      await resume();
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      await press(row(a).locator('button[aria-expanded]').first());
      const select = row(a).getByLabel('Shirt number for ' + a.name);
      await select.waitFor();
      assert.equal(await select.inputValue(), '7');
      assert(await select.locator('option[value="1"]').isDisabled());
      await select.selectOption('10');
      await row(a).getByText(b.name + ' gets number 7.', { exact: true }).waitFor();
      await press(row(a).getByRole('button', { name: 'Swap numbers' }));
      await row(a).locator('[data-cm-shirt-number="10"]').waitFor();
      await row(b).locator('[data-cm-shirt-number="7"]').waitFor();
      await check();
      console.log(width, 'swap and reserved shirt in the squad and the save');
      await resume();
      await check();
      await press(page.locator('button:visible').filter({ hasText: 'Match Centre: form' }).first());
      await press(page.locator('button:visible[data-cm-way="live"]').first());
      await page.locator('[data-cm-live-stage="first"]').first().waitFor({ state: 'attached' });
      const dot = p => page.locator('button[data-cm-dot="' + p.id + '"]');
      await dot(a).waitFor({ timeout: 18000 });
      for (const [p, number] of [[a, 10], [b, 7]]) {
        assert.equal(await dot(p).getAttribute('data-cm-live-shirt'), String(number));
        assert((await dot(p).getAttribute('aria-label')).includes('number ' + number + '.'));
      }
      assert.equal(await page.locator('[data-cm-live-shirt="1"]').count(), 0);
      assert.equal(await dot(loan).count(), 0);
      assert.deepEqual(errors, []);
      console.log(width, 'reloaded and verified both starters’ labels on the live pitch');
    } catch (err) {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'cm-shirt-failure-' + width + '.png') });
      console.log((await page.locator('body').innerText()).slice(0, 220));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
