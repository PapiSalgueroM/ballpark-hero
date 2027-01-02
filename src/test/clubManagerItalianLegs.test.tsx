import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CupBracketCard } from '@/components/club-manager/CupBracketCard';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  engineRegistrations, ensureAllEraRosters, fixtureFor, loadCareer, playNextEntry, restoreEngineRegistrations,
  startCareer, trimCareer, type CareerState, type CupTie,
} from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { cupLoss } from '@/lib/clubManagerCupReply';
import { validCupResult } from '@/lib/clubManagerItalianCup';
import { cupCreditsFit } from '@/lib/clubManagerLinkedCups';
import { tickingWeeksIn } from '@/lib/worldNights';
import { keyedRng } from '@/lib/keyedRng';

const initial = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('Coppa return dates'));
});
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(initial);
  vi.restoreAllMocks();
});

const start = (year: number, club = 'Roma', original = false) =>
  startCareer(club, 'era' + year, undefined, undefined, undefined, undefined,
    original ? { ...CAREER_RULES, italianCupLegs: undefined } : { ...CAREER_RULES, italianFinalDates: undefined });
const load = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

it.each([2005, 2010, 2015, 2020].map(year => ({ year, split: year === 2010 })).concat({ year: 2010, split: false }))(
  'plays the right legs in $year without extra payroll weeks or changing old draws (split dates $split)', ({ year, split }) => {
  const older = load(start(year, 'Roma', true))!;
  const fresh = load(year === 2010 && !split
    ? startCareer('Roma', 'era2010', undefined, undefined, undefined, undefined, { ...CAREER_RULES, italianCupDates: undefined })
    : start(year))!;
  expect(older.italianCupLegs).toBeUndefined();
  expect(older.calendar.filter(e => e.type === 'cup')).toHaveLength(4);
  expect(older.calendar.every(e => !e.cupLeg)).toBe(true);
  expect(fresh.italianCupLegs).toBe(1);
  expect(tickingWeeksIn(fresh.calendar)).toBe(tickingWeeksIn(older.calendar));
  const dates = entryDatesOf(fresh);
  const cup = fresh.calendar.filter(e => e.type === 'cup');
  expect(cup.filter(e => e.coppaDate)).toHaveLength(split ? 5 : 0);
  const entries = split ? cup.filter(e => !e.coppaDate) : cup;
  expect(entries.map(e => e.cupLeg ?? 0)).toEqual(year === 2005 ? [1, 2, 1, 2, 1, 2, 1, 2] : [0, 0, 1, 2, 0]);
  for (const first of entries.filter(e => e.cupLeg === 1)) {
    const round = first.cupRound!;
    const last = entries.find(e => e.cupRound === round && e.cupLeg === 2)!;
    const a = fresh.calendar.indexOf(first), b = fresh.calendar.indexOf(last);
    expect(fresh.calendar.slice(a + 1, b).some(e => e.type === 'league')).toBe(true);
    expect(dates[a]).not.toEqual(dates[b]);
    const tie = { ...fresh.cupBracket![0], round, home: 'Roma', away: 'Inter Milan', mine: true };
    const s = { ...fresh, cupRound: round, cupDraw: { [round]: tie.away }, cupBracket: [tie] };
    const opener = fixtureFor(s, first)!;
    expect(opener.home).toBe(true);
    expect(opener.extraTime).toBeUndefined();
    expect(fixtureFor(s, last)).toMatchObject({ home: false, extraTime: true, opponent: 'Inter Milan' });
  }
  expect(load({ ...fresh, calendar: older.calendar })).toBeNull();
  expect(load({ ...older, calendar: fresh.calendar })).toBeNull();
  const foreign = load(start(year, 'Real Madrid'))!;
  expect(foreign.calendar.filter(e => e.type === 'cup')).toHaveLength(4);
  expect(foreign.calendar.every(e => !e.cupLeg)).toBe(true);
});

