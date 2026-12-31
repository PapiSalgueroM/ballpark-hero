// Run with TZ=UTC. Play both sides of the 2020 stats, 2022 scoring and 2026 schedule boundaries.
// Keep the complete prior career and compare actual results after every reload.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';

const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    export * from './src/lib/soccerCareerEngine';
    export * as saves from './src/lib/soccerCareerSave';
    export { playedLeagueView, playedLeagueFinalOrder } from './src/lib/soccerCareerPlayedLeague';
    export { clubCupEntry } from './src/lib/soccerCareerCupEntry';
    export { leagueControl, leagueShots } from './src/lib/soccerCareerLiveMatch';` },
  format: 'esm', write: false, platform: 'node', bundle: true, tsconfig: 'tsconfig.app.json',
});
const game = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
const { saves, FALLBACK_CLUBS: clubs, advanceCareerPlayedLeague: act, readPendingPlayedLeague: view } = game;

function seed(value) {
  Math.random = () => ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function signed(year) {
  const club = 'Juventus';
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  seed(2311597295);
  const youth = game.initCareer('Jo Fields', 'Italy', 'ST', year < 2022 ? '2015-19' : '2020-24',
    stats, 81, year - 2, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = game.advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers.find(offer => offer.club.name === club);
  assert.ok(home);
  seed(12310);
  return { ...game.acceptOffer(offers, home), historicalLeagueFields: 1, historicalSerieA: 1,
    historicalCoppaThrough: 2025, europeanAccess: 2, ...(year <= 2021 && { europeanKnockoutRules: 1 }) };
}

function resume(career) {
  const parsed = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(career, 1));
  assert.ok(saves.isSoccerCareerSave(parsed));
  return parsed;
}

function profile(actor, year) {
  return actor && year >= 2020 ? (year < 2022 ? 'serie-a-early-v1' : 'serie-a-modern-v1') : undefined;
}

function play(from, enabled) {
  let state = { ...signed(from), ...(enabled && { italianMatchModel: 1 }) };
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
    assert.equal(start.league, 'Serie A');
    assert.equal(!!start.nextOwn.date, year < 2026);
    assert.equal(start.totalRounds, 38);
    const results = [];
    const changes = new Map();
    let cupGames = 0;
    if (expected) {
      assert.equal(view({ ...state, italianMatchModel: undefined }), null);
      assert.equal(view({ ...state, italianMatchModel: 2 }), null);
    }
    function playCup() {
      let legs = 0;
      while (view(state).coppaMatch?.due) {
        assert.ok(++legs <= 14);
        const { day, review } = view(state).coppaMatch;
        if (!review) cupGames++;
        submit({ kind: 'coppa', action: { fixture: day.fixture, kind: review ? 'continue' : 'sim' } });
        assert.equal(view(state).roundsPlayed, results.length);
      }
    }
    for (let round = 1; round <= start.totalRounds; round++) {
      playCup();
      const { id: fixture, forecastRates } = view(state).nextOwn;
      assert.equal(!!forecastRates, !!expected);
      submit({ kind: 'kickoff', fixture });
      let live = view(state).live;
      assert.equal(live.italianModel, expected);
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
      const day = view(state);
      assert.equal(day.roundsPlayed, round);
      const line = day.table.find(t => t.club === day.club);
      const through = day.rounds[round - 1].matches.at(-1).date;
      const penalty = !enabled || year !== 2022 || through < '2023-01-20' ? undefined :
        through < '2023-04-20' ? 15 : through < '2023-05-22' ? 0 : 10;
      assert.equal(line.juventusRuling?.points, penalty);
      assert.equal(line.points, line.wins * 3 + line.draws - (penalty ?? 0));
      changes.set(penalty, true);
    }
    playCup();
    if (year <= 2025) assert.ok(cupGames > 0);
    assert.deepEqual([...changes.keys()], enabled && year === 2022 ? [undefined, 15, 0, 10] : [undefined]);
    if (year === 2022 && enabled) {
      const { table, club } = view(state);
      const juve = table.find(team => team.club === club);
      const earned = juve.wins * 3 + juve.draws;
      const others = table.filter(team => team.club !== club);
      const best = others.filter(team => team.points > earned).length + 1;
      const worst = others.filter(team => team.points >= earned).length + 1;
      assert.ok(juve.place >= worst);
      console.log('Juventus earned', earned, 'points, range', best, worst, 'after ruling', juve.points, 'place', juve.place);
    }
    console.log(year, enabled ? 'updated' : 'existing', 'cup games', cupGames);
    while (view(state).tiebreak) submit({ kind: 'tiebreak', id: view(state).tiebreak.id });
    assert.equal(view(state).state, 'finished');
    submit({ kind: 'finish' });
    const row = state.seasons.at(-1);
    assert.equal(row.year, year);
    assert.equal(row.playedLeague?.italianModel, expected);
    if (year < 2026) {
      const order = game.playedLeagueFinalOrder(game.readCareerPlayedLeague(row));
      const places = year === 2023 ? 5 : 4;
      assert.equal(order.length, 20);
      for (const [rank, name] of order.entries()) {
        const entry = game.clubCupEntry(state, year + 1, { name, country: 'Italy', tier: 2, league: 'Serie A' });
        if (entry.reason === 'holders') {
          assert.equal(entry.status, 'in');
        } else {
          assert.equal(entry.reason, 'table', year + ' ' + name);
          assert.equal(entry.places, places);
          assert.equal(entry.rank, rank + 1);
          assert.equal(entry.status, rank < places ? 'in' : 'out');
        }
      }
      console.log(year, '20 European entry decisions matched');
    }
    seasons.push(structuredClone(row));
    archive.push(results);
    for (let i = 0; i < 45 && state.phase !== 'playing'; i++) save(offseason(game, state));
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, 'Juventus');
  }
  for (const [index, games] of archive.entries()) {
    const row = state.seasons.find(s => s.year === from + index);
    const ledger = game.readCareerPlayedLeague(row);
    assert.ok(ledger, 'Archived season ' + row.year + ' calibrated=' + enabled);
    const restored = game.playedLeagueView(ledger);
    if (row.playedItalianModelSeal) {
      assert.equal(game.readCareerPlayedLeague({ ...row, playedItalianModelSeal: undefined }), null);
      assert.equal(game.readCareerPlayedLeague({ ...row, playedLeague: { ...ledger, italianModelSeal: 'stale' } }), null);
    }
    assert.equal(restored.table.find(t => t.club === 'Juventus').juventusRuling?.points, enabled && row.year === 2022 ? 10 : undefined);
    assert.equal(restored.ownPlace, row.leagueFinish);
    for (const [i, { fixture, shots, flow, forecastRates }] of games.entries()) {
      const saved = restored.rounds[i].matches.find(m => m.id === fixture);
      assert.deepEqual(saved.forecastRates, forecastRates);
      assert.equal(saved.italianModel, profile(enabled, row.year));
      const replay = { fixture, position: ledger.player.position, home: saved.home === ledger.club,
        goals: saved.goals, plays: saved.plays ?? [], homeShare: saved.homeShare, italianModel: saved.italianModel };
      assert.deepEqual(game.leagueShots(replay), shots);
      assert.deepEqual(game.leagueControl(replay, shots), flow);
    }
  }
  return { seasons, loads, archive };
}

const original = { random: Math.random, now: Date.now };
try {
  Date.now = () => 1800000000000;
  for (const from of [2019, 2021, 2022, 2025]) {
    const prior = play(from, false);
    const current = play(from, true);
    assert.equal(current.seasons.length, 2);
    for (const [i, row] of current.seasons.entries()) {
      const changes = current.archive[i].filter(({ shots }, j) =>
        JSON.stringify(shots) !== JSON.stringify(prior.archive[i][j].shots)).length;
      assert.equal(changes, row.year >= 2020 ? current.archive[i].length : 0);
      assert.equal(!!row.playedItalianModelSeal, row.year >= 2020);
      if (row.year < 2020) assert.deepEqual(row, prior.seasons[i]);
      if (i === 0) {
        // The league model must not reseed the fixture list.
        assert.equal(row.playedLeague.edition, prior.seasons[i].playedLeague.edition);
      }
      console.log(row.year, current.archive[i].length, 'archived matches each,', changes, 'new shot sequences, finishes',
        prior.seasons[i].leagueFinish, row.leagueFinish);
    }
    console.log(from, 'through', from + 1, prior.loads + current.loads, 'save reloads');
  }
} finally {
  Math.random = original.random;
  Date.now = original.now;
}
