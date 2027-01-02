// Run with TZ=UTC. Play both sides of the 2020 stats and 2026 schedule boundaries.
// Keep the complete prior career and compare actual results after every reload.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { playedLeagueView } from './src/lib/soccerCareerPlayedLeague';
    export { leagueControl, leagueShots } from './src/lib/soccerCareerLiveMatch';` },
  format: 'esm', write: false, platform: 'node', bundle: true, tsconfig: 'tsconfig.app.json',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { saves, FALLBACK_CLUBS: clubs, advanceCareerPlayedLeague: act, readPendingPlayedLeague: view } = game;

function seed(value) {
  Math.random = () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function signed(year) {
  const club = 'Bayern Munich';
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  const youth = game.initCareer('Jo Fields', 'Germany', 'ST', year < 2022 ? '2015-19' : '2020-24',
    stats, 81, year - 2, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = game.advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === club);
  assert.ok(home);
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalPremier: 1, historicalBundesliga: 1,
    historicalBundesligaCalendar: 1, germanLeagueThrough: 2021, germanCalendar2025: 1, germanLeaguePhaseCalendar: 1,
    historicalPokalCalendar: 1, historicalPokalFrom: 2022, europeanAccess: 2,
    historicalPokalPlayer: 1, historicalPokalPlay: 1, historicalPokalKicks: 1, historicalPokalExtraTime: 1,
    germanOpeningEntry: 1, germanOpeningFrom: 2005, germanPokalThrough: 2021, germanEurope2020: 1,
    germanEuropeThrough: 2019, europeanKnockoutRules: 1 };
}

function resume(career) {
  const parsed = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(career, 1));
  assert.ok(saves.isSoccerCareerSave(parsed));
  return parsed;
}

function profile(actor, year) {
  return actor && year >= 2020 ? 'bundesliga-1' : undefined;
}

function play(from, enabled) {
  let state = { ...signed(from), ...(enabled && { germanMatchModel: 1 }) };
  const seasons = [];
  const archive = [];
  let loads = 0;
  function save(next) {
    assert.notEqual(next, state);
    state = resume(next);
    loads++;
  }
  const submit = action => save(act(state, clubs, action));
  for (let year = from; year < from + 2; year++) {
    seed(1388345438 + year - from);
    save(game.advanceProSeason(state, clubs, true, false, false, true));
    const expected = profile(enabled, year);
    const start = view(state);
    assert.equal(start?.year, year, state.phase);
    assert.equal(start.league, 'Bundesliga');
    assert.equal(!!start.nextOwn.date, year < 2026);
    const results = [];
    for (let round = 1; round <= 34; round++) {
      const cup = game.pokalMatchView(state);
      if (cup) {
        assert.equal(cup.step, 'ready');
        submit({ kind: 'pokal', fixture: cup.fixture, step: 'sim' });
        assert.equal(game.pokalMatchView(state)?.step, 'result');
        submit({ kind: 'pokal', fixture: cup.fixture, step: 'confirm' });
        assert.equal(view(state).roundsPlayed, round - 1);
      }
      const { id: fixture, forecastRates } = view(state).nextOwn;
      assert.equal(!!forecastRates, !!expected);
      submit({ kind: 'kickoff', fixture });
      let live = view(state).live;
      assert.equal(live.germanModel, expected);
      while (live.stop) {
        const { kind, id, role } = live.stop;
        submit({ kind: 'match-call', id, choice: kind === 'duel' ? 'support'
          : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier' });
        live = view(state).live;
      }
      const shots = game.leagueShots(live);
      const flow = game.leagueControl(live, shots);
      results.push({ fixture, shots, flow, forecastRates });
      submit({ kind: 'whistle', fixture });
      assert.equal(view(state).roundsPlayed, round);
    }
    if (view(state).tiebreak) submit({ kind: 'tiebreak', id: view(state).tiebreak.id });
    assert.equal(view(state).state, 'finished');
    submit({ kind: 'finish' });
    const row = state.seasons.at(-1);
    assert.equal(row.year, year);
    assert.equal(row.playedLeague?.germanModel, expected);
    seasons.push(structuredClone(row));
    archive.push(results);
    for (let i = 0; i < 45 && state.phase !== 'playing'; i++) save(offseason(game, state));
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, 'Bayern Munich');
  }
  for (const [index, games] of archive.entries()) {
    const row = state.seasons.find(s => s.year === from + index);
    const ledger = game.readCareerPlayedLeague(row);
    assert.ok(ledger, 'Archived season ' + row.year + ' calibrated=' + enabled);
    const restored = game.playedLeagueView(ledger);
    for (const [i, { fixture, shots, flow, forecastRates }] of games.entries()) {
      const saved = restored.rounds[i].matches.find(m => m.id === fixture);
      assert.deepEqual(saved.forecastRates, forecastRates);
      assert.equal(saved.germanModel, profile(enabled, row.year));
      const replay = { fixture, position: ledger.player.position, home: saved.home === ledger.club,
        goals: saved.goals, plays: saved.plays ?? [], homeShare: saved.homeShare, germanModel: saved.germanModel };
      assert.deepEqual(game.leagueShots(replay), shots);
      assert.deepEqual(game.leagueControl(replay, shots), flow);
    }
  }
  return { seasons, loads, archive };
}

const original = { random: Math.random, now: Date.now };
try {
  Date.now = () => 1800000000000;
  for (const from of [2019, 2025]) {
    const prior = play(from, false);
    const current = play(from, true);
    assert.equal(current.seasons.length, 2);
    for (const [i, row] of current.seasons.entries()) {
      const changes = current.archive[i].filter(({ shots }, j) =>
        JSON.stringify(shots) !== JSON.stringify(prior.archive[i][j].shots)).length;
      assert.equal(changes, row.year >= 2020 ? 34 : 0);
      assert.equal(!!row.playedGermanModelSeal, row.year >= 2020);
      if (row.year < 2020) assert.deepEqual(row, prior.seasons[i]);
      if (i === 0) {
        // The league model must not reseed the fixture list.
        assert.equal(row.playedLeague.edition, prior.seasons[i].playedLeague.edition);
      }
      console.log(row.year, '34 archived matches each,', changes, 'new shot sequences, finishes',
        prior.seasons[i].leagueFinish, row.leagueFinish);
    }
    console.log(from, 'through', from + 1, prior.loads + current.loads, 'save reloads');
  }
} finally {
  Math.random = original.random;
  Date.now = original.now;
}