function firstLeg(): CareerState {
  let s = start(2005);
  // An idle European night can fall immediately before a cup leg.
  // Stop at each date so we don't accidentally play through the last 16.
  while (s.calendar[s.week]?.cupLeg !== 1) {
    const old = s.week;
    s = playNextEntry(s, { skipHalftime: true, untilWeek: old + 1 }).state;
    expect(s.week).toBeGreaterThan(old);
  }
  return load(playNextEntry(s, { skipHalftime: true }).state)!;
}

it('keeps the first leg open, credits only the played game and rejects damaged saves', () => {
  const s = firstLeg();
  expect(s.cupRound).toBe('R16');
  expect(s.cupBracket).toHaveLength(8);
  expect(cupCreditsFit(s.cupBracket!, s.domesticCupScorers!, 0)).toBe(true);
  expect(cupCreditsFit(s.cupBracket!, s.domesticCupScorers!, 1)).toBe(false);
  expect(s.cupBracket!.every(t => t.leg1 && !t.winner && !t.leg2 && t.homeGoals === null)).toBe(true);
  render(<CupBracketCard career={s} />);
  expect(screen.getByText(/Two legs/).textContent).toContain('away goals');
  expect(screen.getAllByText(/First leg at/)).toHaveLength(8);
  expect(screen.getAllByText(/Return at/)).toHaveLength(8);
  for (const edit of [{ leg1: undefined }, { leg1: { homeGoals: 0, awayGoals: -1 } }, { winner: s.clubName },
    { pens: true }, { legs: 1 }, { byAwayGoals: true }, { aet: true }]) {
    const c = JSON.parse(JSON.stringify(s));
    Object.assign(c.cupBracket[0], edit);
    expect(load(c)).toBeNull();
  }
});

// RSSSF Italian cup, first hosts listed first in both score pairs.
// For 2015/16 the semifinal ended on kicks, so the winning club lost the return.
it.each([
  ['Roma', 'Inter Milan', 0, 1, 1, 1, 'Inter Milan', 'aggregate'],
  ['Palermo', 'Roma', 2, 1, 0, 1, 'Roma', 'away'],
  ['Juventus', 'Inter Milan', 3, 0, 0, 3, 'Juventus', 'pens'],
  ['Napoli', 'Atalanta', 0, 0, 1, 3, 'Atalanta', 'aggregate'],
] as const)('reconciles %s vs %s in the Italian semifinal archive', (home, away, a, b, c, d, winner, how) => {
  const tie: CupTie = {
    round: 'SF', slot: 0, home, away, mine: true, legs: 2, winner, homeGoals: a + c, awayGoals: b + d,
    leg1: { homeGoals: a, awayGoals: b }, leg2: { homeGoals: c, awayGoals: d },
    ...(how === 'away' ? { byAwayGoals: true } : how === 'pens' ? { pens: true, aet: true } : {}),
  };
  expect(validCupResult(tie, true, true)).toBe(true);
  expect(validCupResult({ ...tie, awayGoals: b + d + 1 }, true, true)).toBe(false);
  expect(validCupResult(tie, false, false)).toBe(false);
  if (how === 'away') expect(validCupResult(tie, true, false)).toBe(false);
  if (how === 'pens') expect(validCupResult({ ...tie, aet: undefined }, true, true)).toBe(false);
  const clubName = winner === home ? away : home;
  const s = {
    ...start(2010), clubName, cupRound: 'out' as const, cupExit: 'SF' as const, cupBracket: [tie], week: 2,
    calendar: [1, 2].map(leg => ({ type: 'cup' as const, cupRound: 'SF' as const, round: 0, cupLeg: leg as 1 | 2 })),
    resultLog: [{ week: 1, comp: 'Coppa Italia', competition: 'cup' as const, opp: winner, home: clubName === away,
      score: clubName === home ? c + '-' + d : d + '-' + c,
      res: c === d ? 'D' as const : (c > d) === (clubName === home) ? 'W' as const : 'L' as const, tie: 'L' as const }],
  };
  expect(cupLoss(s)).toMatchObject({ opponent: winner, aggregate: true, awayGoals: how === 'away', pens: how === 'pens' });
  const view = render(<CupBracketCard career={s} />);
  expect(view.container.textContent).toContain(how === 'away' ? 'on away goals' : how === 'pens' ? 'on penalties' : 'on aggregate');
});
