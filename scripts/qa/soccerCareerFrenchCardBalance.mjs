// Exercise every home/away pairing across all twelve card-enabled seasons.
// Compare generated minutes with the source histogram and a separate 2016/17 check.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { game } from './soccerCareerSerieA.mjs';

const { outputFiles } = await build({ stdin: { resolveDir: process.cwd(),
  contents: "export * from './src/lib/soccerCareerFrenchDiscipline';" },
format: 'esm', platform: 'node', bundle: true, write: false });
const { frenchMatchCards, frenchCardTimeline, cardsThroughMinute } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const cutoffs = [15, 30, 44, 45, 60, 75, 89, 90];
const base = { yellow: [281, 613, 837, 155, 817, 1057, 988, 395], red: [14, 29, 43, 11, 54, 86, 96, 56] };
const held = { yellow: [66, 166, 198, 44, 192, 258, 247, 85], red: [4, 5, 11, 1, 17, 19, 22, 18] };
const totals = { yellow: Array(8).fill(0), red: Array(8).fill(0) };
const sample = { yellow: Array(8).fill(0), red: Array(8).fill(0) };
let games = 0, empty = 0, simultaneous = 0;
for (let year = 2005; year <= 2016; year++) {
  const { clubs } = JSON.parse(readFileSync('src/data/frenchCareerCalendar' + year + '.json', 'utf8'))[year];
  const members = clubs.map(club => ({ club, strength: 61 }));
  for (let seed = 1; seed <= 200; seed++) {
    const league = game.openPlayedLeague({ league: 'Ligue 1', club: clubs[(seed - 1) % clubs.length], year, members, seed,
      frenchCalendar: 'ligue-1-v1', frenchDiscipline: 1,
      player: { position: 'ST', goalShare: .15, assistShare: .2, appearances: Array(38).fill(null) } });
    const pairs = new Set();
    for (const { matches } of game.playedLeagueView(league).rounds) {
      for (const { id, home, away } of matches) {
        const h = clubs.indexOf(home), a = clubs.indexOf(away);
        assert.ok(h >= 0 && a >= 0 && h !== a);
        pairs.add(h * 20 + a);
        const drawn = frenchMatchCards(year, seed, h, a);
        const timeline = frenchCardTimeline(id, drawn);
        assert.deepEqual(cardsThroughMinute(timeline, 90), drawn);
        if (!timeline.length) empty++;
        if (timeline.some((card, i) => card.minute === timeline[i - 1]?.minute)) simultaneous++;
        let last = 0;
        for (const { minute, colour } of timeline) {
          assert.ok(minute >= last && minute >= 1 && minute <= 90);
          last = minute;
          const bucket = cutoffs.findIndex(end => minute <= end);
          totals[colour][bucket]++;
          if (year === 2016) sample[colour][bucket]++;
        }
        games++;
      }
    }
    assert.equal(pairs.size, 380);
  }
}
assert.equal(games, 912000);
assert.ok(empty > 0 && simultaneous > 0);
console.log('Fixtures', games, 'without cards', empty, 'with simultaneous cards', simultaneous);
const pct = counts => counts.map(n => 100 * n / counts.reduce((a, b) => a + b));
for (const [name, source, observed] of [['all', base, totals], ['2016/17', held, sample]]) {
  for (const colour of ['yellow', 'red']) {
    const expected = pct(source[colour]);
    const diff = pct(observed[colour]).map((value, i) => Math.abs(expected[i] - value));
    const bound = name === 'all' ? .4 : colour === 'yellow' ? 2 : 5;
    console.log(name, colour, JSON.stringify(observed[colour]), 'maximum difference in points', Math.max(...diff).toFixed(3));
    assert.ok(Math.max(...diff) < bound);
  }
}
