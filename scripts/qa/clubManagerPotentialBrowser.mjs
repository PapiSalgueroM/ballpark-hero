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
  const folder = await mkdtemp(join(tmpdir(), 'cm-potential-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, startNextSeason, SAVE_KEY } from '@/lib/clubManager';
        import { reviewPotential } from '@/lib/clubManagerPotential';
        const initial = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
        const a = initial.squad.find(p => !p.onLoan && p.age <= 24);
        Object.assign(a, { potential: 85, rating: 78, contractYears: 4, apps: 24, ratingSum: 180, recentGrades: [80, 73, 72, 75, 76] });
        const context = { club: initial.clubName, firstDay: '2026-08-01', lastDay: '2027-05-31', season: initial.season };
        for (let world = 0; world < 512; world++) {
          if (reviewPotential(a, { ...context, world }) !== a) { initial.worldSeed = world; break; }
        }
        initial.pendingSummary = { season: initial.season, club: initial.clubName, position: 10 };
        const state = startNextSeason(initial);
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state), a };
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
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
