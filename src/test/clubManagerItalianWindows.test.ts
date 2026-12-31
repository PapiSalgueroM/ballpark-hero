import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  engineRegistrations, ensureAllEraRosters, loadCareer, restoreEngineRegistrations,
  startCareer, trimCareer, playNextEntry, acceptBid, type CareerState,
} from '@/lib/clubManager';
import { tickingWeeksIn } from '@/lib/worldNights';
import { isoDate } from '@/lib/calDate';
import { lastClosedWindow } from '@/lib/clubManagerDeadline';
import { intlMarks } from '@/lib/clubManagerInternationals';
import { entryDatesOf, seasonDays, simToWeek } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

const engine = engineRegistrations();
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('2010 Italy'));
});
afterEach(() => {
  restoreEngineRegistrations(engine);
  vi.restoreAllMocks();
});

const open = (club = 'Inter Milan') => startCareer(club, 'era2010', undefined, undefined, undefined, undefined, { ...CAREER_RULES, italianCupDates: undefined });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));

it.each(['Inter Milan', 'Roma', 'Parma', 'Cesena'])('keeps both deadlines and the international breaks away from %s matches', name => {
  const s = reload(open(name))!;
  const dates = entryDatesOf(s).map(isoDate);
  expect(dates).toHaveLength(59);
  expect(dates.filter((_, i) => s.calendar[i].type === 'window')).toEqual(['2010-08-31', '2011-01-03', '2011-01-31']);
  expect(tickingWeeksIn(s.calendar)).toBe(56);
  expect(s.windowWeeksLeft).toBe(2);
  const grid = seasonDays(s);
  for (const day of [20100831, 20110131]) expect(grid.entryDays.get(day)?.deadline).toBeTruthy();
  const duty = intlMarks(s);
  expect(duty.map(m => m.key)).toEqual([20100903, 20101008, 20101117, 20110209, 20110325]);
  expect(duty[2].label).toBe('17 Nov');
  for (const m of duty) {
    expect(m.partial).toBe(true);
    expect(dates.some(day => day >= isoDate(m.window.start) && day <= isoDate(m.window.end))).toBe(false);
  }
});

it('stops on the last trading day and settles a release clause and expired counter just once', () => {
  const run = simToWeek(open(), 5);
  expect(run.halt).toBe('window');
  const s = reload(run.state)!;
  expect(s.week).toBe(1);
  expect(s.transferWindow).toBe('summer');
  expect(s.windowWeeksLeft).toBe(1);
  const [a, b] = s.squad.filter(p => !p.onLoan && !s.xiIds.includes(p.id) && p.position !== 'GK');
  a.releaseClause = 12;
  const offer = { playerId: a.id, playerName: a.name, club: 'Roma', offer: 12, status: 'open' as const, clauseMet: true };
  // The buyer must have a registration place even when paying a clause.
  expect(acceptBid({ ...s, incomingBids: [offer] }, a.id)).toBeTruthy();
  s.incomingBids = [
    offer,
    { playerId: b.id, playerName: b.name, club: 'Liverpool', offer: 13.8, status: 'improved' },
  ];
  const result = simToWeek(reload(s)!, 5);
  expect(result.halt).toBe('window');
  const end = reload(result.state)!;
  expect(end.week).toBe(2);
  expect(end.books!.season.weeks).toBe(1);
  expect(end.transferWindow).toBeNull();
  expect(end.incomingBids).toEqual([]);
  expect(end.squad.some(p => p.id === a.id)).toBe(false);
  expect(end.squad.some(p => p.id === b.id)).toBe(true);
  expect(lastClosedWindow(end)?.bids).toEqual([
    { playerId: b.id, playerName: b.name, club: 'Liverpool', offer: 13.8 },
  ]);
  expect(acceptBid(end, b.id)).toBeNull();
  expect(end.intl?.fired).toEqual(['2010-sep']);
  const next = reload(playNextEntry(end, { skipHalftime: true }).state)!;
  expect(next.transferLog?.filter(t => t.name === a.name)).toEqual([
    expect.objectContaining({ from: 'Inter Milan', to: 'Roma', fee: 12 }),
  ]);
  expect(next.intl?.fired).toEqual(['2010-sep']);
});

it('rejects an orphan close, duplicated close, tampered countdown or foreign marker at home', () => {
  const s = open();
  expect(reload({ ...s, italianDates: undefined })).toBeNull();
  expect(reload({ ...s, calendar: s.calendar.map(e => e.marketClose ? { ...e, marketClose: 'summer' } : e) })).toBeNull();
  expect(reload({ ...s, windowWeeksLeft: 4 })).toBeNull();
  expect(reload({ ...s, transferWindow: 'january' })).toBeNull();
  expect(reload({ ...s, italianDates: { ...s.italianDates!, closed: 'summer' } })).toBeNull();
});
