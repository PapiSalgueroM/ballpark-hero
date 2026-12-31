import { afterEach, describe, expect, it, vi } from 'vitest';
import { acceptOffer, advanceCareerPlayedLeague, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS as clubs,
  initCareer, readPendingPlayedLeague as view, type CareerState } from '@/lib/soccerCareerEngine';
import { coppaField, coppaGround, coppaSession, drawCoppa } from '@/lib/soccerCareerCoppa';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

function seed(n: number) {
  vi.spyOn(Math, 'random').mockImplementation(() => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function open(club: string, calendar: 'new' | 'classic' | 'original' = 'new', year = 2008, through: 2008 | 2018 | 2025 = 2008) {
  seed(2311597295);
  const stats = { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 };
  const youth = initCareer('Gio Ferri', 'Italy', 'ST', year < 2012 ? '2000s' : year < 2022 ? '2010s' : '2020s', stats, 81, year - 2, clubs, null, 88, null, null, club);
  seed(12309);
  const offers = advanceYouthYear(youth, clubs);
  const home = offers.pendingOffers!.find(o => o.club.name === club)!;
  seed(12310);
  const signed: CareerState = { ...acceptOffer(offers, home), historicalLeagueFields: 1, historicalSerieA: 1,
    historicalLigue1: 1, historicalLaLiga: 1, historicalPremier: 1, historicalBundesliga: 1, europeanAccess: 2 };
  if (calendar === 'classic') signed.historicalCoppa = signed.historicalCoppaPlay = 1;
  if (calendar === 'new') signed.historicalCoppaThrough = through;
  seed(1388345438);
  return advanceProSeason(signed, clubs, true, false, false, true);
}

function nextCup(c: CareerState) {
  for (let i = 0; i < 45; i++) {
    const v = view(c)!;
    if (v.coppaMatch?.due) return c;
    c = advanceCareerPlayedLeague(c, clubs, v.pending ? { kind: 'goal', id: v.pending.id, choice: 'fast' }
      : v.defensePending ? { kind: 'defense', id: v.defensePending.id, choice: 'fast' } : { kind: 'next-decision' });
  }
  throw new Error('Expected to reach an Italian cup match');
}

afterEach(() => { vi.restoreAllMocks(); });
describe('Coppa Italia 2008/09', () => {
  it('opens only the new calendar and leaves the league and older saves alone', () => {
    const current = open('Sampdoria');
    const ledger = current.pendingPlayedLeague!.ledger;
    for (const previous of [open('Sampdoria', 'classic'), open('Sampdoria', 'original')]) {
      expect(previous.pendingPlayedLeague!.ledger).toEqual(ledger);
      expect(view(previous)?.coppa).toBeUndefined();
      expect(previous.pendingPlayedLeague?.coppa).toBeUndefined();
      expect(view({ ...previous, historicalCoppaThrough: 2008 })).toBeNull();
    }
    expect(view({ ...current, historicalCoppaThrough: undefined })).toBeNull();
    expect(drawCoppa(ledger)).toBeNull();
    expect(view(current)?.coppa?.flat()).toHaveLength(8);
    const field = coppaField(ledger, undefined, 2008)!;
    expect(field.map(round => round.map(t => t.legs.length))).toEqual([
      Array(8).fill(1), Array(4).fill(1), [2, 2], [1],
    ]);
    expect(field[3][0].legs[0].date).toBe('2009-05-13');
    for (const [round, ties] of field.entries()) for (const t of ties) {
      expect(coppaGround(t, t.teams[0], round, 0)).toBe(round === 3 ? 'Rome' : 'Home');
      expect(coppaGround(t, t.teams[1], round, 0)).toBe(round === 3 ? 'Rome' : 'Away');
      if (round !== 2) expect(t.awayGoals).toBeUndefined();
    }
  });

  it.each([
    ['Sampdoria', 'Empoli', 'Home', 10, '12 Nov 2008'], ['Bologna', 'Roma', 'Away', 16, '17 Dec 2008'],
    ['Roma', 'Bologna', 'Home', 15, '17 Dec 2008'], ['Inter Milan', 'Genoa', 'Home', 18, '13 Jan 2009'],
  ] as const)('stops %s at its own date before the score is revealed', (club, opponent, ground, afterLeague, date) => {
    const c = nextCup(open(club));
    const v = view(c)!;
    const { day } = v.coppaMatch!;
    expect(day).toMatchObject({ opponent, ground, date, afterLeague, single: true, round: 'Round of 16' });
    expect(v.roundsPlayed).toBe(afterLeague);
    expect(v.coppa![0].find(t => t.teams.includes(club))!.games[0].score).toBeUndefined();
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'finish' })).toBe(c);
    expect(advanceCareerPlayedLeague(c, clubs, { kind: 'next-decision' })).toBe(c);
    const started = advanceCareerPlayedLeague(c, clubs, { kind: 'coppa', action: { kind: 'cup-start', fixture: day.fixture } });
    const resumed = parseSoccerCareerSave(serializeSoccerCareerSave(started, 1));
    expect(isSoccerCareerSave(resumed)).toBe(true);
    const live = view(resumed as CareerState)!.coppaMatch!.live!;
    expect(live.playoff.single).toBe(true);
    expect(live.playoff.firstLeg).toBeUndefined();
    expect(live.match.home).toBe(ground === 'Home');
  });

  it('keeps a later feeder result private until Inter and Genoa have played', () => {
    const c = nextCup(open('Roma'));
    const fixture = view(c)!.coppaMatch!.day.fixture;
    const sim = { kind: 'coppa', action: { kind: 'sim', fixture } } as const;
    const reviewed = advanceCareerPlayedLeague(c, clubs, sim);
    expect(advanceCareerPlayedLeague(reviewed, clubs, sim)).toBe(reviewed);
    const waiting = advanceCareerPlayedLeague(reviewed, clubs, { kind: 'coppa', action: { kind: 'continue', fixture } });
    const v = view(waiting)!;
    expect(v.coppaWaiting).toBe('Quarter-final');
    expect(v.coppaMatch).toBeUndefined();
    expect(v.coppa![1].some(t => t.teams.includes('Roma'))).toBe(false);
    const next = view(nextCup(waiting))!;
    expect(next.coppaWaiting).toBeUndefined();
    expect(next.coppaMatch!.day).toMatchObject({ single: true, round: 'Quarter-final', ground: 'Away', afterLeague: 19 });
    expect(next.coppa![1].some(t => t.teams.includes('Roma'))).toBe(true);
    const held = c.pendingPlayedLeague!;
    expect(coppaSession(held.ledger, { ...held.coppa!, entries: [{ fixture: next.coppaMatch!.day.fixture, sim: true }] })).toBeNull();
  });

  it('does not put an eliminated club back into the tournament', () => {
    const v = view(open('Atalanta'))!;
    expect(v.coppaMatch).toBeUndefined();
    expect(v.coppaWaiting).toBeUndefined();
    expect(v.coppa!.flat().some(t => t.teams.includes('Atalanta'))).toBe(false);
  });
});

