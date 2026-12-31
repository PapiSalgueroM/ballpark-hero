// TZ=UTC node scripts/qa/clubManagerRacing2005.mjs
// September 2005, check Antoñito on both sides of his loan and after a change of job.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, racingEdition05, empoliEdition05, messinaEdition05 } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { joinClubNow } from './src/lib/clubManagerCalendar';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm, keyedRng, worldRosterView } = game;
await game.ensureAllEraRosters();

// --empoli-edition follows both incoming loans and the outgoing Ascoli loan.
const empoli = process.argv.includes('--empoli-edition');
const messina = process.argv.includes('--messina-edition');
const contracts = messina ? [
  ['Messina', 'Juventus', 'Giuseppe Sculli'],
  ['Messina', 'AC Milan', 'Massimo Donati'],
  ['Messina', 'Roma', "Gaetano D'Agostino"],
  ['Messina', 'Udinese', 'Zlatan Muslimović'],
] : empoli ? [
  ['Empoli', 'AC Milan', 'Nicola Pozzi'],
  ['Empoli', 'Fiorentina', 'Christian Riganò'],
  ['Ascoli', 'Empoli', 'Pasquale Foggia'],
] : [['Racing Santander', 'Sevilla', 'Antoñito']];
const clubs = messina ? ['Messina', 'Juventus', 'AC Milan', 'Roma', 'Udinese'] : empoli ? ['Empoli', 'AC Milan', 'Fiorentina', 'Ascoli'] : ['Racing Santander', 'Sevilla', 'Espanyol'];
const log = { matches: 0, reloads: 0, jobs: 0, summers: 0, peakChars: 0 };

function resume(state) {
  const saved = JSON.stringify(cm.trimCareer(state));
  const s = cm.loadCareer(saved);
  assert.ok(s, [state.clubName, state.season, state.week].join(' '));
  assert.equal(s.historicalRoster, messina ? 20050915 : empoli ? 20050913 : 20050911);
  assert.equal(s.budget, state.budget);
  assert.equal(s.westHamReturns05, state.westHamReturns05);
  assert.equal(s.trevisoKeepers, state.trevisoKeepers);
  const identity = p => [p.id, p.name, p.worldRosterKey, p.loanFrom, p.openingLoan];
  assert.deepEqual(s.squad.map(identity), state.squad.map(identity));
  assert.deepEqual(s.loanedOut.map(l => [l.club, identity(l.player)]), state.loanedOut.map(l => [l.club, identity(l.player)]));
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length);
  log.reloads++;
  log.peakChars = Math.max(log.peakChars, saved.length);
  return s;
}

function check(s) {
  for (const contract of contracts) checkRegistration(s, contract);
}

function checkRegistration(s, [host, parent, name]) {
  const tag = [s.clubName, s.season, s.week].join(' ');
  const onLoan = s.season === 1;
  const records = worldRosterView(s).records.filter(r => r.origin.name === name);
  assert.equal(records.length, 1, tag);
  const appearances = clubs.flatMap(c => {
    const names = c === s.clubName ? s.squad.map(p => p.name) : cm.worldRosterFor(s, c).map(p => p.n);
    return names.filter(n => n === name).map(() => c);
  });
  // Riganò has a two-year opening contract. In the manager's Fiorentina
  // career it must expire one full season after he returns from Empoli.
  if (empoli && name === 'Christian Riganò' && s.clubName === 'Fiorentina') {
    assert.equal(records[0].player.contractYears, 3 - s.season, tag);
    if (s.season === 3) {
      assert.equal(records[0].owner, null, tag);
      assert.equal(records[0].status, 'released', tag);
      assert.deepEqual(appearances, [], tag);
      assert.ok(!s.loanedOut.some(l => l.player.name === name));
      assert.ok(!cm.buildMarket(s).some(p => p.name === name));
      const released = cm.freeAgentsAtCurrentRatings(s).filter(f => f.name === name);
      assert.equal(released.length, 1);
      assert.equal(released[0].worldRosterKey, records[0].key);
      assert.equal(released[0].reason, 'expired');
      assert.equal(released[0].since, 3);
      assert.equal(released[0].fromMyClub, true);
      assert.equal(s.retiredNames?.includes(name) ?? false, false);
      console.log('Fiorentina contract expired after a full season back. One unattached player after reload.');
      return;
    }
  }
  assert.equal(records[0].owner, parent, tag);
  assert.deepEqual(appearances, [onLoan ? host : parent], tag);
  const sent = s.loanedOut.filter(l => l.player.name === name);
  assert.deepEqual(sent.map(l => l.club), onLoan && s.clubName === parent ? [host] : [], tag);
  for (const p of [...sent.map(l => l.player), ...s.squad.filter(p => p.name === name)]) {
    assert.equal(p.worldRosterKey, records[0].key, tag);
    assert.equal(p.openingLoan?.endDate, onLoan ? '2006-06-30' : undefined, tag);
  }
  const sold = cm.buildMarket(s).filter(p => p.name === name);
  assert.deepEqual(sold.map(p => p.club), onLoan || s.clubName === parent ? [] : [parent], tag);
  if (onLoan && s.clubName === host) {
    const borrowed = s.squad.find(p => p.name === name);
    assert.equal(borrowed.loanFrom, parent, tag);
    assert.equal(cm.releasePlayer(s, borrowed.id), null);
    assert.equal(cm.loanOutPlayer(s, borrowed.id), null);
    assert.equal(cm.renewContract(s, borrowed.id), null);
  }
}

function summer(state) {
  let s = state;
  for (let i = 0; i < 100; i++) {
    const previous = JSON.stringify(s);
    const tick = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!tick.blocked);
    assert.ok(JSON.stringify(s) === previous);
    if (tick.kind === 'match') log.matches++;
    s = resume(tick.state);
    if (tick.kind !== 'seasonOver') continue;
    check(s);
    const next = resume(cm.startNextSeason(s));
    assert.equal(next.season, state.season + 1);
    check(next);
    log.summers++;
    return next;
  }
  assert.fail('Could not complete season for ' + state.clubName);
}

for (const club of clubs) {
  Math.random = keyedRng((messina ? 'Messina 2005 ' : empoli ? 'Empoli 2005 ' : 'Santander and Sevilla ') + club);
  let s = resume(game.turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, messina ? messinaEdition05 : empoli ? empoliEdition05 : racingEdition05)));
  for (const year of [1, 2]) {
    assert.equal(s.season, year);
    check(s);
    for (let step = 0; step < 8; step++) {
      const result = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!result.blocked);
      if (result.kind === 'match') log.matches++;
      s = resume(result.state);
    }
    check(s);
    const original = JSON.stringify(s);
    for (const move of clubs.filter(c => c !== club)) {
      const switched = resume(acceptJob(game, structuredClone(s), move));
      assert.equal(switched.clubName, move);
      check(switched);
      log.jobs++;
      if (year === 1 && contracts.some(([host, parent]) =>
        (club === host && move === parent) || (club === parent && move === host))) summer(switched);
    }
    assert.ok(JSON.stringify(s) === original);
    s = summer(s);
    console.log(club, 'summer', year, 'ownership, registration and seller checked');
  }
}
assert.equal(log.jobs, messina ? 40 : empoli ? 24 : 12);
assert.equal(log.summers, messina ? 18 : empoli ? 14 : 8);
console.log(messina ? 'Messina loans' : empoli ? 'Empoli loans' : 'Racing Santander and Sevilla', log);
