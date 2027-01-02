// node scripts/qa/clubManagerCornerBalance.mjs
// Compare the same Everton fixtures with zero, one and two defenders held back.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export { cornerCover } from './src/lib/clubManagerCornerDelivery';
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
const summary = Array.from({ length: 3 }, () => ({ attempts: 0, attacks: 0, scored: 0, breaks: 0, conceded: 0, stopped: 0 }));
for (const era of ['now', 'era2005', 'era2010', 'era2015', 'era2020']) {
  const base = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined,
    undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true })));
  const started = seeded(18031, () => cm.playNextEntry(base)).state;
  const players = started.live.onPitch.map(id => started.squad.find(p => p.id === id))
    .filter(p => p && p.position !== 'GK' && !cm.liveGoneIds(started.live, 45, 9).has(p.id));
  const [taker, target] = players.slice(-2);
  const state = cm.setSetPiece(started, 'cornersLeft', taker.id);
  const saved = JSON.stringify(state);
  const counts = structuredClone(summary).map(row => Object.fromEntries(Object.keys(row).map(k => [k, 0])));
  let exits = 0;
  const examples = {};
  for (let n = 1; n <= 128; n++) {
    const expected = [];
    for (const keepBack of [0, 1, 2]) {
      const order = { flag: 'left', kind: 'near-post', takerId: taker.id, targetId: target.id, keepBack };
      const input = JSON.parse(saved);
      input.live.cornerRoutine = order;
      const second = seeded(Math.imul(n, 2654435761) >>> 0, () => cm.startSecondHalf(input));
      const live = second.live;
      const seen = [], shots = live.h2Play.filter(e => e.cornerChance && e.kind === 'shot');
      const counter = counts[keepBack];
      for (const e of live.h2Play.filter(e => e.cornerDelivery)) {
        const d = e.cornerDelivery;
        seen.push([d.id, e.minute, e.plus]);
        counter.attempts++;
        const gone = cm.liveGoneIds(live, e.minute, e.plus ?? 0);
        const stillPlaying = players.filter(p => !gone.has(p.id));
        assert.ok(!gone.has(taker.id) && !gone.has(target.id));
        assert.deepEqual(d.cover.map(p => p.id), game.cornerCover(stillPlaying, order).map(p => p.id));
        if (gone.size && keepBack) exits++;
        const attempts = shots.filter(s => s.cornerChance === d.id);
        if (d.breakStoppedBy) {
          assert.ok(d.cover.some(p => p.id === d.breakStoppedBy));
          counter.stopped++;
          if (keepBack === 2) examples.stop ??= n;
        }
        assert.equal(attempts.length, Number(d.outcome === 'shot' || !!d.breakShot));
        for (const shot of attempts) {
          const ours = shot.side === 'me';
          assert.equal(shot.minute, e.minute);
          assert.equal(ours, !d.breakShot);
          assert.ok(shot.xg > 0 && shot.xg < 1);
          if (ours) {
            counter.attacks++;
            assert.equal(shot.who, target.name);
            if (shot.goal) { counter.scored++; examples['goal' + keepBack] ??= n; }
          } else {
            counter.breaks++;
            if (shot.goal) { counter.conceded++; examples['against' + keepBack] ??= n; }
          }
          const lines = (ours ? live.h2My : live.h2Opp).filter(g => g.cornerChance === d.id);
          assert.equal(lines.length, Number(!!shot.goal));
          if (shot.goal) {
            assert.equal(lines[0].name, shot.who);
            const restored = cm.loadCareer(JSON.stringify(cm.trimCareer(second)));
            const result = seeded(91, () => cm.resumeMatch(restored));
            assert.deepEqual(result.report.detail.stats, cm.liveStatsAt(live, 90));
            assert.deepEqual(result.report.detail.cornerRoutine, order);
            const score = [live.h1My.length + live.h2My.length, live.h1Opp.length + live.h2Opp.length];
            assert.equal(result.state.resultLog.at(-1).score, score.join('-'));
          }
        }
      }
      if (keepBack === 0) expected.push(...seen);
      else assert.deepEqual(seen, expected);
    }
  }
  assert.equal(JSON.stringify(state), saved);
  for (const [i, row] of counts.entries()) for (const k of Object.keys(row)) summary[i][k] += row[k];
  console.log(era, { counts, examples, exits });
  assert.ok(counts[0].attempts > 100 && counts[2].stopped > 0 && exits > 0);
}
console.log(JSON.stringify(summary));
for (const i of [0, 1]) {
  assert.ok(summary[i].attacks > summary[i + 1].attacks);
  assert.ok(summary[i].breaks > summary[i + 1].breaks);
}
assert.ok(summary[0].conceded > summary[2].conceded && summary[2].scored > 0);
