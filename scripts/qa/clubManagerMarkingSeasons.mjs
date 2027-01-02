// Compare complete league schedules. Keep real fatigue, opponents, cup progression and injuries.
// Add --pressure for 100 starts with the standard board dismissal rules.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import './src/lib/clubManagerTactics';
    export * as cm from './src/lib/clubManager';
    export { turnOnNoSack } from './src/lib/clubManagerStart';
    export * as mark from './src/lib/clubManagerMarking';
    export { ensureAllEraRosters } from './src/lib/clubManagerEras';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
await game.ensureAllEraRosters();
const { cm, mark } = game;
function seeded(n, fn) {
  // Youth and scout identifiers include wall time. Give equal fixtures
  // equal clocks as well as equal random draws, even on a slower machine.
  const original = Math.random, clock = Date.now;
  let now = Date.UTC(2026, 7, 1) + n * 10000;
  Date.now = () => now++;
  Math.random = () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
  try { return fn(); } finally { Math.random = original; Date.now = clock; }
}


const eras = ['now', 'era2005', 'era2010', 'era2015', 'era2020'];
const plans = ['normal', 'track', 'tight', 'trackUp', 'tightUp', 'zoneUp'];
const totals = {};
const start = (club, era) => seeded(7162, () => cm.beginLeagueCoachSeason(cm.startCareer(club, era, undefined,
  undefined, undefined, undefined, { latestRosters: true, historicalMatchdayCover: 1, inSeasonRatings: true })));

