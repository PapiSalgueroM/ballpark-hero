import { describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { loadCareer, playNextEntry, resumeMatch, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { bookFits } from '@/lib/clubManagerLeagueBook';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { isoDate } from '@/lib/calDate';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const dates = (s: CareerState) => entryDatesOf(s).map(isoDate);
const open = (club: string, rules = CAREER_RULES) => turnOnNoSack(startCareer(club, 'era2010',
  undefined, undefined, undefined, undefined, rules))!;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const leagues = ['laliga2010', 'seriea2010'] as const;
const totals = (s: CareerState) => leagues.map(id => Object.keys(s.pairResults?.[id] ?? {}).length);
function step(s: CareerState) {
  const next = playNextEntry(s, { noCoach: true, skipHalftime: true, untilWeek: s.week + 1 }).state;
  expect(next.week).toBe(s.week + 1);
  return next;
}
function before(s: CareerState, day: string) {
  const end = dates(s).indexOf(day);
  expect(end).toBeGreaterThanOrEqual(s.week);
  while (s.week < end) s = step(s);
  return s;
}
function accept(s: CareerState, club: string) {
  const saved = JSON.stringify(s);
  const league = club === 'Juventus' ? 'seriea2010' : club === 'Arsenal' ? 'premier2010' : 'laliga2010';
  const application = { club, league, season: 1, week: s.week, matchesLeft: 1, status: 'accepted' as const, tier: 1 as const, roll: 0 };
  const joined = joinClubNow({ ...s, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
  expect(JSON.stringify(s)).toBe(saved);
  expect(joined?.clubName).toBe(club);
  const next = reload(joined!)!;
  for (const id of leagues) expect(next.pairResults?.[id] ?? {}).toEqual(s.pairResults?.[id] ?? {});
  return next;
}

function switchClub(s: CareerState, club: string) {
  const offer = germanOfferRecord(s, club)!;
  const next = accept(s, club);
  expect(next.handover!.played).toBe(offer.games);
  expect(next.table.find(row => row.club === club)?.pts).toBe(offer.points);
  return next;
}

describe('2010 starts outside Spain and Italy', () => {
  it('waits for the opening games and carries the split weekend into the new job', () => {
    const start = reload(open('Chelsea'))!;
    expect(start.italianDates?.resume).toBeUndefined();
    const early = reload(step(start))!;
    expect(early.italianDates?.resume).toEqual({ step: 1, date: 20100814 });
    expect(totals(early)).toEqual([0, 0]);
    const empty = switchClub(early, 'Valencia');
    expect(empty.handover?.played).toBe(0);
    expect(dates(empty)[empty.week]).toBe('2010-08-28');
    const sat = reload(step(step(early)))!;
    expect(totals(sat)).toEqual([3, 2]);
    const valencia = switchClub(sat, 'Valencia');
    expect(valencia.handover?.played).toBe(1);
    expect(dates(valencia)[valencia.week]).toBe('2010-08-31');
    const juve = switchClub(sat, 'Juventus');
    expect(juve.handover?.played).toBe(0);
    expect(dates(juve)[juve.week]).toBe('2010-08-29');
    expect(juve.transferWindow).toBe('summer');
    const september = reload(step(sat))!;
    expect(totals(september)).toEqual([10, 10]);
    expect(switchClub(september, 'Valencia').transferWindow).toBeNull();
  });

  it('can move within England and reload before anyone has played', () => {
    const first = open('Chelsea');
    const joined = accept(first, 'Arsenal');
    expect(joined.week).toBe(0);
    expect(joined.italianDates?.resume).toBeUndefined();
    expect(totals(joined)).toEqual([0, 0]);
    const next = reload(step(joined))!;
    expect(next.italianDates?.resume).toEqual({ step: 1, date: 20100814 });
    expect(totals(next)).toEqual([0, 0]);
    expect(reload({ ...next, italianDates: { ...next.italianDates!, resume: undefined } })).toBeNull();
    expect(reload({ ...first, italianDates: { ...first.italianDates!, resume: { step: 0, date: 20100814 } } })).toBeNull();
  });

  it('rejects an invented cutoff even if neither league has played yet', () => {
    const first = step(open('Lyon'));
    const altered = (step: number, date: number) => reload({ ...first, italianDates: {
      ...first.italianDates!, resume: { step, date },
    } });
    expect(altered(1, 20100821)).toBeNull();
    expect(altered(0, 20100814)).toBeNull();
    expect(reload({ ...first, italianDates: { ...first.italianDates!, spanishFixtures: undefined } })).toBeNull();
    expect(reload({ ...first, italianDates: { ...first.italianDates!, resume: undefined } })).toBeNull();
  });

  const january = italianCheckpoint(() => before(open('Bayern Munich'), '2011-01-29'));
  it('leaves both countries untouched at halftime and settles once on either route', () => {
    const s = january();
    const half = reload(playNextEntry(s, { noCoach: true }).state)!;
    expect(half.live).toBeDefined();
    expect(half.italianDates?.resume).toEqual(s.italianDates?.resume);
    for (const id of leagues) expect(half.pairResults?.[id]).toEqual(s.pairResults?.[id]);
    const full = reload(resumeMatch(half, true).state)!;
    const quick = reload(step(january()))!;
    expect(totals(full)).toEqual([206, 210]);
    expect(full.books!.season.weeks).toBe(s.books!.season.weeks + 1);
    for (const id of leagues) {
      expect(full.pairResults?.[id]).toEqual(quick.pairResults?.[id]);
      const field = full.world![id];
      expect(bookFits(field.recordedBook!, field.table)).toBe(true);
      expect(field.table).toEqual(quick.world![id].table);
    }
    expect(reload({ ...s, pairResults: full.pairResults, world: full.world })).toBeNull();
    expect(reload({ ...full, pairResults: s.pairResults, world: s.world })).toBeNull();
  });

  it('keeps offers, postponed games and the January deadline in sync on consecutive moves', () => {
    const sat = reload(step(january()))!;
    const juve = switchClub(sat, 'Juventus');
    expect(juve.handover?.played).toBe(21);
    expect(dates(juve)[juve.week]).toBe('2011-01-30');
    const valencia = switchClub(juve, 'Valencia');
    expect(valencia.transferWindow).toBe('january');
    expect(valencia.handover?.played).toBe(20);
    expect(dates(valencia)[valencia.week]).toBe('2011-01-31');
  });

  it('closes both markets in February and still waits for Fiorentina to play Inter', () => {
    const done = reload(step(step(january())))!;
    expect(totals(done)).toEqual([210, 226]);
    expect(done.pairResults!.seriea2010['Fiorentina|Inter Milan']).toBeUndefined();
    expect(done.pairResults!.laliga2010['Racing Santander|Valencia']).toBeDefined();
    expect(switchClub(done, 'Valencia').transferWindow).toBeNull();
    expect(switchClub(done, 'Juventus').transferWindow).toBeNull();
  });

  it('continues the existing whole-round season at its original pace', () => {
    const s = reload(step(open('Chelsea', { ...CAREER_RULES, foreignFixtureDates: undefined })))!;
    expect(s.italianDates).toBeUndefined();
    expect(totals(s)).toEqual([10, 10]);
    const next = reload(step(s))!;
    expect(totals(next)).toEqual([20, 20]);
    for (const id of leagues) expect(next.pairResults![id]).toMatchObject(s.pairResults![id]);
  });
});
