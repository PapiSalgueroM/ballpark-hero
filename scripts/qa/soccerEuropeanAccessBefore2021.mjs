// Historical League Path before the abolition of away goals. Original group scores
// and qualifying source tables are documented in docs/SOCCER-ACCEPTANCE.md.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { europeanAwayGoalsApply } from './src/lib/clubManager';
    export * from './src/lib/soccerEuropeanQualifying';
    export { shootoutScore } from './src/lib/soccerCareerCupMoments';
    export { settleRecordedTie } from './src/lib/worldCompetition';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const engine = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// Q2, Q3 and playoff. Scores are in the home order of each leg. A null return
// denotes a one-match tie. The last column records extra time or away goals.
const editions = [
  {
    year: 2018, cup: 'Real Madrid', europa: 'Atlético Madrid', third: 'Lyon',
    rounds: [
      [
        ["PAOK","Basel",[2,1],[0,3],"PAOK"],
        ["Ajax","Sturm Graz",[2,0],[1,3],"Ajax"],
      ],
      [
        ["Standard Liège","Ajax",[2,2],[3,0],"Ajax"],
        ["Benfica","Fenerbahçe",[1,0],[1,1],"Benfica"],
        ["Slavia Prague","Dynamo Kyiv",[1,1],[2,0],"Dynamo Kyiv"],
        ["PAOK","Spartak Moscow",[3,2],[0,0],"PAOK"],
      ],
      [
        ["Benfica","PAOK",[1,1],[1,4],"Benfica"],
        ["Ajax","Dynamo Kyiv",[3,1],[0,0],"Ajax"],
      ],
    ],
  },
  {
    year: 2019, cup: 'Liverpool', europa: 'Chelsea', third: 'Lyon',
    rounds: [
      [
        ["Viktoria Plzeň","Olympiacos",[0,0],[4,0],"Olympiacos"],
        ["PSV Eindhoven","Basel",[3,2],[2,1],"Basel","away"],
      ],
      [
        ["İstanbul Başakşehir","Olympiacos",[0,1],[2,0],"Olympiacos"],
        ["Krasnodar","Porto",[0,1],[2,3],"Krasnodar","away"],
        ["Club Brugge","Dynamo Kyiv",[1,0],[3,3],"Club Brugge"],
        ["Basel","LASK",[1,2],[3,1],"LASK"],
      ],
      [
        ["LASK","Club Brugge",[0,1],[2,1],"Club Brugge"],
        ["Olympiacos","Krasnodar",[4,0],[1,2],"Olympiacos"],
      ],
    ],
  },
  {
    year: 2020, cup: 'Bayern Munich', europa: 'Sevilla', third: 'Rennes',
    rounds: [
      [
        ["AZ","Viktoria Plzeň",[3,1],null,"AZ","extra"],
        ["PAOK","Beşiktaş",[3,1],null,"PAOK"],
        ["Lokomotiva Zagreb","Rapid Wien",[0,1],null,"Rapid Wien"],
      ],
      [
        ["PAOK","Benfica",[2,1],null,"PAOK"],
        ["Dynamo Kyiv","AZ",[2,0],null,"Dynamo Kyiv"],
        ["Gent","Rapid Wien",[2,1],null,"Gent"],
      ],
      [
        ["Krasnodar","PAOK",[2,1],[1,2],"Krasnodar"],
        ["Gent","Dynamo Kyiv",[1,2],[3,0],"Dynamo Kyiv"],
      ],
    ],
  },
];

const noDraw = () => assert.fail('A recorded result was simulated again');
let ties = 0, legs = 0, goals = 0, awayWins = 0, extra = 0;
for (const { year, third, cup, europa, rounds } of editions) {
  const awayGoals = engine.europeanAwayGoalsApply({
    eraId: 'era2015', startYear: 2015, season: year - 2014, europeanSeasonRules: true,
  });
  assert.equal(awayGoals, true);
  const field = additionalGroups.filter(([y]) => y === year).flatMap(g => g[2].map(r => r[0]));
  assert.equal(new Set(field).size, 32);
  for (const club of [third, cup, europa]) assert.ok(field.includes(club), club);
  let through = [];
  for (const [round, fixtures] of rounds.entries()) {
    const clubs = fixtures.flatMap(f => f.slice(0, 2));
    assert.equal(new Set(clubs).size, clubs.length);
    assert.ok(!clubs.includes(third));
    for (const club of through) assert.ok(clubs.includes(club));
    through = [];
    for (const [home, away, first, second, winner, decider] of fixtures) {
      const count = year === 2020 && round < 2 ? 1 : 2;
      assert.equal(!!second, count === 2);
      const tie = { home, away, homeGoals: null, awayGoals: null, winner: null };
      engine.settleRecordedTie(tie, { legs: count, awayGoals: count === 2 && awayGoals, deciderScale: 1, etScale: 1/3 },
        { h: first[0], a: first[1], ...(decider === 'extra' ? { et: 1 } : {}) },
        second ? { h: second[0], a: second[1] } : undefined, noDraw, noDraw);
      assert.equal(tie.winner, winner);
      assert.equal(tie.homeGoals, first[0] + (second?.[1] ?? 0));
      assert.equal(tie.awayGoals, first[1] + (second?.[0] ?? 0));
      assert.equal(!!tie.aet, decider === 'extra');
      assert.equal(!!tie.byAwayGoals, decider === 'away');
      if (tie.byAwayGoals) awayWins++;
      if (tie.aet) extra++;
      assert.ok(!field.includes(winner === home ? away : home));
      through.push(tie.winner);
      ties++;
      legs += count;
      goals += tie.homeGoals + tie.awayGoals;
    }
  }
  assert.equal(through.length, 2);
  for (const club of through) assert.ok(field.includes(club));
  console.log(year, third, 'direct, with', through.join(' and '), 'through the playoffs');
}
assert.deepEqual([ties, legs, awayWins, extra], [24,42,2,1]);
console.log({ ties, legs, goals, awayWins, extra });

