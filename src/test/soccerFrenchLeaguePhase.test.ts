import { describe, expect, it } from 'vitest';
import seasons03 from '@/data/frenchCareerCalendar2003.json';
import seasons04 from '@/data/frenchCareerCalendar2004.json';
import windows03 from '../../scripts/data/frenchEuropeanWindows2003.json';
import seasons05 from '@/data/frenchCareerCalendar2005.json';
import seasons06 from '@/data/frenchCareerCalendar2006.json';
import seasons07 from '@/data/frenchCareerCalendar2007.json';
import seasons08 from '@/data/frenchCareerCalendar2008.json';
import groups05 from '../../scripts/data/germanGroupWindows2005.json';
import ties05 from '../../scripts/data/germanKnockoutWindows2005.json';
import groups06 from '../../scripts/data/germanGroupWindows2006.json';
import ties06 from '../../scripts/data/germanKnockoutWindows2006.json';
import groups07 from '../../scripts/data/germanGroupWindows2007.json';
import ties07 from '../../scripts/data/germanKnockoutWindows2007.json';
import seasons09 from '@/data/frenchCareerCalendar2009.json';
import seasons10 from '@/data/frenchCareerCalendar2010.json';
import seasons11 from '@/data/frenchCareerCalendar2011.json';
import windows08 from '../../scripts/data/germanEuropeanWindows2008.json';
import windows10 from '../../scripts/data/germanEuropeanWindows2010.json';
import seasons12 from '@/data/frenchCareerCalendar2012.json';
import seasons13 from '@/data/frenchCareerCalendar2013.json';
import seasons14 from '@/data/frenchCareerCalendar2014.json';
import windows12 from '../../scripts/data/germanEuropeanWindows2012.json';
import seasons15 from '@/data/frenchCareerCalendar2015.json';
import seasons16 from '@/data/frenchCareerCalendar2016.json';
import seasons17 from '@/data/frenchCareerCalendar2017.json';
import windows14 from '../../scripts/data/germanEuropeanWindows2014.json';
import windows16 from '../../scripts/data/germanEuropeanWindows2016.json';
import seasons18 from '@/data/frenchCareerCalendar2018.json';
import { frenchFixtures2019, frenchOrder } from '@/data/ligue1Seasons';
import seasons20 from '@/data/frenchCareerCalendar.json';
import seasons21 from '@/data/frenchCareerCalendar2021.json';
import seasons22 from '@/data/frenchCareerCalendar2022.json';
import seasons23 from '@/data/frenchCareerCalendar2023.json';
import early from '../../scripts/data/germanEuropeanWindows2018.json';
import later from '../../scripts/data/germanCalendars2022.json';
import seasons24 from '@/data/frenchCareerCalendar2024.json';
import seasons25 from '@/data/frenchCareerCalendar2025.json';
import europe from '../../scripts/data/germanLeaguePhaseDates.json';
import { playerClubPoints } from '@/lib/soccerEuropeanPoints';
import { frenchKnockoutOpponent } from '@/lib/soccerFrenchSuspension';
import { frenchCalendar } from '@/lib/soccerCareerFrenchCalendar';
import { runningAggregate, type CupStep } from '@/lib/soccerCareerCupPlayback';
import { emptyRow } from '@/lib/soccerCareerContinental';
import type { UCLResult } from '@/lib/soccerCareerEngine';
import { frenchKnockoutSlots, frenchPhaseSlots } from '@/lib/soccerFrenchLeaguePhase';
import { cupCalendar, nextCupGame, visibleCupGames } from '@/lib/soccerSeasonCalendar';
import type { SavedSeasonCompetition } from '@/lib/soccerSeasonCompetitions';

const replace = (dates: (string | undefined)[], at: number, day?: string) =>
  dates.map((date, index) => index === at ? day : date);
const schedule = (year: number, name: string, index: number) =>
  frenchCalendar(year, name)!.map(round => round.find(game => game.pair.includes(index))!.date);

