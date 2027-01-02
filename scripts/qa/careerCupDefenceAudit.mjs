// Isolate the effect of the titleholder rule. All 10 seasons use the
// same player and club, with no injuries, transfers or domestic berths.
// The paired control removes just the saved prior result before the draw.
import assert from 'node:assert/strict';
import { bundleTransferBrief, seeded } from './careerTransferBriefKit.mjs';

const { value: { engine } } = await bundleTransferBrief();
const seasons = 10;
const paths = 200;
const results = [];
for (const name of ['Real Madrid', 'Arsenal', 'Tottenham']) {
  const club = engine.FALLBACK_CLUBS.find(c => c.name === name);
  const player = { playerName: 'Tournament audit', currentClub: name, currentClubCountry: club.country,
    currentClubTier: club.tier, currentLeague: club.league, position: 'ST', overall: 92 };
  const counts = { name, paths, seasons, titleDefences: 0, additionalEntries: 0, defendedTitles: 0,
    controlWins: 0, wins: 0, controlMultiple: 0, multiple: 0 };
  for (let path = 0; path < paths; path++) {
    let last = { year: 2025 };
    let controlWins = 0;
    let wins = 0;
    for (let step = 0; step < seasons; step++) {
      const row = { club: name, clubCountry: club.country, clubTier: club.tier, year: last.year + 1, type: 'playing',
        apps: 46, leagueApps: 34, goals: 28, assists: 8, rating: 8.1, ovr: 92 };
      const play = prior => seeded(548931 + (path * seasons + step) * 20753,
        () => engine.simulateUCL({ ...player, seasons: [prior] }, row));
      const control = play({ year: last.year });
      const held = play(last);
      const campaign = held.value;
      const won = campaign.result === 'Winner';
      if (last.championsLeague) {
        counts.titleDefences++;
        assert(campaign.qualified, 'winner denied entry');
        if (!control.value.qualified) counts.additionalEntries++;
        if (won) counts.defendedTitles++;
      }
      if (control.value.qualified || !last.championsLeague) {
        assert.deepEqual(held, control, 'a prior result changed a shared draw or its match outcomes');
      }
      controlWins += Number(control.value.result === 'Winner');
      wins += Number(won);
      last = { ...row, championsLeague: won,
        ...(campaign.qualified && { clubCupRun: { ...campaign, seasonYear: row.year, club: name } }) };
    }
    counts.controlWins += controlWins;
    counts.wins += wins;
    counts.controlMultiple += Number(controlWins > 1);
    counts.multiple += Number(wins > 1);
  }
  assert(counts.titleDefences > 0);
  assert(counts.multiple >= counts.controlMultiple);
  results.push(counts);
  console.log(JSON.stringify(counts));
}
assert(results.some(row => row.additionalEntries > 0));
assert(results.some(row => row.titleDefences > row.defendedTitles && row.defendedTitles > 0));
