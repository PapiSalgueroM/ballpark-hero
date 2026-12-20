// Exercise voluntary retirement in a disposable context with a single played
// MLB season. Never load a real account or submit scores to the site.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const source = await build({
  stdin: { contents: `
    export { MLB_CAREER_SPORT as sport } from '@/lib/mlbCareerSport';
    export { defaultAppearance } from '@/lib/soccerCareerAppearance';
    export { hallWallKey } from '@/lib/usCareerHallWall';
  `, resolveDir: process.cwd() },
  bundle: true, write: false, alias: { '@': resolve('src') }, platform: 'node', format: 'cjs', jsx: 'automatic',
});
const mod = { exports: {} };
assert.doesNotMatch(source.outputFiles[0].text, /supabase\.co/);
new Function('module', 'exports', 'require', source.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
const { sport, defaultAppearance, hallWallKey } = mod.exports;
let seed = 1569;
const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const c = sport.startCareer('Andy Dale', 'CF', sport.create.archetypes.CF[0], rng, defaultAppearance(), 'now');
sport.assignRole(c, 80, rng);
sport.simSeason(c, 80, rng);
sport.progress(c, rng);
delete c.pendingRivalryEvent;
delete c.pendingRivalryChoice;
delete c.summer;
assert.equal(c.seasons.length, 1);
const initial = JSON.stringify({ c, phase: 'season', teamQuality: 80, coach: null });
const origin = 'http://127.0.0.1:' + Number(process.env.PORT || 4173);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, timeout: 150000 });
try {
  for (const width of [360, 1366]) {
    const touch = width < 500;
    const context = await browser.newContext({
      viewport: { width, height: 860 }, hasTouch: touch, reducedMotion: touch ? 'reduce' : 'no-preference',
      serviceWorkers: 'block', storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: 'cookie-consent', value: 'essential' }, { name: 'rules-gate-seen:/mlb-my-career', value: '1' },
        { name: sport.saveKey, value: initial },
      ] }] },
    });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin && route.request().method() === 'GET'
      ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const press = name => touch ? button(name).tap() : button(name).click();
    const stored = (key = sport.saveKey) => page.evaluate(k => localStorage.getItem(k), key);
    const checkHall = async () => {
      await page.getByText('You played 1 MLB season. The writers’ ballot requires 10.', { exact: true }).waitFor();
      assert.equal(await page.getByText(/Eligible from the Class|Eligible after/).count(), 0);
    };
    const fit = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const shot = async name => {
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'mlb-' + name + '-' + width + '.png') });
    };
    try {
      await page.goto(origin + '/mlb-my-career', { waitUntil: 'domcontentloaded' });
      await button('Retire now').waitFor();
      const active = await stored();
      await press('Retire now');
      await button('Keep playing').waitFor();
      await fit();
      await shot('confirm');
      await press('Keep playing');
      assert.equal(await stored(), active);
      await press('Retire now');
      await press('Retire this player');
      await button('Review seasons').waitFor();
      await checkHall();
      await page.waitForFunction(key => !!localStorage.getItem(key), hallWallKey(sport.slug));
      const retired = await stored();
      const after = JSON.parse(retired);
      assert.equal(after.phase, 'retired');
      assert.equal(after.c.retired, true);
      assert.equal(after.c.retirement.retiredYear, c.seasons[0].year);
      assert.deepEqual(after.c.seasons, JSON.parse(initial).c.seasons);
      const wall = await stored(hallWallKey(sport.slug));
      assert.equal(JSON.parse(wall).entries.length, 1);
      await fit();
      await shot('retired');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await button('Review seasons').waitFor();
      await checkHall();
      assert.equal(await stored(), retired);
      assert.equal(await stored(hallWallKey(sport.slug)), wall);
      await press(/Go after a coaching job/);
      await button('Review seasons').waitFor({ state: 'detached' });
      assert.deepEqual(JSON.parse(await stored()).c.seasons, after.c.seasons);
      await fit();
      assert.deepEqual(errors, []);
      console.log(width, 'first season, cancellation, retirement year, saved stats, one Hall entry, reload and coaching passed');
    } catch (error) {
      await shot('error');
      throw error;
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
