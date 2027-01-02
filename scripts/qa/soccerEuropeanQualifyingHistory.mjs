// Reconcile the historical League Path with the group tables, independently
// of a simulated career's results. Sources and the access list are in
// docs/SOCCER-ACCEPTANCE.md. A score is always in that night's home order.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { europeanAwayGoalsApply } from './src/lib/clubManager';
    export { settleRecordedTie } from './src/lib/worldCompetition';
    export * from './src/lib/soccerEuropeanQualifying';
    export { shootoutScore } from './src/lib/soccerCareerCupMoments';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const engine = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// First host, return host, two results, published winner, extra time and shootout (return host first).
const editions = [
  {
    year: 2021, third: 'Monaco',
    q2: [
      ['Rapid Wien', 'Sparta Prague', [2,1], [2,0], 'Sparta Prague'],
      ['Celtic', 'Midtjylland', [1,1], [2,1], 'Midtjylland', true],
      ['PSV Eindhoven', 'Galatasaray', [5,1], [1,2], 'PSV Eindhoven'],
    ],
    q3: [
      ['PSV Eindhoven', 'Midtjylland', [3,0], [0,1], 'PSV Eindhoven'],
      ['Spartak Moscow', 'Benfica', [0,2], [2,0], 'Benfica'],
      ['Genk', 'Shakhtar Donetsk', [1,2], [2,1], 'Shakhtar Donetsk'],
      ['Sparta Prague', 'Monaco', [0,2], [3,1], 'Monaco'],
    ],
    playoffs: [
      ['Monaco', 'Shakhtar Donetsk', [0,1], [2,2], 'Shakhtar Donetsk', true],
      ['Benfica', 'PSV Eindhoven', [2,1], [0,0], 'Benfica'],
    ],
  },
  {
    year: 2022, third: 'Monaco',
    q2: [
      ['Midtjylland', 'AEK Larnaca', [1,1], [1,1], 'Midtjylland', true, [3,4]],
      ['Dynamo Kyiv', 'Fenerbahçe', [0,0], [1,2], 'Dynamo Kyiv', true],
    ],
    q3: [
      ['Monaco', 'PSV Eindhoven', [1,1], [3,2], 'PSV Eindhoven', true],
      ['Dynamo Kyiv', 'Sturm Graz', [1,0], [1,2], 'Dynamo Kyiv', true],
      ['Union Saint-Gilloise', 'Rangers', [2,0], [3,0], 'Rangers'],
      ['Benfica', 'Midtjylland', [4,1], [1,3], 'Benfica'],
    ],
    playoffs: [
      ['Dynamo Kyiv', 'Benfica', [0,2], [3,0], 'Benfica'],
      ['Rangers', 'PSV Eindhoven', [2,2], [0,1], 'Rangers'],
    ],
  },
  {
    year: 2023, third: 'Marseille',
    q2: [
      ['Dnipro-1', 'Panathinaikos', [1,3], [2,2], 'Panathinaikos'],
      ['Servette', 'Genk', [1,1], [2,2], 'Servette', true, [1,4]],
    ],
    q3: [
      ['Braga', 'TSC', [3,0], [1,4], 'Braga'],
      ['Rangers', 'Servette', [2,1], [1,1], 'Rangers'],
      ['Panathinaikos', 'Marseille', [1,0], [2,1], 'Panathinaikos', true, [3,5]],
      ['PSV Eindhoven', 'Sturm Graz', [4,1], [1,3], 'PSV Eindhoven'],
    ],
    playoffs: [
      ['Rangers', 'PSV Eindhoven', [2,2], [5,1], 'PSV Eindhoven'],
      ['Braga', 'Panathinaikos', [2,1], [0,1], 'Braga'],
    ],
  },
];