describe('French Champions League group calendars before the league phase', () => {
  it.each([
    [2021, seasons21[2021], early[2021], 38, 100],
    [2022, seasons22[2022], later[2022], 38, 100],
    [2023, seasons23[2023], later[2023], 34, 92],
  ] as const)('uses all six windows in %i, including the winter World Cup break', (year, archive, field, length, corrections) => {
    let moved = 0;
    let collisions = 0;
    expect(archive.clubs).toHaveLength(length / 2 + 1);
    for (const [index, club] of archive.clubs.entries()) {
      const dates = schedule(year, club, index);
      const slots = frenchPhaseSlots(year, dates)!;
      expect(slots).toHaveLength(6);
      const matches = slots.map((frenchPhase, i) => ({
        round: 'Group stage, game ' + (i + 1), opponent: 'Club ' + (i % 3), home: i % 2 === 0,
        goalsFor: i % 2, goalsAgainst: 0, frenchPhase,
      }));
      const competition: SavedSeasonCompetition = { id: 'club', name: 'Champions League', matches, result: 'Group Stage' };
      const replay = cupCalendar([competition], length);
      const seen = new Set<string>();
      for (const [i, round] of field.windows.slice(0, 6).entries()) {
        const free = round.dates.filter(day => !dates.includes(day));
        expect(free.length).toBeGreaterThan(0);
        if (free.length !== round.dates.length) collisions++;
        const counts = new Set(free.map(day => dates.filter(d => d && d < day).length));
        expect(counts.size).toBe(1);
        const [count] = counts;
        const slot = slots[i];
        expect(slot).toMatchObject({ start: free[0], end: free.at(-1), afterLeague: count });
        expect(replay[i].dateLabel).toBe(slot.label);
        expect(replay[i].previous).toBe(i ? 'club:' + (i - 1) : null);
        expect(nextCupGame(replay, count - 1, seen)).toBeNull();
        expect(nextCupGame(replay, count, seen)).toBe(replay[i]);
        expect(visibleCupGames(replay, seen).at(-1)).toBe(replay[i]);
        seen.add(replay[i].id);
        if (count !== 3 + Math.round(i * (Math.round(0.56 * length) - 3) / 5)) moved++;
      }
      if (year === 2022) {
        expect(slots[5].label).toBe('1 to 2 Nov 2022');
        expect(slots[5].afterLeague).toBe(13);
      }
      expect(frenchPhaseSlots(year, dates.slice(1))).toBeUndefined();
      expect(frenchPhaseSlots(year, replace(dates, 0, undefined))).toBeUndefined();
    }
    expect(moved).toBe(corrections);
    expect(collisions).toBe(year === 2021 ? 0 : 2);
  });
});

