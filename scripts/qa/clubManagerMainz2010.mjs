// TZ=UTC node scripts/qa/clubManagerMainz2010.mjs
// Check both jobs, a neutral manager and an older opening. Date comparisons
// use the actual club calendar, including a job with an earlier next fixture.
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
    export { mainzDay, mainzFee, polanski10 } from './src/data/clubManagerMainz2010';
    export { isoDate } from './src/lib/calDate';
    export { entryDatesOf, joinClubNow } from './src/lib/clubManagerCalendar';`
  }, platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, mainzDay, mainzFee, polanski10: { name }, worldRosterView, keyedRng, turnOnNoSack } = game;
const clubs = ['Mainz', 'Getafe', 'Arsenal'];
const day = s => game.entryDatesOf(s)[s.week] ? game.isoDate(game.entryDatesOf(s)[s.week]) : '2011-06-30';
const totals = { matches: 0, reloads: 0, jobs: 0, summers: 0, earlier: 0 };
const transfers = s => s.transferLog.filter(t => t.name === name && !t.loan && t.season === 1);
const count = s => s.squad.filter(p => p.name === name);
const away = s => s.loanedOut.filter(l => l.player.name === name);

function check(state, expected, full = false) {
  const tag = [state.clubName, state.season, day(state), expected].join(' ');
  const s = cm.loadCareer(JSON.stringify(cm.trimCareer(state)));
  assert.ok(s, tag);
  totals.reloads++;
  assert.equal(s.historicalRoster, 20100913, tag);
  assert.equal(s.budget, state.budget, tag);
  assert.equal(s.mainzDeal, s.season === 1 ? expected : undefined, tag);
  const due = day(s) >= mainzDay || s.loanHandover10 >= mainzDay || s.season > 1;
  const paid = expected === 'completed';
  const loan = !paid && s.season === 1;
  const owner = paid ? 'Mainz' : 'Getafe';
  const borrower = loan ? 'Mainz' : owner;
  assert.equal(cm.canChangeMainzDeal(s), !due && s.clubName !== 'Arsenal', tag);
  const records = worldRosterView(s).records.filter(r => r.origin.name === name);
  assert.equal(records.length, 1, tag);
  assert.equal(records[0].owner, owner, tag);
  assert.equal(count(s).length, Number(s.clubName === borrower), tag);
  assert.equal(away(s).length, Number(loan && s.clubName === 'Getafe'), tag);
  const player = count(s)[0] ?? away(s)[0]?.player;
  if (player) {
    assert.equal(player.worldRosterKey, records[0].key, tag);
    assert.equal(player.openingLoan?.endDate, loan ? '2011-06-30' : undefined, tag);
    if (paid) assert.equal(player.contractYears, s.season === 1 ? 4 : 3, tag);
  }
  if (full) {
    const seen = clubs.flatMap(c => cm.worldRosterFor(s, c).filter(p => p.n === name).map(() => c));
    assert.deepEqual(seen, [borrower], tag);
    if (loan) assert.ok(!cm.buildMarket(s).some(p => p.name === name), tag);
    assert.ok(!cm.freeAgentsAtCurrentRatings(s).some(p => p.name === name), tag);
  }
  return s;
}

// Inspect the inherited budgets before the new manager's run-in adds
// receipts. Losing the older news item must not restore a spent fee.
function openingBooks(s, outcome) {
  for (const club of clubs) {
    const base = cm.eraClubDefFor(club, s.eraId, s).budget;
    const delta = outcome !== 'completed' ? 0 : club === 'Mainz' ? -mainzFee : club === 'Getafe' ? mainzFee : 0;
    for (const transferLog of [s.transferLog, []]) {
      const fresh = cm.startCareer(club, s.eraId, undefined, s.manager, {
        yearsOn: 0, keepLeagueOverrides: true, uclField: s.uclField ?? null,
        rosterCareer: { ...s, transferLog },
      });
      assert.equal(fresh.mainzDeal, outcome);
      assert.equal(Math.round(fresh.budget * 100), Math.round((base + delta) * 100));
    }
  }
}

function switchJobs(s, expected) {
  for (const other of clubs.filter(c => c !== s.clubName)) {
    const moved = acceptJob(game, structuredClone(s), other);
    assert.equal(moved.clubName, other);
    totals.jobs++;
    if (day(moved) < mainzDay && day(s) >= mainzDay) {
      totals.earlier++;
      assert.ok(moved.loanHandover10 >= mainzDay);
    }
    const state = check(moved, expected, true);
    if (expected === 'completed') {
      assert.deepEqual(transfers(state), transfers(s));
      assert.equal(cm.setMainzDeal(state, false), null);
    }
  }
}

const booked = [];
let tick = Date.UTC(2010, 7, 1);
Date.now = () => tick++;
for (const club of clubs) {
  for (const decision of club === 'Arsenal' ? ['scheduled'] : ['scheduled', 'declined']) {
    Math.random = keyedRng('Polanski ' + club);
    let s = check(turnOnNoSack(cm.startCareer(club, 'era2010', undefined, undefined,
      undefined, undefined, { ...latest, latestRosters: false, historicalRoster: 20100913, historicalTransferCover: 1 })), 'scheduled', true);
    if (decision === 'declined') s = check(cm.setMainzDeal(s, false), decision);
    const outcome = decision === 'scheduled' ? 'completed' : decision;
    let before = false;
    let after = false;
    for (let step = 0; step < 110; step++) {
      if (s.week >= 3 && !before) {
        assert.ok(day(s) < mainzDay);
        switchJobs(s, decision);
        before = true;
      }
      const result = cm.playNextEntry(s, { skipHalftime: true });
      assert.ok(!result.blocked);
      if (result.kind === 'match') totals.matches++;
      const due = day(result.state) >= mainzDay;
      s = check(result.state, due ? outcome : decision);
      if (due && !after) {
        assert.equal(transfers(s).length, Number(outcome === 'completed'));
        if (outcome === 'completed') assert.equal(transfers(s)[0].fee, mainzFee);
        switchJobs(s, outcome);
        // Reopening a club uses randomness. Run these checks after all
        // careers so they cannot alter the next match or the cup draws.
        booked.push([structuredClone(s), outcome]);
        after = true;
      }
      if (result.kind === 'seasonOver') {
        check(cm.startNextSeason(s), outcome, true);
        totals.summers++;
        break;
      }
    }
    assert.ok(before && after);
    console.log(club, outcome, 'through summer');
  }
}
assert.equal(totals.jobs, 20);
assert.equal(totals.summers, 5);
assert.ok(totals.earlier);
assert.equal(booked.length, 5);
for (const [s, outcome] of booked) openingBooks(s, outcome);
console.log('Opening budgets with and without news, 30 checks across both clubs and Arsenal');
console.log('Mainz registration', JSON.stringify(totals));
