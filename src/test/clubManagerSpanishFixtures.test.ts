import { beforeEach, describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { fixtureFor, loadCareer, playNextEntry, resumeMatch, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { bookFits } from '@/lib/clubManagerLeagueBook';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { isoDate } from '@/lib/calDate';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const deadline = 'Racing Santander|Valencia';
const dates = (s: CareerState) => entryDatesOf(s).map(isoDate);
const open = (club: string, rules = CAREER_RULES) => turnOnNoSack(startCareer(club, 'era2010',
  undefined, undefined, undefined, undefined, rules))!;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const scores = (s: CareerState) => s.pairResults!.laliga2010;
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
  const league = club === 'Juventus' ? 'seriea2010' : club === 'Chelsea' ? 'premier2010' : 'laliga2010';
  const application = { club, league, season: 1, week: s.week, matchesLeft: 1, status: 'accepted' as const, tier: 1 as const, roll: 0 };
  const joined = joinClubNow({ ...s, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
  expect(JSON.stringify(s)).toBe(saved);
  expect(joined?.clubName).toBe(club);
  const next = reload(joined!)!;
  expect(scores(next)).toEqual(scores(s));
  expect(next.pairResults!.seriea2010).toEqual(s.pairResults!.seriea2010);
  return next;
}

function switchClub(s: CareerState, club: string) {
  const offer = germanOfferRecord(s, club)!;
  const next = accept(s, club);
  expect(next.handover!.played).toBe(offer.games);
  expect(next.table.find(row => row.club === club)?.pts).toBe(offer.points);
  return next;
}

describe('Spanish league results before the January deadline', () => {
  const madrid = italianCheckpoint(() => before(open('Real Madrid'), '2011-01-31'));

  it('leaves the Monday game open after Osasuna and adds it once with no Madrid payroll turn', () => {
    const s = madrid();
    expect(Object.keys(scores(s))).toHaveLength(209);
    expect(scores(s)[deadline]).toBeUndefined();
    expect(s.transferWindow).toBe('january');
    expect(germanOfferRecord(s, 'Valencia')?.games).toBe(20);
    const next = reload(step(s))!;
    expect(Object.keys(scores(next))).toHaveLength(210);
    expect(scores(next)[deadline]).toBeDefined();
    expect(scores(next)).toMatchObject(scores(s));
    expect(next.books!.season.weeks).toBe(s.books!.season.weeks);
    expect(next.transferWindow).toBeNull();
    expect(germanOfferRecord(next, 'Valencia')?.games).toBe(21);
    expect(scores(reload(step(next))!)[deadline]).toEqual(scores(next)[deadline]);
  });

  describe.each(['Racing Santander', 'Valencia'])('%s appointment', club => {
    // Replay the inherited fixtures once. Open the actual deadline-day
    // save independently for each path, with the same next match roll.
    const appointed = italianCheckpoint(() => switchClub(madrid(), club));

    it(`starts ${club} on deadline day and closes after the final whistle`, () => {
      const s = appointed();
      expect(dates(s)[s.week]).toBe('2011-01-31');
      expect(fixtureFor(s, s.calendar[s.week])?.home).toBe(club === 'Racing Santander');
      const half = reload(playNextEntry(s, { noCoach: true }).state)!;
      expect(half.live).toBeDefined();
      expect(scores(half)).toEqual(scores(s));
      expect(half.transferWindow).toBe('january');
      const full = reload(resumeMatch(half, true).state)!;
      const quickStart = appointed();
      expect(quickStart).not.toBe(s);
      expect(JSON.stringify(quickStart)).toBe(JSON.stringify(s));
      const quick = reload(step(quickStart))!;
      expect(scores(quick)).toEqual(scores(full));
      expect(quick.table).toEqual(full.table);
      expect(full.transferWindow).toBeNull();
      expect(full.books!.season.weeks).toBe(s.books!.season.weeks + 1);
      expect(Object.keys(scores(full))).toHaveLength(210);
      expect(scores(full)[deadline]).toBeDefined();
      expect(switchClub(full, 'Juventus').transferWindow).toBeNull();
    });
  });

  describe('Juventus appointment', () => {
    // Reconstruct the Italian league and validate the initial handover
    // before testing the two returns on the same seeded career.
    let away: CareerState;
    beforeEach(() => {
      away = switchClub(madrid(), 'Juventus');
    });

    it('preserves all 209 scores and goal credits across a transfer to Italy and back', () => {
      const field = away.world!.laliga2010;
      expect(bookFits(field.recordedBook!, field.table)).toBe(true);
      const back = switchClub(away, 'Valencia');
      expect(back.handover!.played).toBe(20);
      expect(back.transferWindow).toBe('january');
      expect(scores(back)[deadline]).toBeUndefined();
      const closed = reload(step(away))!;
      expect(scores(closed)[deadline]).toBeDefined();
      expect(switchClub(closed, 'Real Madrid').transferWindow).toBeNull();
    });
  });

  it('rejects a full Monday table on Sunday and a missing result after the close', () => {
    const s = madrid(), next = step(s);
    expect(reload({ ...s, table: next.table, pairResults: next.pairResults })).toBeNull();
    expect(reload({ ...next, table: s.table, pairResults: s.pairResults })).toBeNull();
    expect(reload({ ...s, italianDates: { ...s.italianDates!, fixtures: undefined } })).toBeNull();
  });

  describe('Chelsea appointment', () => {
    let chelsea: CareerState;
    beforeEach(() => {
      const s = madrid();
      // England is a generated league on this route. Only the two archived
      // leagues have job previews backed by their original fixture lists.
      expect(germanOfferRecord(s, 'Chelsea')).toBeUndefined();
      chelsea = accept(s, 'Chelsea');
    });

    it('follows La Liga from England without replaying the completed part of the weekend', () => {
      let away = chelsea;
      const original = scores(away);
      for (let i = 0; i < 7; i++) {
        away = reload(step(away))!;
        const row = away.world!.laliga2010;
        expect(scores(away)).toMatchObject(original);
        expect(bookFits(row.recordedBook!, row.table)).toBe(true);
        expect(row.table.reduce((n, r) => n + r.w + r.l + r.d, 0)).toBe(2 * Object.keys(scores(away)).length);
      }
      expect(scores(away)[deadline]).toBeDefined();
      expect(switchClub(away, 'Real Madrid').transferWindow).toBeNull();
    });
  });

  it('waits for the Sunday and Wednesday games in May', () => {
    const s = reload(before(madrid(), '2011-05-10'))!;
    expect(Object.keys(scores(s))).toHaveLength(347);
    expect(scores(s)['Barcelona|Espanyol']).toBeUndefined();
    const next = reload(step(s))!;
    expect(Object.keys(scores(next))).toHaveLength(354);
    expect(scores(next)['Barcelona|Espanyol']).toBeDefined();
    expect(scores(next)['Almería|Villarreal']).toBeUndefined();
  });
});

it('keeps the previous whole-round calendar and its scores on reload', () => {
  const earlier = before(open('Real Madrid', { ...CAREER_RULES, spanishFixtureDates: undefined }), '2011-01-31');
  const s = reload(earlier)!;
  expect(s.italianDates?.fixtures).toBe(1);
  expect(s.italianDates?.spanishFixtures).toBeUndefined();
  expect(Object.keys(scores(s))).toHaveLength(210);
  expect(scores(s)[deadline]).toBeDefined();
  expect(scores(reload(step(s))!)).toEqual(scores(s));
});
