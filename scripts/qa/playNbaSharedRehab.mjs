import assert from 'node:assert/strict';
import { playNbaSharedPostseasonRounds } from './nbaSharedPostseasonBrowser.mjs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from '../lib/playwrightLoader.mjs';

const port = Number(process.env.NBA_SHARED_REHAB_PORT || 45196);
const width = Number(process.env.WIDTH || 390);
const origin = 'http://127.0.0.1:' + port;
const control = process.env.NBA_SHARED_REHAB_CONTROL;
assert(control === undefined || control === 'skip-session' || control === 'drop-diagnosis', 'Unknown rehab control.');
const career = '/nba-my-career?season=shared';
const office = '/nba-front-office?season=shared';
const receipt = 'Round 2 rehab cut recovery from 2 rounds to 1.';
const diagnosis = 'Round 1 · Initial recovery estimate 2 rounds';
const server = spawn(process.execPath, ['scripts/lib/hostLikeServer.mjs', 'dist', String(port)], {
  stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true,
});
let browser;
let context;

function readShared(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('dukb-nba-shared-season', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('worlds', 'readonly');
      const get = tx.objectStore('worlds').get('active');
      get.onsuccess = () => resolve(get.result);
      get.onerror = () => reject(get.error);
      tx.oncomplete = () => db.close();
    };
  }));
}

async function waitForWorld(page, predicate, label) {
  for (let tries = 0; tries < 200; tries++) {
    const world = await readShared(page);
    if (world && predicate(world)) return world;
    await delay(100);
  }
  throw new Error(label + ' did not save.');
}

const player = world => world.league.teams[world.team].players.find(row => row.id === world.athleteId);
const bytes = world => JSON.stringify(world);

