// Replay regular seasons, the Coupe and each French survival format under the new scoring model.
import assert from 'node:assert/strict';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { lastDay, play } from './soccerCareerFrenchSurvival.mjs';

function archive(state) {
  const parsed = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(parsed));
  const row = parsed.seasons.at(-1);
  const ledger = game.readCareerPlayedLeague(row);
  assert.ok(ledger);
  assert.equal(row.playedFrenchModelSeal, ledger.frenchModelSeal);
  assert.equal(game.readCareerPlayedLeague({ ...row, playedFrenchModelSeal: undefined }), null);
  assert.equal(game.readCareerPlayedLeague({ ...row, playedLeague: { ...ledger, frenchModelSeal: 'wrong' } }), null);
  return { row, view: game.playedLeagueView(ledger) };
}

const end = state => {
  seed(44);
  return archive(game.advanceCareerPlayedLeague(state, clubs, { kind: 'finish' }));
};

// Four automatic drops to reduce the field. Eighteenth did not get a second chance.
const cut = lastDay('AC Ajaccio', 20, false, 'ST', 2022, true);
const reduction = game.readPendingPlayedLeague(cut);
assert.equal(reduction.roundsPlayed, 38);
assert.equal(reduction.ownPlace, 18);
assert.equal(reduction.relegationPlaces, 4);
assert.equal(reduction.survivalOffer, undefined);
assert.equal(end(cut).view.frenchPlayoff, undefined);
console.log('2022 AC Ajaccio 18th, four automatic drops and no playoff');

for (const [year, n, club, opponent, stayed, mask] of [
  [2020, 118, 'Metz', 'Toulouse', true], [2020, 252, 'Nîmes', 'Paris FC', false],
  [2021, 20, 'Lorient', 'Auxerre', true], [2021, 29, 'Troyes', 'Auxerre', false, 4],
  [2023, 80, 'Metz', 'Saint-Étienne', false], [2023, 184, 'Metz', 'Rodez', true],
  [2024, 13, 'Nantes', 'Metz', false], [2024, 29, 'Nantes', 'Dunkerque', true],
  [2025, 11, 'Le Havre', 'Red Star', false], [2025, 76, 'Lorient', 'Saint-Étienne', true, 1],
]) {
  const start = lastDay(club, n, true, 'ST', year, true);
  const before = game.readPendingPlayedLeague(start);
  assert.equal(before.ownPlace, year < 2023 ? 18 : 16);
  assert.equal(before.relegationPlaces, 2);
  assert.equal(before.survivalOffer.opponent, opponent);
  assert.equal(before.frenchPlayoff, undefined);
  assert.equal(game.readPendingPlayedLeague({ ...start, frenchMatchModel: undefined }), null);
  const sim = end(start);
  assert.equal(sim.view.frenchPlayoff.first, opponent);
  assert.equal(sim.view.frenchPlayoff.second, club);
  assert.deepEqual(sim.view.rounds, before.rounds);
  for (const choice of mask ? [0, mask] : [0]) {
    const { row, view } = archive(play(start, choice));
    const { tie, totals, marks } = view.survival;
    assert.equal(tie.first, opponent);
    assert.equal(tie.second, club);
    assert.equal(tie.winner, stayed !== !!choice ? club : opponent);
    assert.deepEqual(view.rounds, before.rounds);
    assert.deepEqual(view.table, before.table);
    assert.deepEqual(view.stats, before.stats);
    assert.deepEqual(row.cupRun, sim.row.cupRun);
    assert.equal(row.leagueApps, before.stats.apps);
    assert.equal(totals.apps, 2);
    for (const key of ['apps', 'goals', 'assists', 'cleanSheets']) assert.equal(row[key], sim.row[key] + totals[key]);
    if (choice) {
      assert.equal(marks[1].minutes, 120);
      assert.equal(tie.aggregate[0], tie.aggregate[1]);
      assert.deepEqual(tie.shootout, year === 2021 ? [4, 2] : [4, 5]);
    }
    console.log(year, club, opponent, 'live winner', tie.winner, tie.shootout ?? tie.aggregate, 'sim winner', sim.view.frenchPlayoff.winner);
  }
}
