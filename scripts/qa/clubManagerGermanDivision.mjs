import { build } from 'esbuild';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { germanDivisionAt } from './src/lib/clubManagerGermanDivision';
    export { germanSecondTierRecord } from './src/lib/soccerGermanSecondTier';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const cm = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

let games = 0, goals = 0, draws = 0, homeWins = 0, leader = 0;
const formations = new Set(), original = Math.random;
const samples = 100;
try {
  Math.random = () => { throw new Error('used global randomness'); };
  for (const year of [2005, 2010, 2015, 2020]) {
    const expected = cm.germanSecondTierRecord(year);
    const first = cm.germanDivisionAt(year, 0, 0);
    assert.deepEqual(first.table.map(t => t.club).sort(), expected.map(t => t.club).sort());
    assert.equal(first.table.length, 18);
    const champions = new Set();
    const squads = first.table.flatMap(t => t.players);
    assert.equal(new Set(squads.map(p => p.name)).size, squads.length);
    const squad = new Map(first.table.map(t => [t.club, new Map(t.players.map(p => [p.name, p.role]))]));
    let earned = 0;
    for (let seed = 0; seed < samples; seed++) {
      const result = cm.germanDivisionAt(year, seed, 34);
      const { table, reports } = result;
      assert.equal(reports.length, 34);
      const fixtures = new Set();
      for (const t of table) {
        formations.add(t.formation);
        assert.equal(t.p, 34);
        assert.equal(t.w + t.d + t.l, 34);
        assert.equal(t.players.reduce((s, p) => s + p.starts, 0), 34 * 11);
        assert.equal(t.players.reduce((s, p) => s + p.goals, 0), t.gf);
        assert.equal(t.pts, 3 * t.w + t.d);
        assert.ok(t.players.every(p => p.starts <= 34 && (p.starts || !p.goals)));
      }
      champions.add(table[0].club);
      earned += table[0].pts;
      for (const round of reports) {
        assert.equal(new Set(round.flatMap(g => [g.home, g.away])).size, 18);
        for (const g of round) {
          fixtures.add(g.home + '|' + g.away);
          assert.equal(g.goals.length, g.hg + g.ag);
          assert.equal(new Set(g.homeXI.concat(g.awayXI)).size, 22);
          assert.equal(g.goals.filter(m => m.club === g.home).length, g.hg);
          assert.equal(g.goals.filter(m => m.club === g.away).length, g.ag);
          for (const [club, xi] of [[g.home, g.homeXI], [g.away, g.awayXI]]) {
            assert.equal(xi.length, 11);
            const roles = xi.map(name => squad.get(club).get(name));
            assert.ok(roles.every(Boolean));
            assert.equal(roles.filter(role => role === 'GK').length, 1);
          }
          for (const goal of g.goals) {
            assert.ok(goal.minute >= 1 && goal.minute <= 90);
            assert.ok((goal.club === g.home ? g.homeXI : g.awayXI).includes(goal.name));
          }
          games++;
          goals += g.hg + g.ag;
          homeWins += Number(g.hg > g.ag);
          draws += Number(g.hg === g.ag);
        }
      }
      assert.equal(fixtures.size, 306);
      if (seed < 34) {
        const past = cm.germanDivisionAt(year, seed, seed);
        assert.deepEqual(past.reports, result.reports.slice(0, seed));
      }
    }
    assert.ok(champions.size > 1);
    assert.ok(champions.size >= 5 && earned / samples >= 62 && earned / samples <= 74);
    leader += earned;
    console.log({ year, players: squads.length, champions: champions.size, averageWinner: earned / samples });
  }
} finally { Math.random = original; }
console.log({ games, goals, gpg: goals / games, drawRate: draws / games, homeRate: homeWins / games, winner: leader / samples / 4, formations: formations.size });

// Historical comparison for the 21 completed second-tier editions. Documented
// tolerances leave room for a different set of clubs in these four starts.
const archive = Array.from({ length: 21 }, (_, i) => cm.germanSecondTierRecord(2005 + i));
const historicalGoals = archive.flat().reduce((n, t) => n + t.gf, 0) / (21 * 306);
const historicalDraws = archive.flat().reduce((n, t) => n + t.d, 0) / (21 * 612);
const historicalChampion = archive.reduce((n, field) => n + field[0].points, 0) / 21;
assert.equal(games, 4 * samples * 306);
assert.ok(Math.abs(goals / games - historicalGoals) < 0.12);
assert.ok(Math.abs(draws / games - historicalDraws) < 0.02);
assert.ok(Math.abs(leader / samples / 4 - historicalChampion) < 3);
assert.ok(homeWins > (games - draws) / 2);
console.log({ historicalGoals, historicalDraws, historicalChampion });
