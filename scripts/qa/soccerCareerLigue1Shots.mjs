// All 114 club seasons over six full campaigns. With no flags, exercise pre-update saves.
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerPlayedLeague';
    export * from './src/lib/soccerCareerLiveMatch';
    export { leagueForecast } from './src/lib/soccerCareerLeagueForecast';
    export { cupShotTotals } from './src/lib/soccerCareerCupMoments';
    export { frenchPlayoffSeason } from './src/lib/soccerLigue1Playoff';
    export { frenchDisciplineYear } from './src/lib/soccerCareerFrenchDiscipline';
    export { historicalLigue1Members, historicalLigue1Strength } from './src/lib/soccerCareerHistoricalLigue1';` },
  tsconfig: 'tsconfig.app.json', bundle: true, write: false, format: 'esm', platform: 'node',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { playedLeagueView: view, leagueShots, leagueControl } = game;
// Replay each stop from the same kickoff without intervening. The season
// continues with the played result. Never carry the alternate save forward.
function skipDecisions(ledger, round, fixture) {
  let live = view(ledger).live;
  while (live.stop) {
    const before = ledger.inPlay.calls.length;
    ledger = game.playLeagueMinutes(ledger, { kind: 'match-call', id: live.stop.id, choice: 'fast', fixture });
    assert.equal(ledger.inPlay.calls.length, before + 1);
    live = view(ledger).live;
  }
  const result = game.playLeagueMinutes(ledger, { kind: 'whistle', fixture });
  assert.equal(result.rounds.length, round + 1);
  return view(result).rounds[round].matches.find(m => m.id === fixture);
}
const data = {};
const groups = { favourite: [], underdog: [], close: [] };
const calibrated = process.argv.includes('--calibrated');
const sum = ([home, away]) => home + away;
const seed = process.argv.includes('--holdout') ? 90417 : 6203;
for (let year = 2020; year <= 2025; year++) {
  const clubs = game.historicalLigue1Members(year, 'PSG');
  const rank = game.historicalLigue1Strength(year);
  const members = clubs.map(club => ({ club, strength: Math.round(46 + 5 * rank(club)) }));
  const count = year < 2023 ? 20 : 18;
  const model = calibrated ? (year < 2023 ? 'ligue1-20-v1' : 'ligue1-18-v1') : undefined;
  const rounds = 2 * (count - 1);
  assert.equal(members.length, count);
  const matches = [];
  const goals = [0, 0];
  let decisions = 0;
  for (const [slot, club] of clubs.entries()) {
    const position = ['CM', 'GK', 'CB', 'ST', 'LB', 'LW'][(slot + year) % 6];
    let state = game.openPlayedLeague({ league: 'Ligue 1', frenchCalendar: 'ligue-1-v1',
      frenchPlayoff: game.frenchPlayoffSeason(year)?.version,
      ...(game.frenchDisciplineYear(year) && { frenchDiscipline: 1 }), year,
      ...(model && { frenchModel: model }),
      seed: seed + (year - 2020) * clubs.length + slot, club, members,
      player: { position, goalShare: .27, assistShare: .24, appearances: Array(rounds).fill({ onAt: 1, offAt: 91 }) } }, true);
    assert.ok(state);
    for (let i = 0; i < rounds; i++) {
      const preview = view(state).nextOwn;
      const fixture = preview.id;
      const home = preview.home === club;
      assert.equal(preview.homeGoals, null);
      assert.equal(preview.awayGoals, null);
      assert.equal(!!preview.forecastRates, !!model);
      const rates = game.playedLeagueRates(state, [clubs.indexOf(preview.home), clubs.indexOf(preview.away)]);
      assert.deepEqual(preview.forecastRates, model ? rates : undefined);
      const forecast = game.leagueForecast(rates, home);
      state = game.playLeagueMinutes(state, { kind: 'kickoff', fixture });
      const skipped = skipDecisions(state, i, fixture);
      assert.equal(state.inPlay.calls.length, 0);
      let live = view(state).live;
      assert.equal(live.frenchModel, model);
      while (live.stop) {
        const { kind, role, id, minute } = live.stop;
        const choice = kind === 'duel' ? ((slot + i + live.plays.length) % 2 ? 'commit' : 'support')
          : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier';
        const earlier = leagueShots(live).filter(([m]) => m < minute);
        const flowBefore = leagueControl(live, earlier);
        assert.equal(flowBefore.minutes.length, minute);
        const calls = state.inPlay.calls.length;
        state = game.playLeagueMinutes(state, { kind: 'match-call', id, choice, fixture });
        assert.equal(state.inPlay.calls.length, calls + 1);
        live = view(state).live;
        assert.equal(live.frenchModel, model);
        assert.deepEqual(leagueShots(live).filter(([m]) => m < minute), earlier);
        const flowAfter = leagueControl(live, leagueShots(live));
        assert.deepEqual(flowAfter.minutes.slice(0, minute), flowBefore.minutes);
        assert.deepEqual(flowAfter.awards.filter(c => c.minute < minute), flowBefore.awards);
        decisions++;
      }
      const shots = leagueShots(live);
      const totals = game.cupShotTotals(shots);
      const flow = leagueControl(live, shots);
      state = game.playLeagueMinutes(state, { kind: 'whistle', fixture });
      state = game.readPlayedLeague(JSON.parse(JSON.stringify(state)));
      assert.ok(state);
      assert.equal(state.rounds.length, i + 1);
      const saved = view(state).rounds[i].matches.find(m => m.id === fixture);
      assert.equal(saved.frenchModel, model);
      assert.deepEqual(saved.forecastRates, preview.forecastRates);
      {
        assert.equal(saved.goals.filter(g => g.side === 'home').length, saved.homeGoals);
        assert.equal(saved.goals.filter(g => g.side === 'away').length, saved.awayGoals);
        const [win, draw, lose] = forecast;
        assert.equal(win + draw + lose, 100);
        assert.deepEqual(game.leagueForecast(game.playedLeagueRates(state, [clubs.indexOf(saved.home), clubs.indexOf(saved.away)]), home), forecast);
        const margin = (home ? 1 : -1) * (saved.homeGoals - saved.awayGoals);
        const group = win >= 55 ? 'favourite' : lose >= 55 ? 'underdog' : 'close';
        assert.deepEqual(skipped.forecastRates, preview.forecastRates);
        const baseline = (home ? 1 : -1) * (skipped.homeGoals - skipped.awayGoals);
        groups[group].push([win, draw, lose, Math.sign(margin), Math.sign(baseline)]);
      }
      const replay = { fixture, position, stop: null, home: saved.home === club, goals: saved.goals, frenchModel: saved.frenchModel,
        plays: saved.plays ?? [], homeShare: saved.homeShare };
      assert.deepEqual(leagueShots(replay), shots);
      assert.deepEqual(leagueControl(replay, shots), flow);
      assert.equal(saved.goals.length, sum(totals.goals));
      matches.push([shots.length, sum(totals.onTarget), sum(totals.goals), flow.awards.length]);
    }
    const end = view(state);
    assert.equal(end.rounds.length, rounds);
    assert.equal(end.table.length, count);
    const all = end.rounds.flatMap(r => r.matches);
    assert.equal(new Set(all.map(m => JSON.stringify([m.home, m.away]))).size, count * (count - 1));
    for (const fixture of all) {
      goals[0] += fixture.homeGoals;
      goals[1] += fixture.awayGoals;
    }
    for (const t of end.table) {
      const scores = all.filter(m => m.home === t.club || m.away === t.club)
        .map(m => m.home === t.club ? [m.homeGoals, m.awayGoals] : [m.awayGoals, m.homeGoals]);
      assert.equal(scores.length, rounds);
      assert.equal(t.played, rounds);
      const deduction = (year === 2021 && ['Lyon', 'Nice'].includes(t.club)) ||
        (year === 2023 && t.club === 'Montpellier') ? 1 : 0;
      assert.equal(t.points + deduction, scores.reduce((n, [a, b]) => n + (a > b ? 3 : a === b ? 1 : 0), 0));
      assert.equal(t.goalsFor, scores.reduce((n, [a]) => n + a, 0));
      assert.equal(t.goalsAgainst, scores.reduce((n, [, b]) => n + b, 0));
      assert.equal(t.wins, scores.filter(([a, b]) => a > b).length);
      assert.equal(t.draws, scores.filter(([a, b]) => a === b).length);
      assert.equal(t.losses, scores.filter(([a, b]) => a < b).length);
    }
  }
  assert.equal(matches.length, count * rounds);
  data[year] = { decisions, matches, goals };
  console.error(year, seed, matches.length, 'matches reloaded,', decisions, 'decisions');
}
{
  const results = {};
  for (const [label, rows] of Object.entries(groups)) {
    const outcomes = [1, 0, -1].map(result => rows.filter(row => row[3] === result).length);
    const forecast = [0, 1, 2].map(i => Math.round(rows.reduce((sum, row) => sum + row[i], 0) / 100));
    const skipped = [1, 0, -1].map(result => rows.filter(row => row[4] === result).length);
    const upgraded = rows.filter(row => row[3] > row[4]).length;
    const downgraded = rows.filter(row => row[3] < row[4]).length;
    results[label] = { matches: rows.length, forecast, skipped, outcomes, upgraded, downgraded };
    // Allow sampling noise in the baseline, while guarding against a reversed venue or team.
    skipped.forEach((n, i) => assert.ok(Math.abs(n - forecast[i]) < 0.05 * rows.length, label));
    assert.ok(outcomes.every(n => n > 0), label + ' needs wins, draws and losses');
    console.error(label, JSON.stringify(results[label]));
  }
  const winRate = group => group.outcomes[0] / group.matches;
  assert.ok(winRate(results.favourite) > winRate(results.close));
  assert.ok(winRate(results.close) > winRate(results.underdog));
}
console.log(JSON.stringify(data));