try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => reject(new Error('Loopback server exited with ' + code)));
  });
  browser = await chromium.launch({ headless: true });
  context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.addInitScript(site => {
    if (location.origin !== site) return;
    localStorage.setItem('cookie-consent', 'essential');
    const random = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = words => {
      if (words instanceof Uint32Array && words.length === 1) { words[0] = 26; return words; }
      return random(words);
    };
  }, origin);
  const page = await context.newPage();
  page.setDefaultTimeout(16000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  async function switchRole(name, path) {
    const link = page.getByRole('link', { name });
    await link.click();
    await page.waitForURL(origin + path);
    await link.and(page.locator('[aria-current="page"]')).waitFor();
  }
  await page.goto(origin + career);
  await page.getByLabel('Player name').fill('Riley Mercer');
  await page.getByLabel('Team').selectOption('BOS');
  await page.getByRole('button', { name: 'Start shared season' }).click();
  const opening = await waitForWorld(page, world => world.league.round === 1, 'Opening roster');
  assert.equal(player(opening).out, 0);
  assert.equal(opening.rehabSessions, undefined);
  assert.equal(opening.injuryEvents, undefined);
  await page.evaluate(drop => {
    const put = IDBObjectStore.prototype.put;
    const proof = { refuse: true, refused: 0, dropped: 0 };
    window.injuryProof = proof;
    IDBObjectStore.prototype.put = function (value, key) {
      if (this.name !== 'worlds' || this.transaction.db.name !== 'dukb-nba-shared-season'
        || value.revision !== 1 || value.injuryEvents?.length !== 1) return put.call(this, value, key);
      if (proof.refuse) {
        proof.refused++;
        throw new DOMException('Proof refusal', 'QuotaExceededError');
      }
      if (drop) {
        value = { ...value };
        delete value.injuryEvents;
        proof.dropped++;
      }
      return put.call(this, value, key);
    };
  }, control === 'drop-diagnosis');
  const play = page.getByRole('button', { name: 'Play next round' });
  await play.click();
  await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
  assert.equal(bytes(await readShared(page)), bytes(opening));
  assert.equal(await page.getByText('Injury history', { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => window.injuryProof.refused), 1);
  await page.evaluate(() => { window.injuryProof.refuse = false; });
  await play.click();
  const injured = await waitForWorld(page, world => world.league.round === 2, 'First round');
  assert.equal(injured.revision, opening.revision + 1);
  assert.equal(player(injured).out, 2, 'The ordinary round causes the modeled injury.');
  assert.deepEqual(injured.games.map(game => game.minutes[injured.athleteId] ?? 0), [0, 0]);
  if (control === 'drop-diagnosis') {
    assert.equal(await page.evaluate(() => window.injuryProof.dropped), 1);
    assert.equal(injured.injuryEvents, undefined);
    console.error('CONTROL FIRED: the injured athlete and both boxes persisted after the actual diagnosis was removed.');
  }
  const diagnosisId = `${injured.id}:nba-2026:round-1:diagnose-injury`;
  assert.deepEqual(injured.injuryEvents, [{
    kind: 'InjuryDiagnosed', version: 1, id: diagnosisId, worldId: injured.id,
    actor: { kind: 'simulation', id: `${injured.id}:simulation` },
    subject: { kind: 'athlete', id: `${injured.id}:athlete:${injured.athleteId}` },
    timestamp: { season: 2026, round: 1 },
    source: { adapter: 'nba-shared-season', edition: 'nba-2026', commandId: diagnosisId, action: 'diagnose-injury' },
    references: { club: 'BOS' }, payload: { initialRecoveryRounds: 2 },
  }], 'The accepted injury must keep its diagnosis.');
  async function checkDiagnosis() {
    const line = page.getByText(diagnosis, { exact: true });
    if (!(await line.isVisible())) await page.getByText('Injury history', { exact: true }).click();
    await line.waitFor();
    assert.equal(await line.count(), 1);
  }
  await checkDiagnosis();
  const injuredBytes = bytes(injured);
  const nextFixture = injured.league.schedule[injured.league.round - 1].find(fixture => fixture.split('-').includes(injured.team));
  const opponent = injured.league.teams[nextFixture?.split('-').find(team => team !== injured.team)];
  assert(opponent, 'The stored slate identifies the first next-round opponent.');
  assert.equal(opponent.wins + opponent.losses, 2, 'The opponent already has two settled league outcomes.');
  const opponentRecord = `Opponent record · ${opponent.wins} ${opponent.wins === 1 ? 'win' : 'wins'}, ${opponent.losses} ${opponent.losses === 1 ? 'loss' : 'losses'}`;
  const recordLine = page.locator('[data-simulation-opponent-record]');

  await switchRole('Front office', office);
  await page.getByText('2 injury rounds remaining', { exact: true }).waitFor();
  await checkDiagnosis();
  assert.equal(await recordLine.innerText(), opponentRecord);
  assert.equal(await page.getByRole('button', { name: 'Rehab session' }).count(), 0);
  assert.equal(bytes(await readShared(page)), injuredBytes);
  await switchRole('Player career', career);
  const rehab = page.getByRole('button', { name: 'Rehab session' });
  await rehab.waitFor();
  assert.equal(await recordLine.innerText(), opponentRecord);
  assert.equal(bytes(await readShared(page)), injuredBytes);
  assert(await page.getByRole('button', { name: 'Train player' }).isDisabled());

  if (control === 'skip-session') {
    assert.equal(injured.rehabSessions, undefined);
    console.log('CONTROL FIRED: played the same next round without using the available rehab session.');
  } else {
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      window.refuseRehab = true;
      IDBObjectStore.prototype.put = function (value, key) {
        if (this.name === 'worlds' && value.rehabSessions?.length && window.refuseRehab) {
          throw new DOMException('Proof refusal', 'QuotaExceededError');
        }
        return put.call(this, value, key);
      };
    });
    await rehab.click();
    await page.getByRole('alert').filter({ hasText: 'could not be saved' }).waitFor();
    assert.equal(bytes(await readShared(page)), injuredBytes);
    await page.evaluate(() => { window.refuseRehab = false; });
    await rehab.click();
    await page.getByText(receipt, { exact: true }).waitFor();
    const treated = await readShared(page);
    assert.equal(treated.revision, injured.revision + 1);
    assert.equal(treated.trainingSessions, injured.trainingSessions + 1);
    assert.deepEqual(player(treated), { ...player(injured), out: 1 });
    assert.deepEqual(treated.games, injured.games);
    assert.deepEqual(treated.results, injured.results);
    assert.deepEqual(treated.rehabSessions, [{ athleteId: injured.athleteId, round: 2, from: 2, to: 1 }]);
    assert.deepEqual(treated.injuryEvents, injured.injuryEvents);
    assert.equal(await rehab.count(), 0);
    await switchRole('Front office', office);
    await page.reload();
    await page.getByText('1 injury round remaining', { exact: true }).waitFor();
    await page.getByText(receipt, { exact: true }).waitFor();
    await checkDiagnosis();
    assert.equal(bytes(await readShared(page)), bytes(treated));
  }

  await page.getByRole('button', { name: 'Play next round' }).click();
  const returned = await waitForWorld(page, world => world.league.round === 3, 'Second round');
  const minutes = returned.games.slice(-2).map(game => game.minutes[returned.athleteId] ?? 0);
  if (control === 'skip-session') {
    assert.deepEqual(minutes, [0, 0], 'The untreated injury still prevents play in both fixtures.');
    assert.equal(returned.rehabSessions, undefined);
  }
  assert.deepEqual(minutes, [30, 30], 'Rehab returns the athlete to the rotation for both second-round fixtures.');
  assert.deepEqual(returned.games.slice(0, 2), injured.games);
  await page.getByRole('button', { name: 'Sim regular season' }).click();
  await playNbaSharedPostseasonRounds(page);
  const startNext = page.getByRole('button', { name: 'Start next season', exact: true });
  await startNext.waitFor();
  const completed = await readShared(page);
  await startNext.click();
  const wrapped = await waitForWorld(page, world => world.league.season === 2027, 'Next season');
  assert.deepEqual(wrapped.seasonArchive[0].rehabSessions, returned.rehabSessions);
  assert.equal(wrapped.rehabSessions, undefined);
  assert.deepEqual(wrapped.seasonArchive[0].injuryEvents, completed.injuryEvents);
  assert.deepEqual(wrapped.seasonArchive[0].injuryEvents[0], injured.injuryEvents[0]);
  assert.equal(wrapped.injuryEvents, undefined);
  for (const route of [office, career]) {
    await page.goto(origin + route);
    await page.getByRole('button', { name: 'Season archive' }).click();
    await page.getByText('Rehab history', { exact: true }).click();
    await page.getByText(receipt, { exact: true }).waitFor();
    await checkDiagnosis();
    assert.equal(bytes(await readShared(page)), bytes(wrapped));
  }
  assert.deepEqual(errors, []);
  console.log(`PASS NBA Shared Season injury and rehab at ${width}px. A refused injury save kept exact bytes, the accepted diagnosis and one rehab session reopened in both roles after rollover, and the athlete regained regular minutes.`);
} finally {
  await context?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const ended = once(server, 'exit');
    server.kill();
    await ended;
  }
}
