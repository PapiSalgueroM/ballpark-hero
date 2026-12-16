/** Prove linked NBA training, retry and archival against a built app and native IndexedDB. */
import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const width = Number(process.env.WIDTH || 390);
const port = Number(process.env.NBA_TRAINING_PORT || 45275);
const origin = `http://127.0.0.1:${port}`;
const career = origin + '/nba-my-career?season=shared';
const office = origin + '/nba-front-office?season=shared';
const control = process.env.NBA_TRAINING_CONTROL;
assert(!control || ['drop-event', 'no-calendar'].includes(control), 'Unknown training proof control.');
const calendarLess = control === 'no-calendar';
const eventCheck = 'The committed rating change must keep its TrainingCompleted event';
const athlete = world => world.league.teams.BOS.players.find(player => player.id === world.athleteId);
const bytes = JSON.stringify;
const button = (page, name) => page.getByRole('button', { name, exact: true });
const read = page => page.evaluate(() => new Promise((resolve, reject) => {
  const open = indexedDB.open('dukb-nba-shared-season', 1);
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const db = open.result;
    const transaction = db.transaction('worlds', 'readonly');
    const request = transaction.objectStore('worlds').get('active');
    transaction.oncomplete = () => { db.close(); resolve(request.result); };
    transaction.onabort = () => { db.close(); reject(transaction.error); };
  };
}));

