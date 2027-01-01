import { beforeEach, describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import { loadCareer, playNextEntry, startCareer, trimCareer, type CareerState } from '@/lib/clubManager';
import { entryDatesOf, joinClubNow, seasonDays, simToWeek } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { isoDate } from '@/lib/calDate';
import { tickingWeeksDone } from '@/lib/worldNights';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const dates = (s: CareerState) => entryDatesOf(s).map(isoDate);
const today = (s: CareerState) => dates(s)[s.week];
// The original same-week replay used a full round at each date. Calendar
// handovers during a split weekend are checked in clubManagerItalianFixtures.
const open = () => turnOnNoSack(startCareer('Cesena', 'era2010', undefined, undefined, undefined, undefined,
  { ...CAREER_RULES, italianFixtureDates: undefined }))!;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const book = (s: CareerState) => s.italianAwayCup?.scorers ?? s.domesticCupScorers;
function step(s: CareerState) {
  const next = playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 }).state;
  expect(next.week).toBe(s.week + 1);
  return next;
}
function before(s: CareerState, date: string) {
  const end = dates(s).indexOf(date);
  expect(end).toBeGreaterThanOrEqual(s.week);
  while (s.week < end) s = step(s);
  return s;
}

function move(s: CareerState, club: string) {
  const original = JSON.stringify(s);
  const random = Math.random;
  const preview = () => germanOfferRecord(s, club);
  let offer: ReturnType<typeof preview>;
  try {
    Math.random = () => { throw Error('Job preview consumed a match roll'); };
    offer = preview();
    expect(offer).toBeTruthy();
    expect(preview()).toEqual(offer);
  } finally {
    Math.random = random;
  }
  const league = club === 'Juventus' ? 'seriea2010' : 'laliga2010';
  const application = { club, league, tier: 1 as const, season: 1, week: s.week,
    matchesLeft: 0, roll: 0, status: 'accepted' as const };
  const joined = joinClubNow({ ...s, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
  expect(JSON.stringify(s)).toBe(original);
  expect(joined?.clubName).toBe(club);
  const next = reload(joined!)!;
  expect(next.handover!.played).toBe(offer!.games);
  expect(next.table.find(t => t.club === club)!.pts).toBe(offer!.points);
  expect(next.books!.season.weeks).toBe(tickingWeeksDone(next.calendar, next.week));
  expect(book(next)).toEqual(book(s));
  for (const id of ['seriea2010', 'laliga2010']) {
    expect(next.pairResults![id]).toMatchObject(s.pairResults![id]);
  }
  return next;
}

describe('January appointments in a 2010/11 Italian career', () => {
  const resume = italianCheckpoint(() => before(open(), '2011-01-25'));
  // Both return dates start with the very same 20-match handover.
  // Keep its preview and ownership checks in move and reopen a fresh
  // copy with the post-appointment draw position for each route.
  const resumeMadrid = italianCheckpoint(() => move(resume(), 'Real Madrid'));

  it('plays Osasuna before the deadline and returns to Juventus after Real Sociedad', () => {
    const madrid = resumeMadrid();
    expect(madrid.handover!.played).toBe(20);
    expect(today(madrid)).toBe('2011-01-30');
    expect(madrid.windowWeeksLeft).toBe(2);
    expect(book(madrid)!.nights).toBe(6);
    const close = reload(step(madrid))!;
    expect(today(close)).toBe('2011-01-31');
    expect(close.windowWeeksLeft).toBe(1);
    expect(book(close)!.nights).toBe(9);
    const feb = reload(step(close))!;
    expect(feb.transferWindow).toBeNull();
    expect(feb.books!.season.weeks).toBe(close.books!.season.weeks);
    const back = move(reload(step(before(feb, '2011-02-06')))!, 'Juventus');
    expect(back.handover!.played).toBe(24);
    expect(back.transferWindow).toBeNull();
    expect(today(back)).toBe('2011-02-13');
  });

  it('shows the 31 January match and the deadline together, then closes once', () => {
    const valencia = move(resume(), 'Valencia');
    expect(today(valencia)).toBe('2011-01-31');
    expect(seasonDays(valencia).entryDays.get(20110131)).toMatchObject({
      kind: 'match', opponent: 'Racing Santander', deadline: 'january', windowOpen: true,
    });
    const feb = reload(step(valencia))!;
    expect(feb.transferWindow).toBeNull();
    expect(feb.books!.season.weeks).toBe(valencia.books!.season.weeks + 1);
    expect(feb.calendar.filter(e => e.marketClose === 'january')).toHaveLength(0);
  });

  it('includes the new club’s Saturday result without playing two games on the same date', () => {
    const barca = move(resume(), 'Barcelona');
    const feb = reload(step(before(barca, '2011-02-05')))!;
    expect(feb.world!.seriea2010.round).toBe(23);
    const back = move(feb, 'Juventus');
    expect(back.handover!.played).toBe(24);
    expect(today(back)).toBe('2011-02-13');
  });

  it('keeps a same-day return intact and refuses a forged deadline or calendar', () => {
    const s = resume();
    const b = resumeMadrid();
    expect(b.pairResults!.seriea2010).toMatchObject(s.pairResults!.seriea2010);
    const back = move(b, 'Juventus');
    expect(back.week).toBe(s.week);
    expect(today(back)).toBe('2011-01-25');
    expect(back.transferWindow).toBe('january');
    expect(back.pairResults!.seriea2010).toEqual(s.pairResults!.seriea2010);
    expect(reload({ ...b, transferWindow: null, windowWeeksLeft: 0 })).toBeNull();
    expect(reload({ ...b, italianDates: { ...b.italianDates!, linked: undefined } })).toBeNull();
    const broken = [...b.calendar];
    [broken[b.week], broken[b.week + 1]] = [broken[b.week + 1], broken[b.week]];
    expect(reload({ ...b, calendar: broken })).toBeNull();
    const run = simToWeek(b, b.week + 4);
    expect(run.halt).toBe('window');
    expect(today(run.state)).toBe('2011-01-31');
  });
});

describe('spring job changes', () => {
  const resume = italianCheckpoint(() => before(open(), '2011-04-19'));

  // Each appointment rebuilds the club's season to date. Start the fixture
  // checks after that real move, on the same stream and with its saved roster.
  describe('April appointment in Madrid', () => {
    let madrid: CareerState;
    beforeEach(() => {
      madrid = move(resume(), 'Real Madrid');
    });

    it('keeps the Monday league match after Madrid plays Zaragoza', () => {
      expect(today(madrid)).toBe('2011-04-20');
      const s = reload(step(before(madrid, '2011-04-30')))!;
      expect(book(s)!.nights).toBe(11);
      const back = move(s, 'Juventus');
      expect(back.handover!.played).toBe(34);
      expect(today(back)).toBe('2011-05-02');
    });
  });

  describe('May appointment in Madrid', () => {
    let madrid: CareerState;
    beforeEach(() => {
      madrid = move(before(resume(), '2011-05-10'), 'Real Madrid');
    });

    it('settles just one semifinal on 10 May, then the second before returning from Villarreal', () => {
      const first = reload(step(madrid))!;
      expect(book(first)!.nights).toBe(12);
      expect(first.italianAwayCup!.bracket.filter(t => t.round === 'SF' && t.winner)).toHaveLength(1);
      const s = reload(step(before(first, '2011-05-15')))!;
      expect(book(s)!.nights).toBe(13);
      // Valid goals and credits are still wrong when the second leg isn't due yet.
      expect(reload({ ...first, italianAwayCup: s.italianAwayCup })).toBeNull();
      expect(reload({ ...s, italianAwayCup: first.italianAwayCup })).toBeNull();
      const back = move(s, 'Juventus');
      expect(back.handover!.played).toBe(37);
      expect(today(back)).toBe('2011-05-22');
    });
  });
});
