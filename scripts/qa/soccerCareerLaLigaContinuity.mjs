// Run with TZ=UTC. Play both sides of the 2020 stats and 2026 schedule boundaries.
// Keep the complete prior career and compare actual results after every reload.
import assert from 'node:assert/strict';
import { act, clubs, game, saves, seed, signed, view } from './soccerCareerSpanishFixture.mjs';
import { reviewGermanHistory as offseason } from './soccerCareerGermanSeason.mjs';

function resume(career) {
  const parsed = saves.parseSoccerCareerSave(saves.serializeSoccerCareerSave(career, 1));
  assert.ok(saves.isSoccerCareerSave(parsed));
  return parsed;
}

function profile(actor, year) {
  return actor && year >= 2020 ? 'laliga-1' : undefined;
}

function play(from, enabled) {
  let state = { ...signed(from), ...(enabled && { spanishMatchStats: 1 }) };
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
    assert.equal(start.league, 'La Liga');
    assert.equal(!!start.nextOwn.date, year < 2026);
    const results = [];
    for (let round = 1; round <= 38; round++) {
      const fixture = view(state).nextOwn.id;
      submit({ kind: 'kickoff', fixture });
      let live = view(state).live;
      assert.equal(live.spanishShots, expected);
      while (live.stop) {
        const { kind, id, role } = live.stop;
        submit({ kind: 'match-call', id, choice: kind === 'duel' ? 'support'
          : kind === 'shot' ? 'left' : role === 'keeper' ? 'guard-cutback' : 'press-carrier' });
        live = view(state).live;
      }
      const shots = game.leagueShots(live);
      const flow = game.leagueControl(live, shots);
      results.push({ fixture, shots, flow });
      submit({ kind: 'whistle', fixture });
      assert.equal(view(state).roundsPlayed, round);
    }
    if (view(state).tiebreak) submit({ kind: 'tiebreak', id: view(state).tiebreak.id });
    assert.equal(view(state).state, 'finished');
    submit({ kind: 'finish' });
    const row = state.seasons.at(-1);
    assert.equal(row.year, year);
    assert.equal(row.playedLeague?.spanishShots, expected);
    seasons.push(structuredClone(row));
    archive.push(results);
    for (let i = 0; i < 45 && state.phase !== 'playing'; i++) save(offseason(game, state));
    assert.equal(state.phase, 'playing');
    assert.equal(state.currentClub, 'Real Madrid');
  }
  for (const [index, games] of archive.entries()) {
    const row = state.seasons.find(s => s.year === from + index);
    const ledger = game.readCareerPlayedLeague(row);
    assert.ok(ledger);
    const restored = game.playedLeagueView(ledger);
    for (const [i, { fixture, shots, flow }] of games.entries()) {
      const saved = restored.rounds[i].matches.find(m => m.id === fixture);
      assert.equal(saved.spanishShots, profile(enabled, row.year));
      const replay = { fixture, position: ledger.player.position, home: saved.home === ledger.club,
        goals: saved.goals, plays: saved.plays ?? [], homeShare: saved.homeShare, spanishShots: saved.spanishShots };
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
    assert.equal(current.loads, prior.loads);
    for (const [i, row] of current.seasons.entries()) {
      const changes = current.archive[i].filter(({ shots }, j) =>
        JSON.stringify(shots) !== JSON.stringify(prior.archive[i][j].shots)).length;
      assert.equal(changes, row.year >= 2020 ? 38 : 0);
      delete row.playedSpanishShotsSeal;
      delete row.playedLeague.spanishShots;
      delete row.playedLeague.spanishShotsSeal;
      assert.deepEqual(row, prior.seasons[i]);
      console.log(row.year, '38 archived matches each,', changes, 'new shot sequences, unchanged full season results');
    }
    console.log(from, 'through', from + 1, prior.loads + current.loads, 'save reloads');
  }
} finally {
  Math.random = original.random;
  Date.now = original.now;
}
