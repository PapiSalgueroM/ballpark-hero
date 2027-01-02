// Real opening draws and dates, simulated matches. Each case starts from an
// accepted youth offer and goes through normal match actions and save reads.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLeaguePhase } from './soccerCareerPokalLeaguePhase.mjs';

// These are scheduled matchday windows, not a record of simulated scores.
// The 2022 World Cup moves the last group fixtures ahead of the winter break.
const datesBySeason = JSON.parse(readFileSync(new URL('../data/germanCupSeasonWindows.json', import.meta.url)));

function earlierSeasons({ history, start, check, current, advance, reload, settle, clubs, seed }) {
  const { E } = history;
  const data = JSON.parse(readFileSync(new URL('../data/germanCupOpeningDatesEarly.json', import.meta.url)));
  for (const [year, calendar] of Object.entries(datesBySeason)) {
    const y = Number(year);
    assert.deepEqual(history.GERMAN_CUP_OPENERS[y], data[y].map(([h, a]) => [h, a]));
    assert.equal(data[y].length, 32);
    for (const [home, away, date] of data[y]) {
      const afterLeague = date < calendar.first ? 0 : calendar.late;
      for (const [club, opponent] of [[home, away], [away, home]]) {
        assert.equal(history.pokalOpening(y, club, false), undefined);
        assert.deepEqual(history.pokalOpening(y, club, false, 2022), { date, opponent, afterLeague });
      }
    }
    const opening = history.pokalOpening(y, 'Leipzig', false, 2022);
    const labels = [...Array.from({ length: 6 }, (_, n) => 'Group stage, game ' + (n + 1)),
      ...['Round of 16', 'Quarter-final', 'Semi-final'].flatMap(r => [r + ', leg 1', r + ', leg 2']), 'Final'];
    assert.deepEqual(labels.map(round => history.germanChampionsLeagueAfter(opening, round)), calendar.europe);
    assert.deepEqual([1, 2, 3, 4, 5].map(n => history.pokalRoundAfter(n, opening)), calendar.later);
    const clubs = history.historicalBundesligaMembers(y, 'Bayern Munich');
    assert.equal(clubs.filter(c => history.pokalOpening(y, c, false, 2022).afterLeague === calendar.late).length, 2);
  }
  for (const [year, club, date, opponent, width] of [
    [2022, 'Leipzig', '2022-08-30', 'Teutonia 05 Ottensen', 390],
    [2022, 'Bayern Munich', '2022-08-31', 'FC Viktoria Köln', 320],
    [2023, 'Bayern Munich', '2023-09-26', 'Preußen Münster', 390],
    [2023, 'Leipzig', '2023-09-27', 'Wehen Wiesbaden', 1366],
    [2022, 'Dortmund', '2022-07-29', '1860 München', 320],
    [2022, 'Frankfurt', '2022-08-01', 'Magdeburg', 0],
    [2023, 'Dortmund', '2023-08-12', 'TSV Schott Mainz', 0],
  ]) {
    const legacy = start(year, club);
    assert.equal(current(legacy).opponent, opponent);
    assert.equal(current(legacy).opening, undefined);
    const opened = start(year, club, 0, 0, 2022);
    assert.equal(E.readPendingPlayedLeague({ ...opened, historicalPokalFrom: undefined }), null);
    check(opened, date, opponent, { browserWidth: width });
  }
  const keeper = start(2022, 'Leipzig', 0, 0, 2022, 'GK');
  const stop = reload(advance(keeper, { kind: 'next-decision' }));
  assert.equal(E.readPendingPlayedLeague(stop).defensePending.round, 4);
  assert.equal(current(stop), null);
  check(keeper, '2022-08-30', 'Teutonia 05 Ottensen', { browserWidth: 320 });
  check(start(2022, 'Bayern Munich', 11, 0, 2022), '2022-08-31', 'FC Viktoria Köln', { role: 'injured' });
  for (const [previous, club, offset, date, opponent] of [
    [2021, 'Leverkusen', 4, '2022-08-31', 'Elversberg'],
    [2022, 'Dortmund', 1, '2023-09-27', 'TSV Schott Mainz'],
  ]) {
    const before = start(previous, club, offset, 0, 2022);
    const { next } = settle(before, false, false, datesBySeason[previous] && [0, ...datesBySeason[previous].later]);
    seed(1388345438 + previous + 1);
    const opened = reload(E.advanceProSeason(next, clubs, true, false, false, true));
    assert.ok(opened.pendingPlayedLeague.season.germanSupercup);
    check(opened, date, opponent, { moved: true, simulate: true, browserWidth: 320 });
  }
}

