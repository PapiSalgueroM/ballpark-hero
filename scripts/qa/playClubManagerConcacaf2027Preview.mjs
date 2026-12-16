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
const handoff = process.env.CM_CONCACAF_HANDOFF === '1';
const clearPublication = process.env.CM_CONCACAF_CONTROL === 'unrecorded-handoff';
assert(!clearPublication || handoff, 'The publication control needs the accepted Nantes appointment.');
assert(!useUpcoming || !handoff, 'The upcoming-date control needs the pre-announcement Arsenal fixture.');
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
  import { applyForJob, loadCareer, playNextEntry, startCareer } from './src/lib/clubManager';
  import { turnOnNoSack } from './src/lib/clubManagerStart';
  import { entryDatesOf, joinClubNow, kickoffOf } from './src/lib/clubManagerCalendar';
  import { ANNUAL_INTERCONTINENTAL_EDITION } from './src/lib/clubIntercontinentalCup';
  import { CONCACAF_2027_PREVIEW } from './src/data/clubManagerConcacaf2027Preview';
  import { libertadores2027CalendarOn } from './src/data/clubManagerLibertadores2027Calendar';
  import { isoDate, parseIsoDate } from './src/lib/calDate';
  import { keyedRng } from './src/lib/keyedRng';
  export { CONCACAF_2027_PREVIEW };
  export const libertadoresOn = date => libertadores2027CalendarOn(parseIsoDate(date));
  export function fixture(handoff) {
    const random = Math.random;
    const clock = Date.now;
    try {
      Math.random = keyedRng('cm-annual-icc-qualifier');
      Date.now = () => 1793000000000;
      let state = turnOnNoSack(startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined,
        { intercontinentalEdition: ANNUAL_INTERCONTINENTAL_EDITION }));
      const day = (career: typeof state) => isoDate(entryDatesOf(career)[career.week - 1] ?? kickoffOf(career));
      while (state.week < state.calendar.length) {
        if (handoff && day(state) === '2026-11-28' && !state.jobHunt?.open) {
          Math.random = () => 0;
          const applied = applyForJob(state, 'Nantes');
          if (!applied) throw Error('Expected the original Nantes application to go out.');
          state = applied;
          Math.random = keyedRng('cm-annual-icc-qualifier');
        }
        const next = playNextEntry(state, { skipHalftime: true, noCoach: true });
        if (next.state.week <= state.week) throw Error('The calendar failed to advance.');
        if (day(next.state) >= CONCACAF_2027_PREVIEW.publishedOn) {
          if (next.kind !== 'match') throw Error('Expected the publication boundary to cross on a managed match.');
          if (handoff) {
            if (next.state.jobHunt?.open?.status !== 'accepted'
              || !next.state.inbox.some(message => message.options.some(option => option.effect === 'joinNow'))) {
              throw Error('Expected a real accepted offer in the Arsenal inbox.');
            }
            const joined = joinClubNow(next.state);
            const state = joined && loadCareer(JSON.stringify(joined));
            if (state?.clubName !== 'Nantes') throw Error('Expected to reopen the accepted Nantes move.');
            return { before: '2026-12-05', after: day(next.state), state, joinedDay: day(state) };
          }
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
const { state, before, after, continental, joinedDay } = fixture(handoff);
assert.ok(before < preview.publishedOn && after >= preview.publishedOn);
assert.equal(libertadoresOn('2026-08-24'), undefined);
assert.equal(libertadoresOn('2026-08-25').rounds.length, 10);
assert.equal(libertadoresOn('2026-12-08').preliminaryDraw, undefined);
assert.equal(libertadoresOn('2026-12-09').preliminaryDraw, '2026-12-17');
const base = { ...state, inSeasonRatings: true };
if (handoff) {
  assert.equal(joinedDay, '2026-12-05');
  assert.equal(base.annualIntercontinental.publicationThrough, after);
  if (clearPublication) {
    const prior = JSON.stringify(base.annualIntercontinental);
    base.annualIntercontinental = { ...base.annualIntercontinental };
    delete base.annualIntercontinental.publicationThrough;
    assert.notEqual(JSON.stringify(base.annualIntercontinental), prior);
  }
}
console.log(`Actual fixture advances Arsenal from ${before} to ${after}, across the ${preview.publishedOn} announcement.`);
if (handoff) console.log(`The accepted Nantes job retains ${after} for publications with a domestic calendar at ${joinedDay}.`);
if (process.env.CM_CONCACAF_FIXTURE_ONLY === '1') process.exit(0);

// Change exactly the last-reached week index used by the built Cups branch.
let control;
if (useUpcoming) {
  const chunks = readdirSync('dist/assets').filter(file => file.endsWith('.js'));
  const lastReached = /([$\w]+)\.week===0\?[$\w]+\(\1\):[$\w]+\(\1\)\[\1\.week-1\](?=[;,](?:const )?[$\w]+=\1\.annualIntercontinental\.publicationThrough)/g;
  const candidates = chunks.flatMap(file => {
    const source = readFileSync(`dist/assets/${file}`, 'utf8');
    return [...source.matchAll(lastReached)].map(([selection]) => ({ file, source, selection }));
  });
  assert.equal(candidates.length, 1, 'Locate the built publication reader and its unique reached-day selection.');
  const { file, source, selection } = candidates[0];
  const body = source.replace(selection, selection.replace('.week-1]', '.week]'));
  assert.notEqual(body, source);
  assert(!body.includes(selection));
  control = { path: `/assets/${file}`, body };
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
      if (handoff) {
        for (let read = 0; read < 2; read++) {
          assert.equal(decodeManager(parked).clubName, 'Nantes');
          await cups(page);
          assert.equal(await cardFor(page).count(), clearPublication ? 0 : 1);
          if (!clearPublication) await review(page);
          await reviewLibertadores(page, !clearPublication);
          assert.equal(await managerRaw(page), parked, 'Viewing the Nantes calendar leaves the admitted save exact.');
          if (read === 0) {
            await page.reload({ waitUntil: 'domcontentloaded' });
            await resume(page);
          }
        }
        assert.deepEqual(errors, []);
        console.log(`${width}px: both publications ${clearPublication ? 'stay hidden in the removed-field control' : 'stay visible after the Nantes move and reload'}.`);
        continue;
      }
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
