// Paired simulated seasons for the Champions League difficulty report.
// These fixtures start without a prior played league table. A recorded
// qualification place, when present, takes precedence over tier-based entry.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

async function engine() {
  const folder = await mkdtemp(join(tmpdir(), 'continental-form-'));
  try {
    const outfile = join(folder, 'campaign.cjs');
    await build({
      stdin: { contents: `
        export { FALLBACK_CLUBS, simulateUCL } from '@/lib/soccerCareerEngine';
        export { rngFrom } from '@/lib/careerEngine';
      `, resolveDir: process.cwd() },
      alias: { '@': resolve('src') }, bundle: true, format: 'cjs', platform: 'node', outfile, logLevel: 'error',
    });
    return createRequire(import.meta.url)(outfile);
  } finally { await rm(folder, { recursive: true, force: true }); }
}

const { FALLBACK_CLUBS, simulateUCL, rngFrom } = await engine();
const samples = 1000;
const playoff = campaign => campaign.matches.filter(game => game.round === 'PO');
const opening = campaign => [campaign.qualified, campaign.firstStage, playoff(campaign)];
// Finishing can transfer credit for a team goal to our striker even before
// the main bracket. Check those allocations separately from the team path.
const compareEntry = (a, b) => {
  const original = structuredClone(opening(a)), improved = structuredClone(opening(b));
  const games = ([, first, legs]) => [...(first?.stages ?? []).flatMap(stage => stage.games), ...legs];
  const earlier = games(original), later = games(improved);
  assert.equal(earlier.length, later.length);
  for (let i = 0; i < earlier.length; i++) {
    assert(later[i].playerGoals >= earlier[i].playerGoals);
    delete earlier[i].playerGoals;
    delete later[i].playerGoals;
  }
  assert.deepEqual(original, improved);
};
const results = [];
for (const team of ['Real Madrid', 'Arsenal', 'Tottenham']) {
  const club = FALLBACK_CLUBS.find(c => c.name === team);
  assert(club);
  const player = { currentClub: team, currentClubCountry: club.country, currentClubTier: club.tier,
    currentLeague: club.league, position: 'ST', overall: 92, seasons: [{ year: 2025 }] };
  const season = { club: team, year: 2026, type: 'playing', apps: 46, leagueApps: 34, goals: 28, assists: 8, ovr: 92 };
  const totals = { team, samples, qualified: 0, knockouts: 0, quietWins: 0, strongWins: 0, prolificWins: 0 };
  for (let i = 0; i < samples; i++) {
    const play = overrides => {
      const prior = Math.random;
      try {
        Math.random = rngFrom(495127 + i * 20753);
        return simulateUCL(player, { ...season, ...overrides });
      } finally { Math.random = prior; }
    };
    const quiet = play({ rating: 6.3 });
    const strong = play({ rating: 8.1 });
    const prolific = play({ rating: 8.1, goals: 51 });
    compareEntry(quiet, strong);
    compareEntry(strong, prolific);
    assert.deepEqual(play({ rating: 8.1, leagueApps: 19 }), play({ rating: 6.3, leagueApps: 19 }));
    for (const run of [quiet, strong, prolific]) {
      if (!run.qualified) continue;
      const games = [...(run.firstStage?.stages ?? []).flatMap(stage => stage.games), ...run.matches];
      assert(games.length > 0);
      let goals = 0, availableAssists = 0;
      for (const game of games) {
        assert(game.playerGoals >= 0 && game.playerGoals <= game.goalsFor);
        goals += game.playerGoals;
        availableAssists += game.goalsFor - game.playerGoals;
      }
      assert.equal(goals, run.playerGoals);
      assert(run.playerAssists >= 0 && run.playerAssists <= Math.min(availableAssists, season.assists));
      const last = run.matches.at(-1);
      assert.equal(run.result === 'Winner', last?.round === 'Final' && last.won);
    }
    totals.qualified += Number(strong.qualified);
    totals.knockouts += Number(strong.matches.some(game => game.round === 'R16'));
    totals.quietWins += Number(quiet.result === 'Winner');
    totals.strongWins += Number(strong.result === 'Winner');
    totals.prolificWins += Number(prolific.result === 'Winner');
  }
  console.log(JSON.stringify(totals));
  results.push(totals);
}
const sum = key => results.reduce((n, row) => n + row[key], 0);
assert(sum('qualified') > sum('knockouts') && sum('knockouts') > sum('prolificWins'));
assert(sum('strongWins') > sum('quietWins'));
assert(sum('prolificWins') > sum('strongWins'));
