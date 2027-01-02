// Historical control independent of match generation. Rebuild each published
// coefficient from the group's 12 games and every scored knockout leg.
import assert from 'node:assert/strict';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';
import { coefficientControls } from './soccerEuropeanCoefficientScores.mjs';

let controls = 0, matches = 0, shootouts = 0;
for (const { year, rounds, teams } of coefficientControls) {
  const groups = additionalGroups.filter(([start]) => start === year);
  const results = new Map(), progress = new Map();
  let remaining = [];
  function tally(a, b, [x,y]) {
    assert.ok(Number.isSafeInteger(x) && Number.isSafeInteger(y) && x >= 0 && y >= 0);
    results.get(a).push([x,y]);
    results.get(b).push([y,x]);
    matches++;
  }
  for (const [, , table] of groups) {
    for (const [name] of table) {
      assert.ok(!results.has(name));
      results.set(name, []);
      progress.set(name, 4);
    }
    const names = table.map(([name]) => name);
    remaining.push(...names.slice(0, 2));
    for (const [a, , scores] of table) {
      const visitors = names.filter(n => n !== a);
      assert.equal(scores.length, visitors.length);
      scores.forEach((score, i) => tally(a, visitors[i], score));
    }
  }
  assert.equal(results.size, 32);
  for (const [index, ties] of rounds.entries()) {
    assert.deepEqual(ties.flatMap(t => t.slice(0,2)).sort(), remaining.sort());
    remaining = [];
    for (const [a,b,first,second,kicks] of ties) {
      for (const club of [a,b]) progress.set(club, progress.get(club) + (index === 0 ? 5 : 1));
      tally(a,b,first);
      assert.equal(!!second, index < 3);
      if (second) tally(b,a,second);
      const margin = first[0] - first[1] + (second ? second[1] - second[0] : 0);
      assert.equal(!!kicks, margin === 0);
      if (kicks) {
        assert.notEqual(kicks[0], kicks[1]);
        shootouts++;
      }
      remaining.push((margin || kicks[0] - kicks[1]) > 0 ? a : b);
    }
  }
  const standalone = groups.flatMap(([, , rows]) => rows.filter((_, i) => i !== 2).map(([club]) => club));
  assert.deepEqual(teams.map(t => t[0]).sort(), standalone.sort());
  for (const [name, games, scored, bonus, points] of teams) {
    const played = results.get(name);
    const matchPoints = played.reduce((sum,[a,b]) => sum + (a === b ? 1 : a > b ? 2 : 0), 0);
    const awards = progress.get(name);
    assert.deepEqual([played.length, matchPoints, awards, matchPoints + awards],
      [games, scored, bonus, points], year + ' ' + name);
    controls++;
  }
  console.log(year, remaining[0], teams.find(row => row[0] === remaining[0]).at(-1), 'points,', teams.length, 'club totals matched');
}
assert.deepEqual({ controls, matches, shootouts }, { controls: 72, matches: 375, shootouts: 3 });
console.log({ controls, matches, shootouts });