export function checkCalendar({ history, clubs, seed, reload, kickoff, settle, current, advance, untilCup, call, play }) {
  const { E, saves } = history;
  const data = JSON.parse(readFileSync(new URL('../data/germanCupOpeningDates.json', import.meta.url)));
  const stats = { pairs: 0, seasons: 0, late: 0, shifted: 0, ties: 0, europe: 0, damaged: 0, retained: 0 };
  const browser = [];
  const start = (year, employer, offset = 0, suspension = 0, dates = true, position = 'ST') =>
    kickoff(year, offset, true, position, suspension, true, 'Jo Fields', true, true, { dates, employer });
  for (const year of [2024, 2025]) {
    const first = history.historicalBundesligaMembers(year, 'Bayern Munich');
    assert.equal(first.length, 18);
    assert.deepEqual(history.GERMAN_CUP_OPENERS[year], data[year].map(([h, a]) => [h, a]));
    assert.equal(data[year].length, 32);
    for (const [home, away, date] of data[year]) {
      const afterLeague = Number(date > (year === 2024 ? '2024-08-25' : '2025-08-24'));
      for (const [club, opponent] of [[home, away], [away, home]]) {
        assert.deepEqual(history.pokalOpening(year, club, false), { date, opponent, afterLeague });
      }
      stats.pairs++;
    }
    assert.equal(first.filter(c => history.pokalOpening(year, c, false).afterLeague === 1).length, 2);
  }
  function check(opened, date, opponent, { role, moved = false, browserWidth, simulate = false } = {}) {
    const { season, pokal } = opened.pendingPlayedLeague;
    const early = datesBySeason[season.year];
    const slot = early ? (date < early.first ? 0 : early.late) : Number(Number(date.slice(8)) > 25);
    const expected = { date, opponent, afterLeague: slot, ...(moved && { movedForSupercup: true }) };
    assert.deepEqual(pokal.opening, expected);
    assert.equal(pokal.v, 3);
    const v = E.readPendingPlayedLeague(opened);
    assert.equal(v.roundsPlayed, 0);
    assert.deepEqual(v.upcomingPokal, slot ? expected : undefined);
    const invalid = structuredClone(opened);
    invalid.pendingPlayedLeague.pokal.opening.afterLeague = 1 - slot;
    assert.equal(E.readPendingPlayedLeague(invalid), null);
    assert.equal(E.readPendingPlayedLeague({ ...opened, historicalPokalCalendar: undefined }), null);
    const ready = untilCup(opened);
    const entry = current(ready);
    assert.equal(ready.pendingPlayedLeague.ledger.rounds.length, slot);
    assert.deepEqual(entry.opening, expected);
    assert.equal(entry.opponent, opponent);
    if (role) assert.equal(entry.role, role);
    if (slot) {
      assert.equal(current(opened), null);
      assert.equal(advance(opened, { kind: 'pokal', fixture: entry.fixture, step: 'sim' }), opened);
      const once = untilCup(reload(advance(opened, { kind: 'round' })));
      assert.deepEqual(once.pendingPlayedLeague.ledger, ready.pendingPlayedLeague.ledger);
      assert.deepEqual(current(once), entry);
    }
    const result = call(ready, 'sim');
    assert.deepEqual(current(result).opening, expected);
    const back = call(result, 'confirm');
    assert.equal(current(back), null);
    assert.equal(E.readPendingPlayedLeague(back).roundsPlayed, slot);
    assert.equal(E.readPendingPlayedLeague(back).upcomingPokal, undefined);
    assert.equal(advance(back, { kind: 'pokal', fixture: entry.fixture, step: 'play' }), back);
    if (browserWidth) browser.push({ opened, ready, browserWidth, date, slot, opponent, moved });
    const windows = early && [slot, ...early.later];
    const { next, row } = settle(ready, !simulate, !!slot, windows);
    const competitions = history.savedSeasonCompetitions(next, row);
    const cup = competitions.find(q => q.id === 'domestic');
    const calendar = history.cupCalendar(competitions, 34, row.ratingPath);
    const domestic = calendar.filter(q => q.competition === 'domestic');
    assert.deepEqual(domestic.map(q => q.afterLeague), (windows ?? [slot, 9, 14, 21, 29, 34]).slice(0, cup.matches.length));
    assert.equal(domestic[0].dateLabel, history.pokalDateText(expected));
    assert.equal(domestic[0].match.opponent, opponent);
    assert.equal(domestic[0].match.pokalAppearance.role, entry.role);
    assert.ok(domestic.slice(1).every(q => q.dateLabel === undefined));
    assert.equal(row.cupRun.pokal.calls[0].openingDate, date);
    assert.equal(row.cupRun.pokal.calls.slice(1).some(c => c.openingDate), false);
    if (season.germanSupercup) {
      assert.equal(calendar[0].competition, 'german-supercup');
      assert.equal(slot, early?.late ?? 1);
    }
    const euro = calendar.filter(q => q.competition === 'club');
    assert.ok(euro.every(q => q.afterLeague >= 3));
    stats.europe += euro.length;
    const seen = new Set(['german-supercup:0']);
    if (early && euro.length) {
      assert.equal(euro[0].name, 'Champions League');
      assert.ok(euro.length >= 6);
      assert.deepEqual(euro.map(q => q.afterLeague), early.europe.slice(0, euro.length));
      assert.ok(!euro.some(e => e.afterLeague < 34 && domestic.some(d => d.afterLeague === e.afterLeague)));
      if (slot > early.europe[0]) {
        assert.equal(history.nextCupGame(calendar, slot, seen).id, 'club:0');
        seen.add('club:0');
      }
    }
    assert.equal(history.nextCupGame(calendar, slot, seen).id, 'domestic:0');
    if (slot) assert.equal(history.nextCupGame(calendar, 0, new Set(['german-supercup:0'])), null);
    const before = saves.serializeSoccerCareerSave(next, 1);
    const again = reload(next).seasons.at(-1);
    assert.deepEqual(history.readPokalPlayer(again), row.pokalPlayer);
    assert.deepEqual(history.readPokalBracket(again), history.readPokalBracket(row));
    assert.equal(before, saves.serializeSoccerCareerSave(next, 1));
    for (const damage of [
      p => { delete p.opening; },
      p => { p.opening.date = '2025-08-01'; },
      p => { p.opening.afterLeague = 1 - slot; },
      p => { p.opening.opponent = 'Wrong club'; },
      p => { p.opening.movedForSupercup = !moved; },
      p => { delete p.calls[0].openingDate; },
    ]) {
      const broken = structuredClone(row);
      damage(broken.cupRun.pokal);
      assert.equal(history.readCupRun(broken), null);
      assert.equal(history.readPokalBracket(broken), null);
      stats.damaged++;
    }
    stats.seasons++;
    stats.late += Number(slot > 0);
    stats.shifted += Number(moved);
    stats.ties += domestic.length;
    console.log('Opening', row.club, opponent, date, slot, entry.role, moved ? 'moved' : 'as drawn');
    return next;
  }
  for (const [year, club, date, opponent, width] of [
    [2024, 'Stuttgart', '2024-08-27', 'Preußen Münster', 320],
    [2024, 'Leverkusen', '2024-08-28', 'Carl Zeiss Jena', 1366],
    [2025, 'Stuttgart', '2025-08-26', 'Braunschweig', 390],
    [2025, 'Bayern Munich', '2025-08-27', 'Wehen Wiesbaden', 320],
    [2024, 'Bayern Munich', '2024-08-16', 'Ulm', 320],
    [2025, 'Dortmund', '2025-08-18', 'Rot-Weiss Essen', 0],
  ]) {
    const legacy = start(year, club, 0, 0, false);
    assert.equal(current(legacy).opponent, opponent);
    assert.equal(current(legacy).opening, undefined);
    assert.equal(legacy.pendingPlayedLeague.ledger.rounds.length, 0);
    check(start(year, club), date, opponent, { browserWidth: width });
  }
  check(start(2025, 'Stuttgart', 0, 1), '2025-08-26', 'Braunschweig', { role: 'starter' });
  check(start(2025, 'Stuttgart', 0, 2), '2025-08-26', 'Braunschweig', { role: 'suspended' });
  check(start(2025, 'Bayern Munich', 7), '2025-08-27', 'Wehen Wiesbaden', { role: 'injured' });
  check(start(2024, 'Bayern Munich', 0, 1), '2024-08-16', 'Ulm', { role: 'suspended' });
  for (const [club, offset, fixtures] of [
    ['Dortmund', 11, [['2024-08-28', '1. FC Phönix Lübeck', true], ['2025-08-18', 'Rot-Weiss Essen', false]]],
    ['Leverkusen', 0, [['2024-08-28', 'Carl Zeiss Jena', false], ['2025-08-27', 'SG Sonnenhof Großaspach', true]]],
  ]) {
    const first = start(2023, club, offset);
    assert.equal(current(first).opening, undefined);
    let { next } = settle(first);
    const archived = [];
    for (const [date, opponent, moved] of fixtures) {
      const year = Number(date.slice(0, 4));
      seed(1388345438 + year);
      const opened = reload(E.advanceProSeason(next, clubs, true, false, false, true));
      next = check(opened, date, opponent, { moved, simulate: true, browserWidth: moved && year === 2024 ? 320 : 0 });
      archived.push(next.seasons.at(-1));
    }
    seed(1388345438 + 2026);
    const modern = reload(E.advanceProSeason(next, clubs, true, false, false, true));
    assert.equal(modern.pendingPlayedLeague.pokal, undefined);
    const [closed, league] = play(modern);
    assert.equal(league.rounds.flatMap(r => r.matches).length, 306);
    seed(17844);
    const later = reload(advance(closed, { kind: 'finish' }));
    assert.equal(later.seasons.at(-1).year, 2026);
    for (const season of archived) {
      const row = later.seasons.find(s => s.year === season.year);
      assert.deepEqual(history.readCupRun(row), season.cupRun);
      assert.deepEqual(history.readPokalPlayer(row), season.pokalPlayer);
      stats.retained += row.cupRun.stages.length;
    }
  }
  assert.ok(stats.europe > 0);
  assert.equal(stats.shifted, 2);
  earlierSeasons({ history, start, check, current, advance, reload, settle, clubs, seed });
  stats.pairs += 64;
  assert.equal(stats.shifted, 4);
  console.log('Opening date audit', JSON.stringify(stats));
  browser.push(...checkLeaguePhase({ history, kickoff, current, reload, advance, untilCup, call, settle, seed, clubs }));
  return browser;
}
