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
  const folder = await mkdtemp(join(tmpdir(), 'cm-intake-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, SAVE_KEY } from '@/lib/clubManager';
        import { ensureEraRosters } from '@/lib/clubManagerEras';
        module.exports = (async () => {
          await ensureEraRosters('era2015');
          const save = startCareer('Monaco', 'era2015');
          save.wageCap = 5000;
          return { key: SAVE_KEY, save: JSON.stringify(save) };
        })();
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return await createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save } = await createFixture();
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
    const desk = page.locator('[data-historical-arrivals]');
    const open = async () => {
      await resume();
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      await press(desk.locator('summary'));
    };
    const click = name => press(desk.getByRole('button', { name, exact: true }));
    const check = async () => {
      const held = JSON.parse(await read());
      const players = held.squad.filter(p => p.name === 'Kylian Mbappé');
      assert.equal(players.length, 1);
      assert.equal(players[0].age, 16);
      assert.equal(players[0].contractYears, 3);
      assert.equal(held.budget, JSON.parse(save).budget);
      assert.equal(held.historicalIntake.joined.filter(n => n === players[0].name).length, 1);
      assert.equal(await desk.getByRole('button', { name: /Review Kylian/ }).count(), 0);
      assert.equal(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    };
    try {
      await open();
      const before = await read();
      await click('Set up historical arrivals');
      await click('Cancel');
      assert.equal(await read(), before);
      await click('Set up historical arrivals');
      await click('Enable arrivals');
      await click('Review Kylian Mbappé contract');
      await desk.getByText('Sign player', { exact: true }).waitFor();
      await desk.getByText('Sign player', { exact: true }).evaluate(el => el.scrollIntoView({ block: 'center' }));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'intake-' + width + '.png') });
      await click('Sign player');
      await check();
      await open();
      await check();
      await click('Find Marcus Rashford in Transfers');
      const field = page.getByRole('textbox', { name: 'Search player or club' });
      await field.waitFor();
      assert.equal(await field.inputValue(), 'Marcus Rashford');
      await page.getByRole('button', { name: 'Save Marcus Rashford', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(width, 'Monaco 2015 activation, cancellation, signing, wage contract, reload and rival transfer search passed');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
