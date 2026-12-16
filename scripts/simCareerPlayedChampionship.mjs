import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { build } from 'esbuild';

const { values } = parseArgs({ options: {
  seasons: { type: 'string', default: '720' },
  offset: { type: 'string', default: '0' },
  control: { type: 'string' },
} });
const seasons = Number(values.seasons);
const offset = Number(values.offset);
assert(Number.isInteger(seasons) && seasons >= 100 && Number.isInteger(offset) && offset >= 0);

const controls = {
  'no-draw': ['rng() < 0.09 *', 'rng() < 0 *'],
  'equal-clubs': ['const edge = (home - away) * LAW.perPoint;', 'const edge = 0;'],
  'more-goals': ['1.23 + edge', '1.44 + edge'],
};
const control = values.control ? controls[values.control] : undefined;
if (values.control) assert(control, 'Unknown negative control');
let changed = false;

const { outputFiles } = await build({
  stdin: { contents: [
    "export { CHAMPIONSHIP_FIXTURES_2026 } from './src/data/clubManagerChampionshipFixtures2026';",
    "export { keyedRng } from './src/lib/keyedRng';",
    "export { drawPlayedChampionshipScore, playedChampionshipCalendar, playedChampionshipStrength } from './src/lib/soccerCareerPlayedLeague';",
  ].join('\n'), resolveDir: process.cwd() },
  format: 'esm', platform: 'node', bundle: true, write: false,
  plugins: control ? [{
    name: 'championship-scoring-negative-control',
    setup: ({ onLoad }) => onLoad({ filter: /soccerCareerPlayedLeague\.ts$/ }, async ({ path }) => {
      const source = await readFile(path, 'utf8');
      assert.equal(source.split(control[0]).length, 2, 'Negative control must change exactly one scoring expression');
      changed = true;
      return { contents: source.replace(control[0], control[1]), loader: 'ts' };
    }),
  }] : [],
});
if (control) assert(changed, 'Negative control did not change the engine');
const { CHAMPIONSHIP_FIXTURES_2026, keyedRng, drawPlayedChampionshipScore, playedChampionshipCalendar, playedChampionshipStrength } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const clubs = CHAMPIONSHIP_FIXTURES_2026.clubs.map(club => ({ club, strength: playedChampionshipStrength(club) }));
const calendar = playedChampionshipCalendar(clubs, 2026);
assert.equal(calendar.pairs.length, 552);
let goals = 0;
let draws = 0;
let spread = 0;
let games = 0;
for (let season = offset; season < offset + seasons; season++) {
  const table = clubs.map(() => 0);
  calendar.pairs.forEach(([home, away], index) => {
    const random = keyedRng('championship-benchmark|' + season + '|fixture|' + index);
    const [scored, conceded] = drawPlayedChampionshipScore(clubs[home].strength, clubs[away].strength, random);
    goals += scored + conceded;
    draws += Number(scored === conceded);
    table[home] += scored === conceded ? 1 : scored > conceded ? 3 : 0;
    table[away] += scored === conceded ? 1 : conceded > scored ? 3 : 0;
    games++;
  });
  spread += Math.max(...table) - Math.min(...table);
}

// The checked 2023/24 through 2025/26 seasons average 2.579 goals and
// 26.03% draws. Their earned-point spreads span 56 to 77.
console.log(games + ' fixtures in ' + seasons + ' seasons across ' + clubs.length + ' clubs.');
console.log('Goals per game: ' + (goals / games).toFixed(3));
console.log('Draw rate: ' + (100 * draws / games).toFixed(2) + '%');
console.log('Mean points spread: ' + (spread / seasons).toFixed(2));
assert(goals / games >= 2.53 && goals / games <= 2.63, 'Goals per game drifted outside the checked range');
assert(spread / seasons >= 56 && spread / seasons <= 77, 'Points spread drifted outside the checked range');
assert(draws / games >= 0.250 && draws / games <= 0.273, 'Draw rate drifted outside the checked range');
console.log('PASS: played Championship scoring, draw rate and points spread');