const noDraw = () => assert.fail('A completed tie drew another result');
const entrants = fixtures => fixtures.flatMap(([home, away]) => [home, away]);
const totals = { ties: 0, goals: 0, aet: 0, shootouts: 0, kicksScored: 0 };
for (const { year, third, q2, q3, playoffs } of editions) {
  const awayGoals = engine.europeanAwayGoalsApply({
    eraId: 'era2020', startYear: 2020, season: year - 2019, europeanSeasonRules: true,
  });
  assert.equal(awayGoals, false);
  const settle = ([home, away, first, second, winner, et, kicks]) => {
    const tie = { home, away, homeGoals: null, awayGoals: null, winner: null };
    const secondLeg = { h: second[0], a: second[1], ...(et ? { et: 1 } : {}),
      ...(kicks ? { pens: kicks[0] > kicks[1] ? 'h' : 'a' } : {}) };
    engine.settleRecordedTie(tie, { legs: 2, awayGoals, deciderScale: 1, etScale: 1 / 3 },
      { h: first[0], a: first[1] }, secondLeg, noDraw, noDraw);
    assert.equal(tie.winner, winner, year + ' ' + home + ' vs ' + away);
    assert.equal(tie.homeGoals, first[0] + second[1]);
    assert.equal(tie.awayGoals, first[1] + second[0]);
    assert.equal(!!tie.pens, !!kicks);
    assert.equal(!!tie.aet, !!et);
    totals.ties++;
    totals.goals += tie.homeGoals + tie.awayGoals;
    if (tie.aet) totals.aet++;
    if (tie.pens) { totals.shootouts++; totals.kicksScored += kicks[0] + kicks[1]; }
    return tie.winner;
  };
  const normal = club => ({ PSV: 'PSV Eindhoven', 'FC Midtjylland': 'Midtjylland' })[club] ?? club;
  const observed = new Map();
  let advances = 0, extra = 0, kicks = 0, tacticalChanges = 0;
  for (let i = 0; i < 600; i++) {
    const path = engine.openLeaguePath(year, third, String(i));
    const auto = engine.leaguePathView(path, true);
    const enter = engine.leaguePathView(path);
    const q3Field = enter.rounds[0].map(t => t.teams.map(normal));
    assert.deepEqual(q3Field, q3.map(row => row.slice(0, 2)));
    assert.equal(enter.rounds.length, 1);
    assert.ok(enter.rounds[0].every(t => !t.legs.length));
    const controlled = engine.callLeaguePath(path, 0, 'attack');
    const compact = engine.callLeaguePath(path, 0, 'contain');
    const shot = p => engine.leaguePathView(p).rounds[0].find(t => t.teams.includes(third)).legs[0].goals.join('-');
    if (shot(controlled) !== shot(compact)) tacticalChanges++;
    let played = path;
    while (engine.leaguePathView(played).next) {
      const next = engine.callLeaguePath(played, played.calls.length, 'balance');
      assert.ok(next);
      played = JSON.parse(JSON.stringify(next));
    }
    assert.deepEqual(engine.leaguePathView(played), auto);
    assert.equal(new Set(auto.winners).size, 2);
    if (auto.through) advances++;
    for (const tie of auto.rounds.flat()) {
      const [first, second] = tie.legs;
      assert.equal(first.home, second.away);
      assert.equal(first.away, second.home);
      const home = first.goals[0] + second.goals[1], away = first.goals[1] + second.goals[0];
      assert.equal(!!second.extra, home === away);
      const total = [home + (second.extra?.[1] ?? 0), away + (second.extra?.[0] ?? 0)];
      assert.deepEqual(tie.aggregate, total);
      assert.equal(!!second.shootout, total[0] === total[1]);
      if (second.extra) extra++;
      if (second.shootout) {
        kicks++;
        const replay = engine.shootoutScore(0, second.shootout.kicks);
        assert.equal(replay.finished, true);
        assert.deepEqual(replay.score, second.shootout.score);
        assert.equal(tie.winner, replay.score[0] > replay.score[1] ? second.home : first.home);
      } else assert.equal(tie.winner, total[0] > total[1] ? first.home : second.home);
    }
    auto.rounds[1].forEach((tie, n) => {
      const sources = tie.teams.map(team => auto.rounds[0].findIndex(t => t.winner === team));
      const expected = playoffs[n].slice(0, 2).map(team => q3.findIndex(row => row[4] === team));
      assert.deepEqual(sources, expected);
      observed.set(n, sources);
    });
  }
  assert.equal(observed.size, 2);
  assert.ok(advances > 0 && advances < 600);
  assert.ok(kicks > 0 && extra > kicks && tacticalChanges > 0);
  console.log(year, { advances, extra, kicks, tacticalChanges });
  const pool = entrants(q3);
  assert.equal(new Set(pool).size, 8);
  assert.ok(pool.includes(third));
  for (const winner of q2.map(settle)) assert.ok(pool.includes(winner));
  assert.deepEqual(q3.map(settle).sort(), entrants(playoffs).sort());
  const admitted = playoffs.map(settle).sort();
  const drawn = additionalGroups.filter(([season]) => season === year)
    .flatMap(([, , teams]) => teams.map(([team]) => team));
  assert.equal(new Set(drawn).size, 32);
  assert.deepEqual(pool.filter(team => drawn.includes(team)).sort(), admitted);
  assert.ok(!drawn.includes(third));
  console.log(year, 'League Path group entrants', admitted.join(', '));
}
assert.equal(totals.ties, 25);
assert.equal(totals.shootouts, 3);
console.log(totals);
