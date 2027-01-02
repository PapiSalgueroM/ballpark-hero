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
  const folder = await mkdtemp(join(tmpdir(), 'cm-veteran-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, SAVE_KEY } from '@/lib/clubManager';
        import { askVeteranToStay } from '@/lib/clubManagerVeteran';
        const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
        const a = initial.squad.find(p => !p.onLoan && p.position !== 'GK');
        Object.assign(a, { age: 40, potential: 80, rating: 75, wage: 50, contractYears: 4, apps: 15, morale: 75, wantsOut: false });
        initial.budget = 5;
        for (let world = 1; world < 512; world++) {
          initial.worldSeed = world;
          const answer = weeks => askVeteranToStay(initial, a.id, weeks).squad.find(p => p.id === a.id).veteranTalk.accepted;
          if (!answer(4) && answer(12)) break;
        }
        module.exports = { key: SAVE_KEY, save: JSON.stringify(initial), a };
      `, resolveDir: process.cwd() },
      bundle: true, platform: 'node', format: 'cjs', outfile, alias: { '@': resolve('src') }, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const { key, save, a } = await createFixture();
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
    const desk = page.locator('[data-veteran-talks]');
    const open = async () => {
      await resume();
      await press(page.getByRole('tab', { name: 'Squad', exact: true }));
      await press(desk.locator('summary'));
      await desk.getByRole('combobox').selectOption(a.id);
    };
    const check = async () => {
      const saved = JSON.parse(await read());
      const p = saved.squad.find(player => player.id === a.id);
      assert.equal(p.veteranTalk.accepted, touch);
      assert.equal(p.veteranTalk.weeks, touch ? 12 : 4);
      assert.equal(saved.budget, touch ? 4.4 : 5);
      assert.equal(p.contractYears, 4);
      assert.equal(await desk.getByRole('button').count(), 0);
      assert.match(await desk.getByRole('status').innerText(), touch ? /agreed to postpone/ : /declined/);
    };
    const click = name => press(desk.getByRole('button', { name }));
    try {
      await open();
      const before = await read();
      await click(/12 weeks/);
      assert.match(await desk.getByRole('status').innerText(), /4,400,000 left/);
      await click(/Cancel/);
      assert.equal(await read(), before);
      await click(touch ? /12 weeks/ : /4 weeks/);
      assert.equal(await desk.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      await desk.evaluate(el => el.scrollIntoView({ block: 'center' }));
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'veteran-' + width + '.png') });
      await click(/Send offer/);
      await check();
      await open();
      await check();
      assert.deepEqual(errors, []);
      console.log(width, touch ? 'accepted' : 'declined', 'cancel, confirmed budget, saved answer and reload passed');
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
