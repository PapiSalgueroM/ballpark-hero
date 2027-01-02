// Use the same second half draws for each route. No network or real browser saves.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm } = game;

function seeded(n, fn) {
  const original = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return fn(); } finally { Math.random = original; }
}

const plans = [
  ['normal', null], ['protect', { support: 'hold' }], ['outside', { support: 'overlap' }],
  ['crowded', { support: 'overlap', holdWidth: true }],
  ['short', { support: 'short' }], ['shortWide', { support: 'short', holdWidth: true }],
  ['far', { support: 'farPost' }], ['farWide', { support: 'farPost', holdWidth: true }],
  ['inside', { support: 'underlap' }], ['wide', { support: 'underlap', holdWidth: true }],
];
const stats = Object.fromEntries(plans.map(([key]) => [key,
  { halves: 0, moves: 0, entry: 0, turnover: 0, recycle: 0, shots: 0, goals: 0, breaks: 0, conceded: 0 }]));
let newCredits = 0, credits = 0, reloaded = 0, comparison = 0;
for (const era of ['now', 'era2005', 'era2010', 'era2015', 'era2020']) {
  for (const club of ['Everton', 'Arsenal', 'Aston Villa']) {
    const base = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer(club, era, undefined,
      undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true })));
    const half = seeded(18031, () => cm.playNextEntry(base)).state;
    assert.equal(half.live?.minute, 0);
    const original = JSON.stringify(half);
    for (let n = 1; n <= 36; n++) {
      comparison++;
      const side = n % 2 ? 'left' : 'right';
      let clock;
      for (const [label, settings] of plans) {
        const count = stats[label];
        const state = JSON.parse(original);
        const plan = settings && { side, ...settings };
        if (plan) {
          state.live.flankPlan = plan;
          state.live.flankDraw = Math.imul(comparison, 2654435761) >>> 0;
        }
        const second = seeded(comparison + 7919, () => cm.startSecondHalf(state));
        const live = second.live;
        const moves = live.h2Play.filter(e => e.flankMove);
        count.halves++;
        if (!plan) {
          assert.deepEqual(moves, []);
          assert.ok(!live.flankPlan && live.flankDraw === undefined);
        } else {
          assert.deepEqual(live.flankPlan, plan);
          const windows = moves.map(e => [e.minute, e.plus]);
          clock ??= windows;
          assert.deepEqual(windows, clock);
        }
        let direct = 0;
        for (const pass of moves) {
          const move = pass.flankMove;
          assert.equal(move.side, side);
          assert.equal(move.holdWidth, plan.holdWidth);
          assert.equal(move.support, plan.support);
          assert.notEqual(pass.who, move.receiver);
          count.moves++;
          count[move.outcome]++;
        }
        for (const shot of live.h2Play.filter(e => e.flankChance)) {
          const pass = moves.find(e => e.minute === shot.minute);
          assert.ok(pass);
          if (shot.flankChance === 'counter') {
            assert.equal(pass.flankMove.outcome, 'turnover');
            count.breaks++;
            if (shot.goal) count.conceded++;
          } else {
            assert.equal(pass.flankMove.outcome, 'entry');
            count.shots++;
            if (shot.goal) count.goals++;
            if (!['underlap', 'short', 'farPost'].includes(plan.support)) continue;
            assert.equal(shot.who, pass.flankMove.receiver);
            if (shot.goal) direct++;
          }
        }
        if (direct || n <= 2) {
          const restored = cm.loadCareer(JSON.stringify(cm.trimCareer(second)));
          assert.deepEqual(restored.live.flankPlan, live.flankPlan);
          assert.deepEqual(restored.live.h2Play.filter(e => e.flankMove), moves);
          const opening = new Map(restored.squad.map(p => [p.id, [p.seasonGoals, p.seasonAssists]]));
          const result = seeded(91, () => cm.resumeMatch(restored));
          assert.deepEqual(result.report.detail.stats, cm.liveStatsAt(live, 90));
          // A previous assist must never mask a missed or double credit.
          const report = result.report.myScorers.filter(g => !g.og);
          for (const name of new Set(result.state.squad.map(p => p.name))) {
            // Reports show names. The ledger uses IDs even for namesakes.
            const players = result.state.squad.filter(p => p.name === name);
            const goals = players.reduce((n, p) => n + p.seasonGoals - opening.get(p.id)[0], 0);
            const assists = players.reduce((n, p) => n + p.seasonAssists - opening.get(p.id)[1], 0);
            assert.equal(goals, report.filter(g => g.name === name).length, name);
            assert.equal(assists, report.filter(g => g.assist === name).length, name);
          }
          reloaded++;
          for (const line of live.h2My.filter(g => g.underlapAssistId || g.flankAssistId)) {
            const pass = moves.find(e => e.minute === line.minute);
            assert.equal(pass.flankMove.receiver, line.name);
            assert.ok(result.report.myScorers.some(g => g.name === line.name && g.minute === line.minute && g.assist === pass.who));
            const winger = result.state.squad.find(p => p.id === (line.underlapAssistId ?? line.flankAssistId));
            assert.equal(winger.name, pass.who);
            assert.ok(winger.seasonAssists > 0);
            assert.ok(winger.seasonAssists > opening.get(winger.id)[1]);
            const scorer = result.state.squad.find(p => p.id === line.id);
            assert.ok(scorer.seasonGoals > opening.get(scorer.id)[0]);
            if (line.flankAssistId) newCredits++;
            else credits++;
          }
        }
      }
    }
    assert.equal(JSON.stringify(half), original);
    console.log(era, club, half.live.opponent, '36 comparisons on both sides');
  }
}
assert.equal(comparison, 540);
console.log(JSON.stringify({ stats, credits, newCredits, reloaded }));
assert.equal(newCredits, stats.short.goals + stats.shortWide.goals + stats.far.goals + stats.farWide.goals);
assert.ok(stats.short.entry > stats.far.entry && stats.short.turnover < stats.far.turnover);
assert.ok(stats.short.shots < stats.far.shots && stats.short.breaks < stats.far.breaks);
assert.ok(stats.shortWide.entry < stats.short.entry && stats.farWide.entry > stats.far.entry);
assert.equal(credits, stats.inside.goals + stats.wide.goals);
assert.ok(credits > 0 && stats.wide.conceded > 0);
assert.ok(stats.wide.entry > stats.inside.entry && stats.wide.turnover < stats.inside.turnover);
assert.ok(stats.outside.entry > stats.crowded.entry && stats.outside.turnover < stats.crowded.turnover);
assert.ok(stats.protect.breaks < stats.inside.breaks && stats.protect.shots < stats.inside.shots);