describe('Ligue 1 and the eight Champions League windows', () => {
  it.each([
    [2024, seasons24[2024], [4, 6, 8, 10, 12, 14, 18, 19]],
    [2025, seasons25[2025], [4, 6, 8, 11, 13, 15, 18, 19]],
  ] as const)('matches every club and UEFA date in %i without using German matchday numbers', (year, archive, expected) => {
    const windows = europe[year].europe.slice(0, 8);
    expect(archive.clubs).toHaveLength(18);
    expect(windows).toHaveLength(8);
    for (const [index, club] of archive.clubs.entries()) {
      const dates = schedule(year, club, index);
      const before = [...dates];
      const slots = frenchPhaseSlots(year, dates)!;
      expect(slots.map(s => s.afterLeague)).toEqual(expected);
      for (const [i, round] of windows.entries()) {
        for (const day of round.dates) {
          expect(dates).not.toContain(day);
          expect(slots[i].afterLeague).toBe(dates.filter(d => d && d < day).length);
        }
      }
      expect(slots[0].label).toBe(year === 2024 ? '17 to 19 Sep 2024' : '16 to 18 Sep 2025');
      expect(slots[1].label).toBe(year === 2024 ? '1 to 2 Oct 2024' : '30 Sep to 1 Oct 2025');
      expect(slots[7].label).toBe(year === 2024 ? '29 Jan 2025' : '28 Jan 2026');
      expect(dates).toEqual(before);
      const matches = slots.map((frenchPhase, i) => ({
        round: 'League phase, game ' + (i + 1), opponent: 'Opponent ' + i, home: i % 2 === 0,
        goalsFor: i % 3, goalsAgainst: 1, frenchPhase,
      }));
      const record: SavedSeasonCompetition = { id: 'club', name: 'Champions League', matches, result: 'League phase' };
      const replay = cupCalendar([record], 34);
      expect(replay.map(m => m.afterLeague)).toEqual(expected);
      const seen = new Set<string>();
      for (const [i, slot] of replay.entries()) {
        expect(slot.dateLabel).toBe(slots[i].label);
        expect(slot.previous).toBe(i ? 'club:' + (i - 1) : null);
        expect(visibleCupGames(replay, seen).at(-1)).toBe(slot);
        expect(nextCupGame(replay, expected[i] - 1, seen)).toBeNull();
        expect(nextCupGame(replay, expected[i], seen)).toBe(slot);
        seen.add(slot.id);
      }
      expect(nextCupGame(replay, 34, seen)).toBeNull();
    }
  });

  it('counts the actual games before the window if a fixture moves', () => {
    const dates = schedule(2025, 'Nice', seasons25[2025].clubs.indexOf('Nice'));
    const moved = replace(dates, 3, '2025-09-19');
    const slots = frenchPhaseSlots(2025, moved)!;
    expect(slots[0].afterLeague).toBe(3);
    expect(slots[1].afterLeague).toBe(6);
  });

  it('avoids guessing when dates are missing, unordered, outside the season or inside a window', () => {
    const dates = schedule(2024, 'Lille', seasons24[2024].clubs.indexOf('Lille'));
    expect(frenchPhaseSlots(2023, dates)).toBeUndefined();
    expect(frenchPhaseSlots(2024, dates.slice(1))).toBeUndefined();
    expect(frenchPhaseSlots(2024, replace(dates, 1, dates[0]))).toBeUndefined();
    expect(frenchPhaseSlots(2024, replace(dates, 1, '2024-08-01'))).toBeUndefined();
    expect(frenchPhaseSlots(2024, replace(dates, 0, undefined))).toBeUndefined();
    expect(frenchPhaseSlots(2024, replace(dates, 0, '2024-06-30'))).toBeUndefined();
    for (const day of europe[2024].europe[0].dates) {
      expect(frenchPhaseSlots(2024, replace(dates, 3, day))).toBeUndefined();
    }
  });
});

function knockoutRun(year: number, playoff = true): UCLResult {
  const matches: UCLResult['matches'] = [];
  for (const round of (playoff ? ['PO', 'R16', 'QF', 'SF'] : ['R16', 'QF', 'SF'])) {
    const tie = { round, opponent: 'Opponent ' + round, playerGoals: 0, goalsFor: 1 };
    matches.push({ ...tie, leg: 1, home: true, won: false, goalsAgainst: 1 },
      { ...tie, leg: 2, home: false, won: true, goalsAgainst: 0, aggFor: 2, aggAgainst: 1, decidedBy: 'aggregate' });
  }
  matches.push({ round: 'Final', opponent: 'Finalist', leg: 1, home: false, goalsFor: 2, goalsAgainst: 0,
    playerGoals: 0, won: true, aggFor: 2, aggAgainst: 0, decidedBy: 'aggregate' });
  return {
    club: 'Home', seasonYear: year, competition: 'Champions League', qualified: true, result: 'Winner', matches,
    isTopScorer: false, playerGoals: 0,
    firstStage: { kind: 'leaguePhase', playoff, through: !playoff, stages: [
      { label: 'League phase', position: playoff ? 9 : 8, of: 36, myRow: emptyRow('Home'), footnote: '', games: [] },
    ] },
  };
}

function groupRun(year: number, suspension?: string) {
  const run = knockoutRun(year, false);
  run.cup = 'ucl';
  const games = Array.from({ length: 6 }, (_, i) => ({
    matchday: i + 1, opponent: 'Group ' + (i % 3), home: i % 2 === 0, goalsFor: 1, goalsAgainst: 0, playerGoals: 0,
  }));
  run.firstStage = { kind: 'groups', through: true, stages: [
    { label: 'Group stage', position: 1, of: 4, myRow: emptyRow('Home'), footnote: '', games },
  ] };
  if (suspension) {
    run.frenchSuspension = 1;
    run.matches[0] = { ...run.matches[0], opponent: suspension, goalsFor: 0, returnCancelled: true };
    run.matches.splice(1, 1);
  }
  return run;
}

