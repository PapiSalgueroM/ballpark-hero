/** Proof on a disposable linked season, including a real queued transaction and Pause.
 * NBA_CALENDAR_CONTROL=unbounded resumes with the full-season action and must fail the date boundary assertion.
 * NBA_CALENDAR_CONTROL=missing-date-job deletes the target from the first native checkpoint.
 */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'esbuild';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_CALENDAR_PORT || 45267);
const site = new URL(process.env.BASE || `http://127.0.0.1:${port}`);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(site.hostname), 'Use a loopback build.');
const control = process.env.NBA_CALENDAR_CONTROL;
assert(control === undefined || control === 'unbounded' || control === 'missing-date-job', 'Unknown NBA calendar control.');
const width = Number(process.env.WIDTH || 390);
const office = '/nba-front-office?season=shared';
const career = '/nba-my-career?season=shared';
const boundaryCheck = 'Calendar advance must stop on the selected saved round boundary';
const savedTargetCheck = 'The first committed batch must retain its date target';
const model = await build({ entryPoints: ['src/lib/nbaSharedSeason.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { advanceNbaSharedSeason } = await import('data:text/javascript;base64,' + Buffer.from(model.outputFiles[0].text).toString('base64'));
const button = (page, name) => page.getByRole('button', { name, exact: true });
const phase = page => page.locator('[data-shared-season-phase]');
const dates = page => page.locator('[data-shared-calendar-cursor] time');
const read = page => page.evaluate(() => window.calendarProof.read());
const checkpoints = page => page.evaluate(() => window.calendarProof.checkpoints);

function windowFor(calendar, round, count) {
  const start = Date.parse(calendar.regularStart);
  const day = 86_400_000;
  const length = (Date.parse(calendar.regularEnd) - start) / day + 1;
  const offset = index => Math.ceil((index * length) / count);
  const iso = index => new Date(start + index * day).toISOString().slice(0, 10);
  return [iso(offset(round - 1)), iso(offset(round) - 1)];
}

const server = process.env.BASE ? null : spawn(process.execPath,
  ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], { stdio: 'inherit', windowsHide: true });
let browser;
let crossed = false;
let dropped = false;
try {
  for (let attempt = 0; !(await fetch(site).then(response => response.ok, () => false)); attempt++) {
    if (attempt === 49) throw new Error('The loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === site.origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ origin, control }) => {
    if (window.top !== window || location.origin !== origin) return;
    localStorage.setItem('cookie-consent', 'essential');
    const entropy = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = words => {
      if (words instanceof Uint32Array && words.length === 1) { words[0] = 48219; return words; }
      return entropy(words);
    };

    const database = 'dukb-nba-shared-season';
    let connection;
    const open = () => connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const proof = { checkpoints: [], gate: null, refuse: false, refused: 0, dropped: 0 };
    window.calendarProof = proof;
    proof.read = async () => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const request = db.transaction('worlds', 'readonly').objectStore('worlds').get('active');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    };
    proof.hold = async () => {
      const db = await open();
      const tx = db.transaction('worlds', 'readwrite');
      const store = tx.objectStore('worlds');
      const gate = { held: false, release: false, round: null };
      proof.gate = gate;
      // Keep the native transaction active until the real Pause button is pressed.
      const keepAlive = () => {
        const request = store.get('active');
        request.onsuccess = () => {
          gate.held = true;
          gate.round = request.result.league.round;
          if (!gate.release) keepAlive();
        };
      };
      keepAlive();
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (key === 'active' && this.name === 'worlds' && this.transaction.db.name === database) {
        if (proof.refuse) {
          proof.refused++;
          throw new DOMException('Fixture refused the resumed write', 'QuotaExceededError');
        }
        if (control === 'missing-date-job' && value.dateAdvance) {
          delete value.dateAdvance;
          proof.dropped++;
        }
        const saved = { revision: value.revision, round: value.league.round };
        this.transaction.addEventListener('complete', () => proof.checkpoints.push(saved), { once: true });
      }
      return put.call(this, value, key);
    };
  }, { origin: site.origin, control });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(16000);
  await page.goto(new URL(office, site).href);
  await page.getByLabel('Player name').fill('Riley Mercer');
  await page.getByLabel('Team').selectOption('BOS');
  await button(page, 'Start shared season').click();
  await phase(page).filter({ hasText: /^Round 1 of 41/ }).waitFor();
  const opening = await read(page);
  assert.deepEqual(opening.calendar, {
    version: 2, regularStart: '2026-10-20', regularEnd: '2027-04-11', tradeDeadline: '2027-02-11',
    postseason: { start: '2027-04-13', end: '2027-06-25' },
  });
  const count = opening.league.schedule.length;
  const window = round => windowFor(opening.calendar, round, count);
  assert.deepEqual(await dates(page).allTextContents(), window(1));
  const target = 12;
  const end = window(target)[1];

  await button(page, 'Schedule and results').click();
  const upcoming = page.getByRole('list', { name: 'Remaining fixtures' });
  const firstRow = upcoming.getByRole('listitem').first();
  assert.deepEqual(await firstRow.locator('time').allTextContents(), window(1));
  const selection = page.getByLabel('Simulated date to play through');
  await selection.selectOption(end);
  const preview = page.locator('[data-shared-calendar-preview]');
  assert.equal(await preview.innerText(), `Play rounds 1 to 12 through ${end}. This covers 24 games for Boston Celtics.`);
  assert.deepEqual(await checkpoints(page), [{ revision: 0, round: 1 }]);
  assert.deepEqual(await read(page), opening);

  await page.evaluate(() => window.calendarProof.hold());
  await page.waitForFunction(() => window.calendarProof.gate?.held);
  await button(page, 'Sim to date').click();
  const pause = button(page, 'Pause after this batch');
  await pause.waitFor();
  assert.equal(await page.evaluate(() => window.calendarProof.gate.round), 1);
  await pause.click();
  await page.evaluate(() => { window.calendarProof.gate.release = true; });
  await pause.waitFor({ state: 'hidden' });
  const paused = await read(page);
  assert.deepEqual(await checkpoints(page), [{ revision: 0, round: 1 }, { revision: 1, round: 6 }]);
  assert.equal(paused.league.round, 6);
  dropped = await page.evaluate(() => window.calendarProof.dropped === 1);
  assert.equal(paused.dateAdvance?.throughDate, end, savedTargetCheck);
  assert.deepEqual(paused.dateAdvance, {
    version: 1, id: `${opening.id}:nba-2026:date-advance:1-12`, worldId: opening.id,
    season: 2026, startRound: 1, throughRound: 12, throughDate: end,
  });
  assert.equal(await selection.inputValue(), end);
  assert.equal(await preview.innerText(), `Play rounds 6 to 12 through ${end}. This covers 14 games for Boston Celtics.`);

  await page.goto(new URL(career, site).href);
  const pausedNotice = page.locator('[data-shared-date-advance]');
  await pausedNotice.waitFor();
  assert((await pausedNotice.innerText()).includes(end));
  assert.deepEqual(await read(page), paused);
  assert.deepEqual(await checkpoints(page), []);
  await button(page, 'Schedule and results').click();
  assert.equal(await selection.inputValue(), end);
  assert(await selection.isDisabled());
  if (control === 'unbounded') {
    await button(page, 'Back to season').click();
    await button(page, 'Sim regular season').click();
    await button(page, 'Play next postseason round').waitFor();
    crossed = (await read(page)).league.round === count + 1;
  } else {
    await page.evaluate(() => { window.calendarProof.refuse = true; });
    const resume = button(page, 'Resume to date');
    await resume.click();
    await page.getByRole('alert').filter({ hasText: 'The change could not be saved.' }).waitFor();
    assert.equal(await page.evaluate(() => window.calendarProof.refused), 1);
    assert.deepEqual(await read(page), paused);
    assert.deepEqual(await checkpoints(page), []);
    await page.evaluate(() => { window.calendarProof.refuse = false; });
    await resume.click();
    await preview.filter({ hasText: /^Play round 13 through/ }).waitFor();
  }
  const stopped = await read(page);
  assert.equal(stopped.league.round, target + 1, boundaryCheck);
  assert.equal(stopped.dateAdvance, undefined);
  assert.deepEqual(await checkpoints(page), [
    { revision: 2, round: 11 }, { revision: 3, round: 13 },
  ]);
  const expected = advanceNbaSharedSeason(opening, target);
  for (const field of ['league', 'results', 'games', 'calendar']) assert.deepEqual(stopped[field], expected[field]);
  assert.equal(stopped.matchEvents.length, 24);
  assert(stopped.matchEvents.slice(0, 10).every(event => event.actor.kind === 'front-office'));
  assert(stopped.matchEvents.slice(10).every(event => event.actor.kind === 'athlete'));
  assert(stopped.matchEvents.every(event => !('date' in event.timestamp) && !('date' in event.payload)));

  await page.goto(new URL(office, site).href);
  await phase(page).filter({ hasText: /^Round 13 of 41/ }).waitFor();
  assert.deepEqual(await dates(page).allTextContents(), window(13));
  assert.deepEqual(await read(page), stopped);
  assert.deepEqual(await checkpoints(page), []);
  await button(page, 'Sim regular season').click();
  await button(page, 'Play next postseason round').waitFor();
  assert.equal(await dates(page).count(), 0);
  const stageDates = page.locator('[data-shared-postseason-stage-window] time');
  assert.deepEqual(await stageDates.evaluateAll(times => times.map(time => time.dateTime)), ['2027-04-13', '2027-04-16']);
  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor();
  const finished = await read(page);
  await button(page, 'Start next season').click();
  await page.getByText('2027 season', { exact: true }).waitFor();
  const next = await read(page);
  assert.deepEqual(next.calendar, {
    version: 2, regularStart: '2027-10-20', regularEnd: '2028-04-11', tradeDeadline: '2028-02-11',
    postseason: { start: '2028-04-13', end: '2028-06-25' },
  });
  assert.deepEqual(await dates(page).allTextContents(), windowFor(next.calendar, 1, count));
  const archived = next.seasonArchive.at(-1);
  for (const field of ['calendar', 'league', 'results', 'games', 'matchEvents']) assert.deepEqual(archived[field], finished[field]);
  assert.deepEqual(errors, []);
  assert.equal(archived.dateAdvance, undefined);
  console.log(`PASS NBA Shared Season calendar at ${width}px. Reopened the saved date in Player career after round 5, preserved it through quota refusal, stopped at 12 and archived ${archived.results.length} exact scores.`);
} catch (error) {
  const crossedTarget = control === 'unbounded' && crossed && error.code === 'ERR_ASSERTION' && error.message.startsWith(boundaryCheck);
  const droppedTarget = control === 'missing-date-job' && dropped && error.code === 'ERR_ASSERTION' && error.message.startsWith(savedTargetCheck);
  if (crossedTarget) console.error('CONTROL FIRED: resuming without the selected date crossed the target and reached the postseason.');
  if (droppedTarget) console.error('CONTROL FIRED: five rounds committed with the saved date target removed.');
  console.error(error);
  process.exitCode = control && !crossedTarget && !droppedTarget ? 2 : 1;
} finally {
  await browser?.close();
  server?.kill();
}
