import { describe, expect, it } from 'vitest';
import {
  buildCalendar, CUP_LABELS, lisbonCalendar, secondLegContext, type CareerState, type CupTie,
} from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { tickingWeeksIn } from '@/lib/worldNights';
import {
  coppaAwayGoals, coppaCalendar, coppaLegExtraTime, laterCoppaLegs, twoCoppaLegs, validCoppaClock, validCupResult,
} from '@/lib/clubManagerItalianCup';

function start(year: number, slot = 0) {
  const calendar = buildCalendar(20, true, true);
  const s = {
    season: year - 2009, eraId: 'era2010', startYear: 2010, clubName: 'AC Milan',
    historicalItalianPyramid: 1, italianLeagueSizes: 1, italianCupSeasons: 1, italianCupReturns: 1,
    europeanSeasonRules: true, europeanKnockoutRules: 1,
    calendar: year === 2019 ? lisbonCalendar(calendar) : calendar,
    leagueOverrides: { seriea2010: ['AC Milan'], serieb2010: ['Varese'] },
    cupBracket: [{ round: 'SF', home: 'AC Milan', away: 'Varese', slot, mine: true, legs: 2,
      leg1: { homeGoals: 1, awayGoals: 1 }, homeGoals: null, awayGoals: null, winner: null }],
  } as unknown as CareerState;
  return s;
}

describe('Coppa Italia return legs in a linked career', () => {
  it.each(Array.from({ length: 15 }, (_, i) => 2011 + i))('applies the clock and aggregate rules in %i', year => {
    const s = start(year);
    const original = structuredClone(s.calendar);
    const calendar = coppaCalendar(s);
    expect(s.calendar).toEqual(original);
    expect(calendar.filter(e => e.type === 'cup').map(e => [e.cupRound, e.cupLeg])).toEqual([
      ['R16', undefined], ['QF', undefined], ['SF', 1], ['SF', 2], ['F', undefined],
    ]);
    expect(calendar.filter(e => e.type !== 'cup')).toEqual(original.filter(e => e.type !== 'cup'));
    expect(tickingWeeksIn(calendar)).toBe(tickingWeeksIn(original));
    expect(laterCoppaLegs(s)).toBe(true);
    expect(coppaAwayGoals(s)).toBe(year < 2022);
    expect(coppaLegExtraTime(s)).toBe(year !== 2019);
    const week = calendar.findIndex(e => e.cupLeg === 2);
    const context = secondLegContext({ ...s, calendar }, week, 2, 1);
    expect(context).toMatchObject({ aggMine: 3, aggTheirs: 2, leg1Home: true, awayGoalsRule: year < 2022 });
    const reverse = secondLegContext({ ...s, calendar, clubName: 'Varese' }, week, 1, 2);
    expect(reverse).toMatchObject({ aggMine: 2, aggTheirs: 3, leg1Home: false, awayGoalsRule: year < 2022 });
  });

  it.each([0, 1])('keeps the February and June ties in slot %i clear of the suspension', slot => {
    const s = start(2019, slot);
    s.calendar = coppaCalendar(s);
    const dates = entryDatesOf(s).map(isoDate);
    expect(dates.every((d, i) => !i || d > dates[i - 1])).toBe(true);
    expect(dates.filter((_, i) => s.calendar[i].cupRound === 'SF')).toEqual(slot === 0
      ? ['2020-02-12', '2020-06-13'] : ['2020-02-13', '2020-06-12']);
    expect(dates.some(d => d > '2020-03-09' && d < '2020-06-12')).toBe(false);
    expect(dates[s.calendar.findIndex(e => e.cupRound === 'F')]).toBe('2020-06-17');
    expect(dates[s.calendar.findIndex(e => e.type === 'league' && e.round === 26)]).toBe('2020-06-20');
    expect(dates.slice(-3)).toEqual(['2020-08-12', '2020-08-18', '2020-08-23']);
  });

  it('counts away goals through 2021/22, including the 2019/20 restart', () => {
    const first = start(2021).cupBracket![0];
    const tie: CupTie = { ...first, leg2: { homeGoals: 0, awayGoals: 0 }, homeGoals: 1, awayGoals: 1,
      byAwayGoals: true, winner: first.away };
    expect(validCupResult(tie, true, true)).toBe(true);
    expect(validCupResult(tie, true, true, false, true)).toBe(true);
    expect(validCupResult(tie, true, false)).toBe(false);
    const penalties: CupTie = { ...tie, byAwayGoals: undefined, pens: true, aet: true };
    expect(validCupResult(penalties, true, false)).toBe(true);
    expect(validCupResult(penalties, true, true)).toBe(false);
  });

  it('does not require or allow an extra period before a June 2020 shootout', () => {
    const first = start(2019).cupBracket![0];
    const tie: CupTie = { ...first, leg2: { homeGoals: 1, awayGoals: 1 }, homeGoals: 2, awayGoals: 2,
      pens: true, winner: first.home };
    expect(validCupResult(tie, true, true, false, true)).toBe(true);
    expect(validCupResult(tie, true, true)).toBe(false);
    expect(validCupResult({ ...tie, aet: true }, true, true, false, true)).toBe(false);
    expect(validCupResult({ ...tie, aet: true }, true, true)).toBe(true);
  });

  it('leaves an earlier draw and other competitions alone', () => {
    const example = start(2019);
    const old = { ...example, italianCupReturns: undefined };
    for (const s of [old, start(2026), { ...example, clubName: 'Chelsea' }]) {
      expect(twoCoppaLegs(s, 'SF')).toBe(false);
      expect(coppaCalendar(s)).toEqual(s.calendar);
    }
    expect(twoCoppaLegs(example, 'SF', 'england')).toBe(false);
    expect(validCoppaClock({ ...example, italianCupSeasons: undefined }, CUP_LABELS)).toBe(false);
    expect(validCoppaClock({ ...example, calendar: coppaCalendar(example) }, CUP_LABELS)).toBe(false);
  });
});
