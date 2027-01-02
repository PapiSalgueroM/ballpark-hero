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
  const folder = await mkdtemp(join(tmpdir(), 'cm-coach-'));
  const outfile = join(folder, 'career.cjs');
  try {
    await build({
      stdin: { contents: `
        import { startCareer, beginLeagueCoachSeason, playNextEntry, loadCareer, finishSeason, SAVE_KEY } from '@/lib/clubManager';
        let seed = 1;
        Math.random = () => {
          seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
          return seed / 2 ** 32;
        };
        Date.now = () => Date.UTC(2026, 0, 15);
        let career = beginLeagueCoachSeason(startCareer('Real Madrid', 'now', undefined, undefined, undefined, undefined, { noWorldComps: true }));
        career = loadCareer(JSON.stringify(career));
        for (let i = 0; i < 160 && career.week < career.calendar.length && !career.sacked; i++) {
          career = playNextEntry(career, { skipHalftime: true, noCoach: true }).state;
        }
        const { state, summary } = finishSeason(career);
        if (!summary.worldCoachAward?.winners.some(w => w.mine)) throw new Error('Expected a played season and an earned honour');
        module.exports = { key: SAVE_KEY, save: JSON.stringify(state) };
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
    const award = page.locator('[data-cm-world-coach]');
    const details = award.locator('summary');
    const hub = name => page.locator('[data-cm-hub-tiles]').getByText(name, { exact: true });
    const snap = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'coach-' + name + '-' + width + '.png') });
    };
    const ballot = async () => {
      await press(details);
      await award.locator('li').first().waitFor();
      await award.evaluate(el => el.scrollIntoView({ block: 'start' }));
      assert.equal(await award.evaluate(el => el.scrollWidth <= el.clientWidth + 1), true);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
      const lines = await award.locator('li').allTextContents();
      assert.equal(lines.length, 5);
      assert.match(lines[0], /Real Madrid.*You/);
      assert.match(await details.innerText(), /Johan Cruyff Trophy.*2027/);
      assert.match(await details.innerText(), /60 XP/);
      return lines;
    };
    try {
      await resume();
      const original = await ballot();
      await snap('ballot');
      const release = page.getByRole('button', { name: 'Let the rest go' });
      if (await release.isVisible()) await press(release);
      await press(page.getByRole('button', { name: /Continue to Season 2/ }).first());
      await page.getByTestId('cm-show-slots').waitFor();
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).season === 2, key);
      const state = JSON.parse(await read());
      assert.deepEqual(state.history.at(-1).worldCoachAward, JSON.parse(save).pendingSummary.worldCoachAward);
      await press(hub('Manager'));
      const honours = page.locator('[data-cm-manager-honours]');
      await press(honours.locator('summary'));
      assert.match(await honours.innerText(), /Johan Cruyff Trophy.*Real Madrid/);
      await resume();
      assert.equal(JSON.parse(await read()).managerXp.xp, state.managerXp.xp);
      await press(hub('Stats'));
      await press(page.locator('[data-cm-leaders-tile="past"]'));
      assert.deepEqual(await ballot(), original);
      assert.deepEqual(errors, []);
      console.log(width, 'earned trophy, shortlist, summer, manager honours, XP retained and Past winners after reload');
    } catch (err) {
      await snap('error');
      console.log((await page.locator('body').innerText()).slice(0, 600));
      throw err;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
