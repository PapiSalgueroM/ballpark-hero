/* Play the African and Oceania qualification boundaries through Club Manager's own controls. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const port = Number(process.env.CM_OFC_PORT || 4357);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.CM_OFC_CONTROL;
assert(!control || ['early-scorebook', 'early-caf-scorebook'].includes(control), 'Unknown club qualification proof control.');
const bundled = await build({
  stdin: { resolveDir: root, loader: 'ts', contents: `
    import { loadCareer, playNextEntry, startCareer, worldSeedOf } from './src/lib/clubManager';
    import { turnOnNoSack } from './src/lib/clubManagerStart';
    import { dateKey, entryDatesOf, kickoffOf, shortDate } from './src/lib/clubManagerCalendar';
    import { ANNUAL_INTERCONTINENTAL_EDITION } from './src/lib/clubIntercontinentalCup';
    import { OFC_2027_FINAL, simulateOfc2027 } from './src/lib/clubManagerOfc2027';
    import { CAF_2027_FINAL_WINDOW } from './src/data/clubManagerCaf2027Fixtures';
    import { simulateCaf2027 } from './src/lib/clubManagerCaf2027';
    import { keyedRng } from './src/lib/keyedRng';

    export function prepare() {
      const initial = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
      const seed = String(worldSeedOf(initial));
      const expected = simulateOfc2027(seed);
      const expectedCaf = simulateCaf2027(seed);
      const cafBoundary = Number(CAF_2027_FINAL_WINDOW.end.replaceAll('-', ''));
      const boundary = dateKey(OFC_2027_FINAL);
      let state = initial;
      let lastMatchStart = initial;
      for (let i = 0; i < 240; i++) {
        const date = dateKey(entryDatesOf(state)[state.week - 1] ?? kickoffOf(state));
        if (state.week === state.calendar.length) return {
          state: loadCareer(JSON.stringify(lastMatchStart)),
          date: dateKey(entryDatesOf(lastMatchStart)[lastMatchStart.week - 1]), boundary, expected,
          action: 'rollover', finalLabel: shortDate(OFC_2027_FINAL), expectedCaf, cafBoundary,
        };
        const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
        if (next.kind === 'match') lastMatchStart = state;
        if (next.state.annualIntercontinental?.ofc2027) {
          if (next.kind !== 'match') throw Error('June boundary did not follow a managed match: ' + next.kind);
          return { state: loadCareer(JSON.stringify(state)), date, boundary, expected, action: 'match', finalLabel: shortDate(OFC_2027_FINAL), expectedCaf, cafBoundary };
        }
        state = next.state;
      }
      throw Error('The seeded career did not reach June or finish its calendar.');
    }
    export function pinnedFixture() {
      const random = Math.random;
      const clock = Date.now;
      try {
        Math.random = keyedRng('cm-annual-icc-qualifier');
        Date.now = () => 1793000000000;
        return prepare();
      } finally { Date.now = clock; Math.random = random; }
    }
  ` },
  bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' },
});
const { pinnedFixture } = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'));
const { state: seeded, date, boundary, expected, action, finalLabel, expectedCaf, cafBoundary } = pinnedFixture();
const state = { ...seeded, inSeasonRatings: true };
assert.ok(state.annualIntercontinental && date < cafBoundary && date < boundary, 'The real seed must start before both finals.');
assert.equal(state.annualIntercontinental.ofc2027, undefined);
assert.equal(state.annualIntercontinental.caf2027, undefined);
assert.equal(state.annualIntercontinental.openingMatches.length, 5);
assert.equal(expected.circuit.length, 56);
assert.equal(expected.knockout.length, 7);
assert.equal(expectedCaf.groupMatches.length, 48);
assert.equal(expectedCaf.knockout.length, 7);
console.log(`Fixture: ${state.clubName}, office week ${state.week}/${state.calendar.length}, settled through ${date}; Africa ${cafBoundary}, Oceania ${boundary}, next via ${action}.`);
if (process.env.CM_OFC_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath,
  ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
const qualification = page => page.locator('[data-cm-ofc-qualifier]');
const africa = page => page.locator('[data-cm-caf-qualifier]');
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function resume(page) {
  await button(page.locator('[data-testid="cm-slot-1"]'), 'Resume Career').click();
  await page.locator('[data-cm-hub]').waitFor();
}

async function openCups(page) {
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="icc"]').click();
  await page.locator('[data-cm-cups-view="icc"]').waitFor();
}

async function crossBoundary(page) {
  await page.locator('[data-cm-way="quick"]').click();
  await button(page, 'Continue').click();
  if (action === 'match') return;
  const seeReview = button(page, 'See Season Review');
  const nextSeason = button(page, 'Continue to Season 2');
  await seeReview.or(nextSeason).first().waitFor();
  if (await seeReview.isVisible()) await seeReview.click();
  await page.getByRole('heading', { name: /^Board verdict:/i }).waitFor();
  const rest = page.locator('[data-cm-deals-rest]');
  if (await rest.isVisible() && await rest.isEnabled()) await rest.click();
  await nextSeason.click();
}

async function openSave(browser, width, input) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
      { name: saveKey, value: JSON.stringify(input) }, { name: 'cookie-consent', value: 'essential' },
    ] }] } });
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
  return { context, page };
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    const input = structuredClone(state);
    if (control) {
      if (control === 'early-scorebook') input.annualIntercontinental.ofc2027 = expected;
      else input.annualIntercontinental.caf2027 = expectedCaf;
      assert.notEqual(JSON.stringify(input), JSON.stringify(state), 'The control must add an actual complete scorebook.');
    }
    const { context, page } = await openSave(browser, width, input);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await resume(page);
      await openCups(page);
      if (control) console.log(`CONTROL INSERTED: the correct ${control === 'early-scorebook' ? 'Oceania' : 'African'} scorebook was planted in the pre-final local save.`);
      assert.equal(await qualification(page).count(), 0, 'A qualifying result must stay hidden before the final boundary.');
      assert.equal(await africa(page).count(), 0, 'The African champion and its scores must stay hidden before the final window ends.');
      const beforeRaw = await managerRaw(page);
      if (control && beforeRaw !== JSON.stringify(input)) {
        const normalized = decodeManager(beforeRaw);
        const changed = [...new Set([...Object.keys(state), ...Object.keys(normalized)])]
          .filter(key => !isDeepStrictEqual(normalized[key], state[key]));
        assert.deepEqual(changed, [], 'Normalizing the planted book must leave every original career field intact.');
      } else if (!control) {
        const before = decodeManager(beforeRaw).annualIntercontinental;
        assert.equal(before.ofc2027, undefined);
        assert.equal(before.caf2027, undefined);
      }

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await crossBoundary(page);
      await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.annualIntercontinental?.ofc2027, saveKey);
      const raw = await managerRaw(page);
      const saved = decodeManager(raw);
      assert.deepEqual(saved.annualIntercontinental.ofc2027, expected, 'The accepted calendar action must save the simulated competition.');
      assert.deepEqual(saved.annualIntercontinental.caf2027, expectedCaf, 'The same rollover must preserve the African qualification record.');
      assert.deepEqual(saved.annualIntercontinental.openingMatches, state.annualIntercontinental.openingMatches);
      await openCups(page);
      const card = qualification(page);
      await card.getByText(`${expected.qualifier} qualified for the 2027 Intercontinental Cup`, { exact: true }).click();
      const table = card.getByRole('table', { name: 'Circuit standings' });
      const rows = await table.locator('tbody tr').allInnerTexts();
      assert.deepEqual(rows.map(row => row.replace(/\s+/g, ' ').trim()), expected.table.map(row => `${row.club} ${row.points} ${row.goalDifference}`));
      await card.getByText('Circuit scores', { exact: true }).click();
      assert.equal(await card.locator('details').locator('li').count(), 56);
      const finals = card.getByRole('list', { name: 'OFC Pro League finals scores' }).getByRole('listitem');
      assert.equal(await finals.count(), 7);
      const final = expected.knockout.at(-1);
      const finalText = (await finals.last().innerText()).replace(/\s+/g, ' ');
      assert.ok(finalText.includes(`${finalLabel} · Final ${final.clubA} ${final.goalsA}:${final.goalsB} ${final.clubB}`), finalText);
      await card.locator(':scope > summary').click();
      const cafCard = africa(page);
      const cafSummary = `${expectedCaf.champion} qualified for the 2027 Intercontinental Cup from Africa`;
      await cafCard.getByText(cafSummary, { exact: true }).click();
      for (const [group, standing] of Object.entries(expectedCaf.groups)) {
        await cafCard.getByText(`Group ${group}`, { exact: true }).click();
        const rows = await cafCard.getByRole('table', { name: `Group ${group} standings` }).locator('tbody tr').allInnerTexts();
        assert.deepEqual(rows.map(row => row.replace(/\s+/g, ' ').trim()), standing.map(row => `${row.club} ${row.points} ${row.goalDifference}`));
        assert.equal(await cafCard.getByRole('list', { name: `Group ${group} scores` }).locator(':scope > li').count(), 12);
      }
      await cafCard.getByText('Knockout scores', { exact: true }).click();
      const cafFinals = cafCard.getByRole('list', { name: 'CAF Champions League knockout results' });
      assert.equal(await cafFinals.locator(':scope > li').count(), 7);
      assert.equal(await cafFinals.locator('ul > li').count(), 14);
      const cafFinalText = await cafFinals.getByRole('list', { name: 'Final legs', exact: true }).innerText();
      const cafFinal = expectedCaf.knockout.at(-1);
      for (const leg of cafFinal.legs) assert.ok(cafFinalText.includes(`${leg.home} ${leg.homeGoals}:${leg.awayGoals} ${leg.away}`));
      assert.ok(cafFinalText.includes('Sun 9 May to Mon 31 May'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth), 'Cups must fit the viewport.');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      assert.equal(await managerRaw(page), raw, 'Reopening the accepted career must preserve its exact bytes.');
      await openCups(page);
      await qualification(page).getByText(`${expected.qualifier} qualified for the 2027 Intercontinental Cup`, { exact: true }).waitFor();
      await africa(page).getByText(cafSummary, { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(`${width}px: ${expected.qualifier} qualified from 56 circuit and seven finals scores, hidden before ${boundary} and exact on reload.`);
      console.log(`${width}px: ${expectedCaf.champion} qualified from 48 group games and 14 knockout legs, hidden before ${cafBoundary} and exact on reload.`);
    } finally {
      await context.close();
    }
  }

  const legacy = structuredClone(state);
  delete legacy.annualIntercontinental;
  const { context, page } = await openSave(browser, 390, legacy);
  try {
    await resume(page);
    const oldWeek = decodeManager(await managerRaw(page)).week;
    await crossBoundary(page);
    if (action === 'rollover') await page.waitForFunction(key => JSON.parse(localStorage.getItem(key))?.season === 2, saveKey);
    else await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key))?.week > week, { key: saveKey, week: oldWeek });
    await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
    await page.locator('[data-cm-cups-view="tiles"]').waitFor();
    assert.equal(await qualification(page).count(), 0);
    assert.equal(await africa(page).count(), 0);
    assert.equal(await page.locator('[data-cm-world-tile="icc"]').count(), 0);
    assert.equal(decodeManager(await managerRaw(page)).annualIntercontinental, undefined);
    console.log('390px: the pre-edition career crossed the same boundary without acquiring future qualification.');
  } finally {
    await context.close();
  }
} finally {
  await browser?.close();
  server?.kill();
}
