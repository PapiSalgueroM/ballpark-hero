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
const folder = await mkdtemp(path.join(tmpdir(), 'dukb-rival-browser-'));
const bundle = path.join(folder, 'engine.mjs');

function playedFixture(game) {
  const originalRandom = Math.random;
  const originalClock = Date.now;
  try {
    let seed = 1729;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    Date.now = () => Date.UTC(2026, 6, 1);
    let state = game.turnOnNoSack(game.beginLeagueCoachSeason(game.startCareer('Arsenal', game.DEFAULT_ERA_ID, undefined, undefined, undefined, undefined, {
      championshipPlayoffs: true, bundesligaPlayoff: true, frenchPlayoffs: true, inSeasonRatings: true,
      worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
      premierLeagueScoring: game.PREMIER_LEAGUE_SCORING_2026_V1,
      premierLeagueAvailability: game.PREMIER_LEAGUE_AVAILABILITY_2026_V1,
      premierLeagueRivalAvailability: game.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
    })));
    for (let played = 0; played < 10; played++) {
      const result = game.playNextEntry(state, { skipHalftime: true });
      assert(!result.blocked && result.kind !== 'seasonOver', 'managed schedule advances');
      state = result.state;
      for (const team of result.report?.rivalTeams ?? []) {
        const injury = team.injuries.find(row => team.starters.some(starter => starter.key === row.key));
        if (!injury || team.starters.length !== 11) continue;
        const player = team.starters.find(starter => starter.key === injury.key);
        return { state, team, player, returnDate: injury.matchInjury.returnDate };
      }
    }
  } finally {
    Math.random = originalRandom;
    Date.now = originalClock;
  }
  throw new Error('No actual starter injury was recorded in the simulated league');
}

const tap = async element => {
  await element.waitFor({ state: 'visible', timeout: 45000 });
  await element.click({ timeout: 15000 });
};

let browser;
try {
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  await build({ absWorkingDir: root, bundle: true, platform: 'node', format: 'esm', outfile: bundle, logLevel: 'error', stdin: { resolveDir: root, contents: `
    import '@/lib/clubManagerTactics';
    export * from '@/lib/clubManager';
    export { turnOnNoSack } from '@/lib/clubManagerStart';
  ` } });
  const game = await import(pathToFileURL(bundle).href);
  const { state, team, player, returnDate } = playedFixture(game);
  const club = team.club;
  assert.equal(state.rivalAvailability.clubs.length, 19);
  console.log(`Actual league receipt for ${club}, round ${state.rivalAvailability.clubs.find(row => row[0] === club)[1] + 1}: ${player.n} expected to return ${returnDate}`);
  browser = await chromium.launch({ args: ['--disable-dev-shm-usage'] });
  for (const width of [320, 390, 768, 1366]) {
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 960 }, hasTouch: width < 700 });
    await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/robots.txt', { waitUntil: 'domcontentloaded' });
    await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [saveKey, state]);
    await page.goto(base + '/club-manager?resume=active', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await answerConsent(page, { wait: 2500 });
    const tabs = page.locator('[data-cm-main-tabs]');
    const resume = page.getByRole('button', { name: /^resume career$/i }).first();
    const details = page.locator(`[data-cm-rival-availability="${club}"]`);
    const openClub = async () => {
      await tabs.or(resume).first().waitFor({ state: 'visible', timeout: 45000 });
      if (await resume.isVisible()) await tap(resume);
      await tap(page.getByRole('tab', { name: 'Table', exact: true }));
      await tap(page.locator(`button[data-club="${club}"]`).first());
      await tap(details.locator('summary'));
    };
    await openClub();
    const list = details.locator('ul').first();
    assert.equal(await list.locator('li').count(), team.starters.length);
    const lineupText = await list.innerText();
    for (const starter of team.starters) assert(lineupText.includes(starter.n), starter.n);
    const medical = details.locator(`[data-cm-rival-return="${returnDate}"]`).filter({ hasText: player.n }).first();
    await medical.waitFor({ state: 'visible', timeout: 20000 });
    assert((await medical.first().innerText()).includes(player.n));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
    if (screenshots) await page.screenshot({ path: path.join(screenshots, `rival-rotation-${width}.png`) });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    await openClub();
    assert.equal(await details.locator('ul').first().innerText(), lineupText);
    await medical.waitFor({ state: 'visible', timeout: 20000 });
    await tap(page.getByRole('button', { name: /^back$/i }).last());
    await tap(page.getByRole('tab', { name: 'Home', exact: true }));
    await tap(page.getByRole('button', { name: /quick sim/i }).first());
    const continueButton = page.getByRole('button', { name: /^continue$/i }).first();
    if (await continueButton.isVisible()) await tap(continueButton);
    await page.waitForFunction(([key, week]) => JSON.parse(localStorage.getItem(key) ?? 'null')?.week > week, [saveKey, state.week], { timeout: 40000 });
    const played = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? 'null'), saveKey);
    assert.equal(played.premierLeagueRivalAvailability, game.PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1);
    assert.deepEqual(errors, []);
    console.log(`${width}px verified the actual XI, medical return, save reload and next Quick Sim`);
    await context.close();
  }
} finally {
  await browser?.close();
  await unlink(bundle).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await rmdir(folder);
}
