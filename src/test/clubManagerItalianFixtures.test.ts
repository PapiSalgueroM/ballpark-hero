import { beforeEach, describe, expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  fixtureFor, loadCareer, playNextEntry, resumeMatch, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { entryDatesOf, joinClubNow, seasonDays } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { bookFits } from '@/lib/clubManagerLeagueBook';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { tickingWeeksDone, tickingWeeksIn } from '@/lib/worldNights';
import { isoDate } from '@/lib/calDate';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const dates = (s: CareerState) => entryDatesOf(s).map(isoDate);
const open = (club: string) => turnOnNoSack(startCareer(club, 'era2010', undefined,
  undefined, undefined, undefined, CAREER_RULES))!;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const scores = (s: CareerState) => s.pairResults!.seriea2010;
function step(s: CareerState) {
  const result = playNextEntry(s, { skipHalftime: true, noCoach: true, untilWeek: s.week + 1 });
  expect(result.state.week).toBe(s.week + 1);
  return result.state;
}
function before(s: CareerState, day: string) {
  const end = dates(s).indexOf(day);
  expect(end).toBeGreaterThanOrEqual(s.week);
  while (s.week < end) s = step(s);
  return s;
}
function join(s: CareerState, club: string) {
  const raw = JSON.stringify(s);
  const offer = germanOfferRecord(s, club)!;
  const league = club === 'Real Madrid' ? 'laliga2010' : 'seriea2010';
  const application = { club, league, status: 'accepted' as const, tier: 1 as const, season: 1,
    week: s.week, matchesLeft: 1, roll: 0 };
  const joined = joinClubNow({ ...s, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
  expect(JSON.stringify(s)).toBe(raw);
  expect(joined?.clubName).toBe(club);
  const result = reload(joined!)!;
  expect(result.handover!.played).toBe(offer.games);
  expect(result.table.find(row => row.club === club)?.pts).toBe(offer.points);
  expect(result.books!.season.weeks).toBe(tickingWeeksDone(result.calendar, result.week));
  expect(scores(result)).toEqual(scores(s));
  return result;
}

describe('a Spanish manager following Serie A in February 2011', () => {
  const resume = italianCheckpoint(() => before(open('Real Madrid'), '2011-02-06'));

  it('counts nine midweek scores on 2 February and waits for full time on 6 February', () => {
    const s = resume();
    expect(Object.keys(scores(s))).toHaveLength(226);
    expect(scores(s)['Palermo|Juventus']).toBeDefined();
    expect(scores(s)['Bari|Inter Milan']).toBeUndefined();
    expect(germanOfferRecord(s, 'Juventus')?.games).toBe(23);
    const half = reload(playNextEntry(s).state)!;
    expect(half.live?.opponent).toBe('Real Sociedad');
    expect(scores(half)).toEqual(scores(s));
    const done = reload(resumeMatch(half, true).state)!;
    expect(Object.keys(scores(done))).toHaveLength(237);
    expect(scores(done)).toMatchObject(scores(s));
    expect(scores(done)['Bari|Inter Milan']).toBeDefined();
    for (const key of ['Fiorentina|Inter Milan', 'Sampdoria|Genoa', 'Bologna|Roma']) {
      expect(scores(done)[key]).toBeUndefined();
    }
    const field = done.world!.seriea2010;
    expect(bookFits(field.recordedBook!, field.table)).toBe(true);
    const juve = join(done, 'Juventus');
    expect(juve.handover!.played).toBe(24);
    expect(dates(juve)[juve.week]).toBe('2011-02-13');
    expect(fixtureFor(juve, juve.calendar[juve.week])?.opponent).toBe('Inter Milan');
    expect(juve.transferWindow).toBeNull();
  });

  // Reconstruct the 22 inherited results once. Quick play and a halftime
  // reload must start with identical state and the same next random draw.
  let appointment: string;
  const takeBologna = italianCheckpoint(() => {
    const state = join(resume(), 'Bologna');
    appointment = JSON.stringify(state);
    return state;
  });

  it('lets Bologna make up the postponed Roma game exactly once after the move', () => {
    const bologna = takeBologna();
    expect(JSON.stringify(bologna)).toBe(appointment);
    expect(bologna.handover!.played).toBe(22);
    const start = before(bologna, '2011-02-23');
    expect(scores(start)['Bologna|Roma']).toBeUndefined();
    expect(start.calendar[start.week].round).toBe(21);
    const next = reload(step(start))!;
    expect(scores(next)['Bologna|Roma']).toBeDefined();
    expect(next.books!.season.weeks).toBe(start.books!.season.weeks + 1);
    const madrid = join(next, 'Real Madrid');
    expect(scores(madrid)['Bologna|Roma']).toEqual(scores(next)['Bologna|Roma']);
  });

  it('keeps the Bologna vs Roma score and paid week across a halftime reload', () => {
    const start = before(takeBologna(), '2011-02-23');
    const half = reload(playNextEntry(start, { noCoach: true }).state)!;
    expect(half.live?.opponent).toBe('Roma');
    expect(scores(half)['Bologna|Roma']).toBeUndefined();
    const full = reload(resumeMatch(half, true).state)!;
    const other = before(takeBologna(), '2011-02-23');
    expect(other).not.toBe(start);
    expect(JSON.stringify(other)).toBe(JSON.stringify(start));
    const quick = reload(step(other))!;
    expect(scores(full)['Bologna|Roma']).toBeDefined();
    expect(scores(full)).toEqual(scores(quick));
    expect(full.table).toEqual(quick.table);
    expect(full.books!.season.weeks).toBe(quick.books!.season.weeks);
    expect(full.books!.season.weeks).toBe(start.books!.season.weeks + 1);
  });

  describe('Chelsea appointment', () => {
    // Both appointments play out the target club's season to date.
    // Set up Chelsea on the same seeded stream used by the seven reloads.
    let madrid: CareerState, chelsea: CareerState;
    beforeEach(() => {
      madrid = resume();
      const application = { club: 'Chelsea', league: 'premier2010', status: 'accepted' as const, tier: 1 as const,
        season: 1, week: madrid.week, matchesLeft: 1, roll: 0 };
      const next = joinClubNow({ ...madrid, jobHunt: { open: application, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } });
      expect(next?.clubName).toBe('Chelsea');
      chelsea = reload(next!)!;
    });

    it('does not replay the nine midweek results after leaving Madrid for Chelsea', () => {
      let s = chelsea;
      for (let i = 0; i < 7; i++) {
        s = reload(step(s))!;
        const games = s.world!.seriea2010.table.reduce((n, r) => n + r.w + r.d + r.l, 0) / 2;
        expect(Object.keys(scores(s))).toHaveLength(games);
        expect(scores(s)).toMatchObject(scores(madrid));
      }
      expect(Object.keys(scores(s)).length).toBeGreaterThan(226);
      expect(join(s, 'Juventus').handover!.played).toBe(24);
    });
  });

  it('refuses a future fixture even when its entire table and scorer book balance', () => {
    const s = resume();
    const future = reload(step(s))!;
    expect(reload({ ...s, world: future.world, pairResults: future.pairResults })).toBeNull();
    expect(reload({ ...future, world: s.world, pairResults: s.pairResults })).toBeNull();
    const partial = resume();
    delete partial.world!.seriea2010.recordedBook;
    expect(reload(partial)).toBeNull();
    const tampered = resume();
    scores(tampered)['Bologna|Roma'] = scores(tampered)['Palermo|Juventus'];
    delete scores(tampered)['Palermo|Juventus'];
    expect(reload(tampered)).toBeNull();
    expect(germanOfferRecord(tampered, 'Juventus')).toBeNull();
  });
});

it.each([
  ['Bologna', 'Chievo Verona', '2010-12-08'],
  ['Inter Milan', 'Cesena', '2011-01-19'],
  ['Fiorentina', 'Inter Milan', '2011-02-16'],
  ['Sampdoria', 'Genoa', '2011-02-16'],
  ['Bologna', 'Roma', '2011-02-23'],
])('keeps %s vs %s on %s without losing another paid week', (home, away, day) => {
  for (const club of [home, away]) {
    const s = reload(open(club))!;
    const calendar = dates(s);
    expect(calendar).toEqual([...new Set(calendar)].sort());
    expect(fixtureFor(s, s.calendar[calendar.indexOf(day)])).toMatchObject({
      opponent: club === home ? away : home, competition: 'league', home: club === home,
    });
    expect(tickingWeeksIn(s.calendar)).toBe(56);
  }
});

describe('Inter on 19 January 2011', () => {
  // Play every preceding week on the seeded stream. Keep the live state
  // and draw position intact so the first reload is still at halftime.
  let s: CareerState;
  beforeEach(() => {
    s = before(open('Inter Milan'), '2011-01-19');
  });

  it('shows Inter vs Cesena and both cup games on the same day and settles them once', () => {
    const day = seasonDays(s).entryDays.get(20110119)!;
    expect(day).toMatchObject({ kind: 'match', opponent: 'Cesena', isToday: true });
    expect(day.cupGames).toHaveLength(2);
    const half = reload(playNextEntry(s).state)!;
    expect(half.domesticCupScorers).toEqual(s.domesticCupScorers);
    const next = reload(resumeMatch(half, true).state)!;
    expect(next.domesticCupScorers!.nights).toBe(s.domesticCupScorers!.nights + 1);
    expect(next.books!.season.weeks).toBe(s.books!.season.weeks + 1);
    expect(scores(next)['Inter Milan|Cesena']).toBeDefined();
  });
});

const previousCalendar = italianCheckpoint(() => {
  const old = startCareer('Cesena', 'era2010', undefined, undefined, undefined, undefined,
    { ...CAREER_RULES, italianFixtureDates: undefined });
  return before(turnOnNoSack(old)!, '2011-01-25');
});

it('preserves the 68-entry calendar and January scores from the earlier linked clock', () => {
  const s = previousCalendar();
  expect(s.italianDates!.fixtures).toBeUndefined();
  expect(s.calendar).toHaveLength(68);
  expect(Object.keys(scores(s))).toHaveLength(210);
  expect(scores(s)['Fiorentina|Inter Milan']).toBeDefined();
  const back = join(join(s, 'Real Madrid'), 'Juventus');
  expect(back.week).toBe(s.week);
  expect(dates(back)[back.week]).toBe('2011-01-25');
});
