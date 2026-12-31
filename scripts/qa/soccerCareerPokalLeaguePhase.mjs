// German seasons under the 36-team Champions League format. The real
// calendars supply match windows only. Play every tie through the save API.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fixtures = JSON.parse(readFileSync(new URL('../data/germanCupLeaguePhaseWindows.json', import.meta.url)));
const knockout = ['Round of 16', 'Quarter-final', 'Semi-final'].flatMap(r => [r + ', leg 1', r + ', leg 2']);
const labels = [...Array.from({ length: 8 }, (_, n) => 'League phase, game ' + (n + 1)),
  'Play-off, leg 1', 'Play-off, leg 2', ...knockout, 'Final'];

export function checkLeaguePhase({ history, kickoff, current, reload, advance, untilCup, call, settle, seed, clubs }) {
  const { E, saves } = history;
  const start = (year, employer, offset) => kickoff(year, offset, true, 'ST', 0, true, 'Jo Fields', true, true,
    { dates: 2022, employer, leaguePhase: true });
  const totals = { seasons: 0, ties: 0, europe: 0, playoff: 0, direct: 0, rejected: 0, retained: 0 };
  const browser = [];

  function inspect(ready, settlementSeed = 17844, expectedPosition, games) {
    const { season, pokal } = ready.pendingPlayedLeague;
    const { year } = season;
    const source = fixtures[year];
    const slots = [pokal.opening.afterLeague, ...source.later];
    assert.equal(pokal.opening.leaguePhase, 1);
    assert.equal(E.readPendingPlayedLeague({ ...ready, germanLeaguePhaseCalendar: undefined }), null);
    const { next, row } = settle(ready, false, false, slots, settlementSeed);
    const calls = row.cupRun.pokal.calls;
    assert.deepEqual(calls.map(c => c.afterLeague), slots.slice(0, calls.length));
    const comps = history.savedSeasonCompetitions(next, row);
    const calendar = history.cupCalendar(comps, 34, row.ratingPath);
    const domestic = calendar.filter(g => g.competition === 'domestic');
    const europe = calendar.filter(g => g.competition === 'club');
    assert.deepEqual(domestic.map(g => g.afterLeague), slots.slice(0, calls.length));
    assert.ok(domestic.slice(1).every(g => !g.dateLabel));
    assert.ok(!europe.some(g => g.afterLeague < 34 && domestic.some(d => g.afterLeague === d.afterLeague)));
    if (expectedPosition !== undefined) {
      assert.equal(domestic.length, 6);
      assert.equal(row.clubCupRun.firstStage.stages[0].position, expectedPosition);
      const throughPlayoff = expectedPosition > 8;
      assert.equal(europe.length, games, `${year}: ${expectedPosition} with seed ${settlementSeed}`);
      if (throughPlayoff) totals.playoff++;
      else totals.direct++;
    }
    if (europe.length) {
      assert.equal(europe[0].name, 'Champions League');
      const throughPlayoff = row.clubCupRun.firstStage.playoff;
      const naming = labels.filter((_, i) => throughPlayoff || (i !== 8 && i !== 9));
      assert.deepEqual(europe.map(g => g.match.round), naming.slice(0, europe.length));
      const dates = source.europe.filter((_, i) => throughPlayoff || (i !== 8 && i !== 9));
      assert.deepEqual(europe.map(g => g.afterLeague), dates.slice(0, europe.length));
    }
    const seen = new Set();
    for (const [index, game] of calendar.entries()) {
      assert.equal(history.nextCupGame(calendar, game.afterLeague - 1, seen), null);
      assert.equal(history.nextCupGame(calendar, game.afterLeague, seen)?.id, game.id);
      if (calendar[index + 1]?.afterLeague === game.afterLeague) {
        assert.equal(game.afterLeague, 34);
        assert.equal(game.competition, 'domestic');
        assert.equal(calendar[index + 1].competition, 'club');
      }
      seen.add(game.id);
    }
    assert.equal(history.nextCupGame(calendar, 34, seen), null);
    const bytes = saves.serializeSoccerCareerSave(next, 1);
    const resumed = reload(next);
    const savedRow = resumed.seasons.at(-1);
    assert.deepEqual(history.readPokalPlayer(savedRow), row.pokalPlayer);
    assert.deepEqual(history.cupCalendar(history.savedSeasonCompetitions(resumed, savedRow), 34, savedRow.ratingPath), calendar);
    for (const fault of [
      p => { delete p.opening.leaguePhase; },
      p => { p.opening.leaguePhase = 2; },
      p => { delete p.calls[0].afterLeague; },
      p => { p.calls.at(-1).afterLeague++; },
    ]) {
      const copy = structuredClone(savedRow);
      fault(copy.cupRun.pokal);
      assert.equal(history.readCupRun(copy), null);
      assert.equal(history.readPokalBracket(copy), null);
      totals.rejected++;
    }
    assert.equal(saves.serializeSoccerCareerSave(resumed, 1), bytes);
    totals.seasons++;
    totals.ties += domestic.length;
    totals.europe += europe.length;
    return next;
  }

  for (const [year, offset, opponent, browserWidth] of [[2024, 1, 'Kaiserslautern', 320], [2025, 6, 'Freiburg', 390]]) {
    const source = fixtures[year];
    const original = start(year, 'Bayern Munich', offset);
    const opening = original.pendingPlayedLeague.pokal.opening;
    assert.deepEqual(labels.map(r => history.germanChampionsLeagueAfter(opening, r)), source.europe);
    assert.equal(history.germanChampionsLeagueAfter(opening, 'Group stage, game 1'), undefined);
    const first = untilCup(original);
    // All scenarios play the same German draw. Only the random
    // stream used for season settlement changes.
    inspect(first, 17844, 5, year === 2024 ? 14 : 15);
    // Same rank, different results. In 2025 the team in 21st reaches the
    // quarter-final. Check a playoff loss in that season separately.
    inspect(first, 17846, 21, year === 2024 ? 10 : 14);
    inspect(first, 17848, 15, 17);
    if (year === 2025) inspect(first, 17851, 17, 10);
    let opened = first;
    for (let i = 0; i < 4; i++) {
      const result = call(opened, 'sim');
      const nextOpponent = current(result).result.nextOpponent;
      opened = call(result, 'confirm');
      const announced = E.readPendingPlayedLeague(opened).upcomingPokal;
      assert.equal(announced.opponent, nextOpponent);
      assert.equal(announced.afterLeague, source.later[i]);
      if (i < 3) opened = untilCup(opened);
    }
    const slot = source.later[3];
    for (let i = 0; i < 34; i++) {
      const league = E.readPendingPlayedLeague(opened);
      if (league.roundsPlayed === slot - 1) break;
      assert.ok(!current(opened) && league.roundsPlayed < slot - 1);
      opened = reload(advance(opened, league.pending ? { kind: 'goal', id: league.pending.id, choice: 'fast' }
        : league.defensePending ? { kind: 'defense', id: league.defensePending.id, choice: 'fast' } : { kind: 'round' }));
    }
    assert.deepEqual(E.readPendingPlayedLeague(opened).upcomingPokal, { opponent, afterLeague: slot, round: 'Semi-final' });
    assert.equal(opened.pendingPlayedLeague.ledger.rounds.length, slot - 1);
    const ready = untilCup(opened);
    assert.equal(current(ready).opponent, opponent);
    assert.equal(current(ready).round, 'Semi-final');
    assert.equal(ready.pendingPlayedLeague.ledger.rounds.length, slot);
    browser.push({ opened, ready, slot, date: year + '-semi', opponent, browserWidth, laterRound: 'Semi-final' });
  }

  // A continuous save crosses the six-game group stage, two league phases
  // and the first modern season. It can still open each original record.
  let c = start(2023, 'Dortmund', 11);
  assert.equal(c.pendingPlayedLeague.pokal.opening.leaguePhase, undefined);
  c = settle(c, false, false, [0, 9, 13, 19, 27, 34]).next;
  const records = [c.seasons.at(-1)];
  for (const year of [2024, 2025]) {
    seed(1388345438 + year);
    const opening = reload(E.advanceProSeason(c, clubs, true, false, false, true));
    if (year === 2024) assert.equal(opening.pendingPlayedLeague.pokal.opening.movedForSupercup, true);
    c = inspect(untilCup(opening));
    records.push(c.seasons.at(-1));
  }
  seed(1388345438 + 2026);
  const modern = reload(E.advanceProSeason(c, clubs, true, false, false, true));
  assert.equal(modern.pendingPlayedLeague.pokal, undefined);
  for (const old of records) {
    const held = modern.seasons.find(r => r.year === old.year);
    assert.deepEqual(history.readCupRun(held), old.cupRun);
    assert.deepEqual(history.readPokalPlayer(held), old.pokalPlayer);
    assert.deepEqual(history.savedSeasonCompetitions(modern, held), history.savedSeasonCompetitions(c, old));
    totals.retained++;
  }
  console.log('German league phase audit', JSON.stringify(totals));
  return browser;
}
