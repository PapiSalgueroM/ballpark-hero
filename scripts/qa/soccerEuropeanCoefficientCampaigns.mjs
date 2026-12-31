// Recreate the real groups in a double round robin. The group score archive has
// no dates. Verify conservation after each replay night and published final totals
// without assuming the order of the group games is historical.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { coefficientControls } from './soccerEuropeanCoefficientScores.mjs';
import { additionalGroups } from './soccerEuropeanGroupScores.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `export * from './src/lib/soccerEuropeanPoints';` },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

function schedule(groups, rounds) {
  const nights = [], ties = [];
  const score = (home, away, [homeGoals, awayGoals]) => ({ home, away, homeGoals, awayGoals });
  for (let md = 0; md < 6; md++) {
    const night = { stage: 'md', played: true, md, fixtures: [] };
    for (const { entries } of groups) {
      const rest = [1,2,3].filter(i => i !== md % 3 + 1);
      for (const pair of [[0, md % 3 + 1], rest]) {
        const [i,j] = md >= 3 ? pair.reverse() : pair;
        const [home,,scores] = entries[i];
        night.fixtures.push(score(home, entries[j][0], scores[j < i ? j : j-1]));
      }
    }
    nights.push(night);
  }
  for (const [i,round] of rounds.entries()) {
    const stage = ['R16','QF','SF','F'][i];
    const first = { stage, played: true, leg: 1, twoLegs: i < 3, fixtures: [] };
    const last = { stage, played: true, leg: 2, twoLegs: true, fixtures: [] };
    for (const [home, away, one, two, pens] of round) {
      first.fixtures.push(score(home, away, one));
      if (two) last.fixtures.push(score(away, home, two));
      const swing = one[0] - one[1] + (two ? two[1] - two[0] : 0);
      ties.push({ home, away, round: stage, winner: (swing || pens[0] - pens[1]) > 0 ? home : away });
    }
    nights.push(first);
    if (i < 3) nights.push(last);
  }
  return { nights, ties };
}

function careerRun(year, club, { groups, nights, ties }) {
  const position = groups.flatMap(g => g.rows.map((r,i) => r.club === club ? i + 1 : 0)).find(i => i);
  const group = { games: [], myRow: { club }, position, of: 4 };
  const run = { club, cup: 'ucl', seasonYear: year, qualified: true, matches: [],
    firstStage: { kind: 'groups', through: position <= 2, stages: [group] } };
  for (const night of nights) {
    const f = night.fixtures.find(f => [f.home,f.away].includes(club));
    if (!f) continue;
    const home = club === f.home;
    const line = { opponent: home ? f.away : f.home, goalsFor: home ? f.homeGoals : f.awayGoals,
      goalsAgainst: home ? f.awayGoals : f.homeGoals };
    if (night.stage === 'md') group.games.push({ ...line, matchday: night.md + 1 });
    else run.matches.push({ ...line, round: night.stage === 'F' ? 'Final' : night.stage,
      leg: night.leg, won: ties.some(t => t.round === night.stage && t.winner === club) });
  }
  return run;
}

for (const { year, rounds, teams } of coefficientControls) {
  const groups = additionalGroups.filter(g => g[0] === year).map(([,letter,entries]) => ({
    letter, rows: entries.map(([club]) => ({ club })), entries,
  }));
  const clubs = groups.flatMap(g => g.rows.map(r => r.club));
  const { nights, ties } = schedule(groups, rounds);
  const view = { format: 'g8', clubs, groups, ties, nights, nightsDone: 13 };
  for (let i = 0; i <= 13; i++) {
    const live = { ...view, nightsDone: i, nights: nights.map((n,index) => ({ ...n, played: index < i })) };
    const ranking = game.managerClubPoints(year, live);
    assert.equal(ranking?.length, 32);
    const played = nights.slice(0,i).reduce((sum,n) => sum + n.fixtures.length, 0);
    const totalBonus = 128 + (i >= 6 ? 80 : 0) + (i >= 8 ? 8 : 0) + (i >= 10 ? 4 : 0) + (i >= 12 ? 2 : 0);
    assert.equal(ranking.reduce((s,t) => s + t.bonus, 0), totalBonus);
    assert.equal(ranking.reduce((s,t) => s + t.earned, 0), 2 * played);
    // Withholding all future fixtures and winners must give exactly the same readout.
    const cutoff = { R16: 8, QF: 10, SF: 12, F: 13 };
    assert.deepEqual(game.managerClubPoints(year, {
      ...live, nights: live.nights.slice(0,i), ties: ties.filter(t => cutoff[t.round] <= i),
    }), ranking);
    if (i === 7) {
      const partial = structuredClone(live);
      partial.mode = 'in';
      const unknown = partial.nights[6].fixtures[0];
      unknown.homeGoals = null;
      assert.equal(game.managerClubPoints(year, partial), null);
      unknown.awayGoals = null;
      const waiting = game.managerClubPoints(year, partial).filter(r => r.pending);
      assert.deepEqual(waiting.map(r => r.club).sort(), [unknown.home, unknown.away].sort());
      assert.ok(waiting.every(r => r.games === 6 && r.bonus === 9));
    }
  }
  assert.equal(game.managerClubPoints(2024, view), null);
  const all = game.managerClubPoints(year, view);
  for (const [club, games, earned, bonus, total] of teams) {
    const row = all.find(r => r.club === club);
    assert.deepEqual([row.games, row.earned, row.bonus, row.total], [games, earned, bonus, total], year + ' ' + club);
    assert.deepEqual(game.playerClubPoints(careerRun(year, club, view)), row);
  }
  console.log(year, teams.length, 'club results matched both modes across', nights.length, 'nights');
}
