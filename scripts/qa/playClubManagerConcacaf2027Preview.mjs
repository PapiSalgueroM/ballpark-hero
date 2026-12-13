/* Verify both Americas previews through a real dated Club Manager turn. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.CM_CONCACAF_PORT || 4376);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const useUpcoming = process.env.CM_CONCACAF_CONTROL === 'upcoming-date';
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { loadCareer, playNextEntry, startCareer } from './src/lib/clubManager';
  import { turnOnNoSack } from './src/lib/clubManagerStart';
  import { entryDatesOf, kickoffOf } from './src/lib/clubManagerCalendar';
  import { ANNUAL_INTERCONTINENTAL_EDITION } from './src/lib/clubIntercontinentalCup';
  import { CONCACAF_2027_PREVIEW } from './src/data/clubManagerConcacaf2027Preview';
  import { libertadores2027CalendarOn } from './src/data/clubManagerLibertadores2027Calendar';
  import { isoDate, parseIsoDate } from './src/lib/calDate';
  import { keyedRng } from './src/lib/keyedRng';
  export { CONCACAF_2027_PREVIEW };
  export const libertadoresOn = date => libertadores2027CalendarOn(parseIsoDate(date));
  export function fixture() {
    const random = Math.random;
    const clock = Date.now;
    try {
      Math.random = keyedRng('cm-annual-icc-qualifier');
      Date.now = () => 1793000000000;
      let state = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
      const day = (career: typeof state) => isoDate(entryDatesOf(career)[career.week - 1] ?? kickoffOf(career));
      while (state.week < state.calendar.length) {
        const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
        if (next.state.week <= state.week) throw Error('The calendar failed to advance.');
        if (day(next.state) >= CONCACAF_2027_PREVIEW.publishedOn) {
          if (next.kind !== 'match') throw Error('Expected the publication boundary to cross on a managed match.');
          return { before: day(state), after: day(next.state), state: loadCareer(JSON.stringify(state)),
            continental: next.state.annualIntercontinental };
        }
        state = next.state;
      }
      throw Error('The opening season did not reach the publication date.');
    } finally { Date.now = clock; Math.random = random; }
  }
` }, bundle: true, write: false, format: 'esm', platform: 'node', define: { 'import.meta.env': '{}' } });
const { fixture, CONCACAF_2027_PREVIEW: preview, libertadoresOn } =
  await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const { state, before, after, continental } = fixture();
assert.ok(before < preview.publishedOn && after >= preview.publishedOn);
assert.equal(libertadoresOn('2026-08-24'), undefined);
assert.equal(libertadoresOn('2026-08-25').rounds.length, 10);
assert.equal(libertadoresOn('2026-12-08').preliminaryDraw, undefined);
assert.equal(libertadoresOn('2026-12-09').preliminaryDraw, '2026-12-17');
const base = { ...state, inSeasonRatings: true };
console.log(`Actual fixture advances Arsenal from ${before} to ${after}, across the ${preview.publishedOn} announcement.`);
if (process.env.CM_CONCACAF_FIXTURE_ONLY === '1') process.exit(0);

// Change exactly the last-reached week index used by the built Cups branch.
let control;
if (useUpcoming) {
  const chunks = readdirSync('dist/assets').filter(file => file.endsWith('.js'));
  const candidates = chunks.map(file => ({ file, source: readFileSync(`dist/assets/${file}`, 'utf8') }))
    .filter(({ source }) => source.includes('data-cm-concacaf-preview') && source.includes('"data-cm-cups-view":"icc"'));
  assert.equal(candidates.length, 1, 'Locate the actual built cups branch and its preview.');
  const { file, source } = candidates[0];
  const marker = source.indexOf('"data-cm-cups-view":"icc"');
  const start = source.lastIndexOf('.at==="icc"', marker);
  const branch = source.slice(start, marker);
  assert.ok(start >= 0 && branch.includes('.week===0'), 'Locate the saved calendar day selection in the Intercontinental branch.');
  const index = '.week-1]';
  assert.equal(branch.split(index).length, 2, 'The control needs exactly one last-played week index.');
  const altered = branch.replace(index, '.week]');
  assert.notEqual(altered, branch);
  control = { path: `/assets/${file}`, body: source.slice(0, start) + altered + source.slice(marker) };
}

const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
const cardFor = page => page.locator('[data-cm-concacaf-preview]');
const libertadores = page => page.locator('[data-cm-libertadores-calendar]');
async function resume(page) {
  await button(page.locator('[data-testid="cm-slot-1"]'), 'Resume Career').click();
  await page.locator('[data-cm-hub]').waitFor();
}
async function cups(page) {
  await page.getByRole('button').filter({ has: page.getByText('Cups', { exact: true }) }).click();
  await page.locator('[data-cm-world-tile="icc"]').click();
  await page.locator('[data-cm-cups-view="icc"]').waitFor();
}
async function review(page) {
  const card = cardFor(page);
  await card.getByText('2027 Concacaf Champions Cup preview', { exact: true }).click();
  await card.getByText('Announced clubs', { exact: true }).click();
  assert.match(await card.innerText(), /named 26 of 27 clubs.*One berth and the bracket were pending/gs);
  assert.deepEqual(await card.locator('dl dd').allInnerTexts(), preview.field.map(([, clubs]) => clubs.join(', ')));
  const table = card.getByRole('table', { name: 'Published 2027 dates' });
  assert.deepEqual(await table.locator('tbody th').allInnerTexts(), preview.rounds.map(([round]) => round));
  assert.deepEqual(await table.locator('time').evaluateAll(times => times.map(time => time.dateTime)),
    preview.rounds.flatMap(([, windows]) => windows.flatMap(([start, end]) => start === end ? [start] : [start, end])));
}

async function reviewLibertadores(page, announced) {
  const card = libertadores(page);
  assert.equal(await card.count(), 1, 'The published Libertadores calendar must be available in Cups.');
  await card.getByText('2027 Copa Libertadores calendar', { exact: true }).click();
  const draws = card.locator('time[datetime="2026-12-17"]');
  assert.equal(await draws.count(), announced ? 1 : 0, 'The preliminary draw follows its separate publication date.');
  if (announced) assert.match(await card.innerText(), /in Luque, Paraguay/);
  const table = card.getByRole('table', { name: 'Published 2027 matchweeks and draws' });
  assert.deepEqual(await table.locator('tbody th').allInnerTexts(), [
    'First qualifying round', 'Second qualifying round', 'Third qualifying round', 'Group draw', 'Group matchweeks',
    'Round of 16 draw', 'Round of 16', 'Quarterfinals', 'Semifinals', 'Final',
  ]);
  assert.deepEqual(await table.locator('time').evaluateAll(times => times.map(time => time.dateTime)), [
    '2027-02-03', '2027-02-10', '2027-02-17', '2027-02-24', '2027-03-03', '2027-03-10', '2027-03-17',
    '2027-04-07', '2027-05-26', '2027-06-02', '2027-08-11', '2027-08-18', '2027-09-08', '2027-09-15',
    '2027-10-13', '2027-10-20', '2027-11-27',
  ]);
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site)).then(response => response.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  for (const width of (process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280])) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: saveKey, value: JSON.stringify(base) }, { name: 'cookie-consent', value: 'essential' },
      ] }] } });
    try {
      let altered = 0;
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== site.origin) return route.abort();
        if (url.pathname === control?.path) {
          altered++;
          return route.fulfill({ body: control.body, contentType: 'application/javascript' });
        }
        return route.continue();
      });
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      await resume(page);
      const parked = await managerRaw(page);
      await cups(page);
      assert.equal(await cardFor(page).count(), useUpcoming ? 1 : 0);
      await reviewLibertadores(page, useUpcoming);
      assert.equal(await managerRaw(page), parked, 'Opening Cups before the published date must preserve the accepted save.');
      if (useUpcoming) {
        assert.equal(altered, 1);
        assert.deepEqual(errors, []);
        console.log(`${width}px control: using the upcoming fixture date showed the preview early on ${before}.`);
        continue;
      }

      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await page.locator('[data-cm-way="quick"]').click();
      await button(page, 'Continue').click();
      await page.waitForFunction(({ key, week }) => JSON.parse(localStorage.getItem(key))?.week > week, { key: saveKey, week: base.week });
      const advanced = await managerRaw(page);
      assert.deepEqual(decodeManager(advanced).annualIntercontinental, continental);
      await cups(page);
      await review(page);
      await reviewLibertadores(page, true);
      assert.equal(await managerRaw(page), advanced, 'Opening the announced preview must preserve the accepted save.');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await resume(page);
      await cups(page);
      await review(page);
      await reviewLibertadores(page, true);
      assert.equal(await managerRaw(page), advanced);
      assert.deepEqual(errors, []);
      console.log(`${width}px: preview revealed after the real match, all 26 clubs and scheduled windows survived, and the save reopened byte for byte.`);
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
