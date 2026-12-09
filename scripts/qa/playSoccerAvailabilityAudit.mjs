import assert from 'node:assert/strict';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { answerConsent } from '../lib/answerConsent.mjs';

const root = process.cwd();
const base = process.env.DUKB_ARSENAL_SMOKE_BASE || 'http://127.0.0.1:4192';
const screenshots = process.env.DUKB_ARSENAL_SMOKE_SHOTS;
const saveKey = 'dukb-club-manager-save';
const folder = await mkdtemp(path.join(tmpdir(), 'dukb-injury-browser-'));
const bundle = path.join(folder, 'engine.mjs');

function openingWithAnInjuredPlayer(game) {
  const originalRandom = Math.random;
  try {
    for (let seed = 1729; seed < 1735; seed++) {
      let randomState = seed;
      Math.random = () => {
        randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
        return randomState / 0x100000000;
      };
      const career = game.startCareer('Arsenal', game.DEFAULT_ERA_ID, undefined, undefined, undefined, undefined, {
        championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
        worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
        premierLeagueScoring: game.PREMIER_LEAGUE_SCORING_2026_V1,
        premierLeagueAvailability: game.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
      });
      let state = game.turnOnNoSack(game.beginLeagueCoachSeason(career));
      for (let played = 0; played < 20; played++) {
        assert(state, 'production fixture has a valid career');
        const entry = state.calendar[state.week];
        if (entry?.type === 'league' && state.week > 0) {
          const matchDay = game.isoDate(game.entryDatesOf(state)[state.week]);
          const unavailable = state.squad.find(player => player.matchInjury && player.matchInjury.returnDate > matchDay);
          if (unavailable) return { saved: state, unavailable, matchDay };
        }
        const result = game.playNextEntry(state, { skipHalftime: true });
        assert(!result.blocked && result.kind !== 'seasonOver', 'fixture must advance through the actual engine');
        state = result.state;
      }
    }
  } finally {
    Math.random = originalRandom;
  }
  throw new Error('No engine-generated injury extended into the next league match');
}

const tap = async target => {
  await target.waitFor({ state: 'visible', timeout: 45000 });
  await target.click({ timeout: 15000 });
};

let browser;
try {
  await build({ absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'error', stdin: { resolveDir: root, contents: `
    import '@/lib/clubManagerTactics';
    export * from '@/lib/clubManager';
    export { turnOnNoSack } from '@/lib/clubManagerStart';
    export { entryDatesOf } from '@/lib/clubManagerCalendar';
    export { isoDate } from '@/lib/calDate';
  ` } });
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const game = await import(pathToFileURL(bundle).href);
  const { saved, unavailable, matchDay } = openingWithAnInjuredPlayer(game);
  const date = unavailable.matchInjury.returnDate;
  const apps = unavailable.comp?.league?.apps ?? 0;
  assert.equal(saved.premierLeagueAvailability, game.PREMIER_LEAGUE_AVAILABILITY_2026_V1);
  console.log(`Engine-generated fixture, ${unavailable.name} unavailable on ${matchDay} and expected to return ${date}`);
  browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 960 }, hasTouch: width < 700 });
    await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/robots.txt', { waitUntil: 'domcontentloaded' });
    await page.evaluate(([key, state]) => localStorage.setItem(key, JSON.stringify(state)), [saveKey, saved]);
    await page.goto(base + '/club-manager?resume=active', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await answerConsent(page, { wait: 2500 });
    const tabs = page.locator('[data-cm-main-tabs]');
    const resume = page.getByRole('button', { name: /^resume career$/i }).first();
    await tabs.or(resume).first().waitFor({ state: 'visible', timeout: 45000 });
    if (await resume.isVisible()) await tap(resume);
    await tap(page.getByRole('tab', { name: 'Squad', exact: true }));
    const row = page.locator(`[data-cm-squad-row="${unavailable.id}"]`);
    const dateLabel = row.locator(`[data-cm-match-injury-return="${date}"]`);
    if (!await dateLabel.isVisible()) await tap(row.locator('button').first());
    await dateLabel.first().waitFor({ state: 'visible', timeout: 20000 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no injury label overflow');
    if (screenshots) await page.screenshot({ path: path.join(screenshots, `availability-${width}.png`) });
    await tap(page.getByRole('tab', { name: 'Home', exact: true }));
    await tap(page.getByRole('button', { name: /quick sim/i }).first());
    const settled = page.getByRole('button', { name: /^continue$/i }).first();
    if (await settled.isVisible()) await tap(settled);
    await page.waitForFunction(([key, week]) => JSON.parse(localStorage.getItem(key) ?? 'null')?.week > week, [saveKey, saved.week], { timeout: 40000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    await tabs.or(resume).first().waitFor({ state: 'visible', timeout: 45000 });
    if (await resume.isVisible()) await tap(resume);
    const reopened = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), saveKey);
    const player = reopened.squad.find(member => member.id === unavailable.id);
    assert(player, 'the recorded injured player remains in the saved squad');
    assert.equal(player.comp?.league?.apps ?? 0, apps, 'unavailable player did not appear in the next league match');
    assert.equal(reopened.premierLeagueAvailability, saved.premierLeagueAvailability);
    assert.deepEqual(errors, []);
    console.log(`${width}px verified expected return, quick-sim selection and reopened dated availability save`);
    await context.close();
  }
} finally {
  await browser?.close();
  await unlink(bundle).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await rmdir(folder);
}
