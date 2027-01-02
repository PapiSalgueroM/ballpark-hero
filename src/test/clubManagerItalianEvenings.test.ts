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

const open = (club = 'Inter Milan') => startCareer(club, 'era2010', undefined, undefined, undefined, undefined, { ...CAREER_RULES, italianFinalDates: undefined });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

const evenings = [
  ['2010-12-14', [7]],
  ['2011-01-12', [3, 6]],
  ['2011-01-13', [0]],
  ['2011-01-18', [2]],
  ['2011-01-19', [1, 4]],
  ['2011-01-20', [5]],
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

describe.each(['Parma', 'Inter Milan', 'AC Milan', 'Cesena'])('%s', club => {
  const resume = italianCheckpoint(() => before(turnOnNoSack(open(club))!, '2010-12-14'));

  it('publishes six evenings exactly once', () => {
    let s = resume();
    expect(s.calendar).toHaveLength(64);
    expect(tickingWeeksIn(s.calendar)).toBe(56);
    const played = new Set<number>();
    for (const [night, [day, slots]] of evenings.entries()) {
      const key = Number(day.replace(/-/g, ''));
      s = before(s, day);
      const entry = s.calendar[s.week];
      const grid = seasonDays(s).entryDays.get(key)!;
      expect(grid.isToday).toBe(true);
      expect(grid.cupGames?.every(row => row.includes(' vs ')) ?? true).toBe(true);
      const prior = JSON.stringify(s);
      const next = simToWeek(s, s.week + 1).state;
      expect(JSON.stringify(s)).toBe(prior);
      if (entry.coppaDate) {
        expect(grid.kind).toBe('cupResults');
        expect(next.books).toEqual(s.books);
        expect(next.windowWeeksLeft).toBe(s.windowWeeksLeft);
        expect(next.table).toEqual(s.table);
        expect(next.squad.map(p => p.fitness)).toEqual(s.squad.map(p => p.fitness));
      }
      s = reload(next)!;
      expect(s.week).toBe(grid.weekIdx! + 1);
      for (const slot of slots) played.add(slot);
      const ties = s.cupBracket!.filter(t => t.round === 'R16');
      expect(ties.filter(t => t.winner).map(t => t.slot)).toEqual([...played].sort((a, b) => a - b));
      expect(s.cupBracket!.filter(t => t.round === 'QF')).toHaveLength(played.size === 8 ? 4 : 0);
      expect(s.domesticCupScorers?.nights).toBe(night + 1);
      const race = domesticCupScorerRace(s);
      expect(race.status).toBe('racing');
      const total = ties.reduce((n, t) => n + (t.homeGoals ?? 0) + (t.awayGoals ?? 0), 0);
      expect(race.rows.reduce((n, p) => n + p.goals, race.ownGoals + race.unresolved)).toBe(total);
      const after = seasonDays(s).entryDays.get(key)!;
      expect(after.past).toBe(true);
      expect(after.cupGames?.every(row => /\d+-\d+/.test(row)) ?? true).toBe(true);
      const win = ties.find(t => t.winner === club);
      if (win) {
        expect(s.cupRound).toBe('QF');
        expect(s.cupDraw.QF).toBe(ties[win.slot ^ 1].winner ?? undefined);
      }
    }
    expect(before(s, '2011-01-31').windowWeeksLeft).toBe(1);
  });

  if (club === 'Inter Milan') {
    it('rejects future scores, lost dates, duplicate credits and a forged opponent', () => {
      const s = step(before(resume(), '2010-12-14'));
      expect(reload(s)).toBeTruthy();
      const bad = () => JSON.parse(JSON.stringify(s)) as CareerState;
      const future = bad();
      const t = future.cupBracket![0];
      Object.assign(t, { winner: t.home, homeGoals: 1, awayGoals: 0 });
      future.domesticCupScorers!.unresolved++;
      expect(reload(future)).toBeNull();
      const broken = bad();
      broken.calendar.find(e => e.coppaDate === 1214)!.coppaDate = 112;
      expect(reload(broken)).toBeNull();
      const extra = bad();
      extra.domesticCupScorers!.ownGoals++;
      expect(reload(extra)).toBeNull();
      const draw = bad();
      draw.cupDraw.QF = 'Juventus';
      expect(reload(draw)).toBeNull();
      expect(reload({ ...s, italianDates: { ...s.italianDates!, split: undefined } })).toBeNull();
    });
  }
});