describe('Later Italian cups', () => {
  it.each([
    [2009, 'Inter Milan', 'Livorno', 16, '16 Dec 2009'],
    [2009, 'Genoa', 'Catania', 18, '13 Jan 2010'],
    [2009, 'Catania', 'Genoa', 19, '13 Jan 2010'],
    [2018, 'Inter Milan', 'Benevento', 19, '13 Jan 2019'],
  ] as const)('opens %i for %s after that club’s own league games', (year, club, opponent, afterLeague, date) => {
    const current = open(club, 'new', year, 2018);
    const old = open(club, 'new', year, 2008);
    expect(old.pendingPlayedLeague!.ledger).toEqual(current.pendingPlayedLeague!.ledger);
    expect(view(old)?.coppa).toBeUndefined();
    expect(view({ ...old, historicalCoppaThrough: 2018 })).toBeNull();
    expect(view({ ...current, historicalCoppaThrough: 2008 })).toBeNull();
    const opening = nextCup(current);
    const day = view(opening)!.coppaMatch!.day;
    expect(day).toMatchObject({ opponent, afterLeague, date, single: true });
    expect(view(opening)!.roundsPlayed).toBe(afterLeague);
    const restored = parseSoccerCareerSave(serializeSoccerCareerSave(opening, 1));
    expect(isSoccerCareerSave(restored)).toBe(true);
    expect(view(restored as CareerState)!.coppaMatch!.day).toEqual(day);
  });

  it('stops after the supported season and leaves unmarked draws unchanged', () => {
    for (let year = 2009; year <= 2019; year++) {
      const c = open('Inter Milan', 'new', year, 2018);
      const { ledger } = c.pendingPlayedLeague!;
      expect(drawCoppa(ledger, 2008)).toBeNull();
      expect(drawCoppa(ledger)).toBeNull();
      if (year === 2019) {
        expect(view(c)!.coppa).toBeUndefined();
        expect(drawCoppa(ledger, 2018)).toBeNull();
      } else {
        expect(view(c)!.coppa![0]).toHaveLength(8);
        expect(coppaField(ledger, undefined, 2018)!.flat().flatMap(t => t.legs)).toHaveLength(17);
      }
    }
  });
});

it.each([2019, 2020, 2021, 2022, 2023, 2024, 2025])('keeps the previous calendar out of the %i draw', year => {
  const previous = open('Inter Milan', 'new', year, 2018);
  const extended = open('Inter Milan', 'new', year, 2025);
  expect(view(previous)?.coppa).toBeUndefined();
  expect(view(extended)?.coppa?.[0]).toHaveLength(8);
  expect(extended.pendingPlayedLeague!.ledger).toEqual(previous.pendingPlayedLeague!.ledger);
  expect(view({ ...extended, historicalCoppaThrough: 2018 })).toBeNull();
  expect(view({ ...previous, historicalCoppaThrough: 2025 })).toBeNull();
  const draw = coppaField(extended.pendingPlayedLeague!.ledger, undefined, 2025)!;
  expect(coppaGround(draw[3][0], 'Inter Milan', 3, 0)).toBe(year === 2020 ? 'Reggio Emilia' : 'Rome');
  const kickoff = nextCup(extended);
  const loaded = parseSoccerCareerSave(serializeSoccerCareerSave(kickoff, 1)) as CareerState;
  expect(isSoccerCareerSave(loaded)).toBe(true);
  expect(view(loaded)!.coppaMatch!.day).toEqual(view(kickoff)!.coppaMatch!.day);
});
