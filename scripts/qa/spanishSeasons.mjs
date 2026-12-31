// Independent scoring and source check. Read the domestic ledger directly.
// Run node scripts/qa/spanishSeasons.mjs from the repository root.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['src/lib/soccerEuropeanQualifying.ts'],
  platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error',
});
const { openSpanishQualifier, leaguePathView, callLeaguePath } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const source = JSON.parse(readFileSync('scripts/data/leagueSeasons/la-liga.json', 'utf8'));

// The three providers disagreed about the three clubs on 45 points.
// RSSSF and Football-Data give the same six scores. Use points in the
// three-way tie and then the two remaining clubs' own results.
const games = [
  ['Levante', 'Real Sociedad', 2, 1], ['Real Zaragoza', 'Real Sociedad', 2, 1],
  ['Real Zaragoza', 'Levante', 1, 0], ['Real Sociedad', 'Levante', 1, 1],
  ['Real Sociedad', 'Real Zaragoza', 2, 1], ['Levante', 'Real Zaragoza', 1, 2],
];
const teams = ['Real Zaragoza', 'Levante', 'Real Sociedad'];
function points(clubs) {
  return clubs.map(team => games.reduce((total, [home, away, gf, ga]) => {
    if (![home, away].includes(team) || !clubs.includes(home) || !clubs.includes(away)) return total;
    return total + (gf === ga ? 1 : (gf > ga ? home : away) === team ? 3 : 0);
  }, 0));
}
assert.deepEqual(points(teams), [9, 4, 4]);
assert.deepEqual(points(teams.slice(1)), [4, 1]);
const tied = source.seasons.find(s => s.startYear === 2010);
assert.deepEqual(teams.map(team => tied.clubs.find(c => (c.canon || c.printed.at(-1)) === team).pos), [13, undefined, 15]);
console.log('2010/11, places 13 to 15', teams);

// Ground order, with the home team first in each score. Results verify
// the slot and never feed the simulation. Sources in docs/LA-LIGA.md.
const examples = [
  [2006, 3, 'Red Bull Salzburg', 'Valencia', [1, 0], [3, 0], 'Valencia'],
  [2006, 4, 'Hamburg', 'Osasuna', [0, 0], [1, 1], 'Hamburg'],
  [2007, 3, 'Sevilla', 'AEK Athens', [2, 0], [1, 4], 'Sevilla'],
  [2007, 4, 'Valencia', 'Elfsborg', [3, 0], [1, 2], 'Valencia'],
  [2008, 3, 'Barcelona', 'Wisła Kraków', [4, 0], [1, 0], 'Barcelona'],
  [2008, 4, 'Schalke 04', 'Atletico Madrid', [1, 0], [4, 0], 'Atletico Madrid'],
  [2009, 4, 'Panathinaikos', 'Atletico Madrid', [2, 3], [2, 0], 'Atletico Madrid'],
  [2010, 4, 'Braga', 'Sevilla', [1, 0], [3, 4], 'Braga'],
  [2011, 4, 'Odense', 'Villarreal', [1, 0], [3, 0], 'Villarreal'],
  [2012, 4, 'Malaga', 'Panathinaikos', [2, 0], [0, 0], 'Malaga'],
  [2013, 4, 'Lyon', 'Real Sociedad', [0, 2], [2, 0], 'Real Sociedad'],
  [2014, 4, 'Napoli', 'Athletic Bilbao', [1, 1], [3, 1], 'Athletic Bilbao'],
  [2015, 4, 'Valencia', 'Monaco', [3, 1], [2, 1], 'Valencia'],
  [2016, 4, 'Villarreal', 'Monaco', [1, 2], [1, 0], 'Monaco'],
  [2017, 4, 'İstanbul Başakşehir', 'Sevilla', [1, 2], [2, 2], 'Sevilla'],
];
const totals = { ties: 0, through: 0, away: 0, extra: 0, awayInExtra: 0, shootouts: 0, changed: 0 };

function evaluate([a, b], [c, d]) {
  return a + d !== c + b ? Math.sign(a + d - c - b) : Math.sign(d - b);
}

for (const [year, rank, home, away, leg1, leg2, winner] of examples) {
  const table = source.seasons.find(s => s.startYear === year - 1);
  const club = table.clubs.find(c => c.pos === rank).canon;
  assert.ok(club === home || club === away);
  const actual = evaluate(leg1, leg2);
  assert.notEqual(actual, 0);
  assert.equal(winner, actual > 0 ? home : away);
  for (let seed = 0; seed < 1000; seed++) {
    const path = openSpanishQualifier(year, club, String(seed), rank);
    const start = leaguePathView(path);
    assert.equal(start.next.home, home);
    assert.equal(start.next.away, away);
    assert.deepEqual(start.rounds[0][0].legs, []);
    const mid = JSON.parse(JSON.stringify(callLeaguePath(path, 0, 'balance')));
    const second = leaguePathView(mid);
    assert.equal(second.next.home, away);
    assert.equal(second.next.away, home);
    const final = leaguePathView(callLeaguePath(mid, 1, 'balance'));
    assert.deepEqual(final, leaguePathView(path, true));
    assert.deepEqual(final, leaguePathView(mid, true));
    const alternative = leaguePathView(callLeaguePath(mid, 1, 'attack'));
    const tie = final.rounds[0][0];
    const [first, last] = tie.legs;
    assert.deepEqual(first, alternative.rounds[0][0].legs[0]);
    if (alternative.through !== final.through) totals.changed++;
    const [a, b] = first.goals;
    const [c, d] = last.goals;
    const [e, f] = last.extra ?? [0, 0];
    assert.equal(Boolean(last.extra), !evaluate([a, b], [c, d]));
    assert.deepEqual(tie.aggregate, [a + d + f, b + c + e]);
    const delta = evaluate([a, b], [c + e, d + f]);
    assert.equal(Boolean(last.shootout), delta === 0);
    assert.equal(Boolean(tie.byAwayGoals), delta !== 0 && a + d + f === b + c + e);
    let expected = delta > 0 ? home : away;
    if (last.shootout) {
      const tally = [0, 0];
      [...last.shootout.kicks].forEach((k, i) => { tally[i % 2] += Number(k); });
      assert.deepEqual(last.shootout.score, tally);
      assert.notEqual(tally[0], tally[1]);
      expected = tally[0] > tally[1] ? away : home;
      totals.shootouts++;
    }
    assert.deepEqual(final.winners, [expected]);
    assert.equal(tie.winner, expected);
    assert.equal(final.through, expected === club);
    totals.ties++;
    if (final.through) totals.through++;
    if (tie.byAwayGoals) totals.away++;
    if (last.extra) totals.extra++;
    if (last.extra && tie.byAwayGoals) totals.awayInExtra++;
  }
}
assert.ok(Object.values(totals).every(value => value > 0));
assert.equal(totals.ties, 15000);
console.log('Spanish qualifying', JSON.stringify(totals));
