// Independent scoring and source check. Read the domestic ledger directly.
// Run node scripts/qa/germanQualification.mjs from the repository root.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const { outputFiles } = await build({
  entryPoints: ['src/lib/soccerEuropeanQualifying.ts'],
  platform: 'node', format: 'esm', write: false, bundle: true, logLevel: 'error',
});
const { openGermanQualifier, leaguePathView, callLeaguePath } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const source = JSON.parse(readFileSync('scripts/data/leagueSeasons/bundesliga.json', 'utf8'));

// Actual legs, scores in ground order. Sources in docs/SOCCER-ACCEPTANCE.md.
// They verify access and venue order. They never seed a simulated result.
const examples = [
  [2006, 'Hamburg', 'Osasuna', [0, 0], [1, 1], 'Hamburg'],
  [2007, 'Werder Bremen', 'Dinamo Zagreb', [2, 1], [2, 3], 'Werder Bremen'],
  [2008, 'Schalke 04', 'Atlético Madrid', [1, 0], [4, 0], 'Atlético Madrid'],
  [2009, 'Timișoara', 'Stuttgart', [0, 2], [0, 0], 'Stuttgart'],
  [2010, 'Werder Bremen', 'Sampdoria', [3, 1], [3, 2], 'Werder Bremen'],
  [2011, 'Bayern Munich', 'FC Zürich', [2, 0], [0, 1], 'Bayern Munich'],
  [2012, 'Gladbach', 'Dynamo Kyiv', [1, 3], [1, 2], 'Dynamo Kyiv'],
  [2013, 'Schalke 04', 'PAOK', [1, 1], [2, 3], 'Schalke 04'],
  [2014, 'Copenhagen', 'Leverkusen', [2, 3], [4, 0], 'Leverkusen'],
  [2015, 'Lazio', 'Leverkusen', [1, 0], [3, 0], 'Leverkusen'],
  [2016, 'Young Boys', 'Gladbach', [1, 3], [6, 1], 'Gladbach'],
  [2017, 'Hoffenheim', 'Liverpool', [1, 2], [4, 2], 'Liverpool'],
];
const totals = { ties: 0, through: 0, away: 0, extra: 0, awayInExtra: 0, shootouts: 0, changed: 0 };

function evaluate([a, b], [c, d]) {
  return a + d !== c + b ? Math.sign(a + d - c - b) : Math.sign(d - b);
}

for (const [year, home, away, leg1, leg2, winner] of examples) {
  const table = source.seasons.find(s => s.startYear === year - 1);
  const club = table.clubs.find(c => c.pos === (year < 2012 ? 3 : 4)).canon;
  assert.ok(club === home || club === away);
  const actual = evaluate(leg1, leg2);
  assert.notEqual(actual, 0);
  assert.equal(winner, actual > 0 ? home : away);
  for (let seed = 0; seed < 1000; seed++) {
    const path = openGermanQualifier(year, club, String(seed));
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
assert.equal(totals.ties, 12000);
console.log('German qualifying', JSON.stringify(totals));
