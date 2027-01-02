// Pass the table produced by french2001.py and the JSON from french2002.py.
// Check membership via dated academy cards. Do not enable an unaudited season.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';

const [first, second] = process.argv.slice(2).map(name => JSON.parse(readFileSync(name, 'utf8')));
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export { frenchOrder } from './src/data/ligue1Seasons';
    export { frenchAcademyLeague, frenchIntake, historicalLigue1Members } from './src/lib/soccerCareerHistoricalLigue1';
    export { leagueSizeFor } from './src/lib/soccerCareerLeague';
    export { priorStrength } from './src/lib/soccerCareerHistoricalField';
  ` },
  platform: 'node', format: 'esm', bundle: true, write: false, logLevel: 'error',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const seasons = [Object.keys(first), Object.keys(second.table), game.frenchOrder[2002]];
assert.deepEqual(seasons.map(field => field.length), [18, 18, 20]);
const pool = new Set(seasons.flat());
for (const [index, field] of seasons.entries()) {
  const year = 2000 + index;
  assert.equal(game.leagueSizeFor('Ligue 1', year), field.length);
  for (const club of pool) {
    const expected = field.includes(club) ? 'Ligue 1' : '';
    assert.equal(game.frenchAcademyLeague(club, year), expected, [year, club].join(' '));
  }
  console.log('Checked', year, field.length, 'clubs and', pool.size - field.length, 'absences');
}
// An intake at 16 would first play in 2002/03. The current edition opens in
// 2003/04. A stored 2000 entry at 13 still reaches the 2005/06 field.
assert.deepEqual(game.frenchIntake(2000, 16, [], 'from2003'), []);
assert.equal(game.historicalLigue1Members(2002, 'Lyon', 'from2003'), null);
const juniors = game.frenchIntake(2000, 13, [], 'from2003');
assert.deepEqual(juniors.map(p => p.name).sort(), [...game.frenchOrder[2005]].sort());
const strength = game.priorStrength(seasons[1], game.leagueSizeFor('Ligue 1', 2001));
assert.equal(strength('Lyon'), 4.5);
assert.equal(strength('Guingamp'), 4.5 - 3.5 * 15 / 17);
const promoted = seasons[2].filter(c => !seasons[1].includes(c));
assert.deepEqual(promoted.sort(), ['AC Ajaccio', 'Le Havre', 'Nice', 'Strasbourg']);
for (const name of promoted) assert.equal(strength(name), 1);
console.log('Opening inputs', seasons[1].length, 'prior places and', promoted.length, 'promoted clubs, earlier starts still gated');