describe('Earlier French clubs in Europe', () => {
  const oldWindows = (groups: { round: string; days: string[] }[], ties: { round: string; dates: string[] }[]) =>
    [...groups.filter(g => g.round.startsWith('Group ')).map(g => ({ dates: g.days })),
      ...ties.filter(t => !t.round.startsWith('Pokal ') && t.round !== 'Later second leg')];

  it.each([
    [2003, seasons03[2003].clubs, windows03[2003].windows, 100, 0, '26 May 2004', 38],
    [2004, seasons04[2004].clubs, windows03[2004].windows, 100, 0, '25 May 2005', 37],
    [2005, seasons05[2005].clubs, oldWindows(groups05, ties05), 118, 2, '17 May 2006', 38],
    [2006, seasons06[2006].clubs, oldWindows(groups06, ties06), 100, 0, '23 May 2007', 37],
    [2007, seasons07[2007].clubs, oldWindows(groups07, ties07), 116, 6, '21 May 2008', 38],
    [2008, seasons08[2008].clubs, windows08[2008], 100, 4, '27 May 2009', 37],
  ] as const)('checks all 13 windows and the final against every %i club calendar', (year, teams, archive, corrected, clashes, final, last) => {
    expect(archive).toHaveLength(13);
    let moved = 0, blocked = 0;
    const run = groupRun(year);
    for (const [index, club] of teams.entries()) {
      const dates = schedule(year, club, index);
      const group = frenchPhaseSlots(year, dates)!;
      const ties = frenchKnockoutSlots(year, dates, run)!;
      const matches = [...group.map((frenchPhase, i) => ({ ...run.firstStage!.stages[0].games[i], round: 'Group stage, game ' + (i + 1), frenchPhase })),
        ...ties.map((frenchKnockout, i) => ({ ...run.matches[i], frenchKnockout }))];
      const games = cupCalendar([{ id: 'club', result: 'Winner', name: 'Champions League', matches }], 38);
      expect(games).toHaveLength(13);
      const seen = new Set<string>();
      for (const [i, window] of archive.entries()) {
        const free = window.dates.filter(day => !dates.includes(day));
        const positions = free.map(day => dates.filter(d => d && d < day).length);
        expect(new Set(positions).size).toBe(1);
        const after = positions[0];
        const slot = [...group, ...ties][i];
        expect(slot).toMatchObject({ start: free[0], end: free.at(-1), afterLeague: after });
        expect(games[i].dateLabel).toBe(slot.label);
        expect(games[i].previous).toBe(i ? 'club:' + (i - 1) : null);
        expect(nextCupGame(games, after - 1, seen)).toBeNull();
        expect(nextCupGame(games, after, seen)).toBe(games[i]);
        seen.add(games[i].id);
        blocked += window.dates.length - free.length;
        if (i < 6 && 3 + Math.round(i * 18 / 5) !== after) moved++;
      }
      expect(ties.at(-1)).toMatchObject({ label: final, afterLeague: last });
    }
    expect([moved, blocked]).toEqual([corrected, clashes]);
  });

  it.each([
    [2004, seasons04[2004].clubs, [windows03[2004].later], '2005-03-09', 20],
    [2005, seasons05[2005].clubs, ties05, '2006-03-08', 20],
    [2007, seasons07[2007].clubs, ties07, '2008-03-05', 18],
  ] as const)(
    'only holds the possible Inter home return in %i, respecting the French schedule', (year, clubs, windows, end, expectedHeld) => {
      const run = groupRun(year);
      const later = windows.find(w => w.round === 'Later second leg')!.dates[0];
      const pair = run.matches.slice(0, 2);
      for (const leg of pair) leg.opponent = 'Inter Milan';
      let held = 0;
      for (const [i, club] of clubs.entries()) {
        const dates = schedule(year, club, i);
        const target = frenchKnockoutSlots(year, dates, run)![1];
        if (dates.includes(later)) expect(target.start).toBe('2008-03-04');
        else {
          held++;
          expect(target).toEqual({ afterLeague: dates.filter(day => day && day < later).length });
        }
        for (const leg of pair) leg.home = !leg.home;
        expect(frenchKnockoutSlots(year, dates, run)![1].end).toBe(end);
        for (const leg of pair) leg.home = !leg.home;
      }
      expect(held).toBe(expectedHeld);
    });

  it.each([
    [2009, seasons09[2009].clubs, 100, 10, '22 May 2010'],
    [2010, seasons10[2010].clubs, 100, 6, '28 May 2011'],
    [2011, seasons11[2011].clubs, 100, 12, '19 May 2012'],
    [2012, seasons12[2012].clubs, 100, 6, '25 May 2013'],
    [2013, seasons13[2013].clubs, 100, 6, '24 May 2014'],
    [2014, seasons14[2014].clubs, 100, 2, '6 Jun 2015'],
    [2015, seasons15[2015].clubs, 102, 10, '28 May 2016'],
    [2016, seasons16[2016].clubs, 100, 4, '3 Jun 2017'],
    [2017, seasons17[2017].clubs, 100, 8, '26 May 2018'],
    [2018, seasons18[2018].clubs, 100, 20, '1 Jun 2019'],
    [2019, [...frenchOrder[2019]], 111, 0, '23 Aug 2020'],
    [2020, seasons20[2020].clubs, 118, 8, '29 May 2021'],
  ] as const)('uses the played calendar for all 20 clubs in %i', (year, clubs, corrections, clashes, final) => {
    const windows = year === 2009 ? windows08[year]
      : year === 2010 || year === 2011 ? windows10[year]
      : year === 2012 || year === 2013 ? windows12[year]
      : year === 2014 || year === 2015 ? windows14[year]
      : year === 2016 || year === 2017 ? windows16[year] : early[year].windows;
    const run = groupRun(year);
    if (year === 2019) {
      // One neutral quarter-final and semi-final instead of four legs.
      run.matches.splice(2, 4, ...(['QF', 'SF'] as const).map(round => ({
        ...run.matches[6], opponent: 'Opponent ' + round, round,
      })));
    }
    const raw = JSON.stringify(run);
    let moved = 0;
    let conflicts = 0;
    for (const [index, club] of clubs.entries()) {
      const dates = year === 2019 ? frenchFixtures2019.filter(([, , a, b]) => a === club || b === club).map(([day]) => day)
        : schedule(year, club, index);
      expect(dates).toHaveLength(year !== 2019 ? 38 : ['PSG', 'Strasbourg'].includes(club) ? 27 : 28);
      const group = frenchPhaseSlots(year, dates)!;
      expect(group).toHaveLength(6);
      const ties = frenchKnockoutSlots(year, dates, run)!;
      expect(ties).toHaveLength(year === 2019 ? 5 : 7);
      const cup: SavedSeasonCompetition = {
        id: 'club', name: 'Champions League', result: 'Winner', matches: [
          ...run.firstStage!.stages[0].games.map((g, i) => ({ ...g, round: 'Group stage, game ' + (i + 1), frenchPhase: group[i] })),
          ...run.matches.map((m, i) => ({ ...m, frenchKnockout: ties[i] })),
        ],
      };
      const seen = new Set<string>();
      const games = cupCalendar([cup], dates.length);
      expect(games.length).toBe(group.length + ties.length);
      for (const [i, slot] of [...group, ...ties].entries()) {
        const split = i === 6 || i === 7;
        const rounds = split ? windows.slice(2 * i - 6, 2 * i - 4) : [windows[i < 6 ? i : i + 2]];
        const days = rounds.flatMap(w => w.dates);
        const free = days.filter(day => !dates.includes(day));
        conflicts += days.length - free.length;
        const positions = free.map(day => dates.filter(d => d && d < day).length);
        const after = Math.max(...positions);
        expect(slot.afterLeague).toBe(after);
        if (split) {
          expect(slot.label).toBeUndefined();
          expect(games[i].dateLabel).toBeUndefined();
        } else {
          expect(new Set(positions).size).toBe(1);
          expect(slot.start).toBe(free[0]);
          expect(slot.end).toBe(free.at(-1));
          expect(games[i].dateLabel).toBe(slot.label);
          if (i < 6 && 3 + Math.round(i * (Math.round(0.56 * dates.length) - 3) / 5) !== after) moved++;
        }
        expect(games[i].previous).toBe(i ? 'club:' + (i - 1) : null);
        expect(nextCupGame(games, after - 1, seen)).toBeNull();
        expect(nextCupGame(games, after, seen)).toBe(games[i]);
        seen.add(games[i].id);
      }
      if (year === 2010 || year === 2011) {
        expect(dates[37]).toBe(year === 2010 ? '2011-05-29' : '2012-05-20');
        expect(ties.at(-1)).toMatchObject({ label: final, afterLeague: 37 });
      } else if (year === 2012) {
        expect(dates[37]).toBe('2013-05-26');
        expect(ties.at(-1)).toMatchObject({ label: final, afterLeague: 37 });
      } else expect(ties.at(-1)).toMatchObject({ label: final, afterLeague: dates.length });
      if (year === 2019) {
        expect(ties.slice(1).every(slot => slot.afterLeague === dates.length)).toBe(true);
        expect(ties[2].label).toBe('12 to 15 Aug 2020');
        expect(ties[3].label).toBe('18 to 19 Aug 2020');
        expect(frenchKnockoutSlots(year, dates, groupRun(year))).toBeUndefined();
      }
      if (year === 2020 && club === 'Lens') expect(group[3].label).toBe('24 Nov 2020');
      expect(frenchPhaseSlots(year, dates.slice(2))).toBeUndefined();
      expect(frenchKnockoutSlots(year, replace(dates, 0, undefined), run)).toBeUndefined();
      expect(JSON.stringify(run)).toBe(raw);
    }
    expect(clubs).toHaveLength(20);
    expect(moved).toBe(corrections);
    expect(conflicts).toBe(clashes);
  });

  it('checks the away goal tiebreaker through 2020/21 and rejects the same result a season later', () => {
    for (const year of [2020, 2021]) {
      const run = groupRun(year);
      const dates = schedule(year, 'PSG', (year === 2020 ? seasons20[2020] : seasons21[2021]).clubs.indexOf('PSG'));
      Object.assign(run.matches[1], { goalsFor: 2, goalsAgainst: 2, aggFor: 3, aggAgainst: 3, decidedBy: 'awayGoals' });
      expect(Boolean(frenchKnockoutSlots(year, dates, run))).toBe(year === 2020);
      run.matches[1].won = false;
      expect(frenchKnockoutSlots(year, dates, run)).toBeUndefined();
    }
  });
});

