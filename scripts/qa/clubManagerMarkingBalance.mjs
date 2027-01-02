// Reuse the match, opposing XI, incident draws and opportunity clock across orders.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export * as mark from './src/lib/clubManagerMarking';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, mark } = game;
function seeded(n, fn) {
  const original = Math.random;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return fn(); } finally { Math.random = original; }
}

const stats = {}, fresh = () => ({ games:0, moves:0, won:0, blocked:0, beaten:0, shots:0, goals:0, faced:0, conceded:0 });
const lanes = ['left','centre','right'];
let read = 0, direct = 0, comparison = 0;
for (const era of ['now','era2005','era2010','era2015','era2020']) {
  for (const club of ['Everton','Arsenal','Aston Villa']) {
    const base = seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer(club, era, undefined,
      undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true })));
    const interval = seeded(18031, () => cm.playNextEntry(base)).state;
    assert.equal(interval.live.minute, 0);
    const before = JSON.stringify(interval);
    for (let n = 0; n < 24; n++) {
      const seed = ++comparison;
      const lane = lanes[n % 3];
      for (const line of [-1,0,1]) {
        let times;
        for (const style of ['none','track','tight','trackHigh','tightHigh','zoneHigh']) {
          const key = style + '/' + line;
          const log = stats[key] ??= fresh();
          const order = style === 'none' ? null : { v:1, lane, task:style.replace('High',''), ...(style.endsWith('High') && {stayForward:true}) };
          const state = JSON.parse(before);
          if (line) state.live.instrLog = [{minute:46,instructions:{line,tempo:0,press:0,width:0}}];
          if (order) {
            assert.ok(mark.markingReady(state, order, state.live, 46));
            state.live.markingPlan = order;
            state.live.markingDraw = Math.imul(seed,2654435761) >>> 0;
          }
          const second = seeded(4000 + seed, () => cm.startSecondHalf(state));
          const live = second.live, events = live.h2Play;
          const moves = events.filter(e => e.markingMove);
          log.games++;
          if (!order) {
            assert.equal(moves.length,0);
            assert.ok(!live.markingPlan && live.markingDraw === undefined);
            continue;
          }
          times ??= moves.map(e=>e.minute);
          assert.deepEqual(moves.map(e=>e.minute),times);
          for (const e of moves) {
            const move = e.markingMove;
            assert.deepEqual(move.plan, order);
            assert.equal(move.line, line);
            assert.notEqual(move.marker.id, move.outlet?.id);
            assert.equal(e.who,move.runner.name);
            assert.ok(!cm.liveGoneIds(live,e.minute).has(move.marker.id));
            assert.ok(cm.oppOnPitchAt(live,e.minute).some(p => p.n === move.runner.name));
            log.moves++;
            log[move.outcome]++;
          }
          let goal = false;
          for (const e of events.filter(e=>e.kind==='shot' && e.markingChance)) {
            const move = moves.find(m=>m.markingMove.id===e.markingChance && m.minute===e.minute).markingMove;
            const ours = e.side === 'me';
            assert.equal(move.outcome,ours?'won':'beaten');
            assert.equal(move.chance,ours?'counter':'break');
            if (!ours) assert.equal(e.who,move.runner.name);
            if (ours && move.outlet) assert.equal(e.who,move.outlet.name);
            log[ours?'shots':'faced']++;
            if (e.goal) { log[ours?'goals':'conceded']++; goal = true; }
          }
          if (goal || !n) {
            const restored = cm.loadCareer(JSON.stringify(cm.trimCareer(second)));
            assert.deepEqual(restored.live.markingPlan,order);
            assert.deepEqual(restored.live.h2Play.filter(e=>e.markingMove),moves);
            const opening = new Map(restored.squad.map(p => [p.id,[p.seasonGoals,p.seasonAssists]]));
            const result = seeded(97, () => cm.resumeMatch(restored));
            assert.deepEqual(result.report.detail.play.filter(e=>e.markingMove),moves);
            assert.deepEqual(result.report.detail.stats,cm.liveStatsAt(live,90));
            for (const g of live.h2My.filter(g=>g.markingChance)) {
              const row = moves.find(e=>e.markingMove.id===g.markingChance).markingMove;
              assert.equal(row.marker.id,g.markingAssistId);
              const assist = result.state.squad.find(p=>p.id===g.markingAssistId);
              const scorer = result.state.squad.find(p=>p.id===g.id);
              assert.ok(assist.seasonAssists>opening.get(assist.id)[1] && scorer.seasonGoals>opening.get(scorer.id)[0]);
              assert.ok(result.report.myScorers.some(s=>s.name===scorer.name && s.minute===g.minute && s.assist===assist.name));
              direct++;
            }
            read++;
          }
        }
      }
    }
    assert.equal(JSON.stringify(interval), before);
    console.log(era, club, '24 paired comparisons, three lines');
  }
}
console.log(JSON.stringify({comparison,read,direct,stats}));
assert.equal(comparison,360);
assert.equal(direct,Object.values(stats).reduce((sum,row)=>sum+row.goals,0));
for (const line of [-1,0,1]) {
  const get = style=>stats[style+'/'+line];
  assert.ok(get('tight').won>get('track').won && get('tight').beaten>get('track').beaten);
  for (const style of ['tight','track']) {
    assert.ok(get(style+'High').shots>get(style).shots && get(style+'High').faced>get(style).faced);
  }
}
assert.ok(stats['tight/1'].faced > stats['tight/-1'].faced && stats['tight/1'].won > stats['tight/-1'].won);