function compare(era, club, style, retain = true, pressure = false) {
  const opening = start(club, era);
  // A separate ordinary run exercises dismissal. Use the game's No sacking
  // option for paired comparisons so all six managers play all 38 matches.
  let career = retain ? game.turnOnNoSack(opening) : opening;
  assert.ok(career);
  const stat = { games: 0, gf: 0, ga: 0, shots: 0, faced: 0, duels: 0, named: 0, otherGames: 0, reloads: 0 };
  const own = career.clubName;
  for (let step = 0; step < 180; step++) {
    const fixture = cm.nextFixture(career);
    const order = fixture.kind === 'match' && style !== 'normal' ? {
      v: 1, task: style.replace('Up', ''), lane: ['left','right','centre'][stat.games % 3],
      ...(style.endsWith('Up') && { stayForward: true }),
    } : undefined;
    if (pressure && career.sacked) {
      const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(career)));
      assert.equal(loaded.sacked, true);
      assert.deepEqual(loaded.table, career.table);
      const row = loaded.table.find(r => r.club === own);
      assert.deepEqual([row.w + row.d + row.l, row.gf, row.ga], [stat.games, stat.gf, stat.ga]);
      const refused = cm.playNextEntry(loaded, { skipHalftime: true, markingPlan: { v: 1, task: 'tight', lane: 'centre' } });
      assert.equal(refused.blocked, 'marking-unavailable');
      assert.equal(refused.state, loaded);
      return { ...stat, fired: true };
    }
    const tick = seeded(297829 + step * 719, () => cm.playNextEntry(career, { skipHalftime: true, markingPlan: order }));
    if (!retain && career.sacked) {
      assert.equal(tick.blocked, 'marking-unavailable');
      assert.equal(tick.state, career);
      assert.equal(stat.games, 29);
      console.log(era, club, style, 'board dismissal at', stat.games, 'blocked further orders');
      return null;
    }
    assert.equal(tick.blocked, undefined, [era, club, style, step, tick.blocked].join(' '));
    career = tick.state;
    if (tick.kind === 'seasonOver') {
      const row = career.table.find(r => r.club === own);
      assert.equal(stat.games, 38);
      assert.deepEqual([row.w + row.d + row.l, row.gf, row.ga], [stat.games, stat.gf, stat.ga]);
      assert.equal(career.table.reduce((sum,r) => sum + r.gf - r.ga, 0), 0);
      assert.equal(stat.reloads, 2);
      if (style === 'normal') assert.equal(stat.duels, 0);
      else assert.ok(stat.duels > 0);
      console.log(era, club, style, JSON.stringify(stat));
      return stat;
    }
    const report = tick.report;
    if (!report) continue;
    const { detail, competition, home, away, homeGoals, awayGoals } = report;
    assert.ok(own === home || own === away);
    const moves = detail.play.filter(e => e.markingMove);
    assert.ok(moves.every(e => e.markingMove.plan.task === order?.task && e.markingMove.plan.lane === order.lane));
    if (!order || !detail.oppXi?.length) assert.equal(moves.length, 0);
    if (competition !== 'league') { stat.otherGames++; continue; }
    const [gf, ga] = own === home ? [homeGoals, awayGoals] : [awayGoals, homeGoals];
    const { shots, oppShots, onTarget, oppOnTarget, saves, oppSaves } = detail.stats;
    assert.equal(oppSaves + gf, onTarget);
    assert.equal(saves + ga, oppOnTarget);
    assert.ok(shots >= onTarget && oppShots >= oppOnTarget);
    stat.gf += gf;
    stat.ga += ga;
    stat.shots += shots;
    stat.faced += oppShots;
    stat.games++;
    stat.duels += moves.length;
    if (detail.oppXi?.length) stat.named++;
    if (stat.games === 12 || stat.games === 28) {
      const loaded = cm.loadCareer(JSON.stringify(cm.trimCareer(career)));
      assert.deepEqual(loaded.table, career.table);
      assert.equal(loaded.week, career.week);
      assert.ok(!loaded.live && !loaded.markingPlan);
      career = loaded;
      stat.reloads++;
    }
  }
  assert.fail('Season did not finish');
}
function compareBoardResults() {
  for (const era of eras) for (const club of ['Everton', 'Arsenal', 'Aston Villa', 'Liverpool', 'Chelsea']) {
    for (const style of ['normal', 'track', 'tightUp', 'zoneUp']) {
      const stat = compare(era, club, style, false, true);
      const row = totals[style] ??= { starts: 0, fired: 0, games: 0, gf: 0, ga: 0, duels: 0 };
      row.starts++;
      if (stat.fired) row.fired++;
      for (const key of ['games', 'gf', 'ga', 'duels']) row[key] += stat[key];
      console.log('pressure', era, club, style, stat.games, stat.fired ? 'sacked' : 'complete');
    }
  }
  assert(Object.values(totals).some(t => t.fired > 0));
  assert(Object.values(totals).every(t => t.starts === 25 && t.games > 0 && t.fired < t.starts));
  console.log(JSON.stringify(totals));
}

if (process.argv.includes('--pressure')) compareBoardResults();
else compareFullSeasons();

function compareFullSeasons() {
  assert.equal(compare('now', 'Everton', 'tight', false), null);
  for (const era of eras) for (const club of ['Everton','Arsenal','Aston Villa']) {
    const startState = start(club, era);
    const interval = seeded(18031, () => cm.playNextEntry(startState)).state;
    // Without a named opponent, an existing call cannot invent a duel or take chances from ordinary play.
    const second = active => {
      const state = JSON.parse(JSON.stringify(interval));
      delete state.live.oppXi;
      if (active) {
        state.live.markingPlan = { v: 1, task: 'tight', lane: 'centre', stayForward: true };
        state.live.markingDraw = 444;
        assert.equal(mark.usesMarking(state.live), false);
      }
      return seeded(8151, () => cm.startSecondHalf(state)).live;
    };
    const plain = second(false), unavailable = second(true);
    for (const key of ['h2Play', 'h2My', 'h2Opp', 'h2Cards', 'h2Injuries']) assert.deepEqual(unavailable[key], plain[key]);
    for (const style of plans) {
      const result = compare(era, club, style);
      const total = totals[style] ??= {};
      for (const [key, value] of Object.entries(result)) total[key] = (total[key] ?? 0) + value;
    }
  }
  console.log(JSON.stringify(totals));
}
