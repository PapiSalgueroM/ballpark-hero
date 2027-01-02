// Optional closed-field stability test. No career or historical data is edited.
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { championshipRatings, championshipRates } from './src/lib/soccerCareerChampionshipStrength';
    export { championshipForm } from './src/data/soccerCareerChampionshipForm';
    export { keyedRng } from './src/lib/keyedRng';
    export { poissonDraw } from './src/lib/leagueScoreLaw';` },
  platform: 'node', format: 'esm', bundle: true, write: false,
});
const { championshipRatings, championshipRates, championshipForm, keyedRng, poissonDraw } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = championshipForm.filter(([, d]) => d === 'E1').map(([name]) => name);
assert.equal(clubs.length, 24);
const window = () => ({ years: 0, goals: 0, games: 0, draws: 0, spread: 0 });
const early = window(), late = window();
for (let i = 0; i < 100; i++) {
  let table = [];
  for (let y = 0; y < 20; y++) {
    const sample = y < 5 ? early : y >= 15 ? late : window();
    const year = 2028 + y;
    const seed = 8971 + i;
    const members = championshipRatings(clubs, year, seed, [], table);
    assert.equal(members.length, 24);
    const byClub = new Map(members.map(m => [m.club, m.strength]));
    for (const row of championshipRatings([...clubs].reverse(), year, seed, [], table))
      assert.equal(row.strength, byClub.get(row.club));
    table = clubs.map(club => ({ club, played: 0, points: 0, goalDifference: 0 }));
    const rng = keyedRng('closed-championship|' + seed + '|' + year);
    for (let h = 0; h < 24; h++) for (let a = 0; a < 24; a++) {
      if (h === a) continue;
      const [x, z] = championshipRates(members[h].strength - members[a].strength, false);
      const home = poissonDraw(x, rng), away = poissonDraw(z, rng);
      table[h].played++;
      table[a].played++;
      table[h].goalDifference += home - away;
      table[a].goalDifference += away - home;
      table[h].points += home === away ? 1 : home > away ? 3 : 0;
      table[a].points += home === away ? 1 : home < away ? 3 : 0;
      sample.games++;
      sample.goals += home + away;
      if (home === away) sample.draws++;
    }
    assert.ok(table.every(row => row.played === 46));
    assert.equal(table.reduce((a,r) => a + r.goalDifference, 0), 0);
    const mean = table.reduce((a,r) => a + r.points, 0) / 24;
    sample.spread += Math.sqrt(table.reduce((a,r) => a + (r.points - mean) ** 2, 0) / 24);
    sample.years++;
  }
}
for (const sample of [early, late]) {
  assert.equal(sample.games, 276000);
  // Range of 2020-21 to 2025-26 regular seasons, rounded outwards.
  // Compute points from results, before any disciplinary deductions.
  const pointsSD = sample.spread / sample.years;
  const goals = sample.goals / sample.games;
  assert.ok(pointsSD >= 13.77 && pointsSD <= 16.15, 'League-table spread drifted');
  assert.ok(goals >= 2.30 && goals <= 2.69, 'Scoring drifted');
  console.log(sample.years, sample.games, 'goals', sample.goals / sample.games, 'draws', sample.draws / sample.games,
    'points SD', sample.spread / sample.years);
}
