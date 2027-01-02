// Compare the live dates and grounds with the season archive, including non-entrants.
import assert from 'node:assert/strict';
import { game } from './soccerCareerSerieA.mjs';
import { liveSeason } from './soccerCareerCoppaLive.mjs';

const counts = { seasons: 0, nonEntrants: 0, matches: 0, waiting: 0, reloads: 0, wins: 0,
  home: 0, away: 0, neutral: 0, shootouts: 0, changedChampions: 0, replayFrames: 0, damaged: 0 };
function check(club, play, seed, year = 2008) {
  const { cup, state, row, rounds, sheets, ties, steps, reads, original, waiting, before } = liveSeason(year, club, play, seed);
  const saved = game.savedSeasonCompetitions(state, row).find(c => c.id === 'domestic');
  assert.deepEqual(cup.field.map(r => r.map(t => t.legs.length)), [Array(8).fill(1), Array(4).fill(1), [2, 2], [1]]);
  const calendar = game.cupCalendar([saved], 38);
  assert.equal(calendar.length, ties.length);
  assert.equal(rounds.length, sheets.length);
  counts.seasons++;
  counts.nonEntrants += Number(!rounds.length);
  counts.matches += rounds.length;
  counts.waiting += waiting.length;
  counts.reloads += reads;
  counts.wins += Number(row.domesticCup);
  counts.changedChampions += Number(cup.champion !== original.champion);
  counts.replayFrames += steps.flat().length;
  let next = 0;
  for (const [i, tie] of ties.entries()) {
    const m = saved.matches[i];
    assert.equal(steps[i][0].label, i === 2 ? 'First leg' : game.coppaRounds[i]);
    assert.equal(m.home, i < 2 ? tie.teams[0] === club : undefined);
    assert.equal(!!m.neutral, i === 3);
    if (i !== 2) assert.equal(tie.awayGoals, undefined);
    if (tie.pens) counts.shootouts++;
    if (year >= 2022) assert.ok(!tie.awayGoals);
    if ((year === 2019 && i >= 2) || (year >= 2024 && i <= 1)) {
      assert.ok(tie.legs.every(leg => !leg.extra && leg.sheet.shots.every(([min]) => min <= 90)));
      assert.ok(!steps[i].some(s => /extra time/i.test(s.detail + s.label)));
      assert.equal(!!tie.pens, tie.total[0] === tie.total[1] && !tie.awayGoals);
    }
    for (const [j, leg] of tie.legs.entries()) {
      const { day } = rounds[next++];
      if (leg.movedFrom) {
        assert.ok(day.date.includes('moved from'));
        console.log('Shifted', year, club, play, day.fixture, day.date, day.afterLeague);
      }
      const ground = i === 3 ? (year === 2020 ? 'Reggio Emilia' : 'Rome') : tie.teams[j] === club ? 'Home' : 'Away';
      assert.equal(day.ground, ground);
      assert.equal(!!day.single, i !== 2);
      assert.equal(day.round, game.coppaRounds[i]);
      assert.ok(m.note.includes(day.date + ' · ' + ground));
      assert.ok(steps[i].some(step => step.detail?.includes(day.date + ' · ' + ground)));
      assert.ok(day.fixture.includes(leg.date));
      if (j === tie.legs.length - 1) assert.equal(calendar[i].afterLeague, day.afterLeague);
      counts[i === 3 ? 'neutral' : ground.toLowerCase()]++;
    }
  }
  assert.equal(next, sheets.length);
  if (year === 2008 && club === 'Sampdoria' && play === 'fast' && seed === undefined) {
    assert.equal(rounds.length, 5);
    const corrupt = change => {
      const copy = structuredClone(row);
      change(copy.cupRun.coppa);
      assert.equal(game.readCupRun(copy), null);
      assert.equal(game.recordedCupTotals(copy), null);
      assert.deepEqual(game.readPlayedLeague(copy.playedLeague), before.pendingPlayedLeague.ledger);
      counts.damaged++;
    };
    corrupt(c => { c.field[0][0].legs[0].date = '2008-11-03'; });
    corrupt(c => { c.field[1][0].legs.push(c.field[1][0].legs[0]); });
    corrupt(c => { c.field[0][0].teams.reverse(); });
    corrupt(c => { c.field[2][0].legs.pop(); });
    corrupt(c => { c.field[3][0].legs[0].date = '2009-05-14'; });
    corrupt(c => { c.record.entries.reverse(); });
    corrupt(c => { c.record.entries[0].fixture = c.record.entries[1].fixture; });
    assert.deepEqual(game.readCupRun(row), row.cupRun);
  }
}

for (const club of game.historicalSerieAMembers(2008, 'Inter Milan')) {
  for (const play of ['sim', 'fast', 'commit', 'support']) check(club, play);
  console.log(club, counts.seasons);
}
for (const club of ['Sampdoria', 'Bologna', 'Genoa', 'Inter Milan', 'Lazio', 'Roma']) {
  for (const n of [44, 95, 180]) check(club, 'fast', n);
}
console.log(counts);
for (const [key, count] of Object.entries(counts)) assert.ok(count, key);

if (process.argv.includes('--extended')) {
  for (let year = 2009; year <= 2018; year++) {
    for (const club of game.historicalSerieAMembers(year, 'Inter Milan')) {
      for (const play of ['sim', 'fast', 'commit', 'support']) check(club, play, undefined, year);
    }
    console.log(year, counts.seasons, counts.matches, counts.reloads);
  }
  assert.equal(counts.seasons, 898);
  console.log('Combined', JSON.stringify(counts));
}

if (process.argv.includes('--modern')) {
  const prior = counts.seasons;
  for (let year = 2019; year <= 2025; year++) {
    for (const club of game.historicalSerieAMembers(year, 'Inter Milan')) {
      for (const play of ['sim', 'fast', 'commit', 'support']) check(club, play, undefined, year);
    }
    console.log(year, counts.seasons, counts.matches, counts.reloads);
  }
  assert.equal(counts.seasons, prior + 560);
  console.log('Modern with controls', JSON.stringify(counts));
}
