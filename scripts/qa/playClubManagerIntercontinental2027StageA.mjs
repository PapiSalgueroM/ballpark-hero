/* Verify both date boundaries in the built Club Manager Cups desk. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CM_ICC_STAGE_A_PORT || 4359);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const plantBook = process.env.CM_ICC_STAGE_A_CONTROL === 'early-scorebook';

const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { loadCareer, finishSeason, playNextEntry, startCareer, startNextSeason } from './src/lib/clubManager';
  import { entryDatesOf } from './src/lib/clubManagerCalendar';
  import { isoDate } from './src/lib/calDate';
  import { ANNUAL_INTERCONTINENTAL_EDITION } from './src/lib/clubIntercontinentalCup';
  import { turnOnNoSack } from './src/lib/clubManagerStart';
  import { keyedRng } from './src/lib/keyedRng';

  export function fixtures() {
    const random = Math.random;
    const clock = Date.now;
    try {
      Math.random = keyedRng('cm-annual-icc-qualifier');
      Date.now = () => 1793000000000;
      let state = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
      const play = career => playNextEntry(career, { skipHalftime: true, noCoach: true });
      for (let i = 0; i < 240 && state.week < state.calendar.length; i++) state = play(state).state;
      if (state.week !== state.calendar.length) throw Error('The first season did not end.');
      state = startNextSeason(finishSeason(state).state);
      const cases = [];
      for (let i = 0; i < 48 && cases.length < 2; i++) {
        const next = play(state);
        const expected = next.state.annualIntercontinental.stageA2027;
        if (expected.matches.length > state.annualIntercontinental.stageA2027.matches.length) {
          if (next.kind !== 'match') throw Error('The cutoff did not precede a managed match.');
          cases.push({ state: loadCareer(JSON.stringify(state)), expected,
            before: isoDate(entryDatesOf(state)[state.week - 1]), after: isoDate(entryDatesOf(next.state)[next.state.week - 1]) });
        }
        state = next.state;
      }
      if (cases.length !== 2) throw Error('Both opening matches must have a separate ordinary fixture boundary.');
      return cases;
    } finally { Date.now = clock; Math.random = random; }
  }
` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' } });
const { fixtures } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const cases = fixtures();
const [playoffCase, cupCase] = cases;
const finalStage = cupCase.expected;
const [playoff, cup] = finalStage.matches;
assert.equal(playoff.home, playoffCase.state.annualIntercontinental.caf2027.champion);
assert.equal(playoff.away, playoffCase.state.annualIntercontinental.ofc2027.qualifier);
assert.equal(cup.home, cupCase.state.annualIntercontinental.afc2027.champion);
assert.equal(cup.away, playoff.winner);
assert.deepEqual(cupCase.state.annualIntercontinental.stageA2027.matches, playoffCase.expected.matches);
for (const [i, date] of ['2027-09-18', '2027-10-09'].entries()) {
  const { state, expected, before, after } = cases[i];
  assert.ok(before < date && after >= date);
  assert.equal(state.annualIntercontinental.stageA2027.matches.length, i);
  assert.equal(expected.matches.length, i + 1);
  console.log(`Fixture ${i + 1}: Arsenal office week ${state.week}, through ${before}, next result ${after}, simulation date ${date}.`);
}
if (process.env.CM_ICC_STAGE_A_FIXTURE_ONLY === '1') process.exit(0);

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const cardFor = page => page.locator('[data-cm-icc-stage-a]');

async function resume(page) {
  await button(page.locator('[data-testid="cm-slot-1"]'), 'Resume Career').click();
  await page.locator('[data-cm-hub]').waitFor();
}

async function cups(page) {
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="icc"]').click();
  await cardFor(page).waitFor();
}

async function bracket(page, scores) {
  const card = cardFor(page);
  await card.getByText('Official 2027 match dates are pending.', { exact: true }).waitFor();
  assert.deepEqual(await card.locator('time').evaluateAll(rows => rows.map(row => row.dateTime)), ['2027-09-18', '2027-10-09']);
  assert.equal(await card.locator('[data-cm-icc-stage-a-result]').count(), scores);
  await card.getByText('Concacaf qualifier vs CONMEBOL qualifier', { exact: true }).waitFor();
  if (scores === 0) await card.getByText(`${playoff.home} vs ${playoff.away}`, { exact: true }).waitFor();
  if (scores < 2) await card.getByText(`${cup.home} vs ${scores === 1 ? playoff.winner : 'Winner of the play-off'}`, { exact: true }).waitFor();
  if (scores === 2) await card.getByText(`Winner of the Derby of the Americas vs ${cup.winner}`, { exact: true }).waitFor();
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    for (const { state, expected } of cases) {
      const scores = expected.matches.length;
      const base = { ...state, inSeasonRatings: true };
      const input = structuredClone(base);
      if (plantBook) {
        input.annualIntercontinental.stageA2027 = finalStage;
        assert.notEqual(JSON.stringify(input), JSON.stringify(base), 'The control must plant at least one complete future result.');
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
        if (plantBook) console.log(`CONTROL INSERTED: full scorebook before match ${scores}.`);
        await bracket(page, scores - 1);
        const early = await managerRaw(page);
        if (!plantBook || early !== JSON.stringify(input)) assert.deepEqual(decodeManager(early), base);

        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume(page);
        await page.locator('[data-cm-way="quick"]').click();
        await button(page, 'Continue').click();
        await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key))?.week > week, { key: saveKey, week: base.week });
        const raw = await managerRaw(page);
        const saved = decodeManager(raw).annualIntercontinental;
        assert.deepEqual(saved, { ...base.annualIntercontinental, stageA2027: expected });
        await cups(page);
        await bracket(page, scores);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === document.documentElement.clientWidth), 'Cups must fit the viewport.');

        await page.reload({ waitUntil: 'domcontentloaded' });
        await resume(page);
        assert.equal(await managerRaw(page), raw, 'Reopening must preserve the accepted career bytes.');
        await cups(page);
        await bracket(page, scores);
        assert.deepEqual(errors, []);
        const match = expected.matches.at(-1);
        console.log(`${width}px: match ${scores}, ${match.home} ${match.homeGoals}-${match.awayGoals} ${match.away}, ${match.winner} advanced. Accepted save reopened exactly.`);
      } finally { await context.close(); }
    }
  }
} finally {
  await browser?.close();
  server?.kill();
}
