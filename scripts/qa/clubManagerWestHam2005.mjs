// Run with TZ=UTC node scripts/qa/clubManagerWestHam2005.mjs.
// Load the four clubs, change jobs on both sides of each date and continue
// each original career through the first summer without rewriting a save.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, racingEdition05 as latest } from './clubManagerEraContinuity.mjs';

const london = process.argv.includes('--west-ham-edition');
const getafe = process.argv.includes('--getafe-edition');
const settings = getafe ? { ...latest, latestRosters: false, historicalRoster: 20050910, historicalTransferCover: 1 }
  : london ? { ...latest, latestRosters: false, historicalRoster: 20050909, historicalTransferCover: 1 } : latest;
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
    export { worldRosterView } from './src/lib/clubManagerWorldRoster';
    export { keyedRng } from './src/lib/keyedRng';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';
    export { isoDate } from './src/lib/calDate';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { cm, keyedRng, entryDatesOf, isoDate, worldRosterView } = game;
await game.ensureAllEraRosters();

const loans = [
  ['Stephen Bywater', 'West Ham', 'Coventry City', '2005-10-20'],
  ['David Bellion', 'Manchester United', 'West Ham', '2006-01-09'],
  ['Jérémie Aliadière', 'Arsenal', 'West Ham', '2006-01-31'],
];
const clubs = ['West Ham', 'Coventry City', 'Manchester United', 'Arsenal'];
const log = { matches: 0, reloads: 0, jobs: 0, summers: 0, peakChars: 0 };
const day = s => s.season > 1 ? '2006-08-01' : entryDatesOf(s)[s.week] ? isoDate(entryDatesOf(s)[s.week]) : '2006-06-30';
const resume = s => {
  const data = JSON.stringify(cm.trimCareer(s));
  const copy = cm.loadCareer(data);
  assert.ok(copy, [s.clubName, s.week, day(s), s.westHamReturns05].join(' '));
  assert.equal(copy.historicalRoster, london ? 20050909 : getafe ? 20050910 : 20050911);
  assert.equal(copy.westHamReturns05, s.westHamReturns05);
  assert.equal(copy.loanHandover05, s.loanHandover05);
  assert.equal(copy.budget, s.budget);
  assert.equal(copy.trevisoKeepers, s.trevisoKeepers);
  const team = c => c.squad.map(p => [p.id, p.name, p.worldRosterKey, p.openingLoan]);
  assert.deepEqual(team(copy), team(s));
  assert.equal(new Set(copy.squad.map(p => p.id)).size, copy.squad.length);
  log.reloads++;
  log.peakChars = Math.max(log.peakChars, data.length);
  return copy;
};
function check(s, prior = '') {
  const today = day(s) < prior ? prior : day(s);
  const where = s.clubName + ' ' + today;
  const returned = loans.filter(([, , , end]) => end <= today).length;
  assert.equal(s.westHamReturns05, s.season === 1 ? returned : undefined, where);
  const roster = worldRosterView(s);
  const market = cm.buildMarket(s);
  const players = new Map(clubs.map(c => [c, c === s.clubName
    ? s.squad.map(p => p.name) : cm.worldRosterFor(s, c).map(p => p.n)]));
  for (const [name, owner, host, end] of loans) {
    const tag = where + ' ' + name;
    const borrowed = today < end;
    const records = roster.records.filter(r => r.origin.name === name);
    assert.equal(records.length, 1, tag);
    assert.equal(records[0].owner, owner, tag);
    const at = [...players].flatMap(([club, list]) => list.filter(p => p === name).map(() => club));
    assert.deepEqual(at, [borrowed ? host : owner], tag);
    const away = s.loanedOut.filter(l => l.player.name === name);
    assert.deepEqual(away.map(l => l.club), borrowed && owner === s.clubName ? [host] : [], tag);
    for (const p of [...s.squad.filter(p => p.name === name), ...away.map(l => l.player)]) {
      assert.equal(p.worldRosterKey, records[0].key, tag);
      assert.equal(p.openingLoan?.endDate, borrowed ? end : undefined, tag);
    }
    const listings = market.filter(p => p.name === name);
    if (borrowed || s.clubName === owner) assert.equal(listings.length, 0, tag);
    else assert.deepEqual(listings.map(p => p.club), [owner], tag);
  }
}
function play(club) {
  Math.random = keyedRng('West Ham loans 2005 ' + club);
  let s = resume(game.turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings)));
  check(s);
  const seen = new Set([0]);
  for (let i = 0; i < 100; i++) {
    const before = JSON.stringify(s);
    const tick = cm.playNextEntry(s, { skipHalftime: true });
    assert.ok(!tick.blocked);
    assert.equal(JSON.stringify(s) === before, true, 'Advance changed previous state');
    if (tick.kind === 'match') log.matches++;
    const next = resume(tick.state);
    if (next.westHamReturns05 !== s.westHamReturns05) {
      const count = next.westHamReturns05;
      const [who, parent, host, end] = loans[count - 1];
      assert.equal(count, s.westHamReturns05 + 1);
      assert.ok(day(s) < end && day(next) >= end);
      seen.add(count);
      if (club === host) {
        const left = s.squad.find(p => p.name === who);
        assert.ok(left && !next.xiIds.includes(left.id));
        assert.ok(!next.incomingBids.some(b => b.playerId === left.id));
      }
      if (club === 'West Ham') {
        assert.equal(next.squad.length, [30, 31, 30, 29][count]);
        if (count === 1) assert.match(cm.januarySpotNotice(next), /31 players/);
      }
      assert.equal(cm.loadCareer(JSON.stringify({ ...next, westHamReturns05: count - 1 })), null);
      for (const state of [s, next]) {
        check(state);
        const target = club === parent ? host : parent;
        const joined = resume(acceptJob(game, structuredClone(state), target));
        assert.equal(joined.clubName, target);
        const events = ['2005-10-20', '2006-01-09', '2006-01-30', '2006-01-31'];
        assert.equal(joined.loanHandover05, events.filter(d => d <= day(state)).at(-1));
        check(joined, day(state));
        assert.equal(cm.loadCareer(JSON.stringify({ ...joined, loanHandover05: '2006-01-15' })), null);
        if (day(joined) < joined.loanHandover05) {
          assert.equal(cm.loadCareer(JSON.stringify({ ...joined, loanHandover05: undefined })), null);
          let ahead = joined;
          for (let n = 0; n < 12 && day(ahead) < joined.loanHandover05; n++) {
            const turn = cm.playNextEntry(ahead, { skipHalftime: true });
            assert.ok(!turn.blocked);
            ahead = resume(turn.state);
            check(ahead, day(state));
          }
          assert.ok(day(ahead) >= joined.loanHandover05);
          console.log('Registration retained', club, day(state), target, day(joined), 'through', day(ahead));
        }
        log.jobs++;
      }
    }
    s = next;
    if (tick.kind !== 'seasonOver') continue;
    assert.deepEqual([...seen], [0, 1, 2, 3]);
    assert.equal(s.trevisoKeepers, 'completed');
    check(s);
    const summer = resume(cm.startNextSeason(s));
    assert.equal(summer.season, 2);
    assert.equal(summer.trevisoKeepers, undefined);
    check(summer);
    log.summers++;
    console.log(club, 'October and January returns, six handovers and first summer passed');
    return;
  }
  assert.fail('Season did not end for ' + club);
}
for (const club of clubs) play(club);
assert.equal(log.jobs, 24);
assert.equal(log.summers, 4);
console.log('West Ham loans', log);