describe('French knockout reports after a six-game group', () => {
  it.each([
    [2021, seasons21[2021], early[2021], '28 May 2022'],
    [2022, seasons22[2022], later[2022], '10 Jun 2023'],
    [2023, seasons23[2023], later[2023], '1 Jun 2024'],
  ] as const)('places all five dated fixtures in %i without inventing a week for the last 16', (year, archive, field, final) => {
    const run = groupRun(year);
    const saved = JSON.stringify(run);
    for (const [index, club] of archive.clubs.entries()) {
      const dates = schedule(year, club, index);
      const slots = frenchKnockoutSlots(year, dates, run)!;
      expect(slots).toHaveLength(7);
      const matches = run.matches.map((match, i) => ({ ...match, frenchKnockout: slots[i] }));
      const cup: SavedSeasonCompetition = { id: 'club', name: 'Champions League', result: 'Winner', matches };
      const replay = cupCalendar([cup], dates.length);
      expect(replay).toHaveLength(7);
      const seen = new Set<string>();
      for (const [i, slot] of slots.entries()) {
        const windows = i < 2 ? field.windows.slice(6 + 2 * i, 8 + 2 * i) : [field.windows[8 + i]];
        const days = windows.flatMap(w => w.dates);
        const counts = new Set(days.map(day => dates.filter(d => d && d < day).length));
        expect(counts.size).toBe(i < 2 ? 2 : 1);
        expect(slot.afterLeague).toBe(Math.max(...counts));
        if (i < 2) {
          expect(Object.keys(slot)).toEqual(['afterLeague']);
          expect(replay[i].dateLabel).toBeUndefined();
        } else {
          expect(slot.start).toBe(days[0]);
          expect(slot.end).toBe(days.at(-1));
          expect(replay[i].dateLabel).toBe(slot.label);
        }
        expect(nextCupGame(replay, slot.afterLeague - 1, seen)).toBeNull();
        expect(nextCupGame(replay, slot.afterLeague, seen)).toBe(replay[i]);
        seen.add(replay[i].id);
      }
      expect(slots[6].label).toBe(final);
      expect(slots[6].afterLeague).toBe(dates.length);
      expect(JSON.stringify(run)).toBe(saved);
    }
  });

  it.each(['Zenit Saint Petersburg', 'Spartak Moscow'])('keeps the February result against %s and only awards points for games played', opponent => {
    const run = groupRun(2021, opponent);
    const dates = schedule(2021, 'Lille', seasons21[2021].clubs.indexOf('Lille'));
    const slots = frenchKnockoutSlots(2021, dates, run)!;
    expect(slots).toHaveLength(6);
    expect(slots[0].label).toBeUndefined();
    expect(slots[1].label).toBe('5 to 6 Apr 2022');
    expect(slots[5].label).toBe('28 May 2022');
    const points = playerClubPoints(run)!;
    expect(points.games).toBe(12);
    expect(points.stages[1]).toMatchObject({ stage: 'R16', games: 1, wins: 0, draws: 0, earned: 0 });
    expect(points.stages[2]).toMatchObject({ stage: 'QF', games: 2, bonus: 1 });
    for (const patch of [{ returnCancelled: undefined }, { opponent: 'Ajax' }, { aggFor: 0 }, { pensFor: 1 }, { won: true }]) {
      const altered = { ...run, matches: [{ ...run.matches[0], ...patch }, ...run.matches.slice(1)] };
      expect(playerClubPoints(altered)).toBeNull();
      expect(frenchKnockoutSlots(2021, dates, altered)).toBeUndefined();
    }
    expect(playerClubPoints({ ...run, frenchSuspension: undefined })).toBeNull();
    expect(playerClubPoints({ ...run, seasonYear: 2022 })).toBeNull();
    expect(playerClubPoints({ ...run, matches: run.matches.slice(0, 1) })).toBeNull();
    const russianQuarter = { ...run, matches: run.matches.map(m => m.round === 'QF' ? { ...m, opponent } : m) };
    expect(playerClubPoints(russianQuarter)).toBeNull();
    expect(frenchKnockoutSlots(2021, dates, russianQuarter)).toBeUndefined();
  });

  it('redraws only ineligible picks and spreads their share evenly across the remaining field', () => {
    const field = ['Ajax', 'Zenit Saint Petersburg', 'Benfica', 'Spartak Moscow', 'Milan'];
    for (const stage of ['QF', 'SF', 'Final']) {
      const counts = new Map<string, number>();
      for (let i = 0; i < 300; i++) {
        const roll = (i + 0.5) / 300;
        const original = field[Math.floor(roll * field.length)];
        const pick = frenchKnockoutOpponent(2021, stage, field, roll);
        expect(frenchKnockoutOpponent(2021, 'R16', field, roll)).toBe(original);
        expect(frenchKnockoutOpponent(2020, stage, field, roll)).toBe(original);
        if (['Ajax', 'Benfica', 'Milan'].includes(original)) expect(pick).toBe(original);
        counts.set(pick, (counts.get(pick) ?? 0) + 1);
      }
      expect(Object.fromEntries(counts)).toEqual({ Ajax: 100, Benfica: 100, Milan: 100 });
    }
  });
});

