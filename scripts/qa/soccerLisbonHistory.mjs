// Published knockout results, in the order of the home team for each leg.
// https://en.wikipedia.org/wiki/2019%E2%80%9320_UEFA_Champions_League_knockout_phase
// https://www.rsssf.org/ec/ec201920.html
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';

const rounds = [
  [
    ["Borussia Dortmund","Paris Saint-Germain",[2,1],[2,0],"Paris Saint-Germain"],
    ["Real Madrid","Manchester City",[1,2],[2,1],"Manchester City"],
    ["Atalanta","Valencia",[4,1],[3,4],"Atalanta"],
    ["Atlético Madrid","Liverpool",[1,0],[2,3],"Atlético Madrid","extra"],
    ["Chelsea","Bayern Munich",[0,3],[4,1],"Bayern Munich"],
    ["Lyon","Juventus",[1,0],[2,1],"Lyon","away"],
    ["Tottenham Hotspur","RB Leipzig",[0,1],[3,0],"RB Leipzig"],
    ["Napoli","Barcelona",[1,1],[3,1],"Barcelona"],
  ],
  [
    ["Manchester City","Lyon",[1,3],null,"Lyon"],
    ["RB Leipzig","Atlético Madrid",[2,1],null,"RB Leipzig"],
    ["Barcelona","Bayern Munich",[2,8],null,"Bayern Munich"],
    ["Atalanta","Paris Saint-Germain",[1,2],null,"Paris Saint-Germain"],
  ],
  [
    ["Lyon","Bayern Munich",[0,3],null,"Bayern Munich"],
    ["RB Leipzig","Paris Saint-Germain",[0,3],null,"Paris Saint-Germain"],
  ],
  [
    ["Paris Saint-Germain","Bayern Munich",[0,1],null,"Bayern Munich"],
  ],
];

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { settleRecordedTie, nightsOf } from './src/lib/worldCompetition';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const engine = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const noDraw = () => assert.fail('A completed fixture must not draw random numbers');
const field = additionalGroups.filter(([y]) => y === 2019).map(g => g[2].slice(0,2).map(row => row[0]));
assert.equal(field.length, 8);
let qualified = field.flat();
let games = 0, goals = 0, ties = 0, extra = 0, away = 0;
for (const [index, round] of rounds.entries()) {
  const count = index === 0 ? 2 : 1;
  assert.deepEqual(round.flatMap(t => t.slice(0,2)).sort(), qualified.sort());
  assert.equal(new Set(qualified).size, 16 >> index);
  qualified = [];
  let total = 0;
  for (const [home, visitor, first, second, winner, method] of round) {
    if (!index) {
      assert.ok(field.some(([groupWinner]) => groupWinner === visitor));
      assert.ok(field.some(([, runner]) => runner === home));
      assert.ok(!field.some(pair => pair.includes(home) && pair.includes(visitor)));
    }
    assert.equal(!!second, count === 2);
    const tie = { home, away: visitor, homeGoals: null, awayGoals: null, winner: null };
    engine.settleRecordedTie(tie, { legs: count, awayGoals: count === 2, deciderScale: 1, etScale: 1/3 },
      { h: first[0], a: first[1] },
      second ? { h: second[0], a: second[1], ...(method === 'extra' ? { et: 1 } : {}) } : undefined,
      noDraw, noDraw);
    assert.equal(tie.winner, winner);
    assert.equal(tie.homeGoals, first[0] + (second?.[1] ?? 0));
    assert.equal(tie.awayGoals, first[1] + (second?.[0] ?? 0));
    assert.equal(!!tie.aet, method === 'extra');
    assert.equal(!!tie.byAwayGoals, method === 'away');
    assert.ok(!tie.pens);
    if (tie.byAwayGoals) away++;
    if (tie.aet) extra++;
    total += tie.homeGoals + tie.awayGoals;
    qualified.push(winner);
    games += count;
    ties++;
  }
  assert.equal(total, [51,20,6,1][index]);
  goals += total;
}
assert.deepEqual(qualified, ['Bayern Munich']);
assert.deepEqual([ties,games,goals,away,extra], [15,23,78,1,1]);
const calendar = engine.nightsOf('g8', round => round === 'R16' ? 2 : 1);
assert.deepEqual(calendar.slice(6).map(n => [n.stage,n.leg]), [['R16',1],['R16',2],['QF',1],['SF',1],['F',1]]);
console.log({ ties, games, goals, away, extra, winner: qualified[0] });
