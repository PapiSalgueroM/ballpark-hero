// Called by soccerCareerSerieABalance.py --project. Project the actual final
// tables without putting historical scores into a playable save. This includes
// Atalanta's eight goals in 2023, beyond the game's limit on simulated goals.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const feed = JSON.parse(readFileSync(0, 'utf8'));
const source = readFileSync('src/lib/soccerCareerPlayedLeague.ts', 'utf8');
// Only expose the existing table calculation inside this in-memory QA bundle.
const { outputFiles } = await build({
  stdin: { contents: source + '\nexport { rankLeague };', resolveDir: resolve('src/lib'), loader: 'ts' },
  tsconfig: 'tsconfig.app.json', platform: 'node', format: 'esm', bundle: true, write: false,
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
assert.deepEqual(Object.keys(feed), ['2020', '2021', '2022', '2023', '2024', '2025']);
let count = 0;
for (const [season, { scores, clubs, table, order }] of Object.entries(feed)) {
  const year = Number(season);
  const members = clubs.map(club => ({ club, strength: 60 }));
  assert.equal(members.length, 20);
  for (const club of clubs) {
    const draw = game.openPlayedLeague({ league: 'Serie A', club, members, year, seed: 6490,
      italianCalendar: 'serie-a-v1', italianModel: year < 2022 ? 'serie-a-early-v1' : 'serie-a-modern-v1',
      player: { position: 'GK', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) } });
    const fixtures = game.playedLeagueView(draw).rounds;
    const points = Object.fromEntries(clubs.map(team => [team, 0]));
    const rounds = [];
    const used = new Set();
    let result;
    for (const day of fixtures) {
      const played = [];
      for (const { home, away } of day.matches) {
        const key = home + '|' + away;
        const [a, b] = scores[key];
        assert.ok(!used.has(key));
        used.add(key);
        points[home] += a > b ? 3 : Number(a === b);
        points[away] += b > a ? 3 : Number(a === b);
        played.push([a, b]);
      }
      rounds.push({ scores: played, appearance: null, goals: [] });
      result = game.rankLeague({ ...draw, rounds });
      const date = day.matches.at(-1).date;
      const deduction = year !== 2022 || date < '2023-01-20' ? 0
        : date < '2023-04-20' ? 15 : date < '2023-05-22' ? 0 : 10;
      for (const line of result.standings) {
        assert.equal(line.points, points[line.club] - (line.club === 'Juventus' ? deduction : 0));
        count++;
      }
    }
    assert.equal(draw.rounds.length, 0);
    assert.equal(used.size, 380);
    if (year === 2022) {
      assert.equal(result.ties.length, 1);
      const [tie] = result.ties;
      assert.equal(tie.firstPlace, 17);
      assert.deepEqual([...tie.clubs].sort(), ['Hellas Verona', 'Spezia']);
    } else assert.equal(result.ties.length, 0);
    for (const line of result.standings) {
      const { club: name, points: pts, wins, draws, losses, goalsFor, goalsAgainst, place } = line;
      assert.deepEqual([pts, wins, draws, losses, goalsFor, goalsAgainst], table[name]);
      const rank = order.indexOf(name) + 1;
      const playoff = year === 2022 && (rank === 17 || rank === 18);
      assert.equal(place, playoff ? 17 : rank, season + ' ' + name);
    }
  }
  console.log(year, 'all 20 schedules matched', year === 2022 ? 'with the Spezia and Hellas Verona playoff pending' : 'all final positions');
}
assert.equal(count, 91200);
console.log(count, 'running points checked against the historical results');
