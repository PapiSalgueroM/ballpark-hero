import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CupBracketCard } from '@/components/club-manager/CupBracketCard';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  CUP_LABELS, engineRegistrations, ensureAllEraRosters, fixtureFor, loadCareer, playNextEntry, restoreEngineRegistrations,
  startCareer, trimCareer, type CareerState, type CupRound,
} from '@/lib/clubManager';
import { coppaExtraTime, singleCoppaRound } from '@/lib/clubManagerItalianCup';
import { keyedRng } from '@/lib/keyedRng';

const initial = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('Coppa Italia draw'));
});
afterEach(() => {
  cleanup();
  restoreEngineRegistrations(initial);
  vi.restoreAllMocks();
});
const open = (year: number, club = 'AC Milan', rules = CAREER_RULES) =>
  startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, rules);
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const rounds: CupRound[] = ['R16', 'QF', 'SF', 'F'];
function ground(s: CareerState, round: CupRound, first: boolean) {
  const [home, away] = first ? [s.clubName, 'Roma'] : ['Roma', s.clubName];
  const tie = { round, slot: 0, mine: true, home, away, homeGoals: null, awayGoals: null, winner: null };
  return fixtureFor({ ...s, cupRound: round, cupDraw: { [round]: 'Roma' }, cupBracket: [tie] },
    { type: 'cup', round: 0, cupRound: round })!;
}

it.each([2010, 2015, 2020])('uses the %i draw for single-match rounds only', year => {
  const s = reload(open(year))!;
  expect(s.italianCupClock).toBe(1);
  expect(rounds.map(r => singleCoppaRound(year, r))).toEqual([true, true, false, true]);
  for (const first of [true, false]) {
    for (const round of rounds) {
      const fx = ground(s, round, first);
      expect(!!fx.extraTime).toBe(round !== 'SF');
      if (round !== 'SF') expect(fx.home).toBe(round === 'F' ? null : first);
    }
  }
  expect(fixtureFor(s, s.calendar.find(e => e.type === 'league')!)?.extraTime).toBeUndefined();
  expect(coppaExtraTime(s, 'R16', CUP_LABELS.R16, 'spain')).toBe(false);
  expect(coppaExtraTime({ ...s, season: 2 }, 'F', CUP_LABELS.F)).toBe(false);
  render(<CupBracketCard career={s} />);
  expect(screen.getByText(/First club listed plays at home/).textContent).toContain('30 more minutes');
});

it.each([2010, 2015, 2020])('keeps Italy and the host competition separate in a %i Spanish save', year => {
  const s = reload(open(year, 'Real Madrid'))!;
  expect(s.historicalItalianWorld).toBe(1);
  expect(s.italianCupClock).toBe(1);
  for (const r of rounds) {
    expect(coppaExtraTime(s, r, CUP_LABELS[r], 'italy')).toBe(r !== 'SF');
    expect(coppaExtraTime(s, r, CUP_LABELS[r], 'england')).toBe(false);
    expect(ground(s, r, false).extraTime).toBeUndefined();
  }
  render(<CupBracketCard career={s} />);
  expect(screen.queryByText(/30 more minutes/)).toBeNull();
});

it('keeps earlier editions and saved draws on their original rules', () => {
  for (const s of [open(2005), open(2010, 'AC Milan', { ...CAREER_RULES, italianCupClock: undefined }),
    open(2015, 'AC Milan', { ...CAREER_RULES, historicalItalianCalendar: undefined })]) {
    const saved = reload(s)!;
    expect(saved.italianCupClock).toBeUndefined();
    expect(rounds.map(r => ground(saved, r, false).extraTime)).toEqual([undefined, undefined, undefined, undefined]);
    expect(ground(saved, 'QF', true).home).toBe(false);
    expect(ground(saved, 'R16', false).home).toBe(true);
  }
});

it('rejects a clock on the wrong draw and premature penalties in a new save', () => {
  expect(reload({ ...open(2005), italianCupClock: 1 })).toBeNull();
  // This control predates the additional calendar dates.
  const s = open(2010, 'AC Milan', { ...CAREER_RULES, italianCupLegs: undefined });
  expect(loadCareer(JSON.stringify({ ...s, italianCupClock: 2 }))).toBeNull();
  const t = s.cupBracket![0];
  t.aet = true;
  expect(reload(s)).toBeNull();
  delete t.aet;
  Object.assign(t, { homeGoals: 0, awayGoals: 0, pens: true, winner: t.home });
  expect(reload(s)).toBeNull();
  expect(reload({ ...s, italianCupClock: undefined })).toBeTruthy();
});

it.each([1, 6])('reconciles the whole opening round, including AI shootouts and scorer totals, after a reload (%i nights)', nights => {
  // AC Milan hosts the last tie. Keep the original one-night save as a separate comparison.
  let s = open(2010, 'AC Milan', nights === 1 ? { ...CAREER_RULES, italianCupDates: undefined } : CAREER_RULES);
  const opening = s.calendar.findIndex(e => e.type === 'cup' && e.cupRound === 'R16');
  expect(opening).toBeGreaterThan(0);
  while (s.week < opening) {
    const old = s.week;
    // Quick sim normally skips the Napoli and Roma evenings and plays Bari
    // in one call. Stop at kick-off so the reload still precedes Milan's game.
    s = playNextEntry(s, { skipHalftime: true, untilWeek: nights === 6 ? opening : undefined }).state;
    expect(s.week).toBeGreaterThan(old);
  }
  expect(s.week).toBe(opening);
  expect(s.cupBracket!.filter(t => t.winner)).toHaveLength(nights === 1 ? 0 : 7);
  const round = playNextEntry(reload(s)!, { skipHalftime: true });
  expect(round.report).toMatchObject({ home: 'AC Milan', away: 'Bari' });
  const saved = reload(round.state)!;
  const ties = saved.cupBracket!.filter(t => t.round === 'R16');
  expect(ties).toHaveLength(8);
  expect(ties.every(t => t.winner && (!t.pens || t.aet))).toBe(true);
  const played = ties.find(t => t.mine)!;
  expect(played.home).toBe(round.report!.home);
  expect(played.away).toBe(round.report!.away);
  expect(played.winner).toBe(round.report!.won ? s.clubName : s.cupDraw.R16);
  expect(saved.cupBracket!.filter(t => t.round === 'QF')).toHaveLength(4);
  expect(saved.table).toEqual(s.table);
  const ledger = saved.domesticCupScorers!;
  if (nights === 1) expect(ledger.nights).toBe(1);
  else expect(ledger.nights).toBe(6);
  expect(ledger.players.reduce((n, row) => n + row[3], ledger.ownGoals + ledger.unresolved))
    .toBe(ties.reduce((n, t) => n + t.homeGoals! + t.awayGoals!, 0));
});