describe('French Champions League knockout dates', () => {
  it.each([[2024, seasons24[2024]], [2025, seasons25[2025]]] as const)(
    'places both routes and all nine windows on the actual league schedules in %i', (year, archive) => {
      const expected = europe[year].europe.slice(8);
      expect(expected).toHaveLength(9);
      for (const [i, club] of archive.clubs.entries()) {
        const dates = schedule(year, club, i);
        const run = knockoutRun(year);
        const original = JSON.stringify(run);
        const all = frenchKnockoutSlots(year, dates, run)!;
        expect(all).toHaveLength(9);
        expect(frenchKnockoutSlots(year, dates, knockoutRun(year, false))).toEqual(all.slice(2));
        for (const [j, { dates: days }] of expected.entries()) {
          expect(all[j].start).toBe(days[0]);
          expect(all[j].end).toBe(days.at(-1));
          for (const day of days) {
            expect(dates).not.toContain(day);
            expect(all[j].afterLeague).toBe(dates.filter(d => d && d < day).length);
          }
        }
        expect(all[8].label).toBe(year === 2024 ? '31 May 2025' : '30 May 2026');
        expect(all[8].afterLeague).toBe(34);
        expect(JSON.stringify(run)).toBe(original);
      }
    });

  it('updates the aggregate at 90 and 120 minutes, then freezes it during kicks', () => {
    const moments: CupStep[] = [
      { label: 'First leg', score: [1, 2] }, { label: '90 minutes', score: [1, 0] },
      { label: 'After extra time', score: [2, 1] }, { label: 'Penalty result', score: [5, 4], shootout: true },
    ];
    expect(moments.map((_, i) => runningAggregate(moments, { kickoff: 1, knockout: true }, i)))
      .toEqual([null, [2, 2], [3, 3], [3, 3]]);
  });

  it('keeps games in date order and behind the previous result when two legs share a league checkpoint', () => {
    const dates = schedule(2025, 'PSG', seasons25[2025].clubs.indexOf('PSG'));
    const run = knockoutRun(2025);
    const slots = frenchKnockoutSlots(2025, dates, run)!;
    expect(slots.map(slot => slot.afterLeague)).toEqual([22, 23, 25, 25, 27, 27, 30, 31, 34]);
    const club: SavedSeasonCompetition = { id: 'club', name: 'Champions League', result: 'Winner',
      matches: run.matches.map((game, i) => ({ ...game, frenchKnockout: slots[i] })) };
    const domestic: SavedSeasonCompetition = { id: 'domestic', name: 'Coupe de France', result: 'Winners',
      matches: ['2026-04-11', '2026-05-22'].map((frenchCupDay, i) => ({
        round: i ? 'Final' : 'Semi-final', opponent: 'Other', goalsFor: 1, goalsAgainst: 0,
        coppaAfterLeague: i ? 34 : 27, frenchCupDay,
      })) };
    const calendar = cupCalendar([club, domestic], 34);
    expect(calendar.filter(c => c.afterLeague === 27).map(g => g.id)).toEqual(['club:4', 'domestic:0', 'club:5']);
    expect(calendar.slice(-2).map(g => g.id)).toEqual(['domestic:1', 'club:8']);
    const seen = new Set<string>();
    for (const game of calendar) {
      expect(nextCupGame(calendar, game.afterLeague - 1, seen)).toBeNull();
      expect(nextCupGame(calendar, game.afterLeague, seen)).toBe(game);
      if (game.competition === 'club') expect(game.dateLabel).toBe(slots[game.matchIndex].label);
      seen.add(game.id);
    }
    expect(nextCupGame(calendar, 34, seen)).toBeNull();
  });

  it('rejects an ambiguous date, re-ordered legs, a wrong aggregate, a false winner and a 2025 away-goals decision', () => {
    const dates = schedule(2024, 'Lille', seasons24[2024].clubs.indexOf('Lille'));
    const run = knockoutRun(2024);
    const pos = dates.filter(day => day && day < '2025-03-04').length;
    expect(frenchKnockoutSlots(2024, replace(dates, pos - 1, '2025-03-04'), run)).toBeUndefined();
    expect(frenchKnockoutSlots(2024, dates.slice(1), run)).toBeUndefined();
    expect(frenchKnockoutSlots(2024, dates, { ...run, result: 'Final' })).toBeUndefined();
    expect(frenchKnockoutSlots(2024, dates, { ...run, seasonYear: 2025 })).toBeUndefined();
    expect(frenchKnockoutSlots(2024, dates, { ...run, matches: run.matches.slice(2) })).toBeUndefined();
    for (const bad of [{ home: true }, { opponent: 'Different' }, { leg: 1 }, { aggFor: 3 },
      { round: 'QF' }, { decidedBy: 'awayGoals' as const }, { won: false }]) {
      const games = [...run.matches];
      games[1] = { ...games[1], ...bad };
      expect(frenchKnockoutSlots(2024, dates, { ...run, matches: games })).toBeUndefined();
    }
  });
});