const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: 'inherit', windowsHide: true,
});
let browser;
let context;
let controlFired = false;
try {
  for (let tries = 0; !(await fetch(origin + '/robots.txt').then(response => response.ok, () => false)); tries++) {
    if (tries === 49) throw new Error('Loopback build did not start.');
    await delay(200);
  }
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(({ site, control }) => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = 48219; return values; }
      return random(values);
    };
    const proof = { refuse: true, rejected: 0, dropped: 0, calendarDropped: 0, written: [] };
    window.nbaTrainingProof = proof;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season') return put.call(this, value, key);
      const firstTraining = value.league.round === 1 && value.trainingSessions === 1 && value.revision === 1;
      if (firstTraining && proof.refuse) {
        proof.rejected++;
        throw new DOMException('Proof quota exceeded', 'QuotaExceededError');
      }
      const removeEvent = firstTraining && control === 'drop-event' && value.trainingEvents?.length;
      const removeCalendar = value.revision === 0 && control === 'no-calendar' && value.calendar;
      const stored = removeEvent || removeCalendar ? { ...value } : value;
      if (removeEvent) {
        delete stored.trainingEvents;
        proof.dropped++;
      }
      if (removeCalendar) {
        delete stored.calendar;
        proof.calendarDropped++;
      }
      const request = put.call(this, stored, key);
      this.transaction.addEventListener('complete', () => proof.written.push([key, value.revision]), { once: true });
      return request;
    };
  }, { site: origin, control });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(25000);
  await page.goto(career);
  await page.getByLabel('Player name').fill('Riley Mercer');
  await page.getByLabel('Team').selectOption('BOS');
  await button(page, 'Start shared season').click();
  const train = button(page, 'Train player');
  await train.waitFor();
  const opening = await read(page);
  if (calendarLess) {
    assert.equal(await page.evaluate(() => window.nbaTrainingProof.calendarDropped), 1);
    assert.equal(opening.calendar, undefined);
    await page.reload();
    await train.waitFor();
    assert.equal(bytes(await read(page)), bytes(opening));
  } else {
    assert(opening.calendar?.regularStart);
  }
  const openingWrites = calendarLess ? [] : [['active', 0]];
  const datesIn = locator => locator.evaluateAll(times => times.map(time => time.dateTime));
  const openingDates = await datesIn(page.locator('[data-shared-calendar-cursor] time'));
  if (calendarLess) assert.deepEqual(openingDates, []);
  else {
    assert.equal(openingDates.length, 2);
    assert.equal(openingDates[0], opening.calendar.regularStart);
  }
  const player = athlete(opening);
  assert.equal(player.out, 0);
  assert(player.ovr < player.pot);
  assert.equal(opening.trainingEvents, undefined);
  assert.equal(opening.trainingSessions, 0);

  await train.click();
  await page.getByRole('alert').filter({ hasText: 'The change could not be saved.' }).waitFor();
  assert.equal(bytes(await read(page)), bytes(opening));
  assert.equal(await page.getByText('Training history', { exact: true }).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.nbaTrainingProof), { refuse: true, rejected: 1, dropped: 0, calendarDropped: 0, written: openingWrites });
  await page.evaluate(() => { window.nbaTrainingProof.refuse = false; });
  await train.click();
  await page.getByText('1 of 6 preparation sessions used.', { exact: false }).waitFor();
  const trained = await read(page);
  assert.equal(trained.revision, opening.revision + 1);
  assert.equal(trained.trainingSessions, 1);
  assert.equal(trained.trainedRound, opening.league.round);
  assert.deepEqual(athlete(trained), { ...player, ovr: player.ovr + 1 });
  assert.deepEqual(trained.results, opening.results);
  assert.deepEqual(trained.games, opening.games);
  assert.deepEqual(await page.evaluate(() => window.nbaTrainingProof.written), [...openingWrites, ['active', 1]]);
  const edition = `nba-${opening.league.season}`;
  const commandId = `${opening.id}:${edition}:round-1:train-athlete`;
  const person = { kind: 'athlete', id: `${opening.id}:athlete:${opening.athleteId}` };
  if (control === 'drop-event') {
    assert.equal(await page.evaluate(() => window.nbaTrainingProof.dropped), 1);
    assert.equal(trained.trainingEvents, undefined);
    controlFired = true;
  }
  assert.deepEqual(trained.trainingEvents, [{
    kind: 'TrainingCompleted', version: 1, id: commandId, worldId: opening.id,
    actor: person, subject: person, timestamp: { season: opening.league.season, round: 1 },
    source: { adapter: 'nba-shared-season', edition, commandId, action: 'train-athlete' },
    references: { club: 'BOS' }, payload: { overallBefore: player.ovr, overallAfter: player.ovr + 1 },
  }], eventCheck);

  const receipt = page.getByRole('listitem').filter({ hasText: `Round 1 · Overall ${player.ovr} to ${player.ovr + 1}` });
  const history = page.getByText('Training history', { exact: true });
  const checkHistory = async () => {
    await history.click();
    await receipt.waitFor();
    assert.deepEqual(await datesIn(receipt.locator('[data-shared-training-window] time')), openingDates,
      'Training history must show the saved simulated round interval when its edition has a calendar');
  };
  await checkHistory();
  assert(await train.isDisabled());
  await train.evaluate(element => element.click());
  assert.equal(bytes(await read(page)), bytes(trained));
  assert.deepEqual(await page.evaluate(() => window.nbaTrainingProof.written), [...openingWrites, ['active', 1]]);
  await page.getByRole('link', { name: 'Front office', exact: true }).click();
  await page.waitForURL(office);
  await page.reload();
  await checkHistory();
  assert.equal(await train.count(), 0);
  assert.equal(bytes(await read(page)), bytes(trained));
  assert.deepEqual(await page.evaluate(() => window.nbaTrainingProof.written), []);

  await button(page, 'Sim regular season').click();
  await playNbaSharedPostseasonRounds(page);
  await button(page, 'Start next season').waitFor();
  const finished = await read(page);
  assert.equal(finished.phase, 'complete');
  assert.deepEqual(finished.trainingEvents, trained.trainingEvents);
  await button(page, 'Start next season').click();
  await page.getByText(`${opening.league.season + 1} season`, { exact: true }).waitFor();
  const next = await read(page);
  assert.equal(next.id, opening.id);
  assert.equal(next.trainingEvents, undefined);
  assert.equal(next.trainingSessions, 0);
  assert.deepEqual(next.seasonArchive[0].trainingEvents, trained.trainingEvents);
  assert.deepEqual(next.seasonArchive[0].results, finished.results);
  assert.deepEqual(next.seasonArchive[0].calendar, opening.calendar);
  assert.notEqual(next.calendar.regularStart, openingDates[0]);
  for (const route of [office, career]) {
    await page.goto(route);
    await button(page, 'Season archive').click();
    await checkHistory();
    assert.equal(await receipt.count(), 1);
    assert.equal(bytes(await read(page)), bytes(next));
    assert.deepEqual(await page.evaluate(() => window.nbaTrainingProof.written), []);
  }
  assert.deepEqual(errors, []);
  console.log(`PASS NBA training at ${width}px. Quota refusal kept the opening bytes, retry raised ${player.ovr} to ${player.ovr + 1} once, and both roles reopened the saved event after rollover.`);
  console.log(calendarLess ? 'CONTROL PASSED: A saved edition without a calendar still shows its training event, with no date interval.'
    : `PASS Simulated training round ${openingDates.join(' to ')} was the same in active and archived editions.`);
} catch (error) {
  const fired = controlFired && error.code === 'ERR_ASSERTION' && error.message.startsWith(eventCheck);
  if (fired) console.error('CONTROL FIRED: IndexedDB committed the rating change after the training event was removed.');
  console.error(error);
  process.exitCode = control === 'drop-event' && !fired ? 2 : 1;
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
