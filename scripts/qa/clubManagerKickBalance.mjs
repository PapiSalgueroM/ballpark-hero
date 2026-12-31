// node scripts/qa/clubManagerKickBalance.mjs
// Compare the same Everton fixtures with and without a specialist, then take him off at halftime.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export { setKickOrder } from './src/lib/clubManagerKickOrders';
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
const count = { attempts: 0, goals: 0, wide: 0, saves: 0, starters: 0, reserves: 0 };
for (const era of ['now', 'era2005', 'era2010', 'era2015', 'era2020']) {
  const base = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer('Everton', era, undefined,
    undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true })));
  cm.ensureSetPieces(base);
  const first = plan => seeded(18031, () => cm.playNextEntry(plan)).state;
  const off = first(base);
  const unavailable = cm.liveGoneIds(off.live, 45, 9);
  const candidates = off.live.startXi.map(id => base.squad.find(p => p.id === id))
    .filter(p => p && p.position !== 'GK' && !unavailable.has(p.id)).slice(-3);
  assert.equal(candidates.length, 3);
  const [specialist] = candidates;
  const on = first(game.setKickOrder(base, 'longFreeKicks', candidates.map(p => p.id)));
  const incoming = cm.benchFor(on, specialist.id).find(p => p.position !== 'GK');
  const change = state => seeded(9402, () => cm.makeHalftimeSub(state, specialist.id, incoming.id));
  const options = [[off, on], [change(off), change(on)]];
  const summary = { era, halves: 0, goals: 0, attempts: 0, subs: 0 };
  for (const [subbed, [no, yes]] of options.entries()) {
    assert.ok(no && yes);
    assert.equal(yes.live.onPitch.includes(specialist.id), !subbed);
    const old = JSON.stringify(yes);
    for (let seed = 1; seed <= 128; seed++) {
      const start = team => seeded(Math.imul(seed, 2654435761) >>> 0, () => cm.startSecondHalf(team)).live;
      const left = start(no), right = start(yes);
      const record = l => [l.h2My.length, l.h2Opp.length];
      assert.deepEqual(record(left), record(right), JSON.stringify({ era, subbed, seed }));
      summary.halves++;
      for (const e of right.h2Play.filter(e => e.longFreeKick)) {
        assert.ok(e.freeKick && e.side === 'me' && e.kind === 'shot' && !e.penalty);
        const gone = cm.liveGoneIds(right, e.minute, e.plus ?? 0);
        const expected = candidates.find(p => !gone.has(p.id) && right.onPitch.includes(p.id));
        assert.equal(e.who, expected.name, JSON.stringify({ era, subbed, seed, e }));
        if (e.goal) {
          summary.goals++;
          count.goals++;
          assert.ok(right.h2My.some(g => g.minute === e.minute && g.plus === e.plus && g.id === expected.id && g.longFreeKick));
        } else if (e.on) count.saves++;
        else count.wide++;
        if (subbed) summary.subs++;
        if (expected.id === specialist.id) count.starters++;
        else count.reserves++;
        count.attempts++;
        summary.attempts++;
      }
    }
    assert.equal(JSON.stringify(yes), old);
  }
  assert.ok(summary.subs && summary.attempts > summary.subs);
  console.log(JSON.stringify(summary));
}
console.log(JSON.stringify(count));
assert.ok(count.wide && count.goals && count.saves && count.reserves && count.starters);
