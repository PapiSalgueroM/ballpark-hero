// Check a forecast against the match it described, with all optional scoring
// calls skipped. --scores-only is also runnable from the previous source tree.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPlayedLeague';
    export * from './src/lib/soccerCareerPremierMatchClock';
    export * from './src/lib/soccerCareerPremierStrength';
    export * from './src/lib/soccerCareerChampionshipStrength';
    export { PREMIER_FIXTURES_2026 } from './src/data/clubManagerPremierFixtures2026';
    export { championshipForm } from './src/data/soccerCareerChampionshipForm';
    export { leagueForecast } from './src/lib/soccerCareerLeagueForecast';` },
  platform: 'node', tsconfig: 'tsconfig.app.json', format: 'esm', bundle: true, write: false,
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const scoresOnly = process.argv.includes('--scores-only');
const seedBase = process.argv.includes('--holdout') ? 67083 : 11359;
const hash = createHash('sha256');
const forecast = (gameRow, club) => game.leagueForecast(gameRow.forecastRates, gameRow.home === club, gameRow.forecastClock);
const group = () => ({ n: 0, expected: [0, 0, 0], actual: [0, 0, 0] });
function compare(sample, chances, outcome) {
  sample.n++;
  sample.actual[outcome]++;
  chances.forEach((chance, i) => sample.expected[i] += chance);
}
function report(name, sample, tolerance) {
  const { n, expected, actual } = sample;
  const predicted = expected.map(k => k / n);
  const observed = actual.map(k => 100 * k / n);
  console.log(name, n, 'W/D/L expected', predicted.map(n => n.toFixed(2)), 'observed', observed.map(n => n.toFixed(2)), actual);
  assert.ok(n >= 400);
  assert.ok(predicted.every((value, i) => Math.abs(value - observed[i]) < tolerance));
  return observed[0];
}

for (const premier of [true, false]) {
  const clubs = premier ? game.PREMIER_FIXTURES_2026.clubs : game.championshipForm.filter(([, d]) => d === 'E1').map(([name]) => name);
  const league = premier ? 'Premier League' : 'Championship';
  const rounds = 2 * (clubs.length - 1);
  const all = group(), favourite = group(), outsider = group(), close = group();
  let differentMinutes = 0, differentCredits = 0, skipped = 0;
  for (let i = 0; i < clubs.length * 6; i++) {
    const club = clubs[i % clubs.length], year = 2026, seed = i + seedBase;
    const members = premier ? clubs.map(club => ({ club, strength: 55 })) : game.championshipRatings(clubs, year, seed, [], []);
    const player = { position: 'CM', goalShare: .23, assistShare: .3,
      appearances: Array.from({ length: rounds }, (_, k) => ({ onAt: k % 2 ? 1 : 66, offAt: 91 })) };
    const rules = premier ? { englishShots: 'premier-1', scoring: game.PLAYED_PREMIER_SCORING_2026_V2,
      strength: game.capturePremierStrength(members, year, seed), premierClock: game.PREMIER_CLOCK_V2 }
      : { englishShots: 'championship-1', championshipScoring: game.CHAMPIONSHIP_SCORING_V1 };
    let ledger = game.openPlayedLeague({ league, year, club, members, seed, player, ...rules }, true, premier ? [true, true, true] : undefined);
    assert.ok(ledger);
    const own = match => [match.home, match.away].includes(club);
    const opening = game.playedLeagueView(ledger).rounds.map(row => row.matches.find(own));
    for (let r = 0; r < rounds; r++) {
      if (premier && r < 3) {
        const branches = ['train', 'recover'].map(choice => {
          const prepared = game.preparePlayedLeagueMatch(ledger, choice);
          const cue = prepared.preparation.current.moment;
          const ready = cue ? game.resolvePlayedLeaguePreparation(prepared, cue.id, cue.choices[0]) : prepared;
          assert.deepEqual(game.playedLeagueView(ready).nextOwn, opening[r]);
          const result = game.advancePlayedLeague(ready);
          hash.update(JSON.stringify(result.rounds[r]));
          return result;
        });
        const [a, b] = branches.map(l => l.rounds[r]);
        assert.deepEqual(a.scores, b.scores);
        assert.deepEqual(a.goals.map(g => [g.minute, g.side]), b.goals.map(g => [g.minute, g.side]));
        if (JSON.stringify(a.appearance) !== JSON.stringify(b.appearance)) differentMinutes++;
        if (JSON.stringify(a.goals) !== JSON.stringify(b.goals)) differentCredits++;
        ledger = branches[(r + i) % 2];
      } else {
        ledger = game.advancePlayedLeague(ledger);
        if (ledger.pending) {
          const settle = ledger.pending.kind === 'defense' ? game.resolvePlayedLeagueDefense : game.resolvePlayedLeagueGoal;
          ledger = settle(ledger, ledger.pending.id, 'fast');
          skipped++;
        }
      }
      assert.equal(ledger.rounds.length, r + 1);
    }
    hash.update(JSON.stringify(ledger));
    const restored = game.readPlayedLeague(JSON.parse(JSON.stringify(ledger)));
    assert.deepEqual(restored, ledger);
    if (scoresOnly) continue;
    const results = game.playedLeagueView(restored).rounds;
    results.forEach(({ matches }, r) => {
      assert.equal(matches.filter(m => m.forecastRates).length, 1);
      const match = matches.find(own);
      assert.equal(opening[r].homeGoals, null);
      assert.equal(opening[r].awayGoals, null);
      assert.equal(match.id, opening[r].id);
      assert.deepEqual(match.forecastRates, opening[r].forecastRates);
      assert.equal(match.forecastClock, premier ? game.PREMIER_CLOCK_V2 : undefined);
      assert.equal(!!match.forecastPreparation, premier && r < 3);
      const chances = forecast(opening[r], club);
      assert.deepEqual(forecast(match, club), chances);
      assert.equal(chances.reduce((a, b) => a + b), 100);
      const margin = (match.homeGoals - match.awayGoals) * (match.home === club ? 1 : -1);
      const outcome = margin > 0 ? 0 : margin < 0 ? 2 : 1;
      compare(all, chances, outcome);
      compare(chances[0] >= 50 ? favourite : chances[2] >= 50 ? outsider : close, chances, outcome);
    });
  }
  if (scoresOnly) continue;
  console.log(league, 'skipped scoring calls', skipped, 'different minutes', differentMinutes, 'different credits', differentCredits);
  if (premier) assert.ok(differentMinutes > 0 && differentCredits > 0);
  report('overall', all, 2);
  const top = report('favoured', favourite, 5);
  const bottom = report('underdogs', outsider, 5);
  report('close', close, 5);
  assert.ok(top > bottom + 20 && bottom > 5);
}
console.log('Save and alternative round SHA256', hash.digest('hex'));
