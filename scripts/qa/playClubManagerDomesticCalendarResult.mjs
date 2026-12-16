/* Check the dated domestic cup score through the built Club Manager Calendar. */
import '../lib/offlineTransport.cjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { decodeManager, managerRaw, MANAGER_SAVE_KEY as saveKey } from '../lib/clubManagerGoldenPath.mjs';

const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { loadCareer, playNextEntry, startCareer, trimCareer } from './src/lib/clubManager';
    import { entryDatesOf } from './src/lib/clubManagerCalendar';
    import { isoDate } from './src/lib/calDate';
    function seeded<T>(seed: number, run: () => T): T {
      const original = Math.random;
      Math.random = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
      try { return run(); } finally { Math.random = original; }
    }
    export function fixtures() {
      const original = Date.now;
      Date.now = () => Date.UTC(2026, 9, 1);
      try {
        const schedule = seeded(782002, () => {
          let career = startCareer('Real Madrid');
          const week = career.calendar.findIndex(entry => entry.type === 'cup');
          if (week <= 0) throw Error('Expected a scheduled domestic cup fixture.');
          while (career.week < week) {
            const next = playNextEntry(career, { skipHalftime: true, untilWeek: week });
            if (next.state.week <= career.week) throw Error('Did not reach the scheduled cup round.');
            career = next.state;
          }
          if (career.week !== week) throw Error('The simulation skipped the scheduled cup round.');
          return career;
        });
        return [782119, 782112, 782100].map(seed => {
          const next = seeded(seed, () => playNextEntry(schedule, { skipHalftime: true }));
          if (next.kind !== 'match' || !next.report) throw Error('Expected a settled match.');
          const career = loadCareer(JSON.stringify(trimCareer({ ...next.state, inSeasonRatings: true })));
          if (!career) throw Error('Expected an admitted career.');
          return { career, booked: schedule, week: schedule.week, date: isoDate(entryDatesOf(career)[schedule.week]),
            method: next.report.decidedBy, shootoutWon: next.report.shootoutWon };
        });
      } finally { Date.now = original; }
    }
    export { loadCareer, trimCareer };
  ` },
  tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env': '{}' },
});
const { fixtures, loadCareer, trimCareer } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
);
const [won, lost, regulation] = fixtures();
const ownTie = row => row.mine && row.round === 'R16';
const bytesOf = career => JSON.stringify(trimCareer(career));
const opponent = 'Atlético Madrid';
const accepted = [
  ['shootout win', won, 'W 1-1', true, 'Real Madrid'],
  ['shootout loss', lost, 'L 3-3', false, opponent],
  ['regulation', regulation, 'W 2-1', undefined, 'Real Madrid'],
].map(([label, fixture, score, shootoutWon, winner]) => {
  const { career, week, date, method } = fixture;
  const isShootout = shootoutWon !== undefined;
  const log = career.resultLog.find(row => row.week === week);
  const tie = career.cupBracket.find(ownTie);
  assert.equal(date, '2026-09-23');
  assert.deepEqual([log.opp, log.competition, log.res + ' ' + log.score], [opponent, 'cup', score]);
  assert.deepEqual([method, !!tie.pens, tie.winner], [isShootout ? 'pens' : 'regular', isShootout, winner]);
  if (isShootout) assert.equal(fixture.shootoutWon, shootoutWon);
  return { label, career, score, isShootout };
});
const { cupBracket, ...earlier } = won.career;
const conflicting = { ...won.career, cupBracket: cupBracket.map(row => ownTie(row) ? { ...row, winner: opponent } : row) };
assert.equal(cupBracket.filter(ownTie).length, 1);
assert.equal(conflicting.cupBracket.find(ownTie).winner, opponent);
assert.deepEqual({ ...earlier, cupBracket }, won.career, 'The earlier fixture only lacks the cup bracket.');
const restoredBracket = conflicting.cupBracket.map(row => ownTie(row) ? { ...row, winner: won.career.clubName } : row);
assert.deepEqual({ ...conflicting, cupBracket: restoredBracket }, won.career, 'The conflict only changes the own tie winner.');
const cases = [...accepted,
  { label: 'earlier save', career: earlier, score: 'W 1-1', isShootout: false },
  { label: 'conflicting winner', career: conflicting, score: 'W 1-1', isShootout: false },
].map(({ label, career, score, isShootout }) => {
  const bytes = bytesOf(career);
  const admitted = loadCareer(bytes);
  assert.ok(admitted && bytesOf(admitted) === bytes, label + ' codec round trip');
  console.log(label + ' fixture, 23 Sep vs ' + opponent + ', ' + score + (isShootout ? ' on penalties' : ''));
  return { label, score, isShootout, bytes };
});
assert.equal(new Set(cases.map(test => test.bytes)).size, cases.length);
const managedOpening = bytesOf(loadCareer(bytesOf({ ...won.booked, worldId: 'a'.repeat(32), inSeasonRatings: true })));
const managedModes = process.env.CM_DOMESTIC_RECEIPT_MODES?.split(',') ?? [];
assert(managedModes.every(mode => ['quick', 'live', 'calendar'].includes(mode)), 'Unknown managed cup mode.');
const storageControl = process.env.CM_DOMESTIC_RECEIPT_STORAGE;
assert(storageControl === undefined || storageControl === 'ignored-write', 'Unknown managed cup refusal control.');
if (process.env.CM_DOMESTIC_CALENDAR_FIXTURE_ONLY === '1') process.exit(0);

const port = Number(process.env.CM_DOMESTIC_CALENDAR_PORT || 4385);
const site = new URL(process.env.BASE || 'http://127.0.0.1:' + port);
assert(['http:', 'https:'].includes(site.protocol) && ['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname),
  'Use a loopback build.');
const widths = process.env.WIDTH ? [Number(process.env.WIDTH)] : [390, 1280];
assert(widths.every(width => Number.isSafeInteger(width) && width > 0), 'WIDTH must be a positive integer.');
const { chromium } = await import('../lib/playwrightLoader.mjs');
if (managedModes.length) {
  const html = await readFile('dist/index.html', 'utf8');
  const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
  assert(entry, 'A built managed cup entry is required.');
  const sha = createHash('sha256').update(await readFile('dist' + entry)).digest('hex');
  if (process.env.CM_DOMESTIC_RECEIPT_BUNDLE) assert.equal(sha, process.env.CM_DOMESTIC_RECEIPT_BUNDLE.toLowerCase());
  console.log('entry ' + entry + ' sha256 ' + sha);
}
const server = process.env.BASE ? null : spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)],
  { stdio: 'inherit', windowsHide: true });

const openCalendar = async page => {
  await page.getByRole('button').filter({ has: page.getByText('Calendar', { exact: true }) }).click();
  return page.getByTestId('cm-calendar-grid');
};

async function checkManagedCup(browser, width, mode) {
  const context = await browser.newContext({
    viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
      { name: saveKey, value: managedOpening }, { name: 'cookie-consent', value: 'essential' },
    ] }] },
  });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    page.setDefaultTimeout(17000);
    const exactButton = name => page.getByRole('button', { name, exact: true });
    const report = page.getByRole('heading', { name: 'FULL TIME', exact: true });
    const resume = async () => {
      await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
      await page.locator('[data-cm-hub]').waitFor();
    };
    await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
    await resume();
    assert.equal(await managerRaw(page), managedOpening);
    if (mode === 'calendar') {
      const grid = await openCalendar(page);
      await grid.getByRole('button', { name: /^Thu 24 Sep:/ }).click();
    }
    await page.evaluate(({ saveKey, week, storageControl }) => {
      let seed = 782119;
      Math.random = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
      const put = Storage.prototype.setItem;
      window.cupProof = { allow: false, refused: null };
      Storage.prototype.setItem = function(key, value) {
        const proof = window.cupProof;
        if (this === localStorage && key === saveKey && !proof.allow
          && JSON.parse(value).resultLog?.some(row => row.competition === 'cup' && row.week === week)) {
          proof.refused ??= { source: localStorage.getItem(key), candidate: value };
          if (storageControl === 'ignored-write') return;
          throw new DOMException('Managed cup write refusal', 'QuotaExceededError');
        }
        return put.call(this, key, value);
      };
    }, { saveKey, week: won.week, storageControl });

    if (mode === 'calendar') await exactButton('Sim to Thu 24 Sep').click();
    else {
      await page.locator('[data-cm-way="' + mode + '"]').click();
      if (mode === 'live') {
        await exactButton('Skip').click();
        await exactButton('Second half').click();
        await exactButton('Skip').click();
      }
    }
    const retry = exactButton('Retry saving');
    await retry.waitFor();
    const refused = await page.evaluate(() => window.cupProof.refused);
    assert(refused?.source && refused.candidate !== refused.source, 'Native refusal must intercept a real managed result.');
    assert.equal(await managerRaw(page), refused.source);
    const accepted = decodeManager(refused.candidate);
    const result = accepted.resultLog.find(row => row.competition === 'cup' && row.week === won.week);
    assert.equal(result.opp, 'Atlético Madrid');
    assert.equal(mode === 'live' ? await exactButton('Full report').count() : await report.count(), 0, 'CM_REFUSED_CUP_REPORT_PUBLISHED');
    const saved = accepted.managedCupReceipt;
    assert.equal(saved.date, '2026-09-23');
    assert.equal(saved.home, 'Real Madrid');
    assert.equal(saved.away, result.opp);
    assert.equal(saved.homeScore + '-' + saved.awayScore, result.score);
    assert.equal(saved.winner, result.res === 'W' ? saved.home : saved.away);
    if (mode !== 'live') assert.deepEqual([saved.homeScore, saved.awayScore, saved.penalties, saved.winner], [1, 1, true, 'Real Madrid']);
    if (mode === 'live') {
      assert.equal(await retry.count(), 1);
      await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Retry saving');
    }
    await page.evaluate(() => { window.cupProof.allow = true; });
    await retry.click();
    await page.waitForFunction(({ key, value }) => localStorage.getItem(key) === value, { key: saveKey, value: refused.candidate });
    if (mode === 'live') await exactButton('Full report').click();
    await report.waitFor();
    const id = accepted.worldId + ':match:club-manager-copa-r16-2026-v1:r16:Real Madrid:Atlético Madrid';
    const stamp = page.locator('time[data-cm-match-receipt]');
    assert.equal(await stamp.getAttribute('datetime'), '2026-09-23');
    assert.equal(await stamp.getAttribute('data-cm-match-receipt'), id);
    assert.equal(accepted.calendarAdvance?.date, mode === 'calendar' ? '2026-09-24' : undefined);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await resume();
    const grid = await openCalendar(page);
    await grid.getByRole('button', { name: /23 Sep:.*Atlético Madrid.*Copa del Rey.*Round of 16/ }).click();
    const receipt = page.getByTestId('cm-calendar-day').locator('[data-cm-match-receipt]');
    assert.equal(await receipt.getAttribute('data-cm-match-receipt'), id);
    assert((await receipt.innerText()).includes(result.score));
    assert.equal(await managerRaw(page), refused.candidate);
    console.log(width + 'px ' + mode + ': refused Copa Full Time, exact retry, ' + result.score + (saved.penalties ? ' on penalties' : '')
      + ' on Sep 23 and the same accepted date and receipt after reopening.');
  } finally { await context.close(); }
}

let browser;
try {
  for (let i = 0; !(await fetch(new URL('/robots.txt', site), { redirect: 'error' }).then(r => r.ok, () => false)); i++) {
    if (i === 49) throw Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  if (managedModes.length) {
    for (const width of widths) for (const mode of managedModes) await checkManagedCup(browser, width, mode);
  } else for (const width of widths) for (const { label, score, isShootout, bytes } of cases) {
    const test = width + 'px ' + label;
    const context = await browser.newContext({
      viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block',
      storageState: { cookies: [], origins: [{ origin: site.origin, localStorage: [
        { name: saveKey, value: bytes }, { name: 'cookie-consent', value: 'essential' },
      ] }] },
    });
    try {
      await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
      await context.routeWebSocket('**/*', socket => socket.close());
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('/club-manager', site).href, { waitUntil: 'domcontentloaded' });
      for (let read = 0; read < 2; read++) {
        await page.getByTestId('cm-slot-1').getByRole('button', { name: 'Resume Career', exact: true }).click();
        await page.locator('[data-cm-hub]').waitFor();
        assert.ok((await managerRaw(page)) === bytes, test + ' resume preserves exact bytes');
        await page.getByRole('button').filter({ has: page.getByText('Calendar', { exact: true }) }).click();
        const match = page.getByTestId('cm-calendar-grid').getByRole('button', {
          name: /23 Sep:.*Atlético Madrid.*Copa del Rey.*Round of 16/,
        });
        const result = score + (isShootout ? ' on penalties' : '');
        const line = await match.getAttribute('aria-label');
        assert.equal(line?.split(' · ').at(-1), result, test + ' calendar date');
        await match.click();
        const day = (await page.getByTestId('cm-calendar-day').innerText()).replace(/\s+/g, ' ');
        assert(day.includes('23 Sep') && day.includes(opponent) && day.includes('Copa del Rey')
          && day.includes(' · ' + result + ' Already played.'), test + ' selected date: ' + day);
        const month = (await page.getByTestId('cm-calendar-month-list').getByRole('button', {
          name: /23 Sep.*Atlético Madrid/,
        }).innerText()).replace(/\s+/g, ' ');
        assert(month.endsWith(' ' + score + (isShootout ? ' (pens)' : '')), test + ' month row: ' + month);
        assert.ok((await managerRaw(page)) === bytes, test + ' calendar read preserves exact bytes');
        if (read === 0) await page.reload({ waitUntil: 'domcontentloaded' });
      }
      assert.deepEqual(errors, [], test + ' browser errors');
      console.log(test + ' verified on the dated grid, selected day, month row and reload with exact bytes.');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close();
  server?.kill();
}
