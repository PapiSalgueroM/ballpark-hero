import { describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  loadCareer,
  startCareer, trimCareer, playNextEntry, domesticCupScorerRace, type CareerState,
} from '@/lib/clubManager';
import { tickingWeeksIn } from '@/lib/worldNights';
import { isoDate } from '@/lib/calDate';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { entryDatesOf, seasonDays, simToWeek } from '@/lib/clubManagerCalendar';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();

const open = (club: string, current = true) => turnOnNoSack(startCareer(club, 'era2010', undefined, undefined,
  // Keep the original 68-entry knockout replay. The dated league checks
  // exercise the shared Inter vs Cesena and Coppa evening separately.
  undefined, undefined, current ? { ...CAREER_RULES, italianFixtureDates: undefined }
    : { ...CAREER_RULES, italianFinalDates: undefined }))!;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const stages = [
  ['2011-01-25', [3], [], []],
  ['2011-01-26', [1, 2, 3], [], []],
  ['2011-01-27', [0, 1, 2, 3], [], []],
  ['2011-04-19', [0, 1, 2, 3], [0], []],
  ['2011-04-20', [0, 1, 2, 3], [0, 1], []],
  ['2011-05-10', [0, 1, 2, 3], [0, 1], [1]],
  ['2011-05-11', [0, 1, 2, 3], [0, 1], [0, 1]],
] as const;
const step = (s: CareerState) => playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 }).state;
function before(s: CareerState, date: string) {
  const target = entryDatesOf(s).map(isoDate).indexOf(date);
  expect(target).toBeGreaterThanOrEqual(s.week);
  while (s.week < target) {
    const next = step(s);
    expect(next.week).toBe(s.week + 1);
    s = next;
  }
  return s;
}

describe.each(['Cesena', 'Parma', 'AC Milan'])('%s', club => {
  const resume = italianCheckpoint(() => before(open(club), '2011-01-25'));

  it('keeps the quarterfinals and both legs on their dates', () => {
    let s = resume();
    expect(s.calendar).toHaveLength(68);
    expect(tickingWeeksIn(s.calendar)).toBe(56);
    const slots = (round: string, leg?: 1 | 2) => s.cupBracket!
      .filter(t => t.round === round && (leg === 1 ? t.leg1 : leg === 2 ? t.leg2 : t.winner)).map(t => t.slot);
    for (const [i, [date, quarters, first, second]] of stages.entries()) {
      s = before(s, date);
      const key = Number(date.replace(/-/g, ''));
      const day = seasonDays(s).entryDays.get(key)!;
      expect(day.isToday).toBe(true);
      if (club === 'Cesena') {
        expect(day.kind).toBe('cupResults');
        expect(day.cupGames).toHaveLength(date === '2011-01-26' ? 2 : 1);
        expect(day.cupGames!.every(line => line.includes(' vs '))).toBe(true);
      }
      const week = s.week;
      const next = simToWeek(s, week + 1).state;
      if (s.calendar[week].coppaDate) {
        expect(next.books).toEqual(s.books);
        expect(next.windowWeeksLeft).toBe(s.windowWeeksLeft);
        expect(next.table).toEqual(s.table);
      }
      s = reload(next)!;
      expect(s.week).toBe(week + 1);
      expect(slots('QF')).toEqual(quarters);
      expect(slots('SF', 1)).toEqual(first);
      expect(slots('SF', 2)).toEqual(second);
      expect(s.cupBracket!.filter(t => t.round === 'SF')).toHaveLength(quarters.length === 4 ? 2 : 0);
      expect(s.cupBracket!.filter(t => t.round === 'F')).toHaveLength(second.length === 2 ? 1 : 0);
      expect(s.domesticCupScorers!.nights).toBe(7 + i);
      expect(domesticCupScorerRace(s).status).toBe('racing');
      if (club === 'Cesena') {
        const grid = seasonDays(s).entryDays;
        expect(grid.get(key)!.cupGames!.every(line => /\d+-\d+/.test(line))).toBe(true);
        for (const t of s.cupBracket!.filter(t => t.round === 'SF' && t.leg1)) {
          const one = grid.get(t.slot ? 20110420 : 20110419)!;
          expect(one.cupGames).toEqual([t.home + ' ' + t.leg1!.homeGoals + '-' + t.leg1!.awayGoals + ' ' + t.away]);
          const back = grid.get(t.slot ? 20110510 : 20110511)!;
          if (!t.leg2) expect(back.cupGames).toEqual([t.away + ' vs ' + t.home]);
          else {
            const score = t.away + ' ' + t.leg2.awayGoals + '-' + t.leg2.homeGoals + ' ' + t.home;
            expect(back.cupGames![0]).toContain(score + ' · ' + t.awayGoals + '-' + t.homeGoals + ' on aggregate · ' + t.winner + ' through');
          }
        }
      }
    }
    while (s.week < s.calendar.length) s = step(s);
    expect(reload(s)!.domesticCupScorers!.nights).toBe(14);
    expect(s.books!.season.weeks).toBe(56);
  });

  if (club === 'Cesena') {
    it('rejects a first leg on the wrong date even with valid goals and scorer credits', () => {
      const s = step(before(resume(), '2011-04-19'));
      expect(reload(s)).toBeTruthy();
      const [a, b] = s.cupBracket!.filter(t => t.round === 'SF');
      Object.assign(b, { leg1: a.leg1, legs: 2 });
      delete a.leg1;
      delete a.legs;
      expect(reload(s)).toBeNull();
    });
  }
});

it('keeps the original six-night opening draw and rejects an extra or missing knockout date', () => {
  const old = open('Parma', false);
  const current = open('Parma');
  expect(reload(old)!.calendar).toHaveLength(64);
  expect(reload(current)!.calendar).toHaveLength(68);
  expect(reload({ ...old, calendar: current.calendar })).toBeNull();
  expect(reload({ ...current, calendar: old.calendar })).toBeNull();
  current.calendar.find(e => e.coppaDate === 126)!.coppaDate = 127;
  expect(reload(current)).toBeNull();
});