// Compare the imported draw independently of the simulated seats. The first
// phase here is Q3. The earlier Q2 results above are archive controls.
const totals = { paths: 0, firstLegs: 0, singles: 0, extra: 0, away: 0, awayAfterExtra: 0, penalties: 0, changes: 0 };
for (const { year, third, europa, rounds: [,thirdRound,playoffs] } of editions) {
  assert.equal(engine.historicalEuropaWinner(year), europa);
  const direct = engine.openLeaguePath(year, third, 'direct', null, true);
  const field = engine.leaguePathView(direct);
  assert.equal(field.next, undefined);
  assert.deepEqual(field.rounds[0].map(t => t.teams), thirdRound.map(t => t.slice(0, 2)));
  assert.equal(engine.callLeaguePath(direct, 0, 'balance'), null);
  for (const [index, fixture] of playoffs.entries()) {
    const sources = fixture.slice(0, 2).map(club => thirdRound.findIndex(row => row[4] === club));
    const actual = field.rounds[1][index].teams.map(club => field.rounds[0].findIndex(t => t.winner === club));
    assert.deepEqual(actual, sources);
  }
  if (year === 2020) assert.equal(field.rounds[1][0].teams[0], 'Krasnodar');
  const holder = year === 2019 ? 'Porto' : 'Benfica';
  const double = engine.openLeaguePath(year, third, 'two', holder, true);
  const teams = engine.leaguePathView(double).rounds.flat().flatMap(t => t.teams);
  for (const name of [third, holder]) assert.ok(!teams.includes(name));
  const entrants = new Set();
  for (let seed = 0; seed < 600; seed++) {
    const start = engine.openLeaguePath(year, third, String(seed));
    const auto = engine.leaguePathView(start, true);
    assert.equal(auto.rounds[0].length, 4);
    assert.equal(auto.rounds[1].length, 2);
    assert.equal(new Set(auto.winners).size, 2);
    let path = start;
    const shot = call => engine.leaguePathView(engine.callLeaguePath(path, 0, call))
      .rounds[0].find(t => t.teams.includes(third)).legs[0].goals.join('-');
    if (shot('contain') !== shot('attack')) totals.changes++;
    while (engine.leaguePathView(path).next) {
      const { next, rounds } = engine.leaguePathView(path);
      assert.equal(rounds.length, next.round + 1);
      assert.ok(rounds[next.round].every(t => !t.winner && t.legs.length === next.leg - 1));
      assert.ok([next.home, next.away].includes(third));
      assert.equal(engine.callLeaguePath(path, path.calls.length + 1, 'attack'), null);
      path = JSON.parse(JSON.stringify(engine.callLeaguePath(path, path.calls.length, 'balance')));
      assert.ok(engine.validLeaguePath(path, start));
    }
    assert.deepEqual(engine.leaguePathView(path), auto);
    assert.ok(!engine.validLeaguePath({ ...path, calls: [...path.calls, 'contain'] }, start));
    entrants.add(auto.through);
    totals.paths++;
    for (const [round, ties] of auto.rounds.entries()) {
      for (const tie of ties) {
        const single = year === 2020 && round === 0;
        assert.equal(tie.legs.length, single ? 1 : 2);
        const [first, second] = tie.legs;
        const last = tie.legs.at(-1);
        if (single) totals.singles++;
        else {
          assert.equal(first.extra, undefined);
          assert.equal(first.shootout, undefined);
          assert.equal(second.home, first.away);
          assert.equal(second.away, first.home);
          totals.firstLegs++;
        }
        const away = [second?.goals[1] ?? 0, first.goals[1]];
        const aggregate = [first.goals[0] + away[0], first.goals[1] + (second?.goals[0] ?? 0)];
        const level = () => aggregate[0] === aggregate[1] && (single || away[0] === away[1]);
        assert.equal(!!last.extra, level());
        if (last.extra) {
          totals.extra++;
          aggregate[0] += last.extra[single ? 0 : 1];
          aggregate[1] += last.extra[single ? 1 : 0];
          if (!single) away[0] += last.extra[1];
        }
        assert.deepEqual(tie.aggregate, aggregate);
        assert.equal(!!last.shootout, level());
        if (last.shootout) {
          const replay = engine.shootoutScore(0, last.shootout.kicks);
          assert.equal(replay.finished, true);
          assert.deepEqual(replay.score, last.shootout.score);
          assert.equal(tie.winner, replay.score[0] > replay.score[1] ? last.home : last.away);
          totals.penalties++;
        } else if (aggregate[0] === aggregate[1]) {
          assert.ok(!single && tie.byAwayGoals && away[0] !== away[1]);
          assert.equal(tie.winner, away[0] > away[1] ? first.home : first.away);
          totals.away++;
          if (last.extra) totals.awayAfterExtra++;
        } else {
          assert.equal(tie.winner, aggregate[0] > aggregate[1] ? first.home : first.away);
        }
        assert.equal(!!tie.byAwayGoals, !last.shootout && aggregate[0] === aggregate[1]);
      }
    }
  }
  assert.equal(entrants.size, 2);
}
assert.equal(totals.paths, 1800);
assert.equal(totals.singles, 2400);
assert.equal(totals.firstLegs, 8400);
for (const count of Object.values(totals)) assert.ok(count > 0);
console.log(totals);
