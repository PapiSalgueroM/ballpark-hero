// TZ=UTC node scripts/qa/clubManagerFrance2005.mjs
// Cross both sides of the three June 2006 returns when changing clubs.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, latest } from './clubManagerEraContinuity.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';`
  },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, isoDate, entryDatesOf, keyedRng, turnOnNoSack } = game;

const clubs = ['AC Ajaccio', 'Le Mans', 'Juventus', 'Lens'];
const contracts = [
  ['Daouda Jabi', 'AC Ajaccio', 'Lens'],
  ['Davide Chiumiento', 'Le Mans', 'Juventus'],
  ['Luigi Lavecchia', 'Le Mans', 'Juventus'],
];
const counts = { matches: 0, jobs: 0, reloads: 0, summers: 0, peaks: 0 };
function date(s) {
  const next = entryDatesOf(s)[s.week];
  const day = next ? isoDate(next) : (2005 + s.season) + '-06-30';
  return s.loanHandover05 && s.loanHandover05 > day ? s.loanHandover05 : day;
}
function resume(state, full = false) {
  const day = date(state);
  const where = [state.clubName, state.season, state.week, day].join(' ');
  const saved = JSON.stringify(cm.trimCareer(state));
  const s = cm.loadCareer(saved);
  assert.ok(s, 'Reload refused ' + where);
  counts.reloads++;
  counts.peaks = Math.max(counts.peaks, saved.length);
  assert.equal(s.historicalRoster, 20050919);
  assert.equal(s.budget, state.budget);
  const identity = x => x.squad.map(p => [p.id, p.name, p.worldRosterKey, p.loanFrom, p.openingLoan]);
  assert.deepEqual(identity(s), identity(state), where);
  assert.equal(new Set(s.squad.map(p => p.id)).size, s.squad.length, where);
  const market = full ? cm.buildMarket(s) : null;
  const records = game.worldRosterView(s).records;
  for (const [name, club, owner] of contracts) {
    const tag = where + ' ' + name;
    const record = records.filter(r => r.origin.name === name);
    assert.equal(record.length, 1, tag);
    if (s.season > 2) continue;
    const borrowed = s.season === 1;
    assert.equal(record[0].owner, owner, tag);
    const playing = borrowed ? club : owner;
    const held = s.squad.filter(p => p.name === name);
    const away = s.loanedOut.filter(l => l.player.name === name);
    assert.equal(held.length, Number(s.clubName === playing), tag);
    assert.equal(away.length, Number(borrowed && s.clubName === owner), tag);
    if (held.length) {
      const p = held[0];
      assert.equal(p.worldRosterKey, record[0].key, tag);
      assert.equal(p.openingLoan?.endDate, borrowed ? '2006-06-30' : undefined, tag);
      assert.equal(p.loanFrom, borrowed ? owner : undefined, tag);
      if (borrowed) {
        assert.equal(cm.releasePlayer(s, p.id), null, tag);
        assert.equal(cm.renewContract(s, p.id), null, tag);
        assert.equal(cm.loanOutPlayer(s, p.id), null, tag);
        assert.equal(cm.exerciseLoanOption(s, p.id), null, tag);
      }
    }
    if (away.length) {
      assert.equal(away[0].club, club, tag);
      assert.equal(away[0].player.openingLoan.endDate, '2006-06-30', tag);
      assert.equal(away[0].player.worldRosterKey, record[0].key, tag);
    }
    if (!full) continue;
    assert.deepEqual(clubs.flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c)), [playing], tag);
    assert.deepEqual(market.filter(p => p.name === name).map(p => [p.club, p.worldRosterKey]),
      borrowed || owner === s.clubName ? [] : [[owner, record[0].key]], tag);
    assert.ok(cm.freeAgentsAtCurrentRatings(s).every(p => p.name !== name), tag);
  }
  return s;
}

for (const club of clubs) {
  Math.random = keyedRng('Ligue 1 registration ' + club);
  let tick = Date.UTC(2005, 7, 1);
  Date.now = () => tick++;
  let s = resume(turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, latest)), true);
  const visited = new Set();
  for (let turn = 0; turn < 200; turn++) {
    const day = date(s);
    const phase = s.season === 2 ? 'second' : day < '2005-10-01' ? 'early' : day < '2006-01-01' ? 'autumn'
      : day < '2006-04-01' ? 'winter' : 'spring';
    if (s.week > 1 && !visited.has(phase)) {
      visited.add(phase);
      resume(s, true);
      for (const to of clubs.filter(c => c !== club)) {
        const switched = resume(acceptJob(game, structuredClone(s), to), true);
        assert.equal(switched.clubName, to);
        counts.jobs++;
      }
    }
    const before = JSON.stringify(s);
    const result = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!result.blocked);
    assert.equal(before, JSON.stringify(s));
    if (result.kind === 'match') counts.matches++;
    s = resume(result.state);
    if (result.kind === 'seasonOver') {
      s = resume(cm.startNextSeason(s), true);
      counts.summers++;
      if (s.season === 3) break;
    }
  }
  assert.deepEqual([...visited], ['early', 'autumn', 'winter', 'spring', 'second']);
  assert.equal(s.season, 3);
  console.log('Complete', club);
}
assert.equal(counts.jobs, 60);
assert.equal(counts.summers, 8);
console.log('French registrations', counts);
