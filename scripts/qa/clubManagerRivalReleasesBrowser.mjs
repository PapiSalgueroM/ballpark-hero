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
  const folder = await mkdtemp(join(tmpdir(), 'cm-pool-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, startNextSeason, freeAgentBlock, freeAgentTerms, SAVE_KEY } from '@/lib/clubManager';
        import { keyedRng } from '@/lib/keyedRng';
        Date.now = () => Date.UTC(2026, 0, 15);
        Math.random = keyedRng('summer-release-check|Arsenal');
        const original = startCareer('Arsenal');
        const state = startNextSeason({ ...original, rivalReleases: true });
        const free = state.freeAgents.find(f => f.rivalExit && !freeAgentBlock(state, f, 4));
        if (!free) throw new Error('Expected a willing reserve');
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state), free, quote: freeAgentTerms(free, state, 4) };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return await createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, free, quote } = await createFixture();
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ timeout: 180000 });
try {
  for (const width of [360, 1366]) {
    const touch = width === 360;
    const context = await browser.newContext({ viewport: { width, height: 820 }, serviceWorkers: 'block',
      hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference' });
    await context.route('**/*', r => new URL(r.request().url()).origin === origin && r.request().method() === 'GET'
      ? r.continue() : r.abort());
    await context.addInitScript(({ key, save, origin }) => {
      if (window !== window.top || location.origin !== origin) return;
      localStorage.setItem('cookie-consent', 'essential');
      if (!localStorage.getItem(key)) localStorage.setItem(key, save);
    }, { key, save, origin });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', err => errors.push(String(err)));
    const read = () => page.evaluate(k => localStorage.getItem(k), key);
    const press = el => touch ? el.tap() : el.click();
    const resume = async () => {
      await page.goto(origin + '/club-manager', { waitUntil: 'domcontentloaded' });
      await press(page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }));
    };
    const desk = page.getByRole('region', { name: 'Free agents' });
    const control = desk.getByRole('switch', { name: 'Rival club releases' });
    const open = async () => {
      await press(page.getByRole('tab', { name: 'Market', exact: true }));
      await press(page.getByRole('button', { name: /^Free agents [(]/ }));
      await control.waitFor();
    };
    const snap = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'pool-' + name + '-' + width + '.png') });
    };
    try {
      await resume();
      await open();
      assert.equal(await control.getAttribute('aria-checked'), 'true');
      await press(control);
      await page.waitForFunction(k => !JSON.parse(localStorage.getItem(k)).rivalReleases, key);
      await resume();
      await open();
      assert.equal(await control.getAttribute('aria-checked'), 'false');
      await press(control);
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).rivalReleases === true, key);
      await desk.getByRole('searchbox').fill(free.name);
      await desk.getByText('Left ' + free.rivalExit.club + ' · Season 2', { exact: true }).waitFor();
      await desk.getByLabel('Contract length for ' + free.name).selectOption('4');
      const sign = desk.getByRole('button', { name: /^Sign ·/ });
      assert.match(await sign.innerText(), /4y/);
      await desk.evaluate(el => el.scrollIntoView({ block: 'center' }));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      assert.equal(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      await snap('offer');
      await press(sign);
      await page.waitForFunction(({ k, name }) => JSON.parse(localStorage.getItem(k)).squad.some(p => p.name === name),
        { k: key, name: free.name });
      await resume();
      await page.getByTestId('cm-show-slots').waitFor();
      const after = JSON.parse(await read());
      const signed = after.squad.filter(p => p.worldRosterKey === free.worldRosterKey);
      assert.equal(signed.length, 1);
      assert.equal(signed[0].contractYears, 4);
      assert.equal(signed[0].wage, quote.wage);
      assert.equal(after.budget, Math.round((JSON.parse(save).budget - quote.fee) * 10) / 10);
      assert.equal(after.seasonSignings.at(-1).fee, 0);
      assert.equal(after.seasonSignings.at(-1).bonus, quote.fee);
      assert.ok(!after.freeAgents.some(p => p.name === free.name));
      assert.deepEqual(errors, []);
      console.log(width, 'saved toggle on and off, release details, 4 years, wage and fee, single registration after reload');
    } catch (err) {
      await snap('error');
      console.log((await page.locator('body').innerText()).slice(0, 600));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
