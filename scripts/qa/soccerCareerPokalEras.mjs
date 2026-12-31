import assert from 'node:assert/strict';

// Optional long runs for the new format. Keep the earlier simulated,
// regulation-only and shootout comparisons separate and unchanged.
export function checkPokalEras({ history, clubs, seed, reload, kickoff, settle, play }) {
  const { E, saves } = history;
  for (const first of [2007, 2012, 2017]) {
    const old = new Map();
    const totals = { first, seasons: 0, injuries: [], continued: [], games: 0, chances: 0, extra: 0, kicks: 0, peak: 0 };
    let opened = kickoff(first, first, true, 'ST', 0, true, 'Jo Fields', true, true);
    let career;
    for (let year = first; year <= 2026; year++) {
      if (year !== first) {
        assert.equal(career.seasons.at(-1).year, year - 1);
        assert.equal(E.careerPlayedDivision(career, clubs), 'Bundesliga');
        seed(1388345438 + year);
        opened = reload(E.advanceProSeason(career, clubs, true, false, false, true));
      }
      if (opened.phase === 'retirement_suggestion') {
        assert.ok(opened.age >= 30 && (opened.peakOverall - opened.overall >= 10 || opened.overall <= 75));
        assert.equal(opened.playedLeagueAfterRetirement, true);
        opened = reload(E.declineRetirementSuggestion(opened, clubs));
        totals.continued.push(year);
      }
      if (opened.phase === 'rehab_choice') {
        const injured = opened.seasons.at(-1);
        assert.equal(injured.year, year);
        assert.equal(injured.injurySevere, true);
        assert.equal(injured.playedLeague, undefined);
        assert.equal(injured.pokalPlayer, undefined);
        assert.equal(opened.pendingPlayedLeague, undefined);
        career = reload(E.applyRehabChoice(opened, 1, clubs));
        assert.equal(career.phase, 'playing');
        totals.injuries.push(year);
        continue;
      }
      const table = E.readPendingPlayedLeague(opened).table.map(t => t.club).sort();
      if (year === 2026) {
        assert.deepEqual(table, career.leagueWorld.leagues.Bundesliga.slice().sort());
        assert.equal(opened.pendingPlayedLeague.pokal, undefined);
        const [closed, league] = play(opened);
        assert.equal(league.rounds.flatMap(r => r.matches).length, 306);
        seed(44 + year);
        career = reload(E.advanceCareerPlayedLeague(closed, clubs, { kind: 'finish' }));
        const row = career.seasons.at(-1);
        assert.equal(row.year, 2026);
        assert.equal(row.cupRun?.pokal, undefined);
        assert.deepEqual(E.readCareerPlayedLeague(row), closed.pendingPlayedLeague.ledger);
        break;
      }
      assert.deepEqual(table, history.historicalBundesligaMembers(year, opened.currentClub).slice().sort());
      assert.equal(opened.pendingPlayedLeague.pokal.v, 3);
      const { row, next } = settle(opened, true);
      assert.equal(row.year, year);
      career = next;
      const calls = row.cupRun.pokal.calls;
      assert.ok(calls.every(c => c.playThrough === 1));
      totals.games += calls.length;
      totals.chances += calls.filter(c => c.pick !== 'sim').length;
      totals.extra += calls.filter(c => c.extra).length;
      totals.kicks += calls.filter(c => c.kick).length;
      totals.seasons++;
      totals.peak = Math.max(totals.peak, saves.serializeSoccerCareerSave(career, 1).length);
      const cup = history.savedSeasonCompetitions(career, row).find(q => q.id === 'domestic');
      old.set(year, { run: row.cupRun, player: history.readPokalPlayer(row), ledger: E.readCareerPlayedLeague(row),
        steps: calls.map((_, i) => history.savedCupSteps(career, row, cup, i)) });
    }
    assert.equal(career.seasons.at(-1).year, 2026);
    assert.equal(old.size + totals.injuries.length, 2026 - first);
    const raw = saves.serializeSoccerCareerSave(career, 1);
    for (const [year, original] of old) {
      const row = career.seasons.find(r => r.year === year);
      assert.deepEqual(E.readCareerPlayedLeague(row), original.ledger);
      assert.deepEqual(row.cupRun, original.run);
      assert.deepEqual(history.readPokalPlayer(row), original.player);
      assert.equal(history.readPokalBracket(row).flat().length, 63);
      const cup = history.savedSeasonCompetitions(career, row).find(q => q.id === 'domestic');
      assert.equal(cup.matches.length, original.steps.length);
      for (const [i, steps] of original.steps.entries()) {
        assert.ok(steps.length > 0);
        assert.deepEqual(history.savedCupSteps(career, row, cup, i), steps);
      }
    }
    assert.equal(saves.serializeSoccerCareerSave(career, 1), raw);
    console.log('Across eras', JSON.stringify(totals), '2026 length', raw.length);
  }
}
