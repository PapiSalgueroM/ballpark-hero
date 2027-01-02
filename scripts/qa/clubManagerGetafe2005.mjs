// TZ=UTC node scripts/qa/clubManagerGetafe2005.mjs
// September 2005, both sides of the loans and a switch in both seasons.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { acceptJob, racingEdition05, ascoliEdition05, empoliEdition05, bayerEdition05, messinaEdition05, sienaEdition05, italyEdition05 } from './clubManagerEraContinuity.mjs';

const getafe = process.argv.includes('--getafe-edition');
const italy = process.argv.includes('--italy-edition');
const siena = process.argv.includes('--siena-edition');
const messina = process.argv.includes('--messina-edition');
const bayer = process.argv.includes('--leverkusen-edition');
const empoli = process.argv.includes('--empoli-edition');
const ascoli = process.argv.includes('--ascoli-edition');
const settings = italy ? italyEdition05 : siena ? sienaEdition05 : messina ? messinaEdition05 : bayer ? bayerEdition05 : getafe ? { ...racingEdition05, historicalRoster: 20050910 } : ascoli ? ascoliEdition05 : empoli ? empoliEdition05 : racingEdition05;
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

const loans = [['Jaime Gavilán', 'Valencia'], ['Juan Calatayud', 'Málaga']];
const clubs = ['Getafe', 'Valencia', 'Málaga'];
const log = { matches: 0, reloads: 0, jobs: 0, summers: 0, peakChars: 0 };

function resume(state) {
  const saved = JSON.stringify(cm.trimCareer(state));
  const s = cm.loadCareer(saved);
  assert.ok(s, [state.clubName, state.season, state.week].join(' '));
  assert.equal(s.historicalRoster, italy ? 20050917 : siena ? 20050916 : messina ? 20050915 : bayer ? 20050914 : getafe ? 20050910 : ascoli ? 20050912 : empoli ? 20050913 : 20050911);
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
  const roster = worldRosterView(s);
  const market = cm.buildMarket(s);
  const borrowed = s.season === 1;
  const squads = clubs.map(c => [c, c === s.clubName ? s.squad.map(p => p.name) : cm.worldRosterFor(s, c).map(p => p.n)]);
  for (const [name, owner] of loans) {
    const tag = [s.clubName, name, s.season, s.week].join(' ');
    const records = roster.records.filter(r => r.origin.name === name);
    assert.equal(records.length, 1, tag);
    assert.equal(records[0].owner, owner, tag);
    const at = squads.flatMap(([club, names]) => names.filter(n => n === name).map(() => club));
    assert.deepEqual(at, [borrowed ? 'Getafe' : owner], tag);
    const away = s.loanedOut.filter(l => l.player.name === name);
    assert.deepEqual(away.map(l => l.club), borrowed && owner === s.clubName ? ['Getafe'] : [], tag);
    const playing = s.squad.filter(p => p.name === name);
    for (const p of [...playing, ...away.map(l => l.player)]) {
      assert.equal(p.worldRosterKey, records[0].key, tag);
      assert.equal(p.openingLoan?.endDate, borrowed ? '2006-06-30' : undefined, tag);
    }
    for (const p of playing) assert.equal(p.loanFrom, borrowed ? owner : undefined, tag);
    const listed = market.filter(p => p.name === name);
    assert.deepEqual(listed.map(p => p.club), borrowed || s.clubName === owner ? [] : [owner], tag);
  }
}

for (const club of clubs) {
  Math.random = keyedRng('Getafe two summers ' + club);
  let s = resume(game.turnOnNoSack(cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings)));
  check(s);
  for (const year of [1, 2]) {
    for (let i = 0; i < 100; i++) {
      if (i === 8) {
        for (const other of clubs.filter(c => c !== club)) {
          const joined = resume(acceptJob(game, structuredClone(s), other));
          assert.equal(joined.clubName, other);
          check(joined);
          log.jobs++;
        }
      }
      const old = JSON.stringify(s);
      const result = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!result.blocked);
      assert.ok(JSON.stringify(s) === old, 'Previous state changed');
      if (result.kind === 'match') log.matches++;
      s = resume(result.state);
      if (result.kind !== 'seasonOver') continue;
      check(s);
      s = resume(cm.startNextSeason(s));
      check(s);
      log.summers++;
      break;
    }
    assert.equal(s.season, year + 1);
    console.log(club, 'summer', year, 'both registrations and market checked');
  }
}
assert.equal(log.jobs, 12);
assert.equal(log.summers, 6);
console.log('Getafe 2005 loans', log);

// Each signing is an independent branch from the same opening save.
// A full squad must be reported separately from a player refusing talks.
function checkOpeningMarkets() {
  const names = cm.ERA_LEAGUES.era2005.flatMap(l => l.clubs);
  assert.equal(new Set(names).size, 98);
  let signed = 0, full = 0, covered = 0;
  const gaps = s => cm.FORMATIONS.filter(f => cm.fitStartingSlots(s.squad, f, true).includes(null)).map(f => f.name).sort();
  for (const club of names) {
    Math.random = keyedRng('20050910 interests ' + club);
    const s = cm.startCareer(club, 'era2005', undefined, undefined, undefined, undefined, settings);
    const agents = cm.freeAgentsAtCurrentRatings(s);
    assert.equal(agents.length, 6, club);
    const untouched = JSON.stringify(s);
    if (club === 'Getafe') assert.deepEqual(gaps(s), ['3-4-3', '5-4-1']);
    for (const fa of agents) {
      assert.ok(cm.freeAgentInterest(s, fa));
      const why = cm.freeAgentBlock(s, fa);
      if (club === 'West Ham') {
        assert.equal(why, 'squadFull');
        assert.equal(cm.squadPlacesUsed(s), 30);
        assert.equal(cm.signFreeAgent(s, fa.name), null);
        full++;
        continue;
      }
      assert.equal(why, null, club + ' ' + fa.name);
      const quote = cm.freeAgentTerms(fa, s);
      const bought = cm.signFreeAgent(s, fa.name);
      assert.ok(bought);
      const copy = cm.loadCareer(JSON.stringify(cm.trimCareer(bought)));
      assert.ok(copy, club + ' ' + fa.name);
      assert.equal(copy.budget, Math.round((s.budget - quote.fee) * 100) / 100);
      const player = copy.squad.filter(p => p.name === fa.name);
      assert.equal(player.length, 1);
      assert.equal(player[0].wage, quote.wage);
      assert.equal(player[0].contractYears, quote.years);
      assert.equal(cm.signFreeAgent(copy, fa.name), null);
      if (club === 'Getafe' && fa.position === 'RW') {
        assert.deepEqual(gaps(copy), []);
        assert.equal(copy.squad.filter(p => p.openingLoan).length, 2);
        covered++;
      }
      signed++;
    }
    assert.ok(untouched === JSON.stringify(s), club);
  }
  assert.equal(signed, 582);
  assert.equal(full, 6);
  assert.equal(covered, 1);
  console.log('2005 opening markets', { clubs: names.length, signed, full, covered });
}

if (process.argv.includes('--open-markets')) checkOpeningMarkets();
