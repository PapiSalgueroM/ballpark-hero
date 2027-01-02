// Play one complete season from each club. Count the table directly from
// the score sheet again to catch double fixtures and postponed games.
import { build } from 'esbuild';
import assert from 'node:assert/strict';

// The default invocation stays on the existing Spanish fixtures.
const italy = process.argv.includes('--italy');
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPlayedLeague';
    export { historicalLaLigaMembers } from './src/lib/soccerCareerHistoricalLaLiga';
    export { historicalSerieAMembers } from './src/lib/soccerCareerHistoricalSerieA';
    export { default as seasons } from './src/data/${italy ? 'italian' : 'spanish'}CareerCalendar.json';` },
  bundle: true, write: false, format: 'esm', platform: 'node', tsconfig: 'tsconfig.app.json',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const totals = { seasons: 0, games: 0, reloads: 0, live: 0, tiebreaks: 0 };
for (const year of Object.keys(game.seasons).map(Number)) {
  const clubs = italy ? game.historicalSerieAMembers(year, 'Inter Milan') : game.historicalLaLigaMembers(year, 'Real Madrid');
  assert.deepEqual(clubs, game.seasons[year].clubs);
  for (const [slot, club] of clubs.entries()) {
    const before = { year, club, seed: 39000 + 20 * year + slot,
      ...(italy ? { league: 'Serie A', italianCalendar: 'serie-a-v1' } : { league: 'La Liga', spanishCalendar: 'laliga-v1' }),
      members: clubs.map(name => ({ club: name, strength: 70 })),
      player: { position: 'ST', goalShare: 0.29, assistShare: 0.23, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) } };
    let state = game.openPlayedLeague(before, true);
    const change = next => {
      assert.notEqual(next, state);
      state = game.readPlayedLeague(JSON.parse(JSON.stringify(next)));
      assert.ok(state);
      totals.reloads++;
    };
    const counts = new Map(clubs.map(name => [name, { played: 0, goalsFor: 0, goalsAgainst: 0, wins: 0, draws: 0, losses: 0, points: 0 }]));
    function count(team, gf, ga) {
      const entry = counts.get(team);
      entry.played++;
      entry.goalsFor += gf;
      entry.goalsAgainst += ga;
      entry.wins += Number(gf > ga);
      entry.draws += Number(gf === ga);
      entry.losses += Number(gf < ga);
      entry.points += gf > ga ? 3 : Number(gf === ga);
    }
    for (let i = 0; i < 38; i++) {
      if (i === 0 || i === 37) {
        const fixture = game.playedLeagueView(state).nextOwn.id;
        change(game.playLeagueMinutes(state, { kind: 'kickoff', fixture }));
        for (let n = 0; n < 4; n++) {
          const stop = game.playedLeagueView(state).live.stop;
          if (!stop) break;
          change(game.playLeagueMinutes(state, { kind: 'match-call', id: stop.id, choice: 'fast' }));
        }
        change(game.playLeagueMinutes(state, { kind: 'whistle', fixture }));
        totals.live++;
      } else {
        change(game.advancePlayedLeague(state));
        if (state.pending) change(state.pending.kind === 'defense'
          ? game.resolvePlayedLeagueDefense(state, state.pending.id, 'fast')
          : game.resolvePlayedLeagueGoal(state, state.pending.id, 'fast'));
      }
      const view = game.playedLeagueView(state);
      assert.equal(view.roundsPlayed, i + 1);
      for (const g of view.rounds[i].matches) {
        assert.ok(Number.isInteger(g.homeGoals) && Number.isInteger(g.awayGoals));
        count(g.home, g.homeGoals, g.awayGoals);
        count(g.away, g.awayGoals, g.homeGoals);
        totals.games++;
      }
      for (const row of view.table) {
        const current = counts.get(row.club);
        for (const [key, value] of Object.entries(current)) assert.equal(row[key], value, [year, club, i, row.club, key].join('/'));
        assert.equal(row.goalDifference, current.goalsFor - current.goalsAgainst);
      }
      assert.equal(counts.get(club).played, i + 1);
    }
    for (let n = 0; n < 20; n++) {
      const tie = game.playedLeagueView(state).tiebreak;
      if (!tie) break;
      change(game.settlePlayedLeagueTiebreak(state, tie.id));
      totals.tiebreaks++;
    }
    assert.equal(new Set(game.playedLeagueFinalOrder(state)).size, 20);
    assert.ok(game.playedLeagueStandings(state).every(entry => entry.played === 38));
    totals.seasons++;
  }
  console.log('Through', year, JSON.stringify(totals));
}
assert.equal(totals.games, 380 * totals.seasons);
assert.equal(totals.seasons, 420);
assert.equal(totals.live, 840);
