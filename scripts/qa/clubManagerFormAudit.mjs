// Replay one fixture under the same random stream, changing only the
// squad's last five grades. This measures the match engine, not win odds.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

async function loadManager() {
  const dir = await mkdtemp(join(tmpdir(), 'cm-form-'));
  try {
    const outfile = join(dir, 'manager.cjs');
    await build({ entryPoints: ['src/lib/clubManager.ts'], bundle: true, format: 'cjs', platform: 'node',
      outfile, alias: { '@': resolve('src') }, logLevel: 'error' });
    return createRequire(import.meta.url)(outfile);
  } finally { await rm(dir, { recursive: true, force: true }); }
}
const cm = await loadManager();
function seeded(seed, work) {
  const prior = Math.random;
  try {
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    return work();
  } finally { Math.random = prior; }
}
function variant(base, grade) {
  const state = structuredClone(base);
  for (const p of state.squad) p.recentGrades = Array(5).fill(grade);
  return state;
}
const totals = [50, 66, 90].map(grade => ({ grade, played: 0, wins: 0, draws: 0, goals: 0, conceded: 0 }));
let scoreChanges = 0, resultChanges = 0, rated = 0;
for (const club of ['Everton', 'Arsenal', 'Liverpool']) {
  const base = seeded(371, () => cm.startCareer(club, 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true }));
  assert.equal(base.clubName, club);
  const fixtures = totals.map(({ grade }, i) => {
    const state = variant(base, grade);
    const boost = (i - 1) * 2;
    assert(Math.abs(cm.matchStrengthNow(state) - cm.matchStrengthNow(base) - boost) < 1e-8);
    assert(Math.abs(cm.xiFitReport(state).raw - cm.xiFitReport(base).raw - boost) < 1e-8);
    return state;
  });
  for (let seed = 1; seed <= 16; seed++) {
    const reports = fixtures.map((initial, i) => {
      const { report, state } = seeded(11793 * seed, () =>
        cm.playNextEntry(structuredClone(initial), { skipHalftime: true, noCoach: true }));
      assert(report?.detail?.myRatings?.length >= 11, 'missing match report for ' + club);
      const tally = totals[i];
      const home = report.home === club;
      assert(home || report.away === club);
      tally.played++;
      tally.wins += Number(report.won);
      tally.draws += Number(report.drawn);
      tally.goals += home ? report.homeGoals : report.awayGoals;
      tally.conceded += home ? report.awayGoals : report.homeGoals;
      for (const line of report.detail.myRatings) {
        const review = line.formReview;
        assert.equal(review?.expired, tally.grade);
        assert.equal(review.before.matchOvr - review.before.base, (i - 1) * 2);
        assert.deepEqual(review.grades, [tally.grade, tally.grade, tally.grade, tally.grade, Math.round(10 * line.rating)]);
        const p = state.squad.find(p => p.name === line.name);
        assert.deepEqual(p.recentGrades, review.grades);
        assert.equal(cm.matchOvr(p), review.after.matchOvr);
        assert.equal(p.onLoan ? null : cm.sellValue(p), review.after.sale);
        rated++;
      }
      return report;
    });
    assert.equal(new Set(reports.map(r => [r.home, r.away, r.competition].join('|'))).size, 1);
    if (new Set(reports.map(r => r.homeGoals + '-' + r.awayGoals)).size > 1) scoreChanges++;
    if (new Set(reports.map(r => r.won ? 'W' : r.drawn ? 'D' : 'L')).size > 1) resultChanges++;
  }
}
console.table(totals);
console.log(JSON.stringify({ scoreChanges, resultChanges, rated }));
assert(resultChanges > 0, 'Form never affected a result across the paired fixtures');
assert(totals[2].goals - totals[2].conceded > totals[0].goals - totals[0].conceded,
  'The high-form sample lost its goal difference advantage');
