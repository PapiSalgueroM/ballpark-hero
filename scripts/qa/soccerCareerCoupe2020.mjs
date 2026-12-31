// Read the independently checked bracket produced by coupe2020.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game, clubs, seed } from './soccerCareerSerieA.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';
import { frenchStart, checkDamage } from './soccerCareerCoupe.mjs';

const archive = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const field = JSON.parse(readFileSync('src/data/frenchCareerCalendar.json', 'utf8'))[2020].clubs;
const debut = new Map();
for (const [day, h, a] of archive[0]) {
  for (const team of [h, a]) if (field.includes(team)) debut.set(team, day);
}
assert.equal(debut.size, 7);
function source(ledger) {
  const games = new Map(archive.flat().map(([date, h, a, winner]) => [h + '|' + a, { date, winner }]));
  assert.equal(games.size, 15);
  const result = game.datedCupField(ledger, tie => {
    const key = tie.teams.join('|');
    const original = games.get(key);
    assert.ok(original, key);
    assert.deepEqual(tie.legs.map(leg => leg.date), [original.date]);
    games.delete(key);
    return { ...tie, winner: original.winner };
  });
  assert.equal(games.size, 0);
  assert.equal(result[3][0].venue, 'Saint-Denis');
  assert.equal(result[3][0].winner, 'PSG');
  console.log('The 15 source hosts, dates and opponents match the archived results through 19 May.');
}

const cases = field.flatMap(club => ['fast', 'commit', 'sim'].map(choice => [club, choice, 11422]));
for (const [club, seeds] of [
  ['PSG', [1, 4, 6, 8]], ['Monaco', [1, 5]], ['Lille', [1, 4]], ['Lyon', [5, 18]],
  ['Angers', [13]], ['Metz', [29]], ['Montpellier', [7]],
]) for (const n of seeds) cases.push([club, 'fast', n]);

let careers = 0, reads = 0, games = 0, finals = 0, extra = 0, earlyKicks = 0, finalKicks = 0, wins = 0, rejected = 0;
for (const [club, choice, n] of cases) {
  const start = frenchStart(club, 2020);
  const result = liveSeason(2020, club, choice, n, undefined, start);
  const { row, rounds, cup, state, sheets } = result;
  const ledger = row.playedLeague;
  if (!careers) source(ledger);
  assert.equal(ledger.rounds.length, 38);
  assert.equal(!!rounds.length, debut.has(club));
  assert.equal(game.coppaField(ledger), null);
  assert.equal(game.coppaLeagueDates(ledger).length, 38);
  const entry = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
  assert.equal(entry.name, 'Coupe de France');
  assert.deepEqual(game.cupCalendar([entry], 38).map(m => m.afterLeague), rounds.map(r => r.day.afterLeague));
  for (const [i, { day, state: save }] of rounds.entries()) {
    const pending = game.readPendingPlayedLeague(save);
    const own = pending.coppa[i].find(t => t.teams.includes(club));
    assert.ok(own);
    assert.ok(!own.result && !own.games[0].score);
    assert.equal(day.afterLeague, [debut.get(club) === '2021-03-17' ? 29 : 31, 33, 36, 37][i]);
    assert.equal(day.afterLeague, pending.roundsPlayed);
    const tie = cup.field[i].find(t => t.teams.includes(club));
    const leg = tie.legs[0];
    if (!i) assert.equal(leg.date, debut.get(club));
    assert.equal(day.afterLeague, game.coppaLeagueDates(ledger).filter(date => date < leg.date).length);
    if (i === 3) {
      assert.equal(day.date, '19 May 2021');
      assert.equal(day.ground, 'Saint-Denis');
      assert.equal(entry.matches[i].neutral, true);
      assert.equal(pending.nextOwn.date, '2021-05-23');
      assert.ok(pending.coppa[2].every(t => t.result));
      rejected += checkDamage(result, 'historicalCoupe2020');
      if (leg.extra) extra++;
      if (sheets[i].aim) finalKicks++;
      finals++;
    } else if (sheets[i].aim) earlyKicks++;
  }
  for (const [round, ties] of cup.field.entries()) for (const tie of ties) {
    assert.equal(tie.legs.length, 1);
    const [leg] = tie.legs;
    assert.ok(!leg.movedFrom && !tie.awayGoals);
    const ninety = [0, 0];
    for (const [minute, side] of leg.goals) {
      assert.ok(minute <= (round === 3 ? 120 : 90));
      if (minute <= 90) ninety[side]++;
    }
    assert.equal(!!leg.extra, round === 3 && ninety[0] === ninety[1]);
    assert.equal(!!tie.pens, leg.score[0] === leg.score[1]);
  }
  careers++;
  reads += result.reads;
  games += rounds.length;
  if (cup.champion === club) wins++;
  console.log(club, choice, n, rounds.length, 'ties, champion', cup.champion);
}
assert.ok(finals >= 8 && extra >= 3 && earlyKicks >= 5 && finalKicks >= 2 && wins);
let rehab = 0;
for (const [team, n] of [['Lyon', 16], ['Montpellier', 12], ['Metz', 12], ['Angers', 12]]) {
  const player = frenchStart(team, 2020);
  seed(n);
  const state = game.advanceProSeason(player, clubs, true, false, false, true);
  const saved = game.parseSoccerCareerSave(game.serializeSoccerCareerSave(state, 1));
  assert.ok(game.isSoccerCareerSave(saved));
  assert.equal(saved.phase, 'rehab_choice');
  assert.ok(saved.pendingRehab && saved.seasons.at(-1).injurySevere);
  assert.equal(game.readPendingPlayedLeague(saved), null);
  rehab++;
}
console.log(JSON.stringify({ careers, reads, games, finals, extra, earlyKicks, finalKicks, wins, rejected, rehab }));
