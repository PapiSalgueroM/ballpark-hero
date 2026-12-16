/* Open the Asian qualification book after a real Club Manager fixture. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CM_AFC_PORT || 4358);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const plantBook = process.env.CM_AFC_CONTROL === 'early-scorebook';
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { loadCareer, playNextEntry, startCareer, worldSeedOf } from './src/lib/clubManager';
  import { entryDatesOf, kickoffOf } from './src/lib/clubManagerCalendar';
  import { isoDate } from './src/lib/calDate';
  import { AFC_2027_FINALS_WINDOW } from './src/data/clubManagerAfc2027Fixtures';
  import { ANNUAL_INTERCONTINENTAL_EDITION } from './src/lib/clubIntercontinentalCup';
  import { turnOnNoSack } from './src/lib/clubManagerStart';
  import { simulateAfc2027 } from './src/lib/clubManagerAfc2027';
  import { keyedRng } from './src/lib/keyedRng';
  export function fixture() {
    const random = Math.random;
    const clock = Date.now;
    try {
      Math.random = keyedRng('cm-annual-icc-qualifier');
      Date.now = () => 1793000000000;
      let state = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
      const expected = simulateAfc2027(String(worldSeedOf(state)));
      const boundary = AFC_2027_FINALS_WINDOW.end;
      for (let i = 0; i < 240 && state.week < state.calendar.length; i++) {
        const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
        if (next.state.annualIntercontinental?.afc2027) {
          if (next.kind !== 'match') throw Error('The Asian cutoff did not precede a managed match.');
          return { state: loadCareer(JSON.stringify(state)), expected, boundary,
            before: isoDate(entryDatesOf(state)[state.week - 1] ?? kickoffOf(state)),
            after: isoDate(entryDatesOf(next.state)[next.state.week - 1]) };
        }
        state = next.state;
      }
      throw Error('The seeded calendar did not qualify an Asian club.');
    } finally { Date.now = clock; Math.random = random; }
  }
` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' } });
const { fixture } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { state: seeded, expected, boundary, before, after } = fixture();
const base = { ...seeded, inSeasonRatings: true };
assert.ok(before < boundary && after >= boundary && after < '2027-05-31', 'Choose a real match crossing the Asian date ahead of the later competitions.');
assert.equal(base.annualIntercontinental.afc2027, undefined);
assert.equal(expected.leagueMatches.length, 128);
assert.equal(expected.knockout.flatMap(tie => tie.legs).length, 23);
console.log(`Fixture: Arsenal office week ${base.week}, through ${before}, next result ${after}, scheduled Asian finals end ${boundary}.`);
if (process.env.CM_AFC_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const cardFor = page => page.locator('[data-cm-afc-qualifier]');
const label = `${expected.champion} qualified for the 2027 Intercontinental Cup from Asia`;

async function resume(page) {
  await button(page.locator('[data-testid="cm-slot-1"]'), 'Resume Career').click();
  await page.locator('[data-cm-hub]').waitFor();
}

async function cups(page) {
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="icc"]').click();
  await page.locator('[data-cm-cups-view="icc"]').waitFor();
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    const input = structuredClone(base);
    if (plantBook) {
      input.annualIntercontinental.afc2027 = expected;
      assert.notEqual(JSON.stringify(input), JSON.stringify(base), 'The control must plant a complete book before its boundary.');
    }
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: saveKey, value: JSON.stringify(input) }, { name: 'cookie-consent', value: 'essential' },
      ] }] } });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      await resume(page);
      await cups(page);
      if (plantBook) console.log('CONTROL INSERTED: a complete Asian book was planted before its date.');
      assert.equal(await cardFor(page).count(), 0, 'No Asian results should appear before the first due game.');
      const earlyRaw = await managerRaw(page);
      if (plantBook && earlyRaw !== JSON.stringify(input)) {
        const clean = decodeManager(earlyRaw);
        const changed = [...new Set([...Object.keys(base), ...Object.keys(clean)])].filter(key => !isDeepStrictEqual(base[key], clean[key]));
        assert.deepEqual(changed, [], 'Cleaning the planted book must preserve all other game fields.');
      } else if (!plantBook) assert.equal(decodeManager(earlyRaw).annualIntercontinental.afc2027, undefined);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await page.locator('[data-cm-way="quick"]').click();
      await button(page, 'Continue').click();
      await page.waitForFunction(key => !!JSON.parse(localStorage.getItem(key))?.annualIntercontinental?.afc2027, saveKey);
      const settled = await managerRaw(page);
      const saved = decodeManager(settled);
      assert.deepEqual(saved.annualIntercontinental.afc2027, expected);
      assert.deepEqual(saved.annualIntercontinental.openingMatches, base.annualIntercontinental.openingMatches);
      assert.equal(saved.annualIntercontinental.caf2027, undefined);
      assert.equal(saved.annualIntercontinental.ofc2027, undefined);
      await cups(page);
      const card = cardFor(page);
      await card.getByText(label, { exact: true }).click();
      for (const [region, record] of Object.entries(expected.regions)) {
        await card.getByText(`${region} region`, { exact: true }).click();
        const rows = await card.getByRole('table', { name: `${region} league table` }).locator('tbody tr').allInnerTexts();
        assert.deepEqual(rows.map(row => row.replace(/\s+/g, ' ').trim()), record.table.map(row => `${row.club} ${row.points} ${row.goalDifference}`));
        await card.getByText(`${region} league scores`, { exact: true }).click();
        assert.equal(await card.getByRole('list', { name: `${region} league results` }).locator(':scope > li').count(), 64);
      }
      await card.getByText('Asian knockout scores', { exact: true }).click();
      const knockouts = card.getByRole('list', { name: 'AFC Champions League Elite knockout results' });
      assert.equal(await knockouts.locator(':scope > li').count(), 15);
      assert.equal(await knockouts.locator('ul > li').count(), 23);
      assert.match(await knockouts.getByRole('list', { name: 'Final scores', exact: true }).innerText(), /Fri 23 Apr to Sat 1 May/);
      assert.equal(await page.locator('[data-cm-caf-qualifier], [data-cm-ofc-qualifier]').count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth), 'Cups must fit the viewport.');

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      assert.ok(await managerRaw(page) === settled, 'Reopening must preserve the exact accepted career bytes.');
      await cups(page);
      await cardFor(page).getByText(label, { exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(`${width}px: ${expected.champion} qualified in season one, 128 league scores and 23 knockout games, accepted book exact after reopening.`);
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
