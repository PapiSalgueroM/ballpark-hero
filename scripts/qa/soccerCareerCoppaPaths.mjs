// Exercise alternative paths through all three historical draws. This is
// independent of the career's player statistics and uses no network data.
import assert from 'node:assert/strict';
import { game, opening } from './soccerCareerSerieA.mjs';

const sets = 500;
const counts = { draws: 0, ties: 0, legs: 0, shifted: 0, extra: 0, away: 0, kicks: 0, goals: 0 };
const rescheduled = new Set();
const singleRounds = process.argv.includes('--2008');
const extended = process.argv.includes('--extended');
const modern = process.argv.includes('--modern');
const years = modern ? [2019, 2020, 2021, 2022, 2023, 2024, 2025] : extended ? Array.from({ length: 10 }, (_, i) => 2009 + i) : singleRounds ? [2008] : [2005, 2006, 2007];
for (const year of years) {
  const base = opening(year, { club: 'Inter Milan' }).pendingPlayedLeague.ledger;
  const leagueDates = new Set();
  for (const { date, pair } of game.italianCalendar(year, base.club).flat()) {
    for (const i of pair) leagueDates.add(base.members[i].club + '/' + date);
  }
  const champions = new Set();
  for (let n = 0; n < sets; n++) {
    const league = { ...base, edition: 'audit/' + year + '/' + n };
    const field = modern ? game.coppaField(league, undefined, 2025) : extended ? game.coppaField(league, undefined, 2018) : singleRounds ? game.coppaField(league, undefined, 2008) : game.coppaField(league);
    assert.deepEqual(field.map(round => round.length), [8, 4, 2, 1]);
    counts.draws++;
    const seen = new Set();
    let prior = [];
    for (const [r, round] of field.entries()) {
      const teams = round.flatMap(t => t.teams);
      if (r) assert.deepEqual(teams, prior.map(t => t.winner));
      assert.equal(new Set(teams).size, teams.length);
      for (const [slot, tie] of round.entries()) {
        counts.ties++;
        const first = tie.legs[0], last = tie.legs.at(-1);
        const two = modern || extended || singleRounds ? r === 2 : year !== 2007 || r !== 3;
        assert.equal(tie.legs.length, two ? 2 : 1);
        if (r) for (const feeder of prior.slice(slot * 2, slot * 2 + 2)) assert.ok(feeder.legs.at(-1).date < first.date);
        if (two) {
          assert.ok(first.date < last.date);
          assert.ok(!first.extra);
        }
        const totals = [0, 0];
        const at90 = [0, 0];
        for (const leg of tie.legs) {
          counts.legs++;
          for (const team of tie.teams) {
            const key = team + '/' + leg.date;
            assert.ok(!leagueDates.has(key) && !seen.has(key), key);
            seen.add(key);
          }
          if (leg.movedFrom) {
            counts.shifted++;
            assert.ok(tie.teams.some(team => leagueDates.has(team + '/' + leg.movedFrom)));
            rescheduled.add(leg.movedFrom);
          }
          const score = [0, 0];
          let previous = 0;
          for (const [minute, team] of leg.goals) {
            assert.ok(minute > previous && minute <= (leg.extra ? 120 : 90));
            previous = minute;
            score[team]++;
            totals[team]++;
            counts.goals++;
            if (minute <= 90) at90[team]++;
          }
          assert.deepEqual(leg.score, score);
        }
        assert.deepEqual(totals, tie.total);
        const away = two && year <= 2021 && first.score[1] !== last.score[0];
        const at90Away = two && year <= 2021 && first.score[1] !== at90[0] - first.score[0];
        const direct = (year === 2019 && r >= 2) || (year >= 2024 && r < 2);
        assert.equal(!!last.extra, at90[0] === at90[1] && !at90Away && !direct);
        if (direct) assert.equal(!!tie.pens, at90[0] === at90[1] && !at90Away);
        assert.equal(!!tie.awayGoals, totals[0] === totals[1] && away);
        assert.equal(!!tie.pens, totals[0] === totals[1] && !away);
        if (last.extra) counts.extra++;
        if (tie.awayGoals) counts.away++;
        let result = tie.awayGoals ? [last.score[0], first.score[1]] : totals;
        if (tie.pens) {
          counts.kicks++;
          const { first, score, kicks } = tie.pens;
          const made = [0, 0], taken = [0, 0];
          for (const [index, kick] of [...kicks].entries()) {
            const side = (first + index) % 2;
            taken[side]++;
            made[side] += Number(kick);
            const decided = index < 10
              ? made[0] > made[1] + 5 - taken[1] || made[1] > made[0] + 5 - taken[0]
              : taken[0] === taken[1] && made[0] !== made[1];
            assert.equal(decided, index === kicks.length - 1);
          }
          assert.deepEqual(made, score);
          result = made;
        }
        assert.equal(tie.winner, tie.teams[Number(result[0] < result[1])]);
      }
      prior = round;
    }
    champions.add(field[3][0].winner);
  }
  console.log(year, sets, 'simulations, unique winners', champions.size);
}
if (modern) {
  assert.deepEqual([...rescheduled], ['2025-04-23']);
  assert.equal(counts.draws, 3500);
  assert.equal(counts.legs, 59500);
}
if (extended) {
  assert.deepEqual([...rescheduled].sort(), ['2012-02-08', '2012-02-09', '2015-04-08', '2016-01-20']);
  assert.equal(counts.legs, 85000);
}
console.log('Conflicting league dates', [...rescheduled].sort().join(', '));
console.log(JSON.stringify(counts));
