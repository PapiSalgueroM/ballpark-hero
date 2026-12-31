import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  careerRoundPairs, engineRegistrations, ensureAllEraRosters, goldenBootTable, loadCareer,
  myLeagueMatchesLeft, playNextEntry, restoreEngineRegistrations, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { germanOfferRecord } from '@/lib/clubManagerGermanAppointment';
import { keyedRng } from '@/lib/keyedRng';

const prior = engineRegistrations();
const id = 'laliga2015', club = 'Real Madrid';
const save = (s: CareerState) => JSON.stringify(trimCareer(s));
const open = (team: string, calendar = true) =>
  startCareer(team, 'era2015', undefined, undefined, undefined, undefined,
    calendar ? CAREER_RULES : { ...CAREER_RULES, historicalSpanishCalendar: undefined });
function pending(s: CareerState, target = club, league = id): CareerState {
  const offer = { club: target, league, tier: 1 as const, season: 1, week: s.week, matchesLeft: 0,
    roll: 0, status: 'accepted' as const };
  return { ...s, jobHunt: { open: offer, cooldowns: [], sentSeason: 1, sent: 1, summerMove: null } };
}
let snapshot: string, original: string;
beforeAll(async () => {
  await ensureAllEraRosters();
  const random = Math.random;
  function play(dated: boolean) {
    restoreEngineRegistrations(prior);
    Math.random = keyedRng('Spanish job from France');
    let s = dated ? open('Lyon') : startCareer('Lyon', 'era2015', undefined, undefined, undefined, undefined,
      { ...CAREER_RULES, editionFixtureDates: undefined });
    expect(s.leagueClubs).toContain('Lyon');
    expect(myLeagueMatchesLeft(s)).toBe(38);
    while (s.week < 15) s = playNextEntry(s, { skipHalftime: true }).state;
    return save(pending(s));
  }
  try {
    original = play(false);
    snapshot = play(true);
  } finally {
    Math.random = random;
    restoreEngineRegistrations(prior);
  }
});
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Arriving in Madrid')); });
afterEach(() => {
  vi.restoreAllMocks();
  restoreEngineRegistrations(prior);
});

it('keeps French results and the next random draw independent of the background Spanish schedule', () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 7, 1));
  const play = (archive: boolean) => {
    restoreEngineRegistrations(prior);
    vi.mocked(Math.random).mockImplementation(keyedRng('Lyon unaffected by the draw in Spain'));
    let s = open('Lyon', archive);
    while (s.week < 13) s = playNextEntry(s, { skipHalftime: true }).state;
    return { table: s.table, cup: s.cupBracket, draw: Math.random(), spain: s.pairResults?.[id] };
  };
  const generated = play(false), historical = play(true);
  expect(historical.spain).toBeDefined();
  expect(historical.spain).not.toEqual(generated.spain);
  expect(historical.draw).toBe(generated.draw);
  expect(historical.table).toEqual(generated.table);
  expect(historical.cup).toEqual(generated.cup);
});

it.each(['whole rounds', 'dated matches'])('saves the original La Liga draw from abroad, keeping the incoming club and cup records after a reload (%s)', mode => {
  const foreign = loadCareer(mode === 'whole rounds' ? original : snapshot)!;
  const league = foreign.world![id];
  const reference = open('Barcelona');
  for (let r = 0; r < 38; r++) {
    expect(careerRoundPairs(foreign, r, league.fixtureClubs, id)).toEqual(careerRoundPairs(reference, r));
  }
  const before = JSON.stringify(foreign);
  const record = germanOfferRecord(foreign, club)!;
  expect(record.league).toBe('La Liga');
  if (mode === 'whole rounds') {
    expect(foreign.editionDates).toBeUndefined();
    expect(record.games).toBe(league.round);
  } else {
    // Madrid played on Saturday. The eighth round ended on Monday.
    expect(foreign.editionDates?.resume?.date).toBe(20151017);
    expect(league.round).toBe(7);
    expect(record.games).toBe(8);
    expect(foreign.pairResults![id]['Real Madrid|Levante']).toBeDefined();
    expect(foreign.pairResults![id]['Sporting Gijón|Granada']).toBeUndefined();
  }
  expect(record.points).toBe(league.table.find(row => row.club === club)?.pts);
  expect(record.player?.goals).toBeGreaterThan(0);
  const joined = loadCareer(save(joinClubNow(foreign)!))!;
  expect(joined.leagueClubs).toContain(club);
  expect(joined.table).toEqual(league.table);
  expect(joined.pairResults).toEqual(foreign.pairResults);
  expect(joined.domesticCupScorers).toEqual(foreign.spanishAwayCup!.scorers);
  expect(joined.cupBracket).toEqual(foreign.spanishAwayCup!.bracket.map(t => ({
    ...t, mine: [t.home, t.away].includes(club),
  })));
  expect(joined.spanishAwayCup).toBeUndefined();
  expect(goldenBootTable(joined, 600)).toContainEqual(expect.objectContaining({
    name: record.player!.name, club, goals: record.player!.goals,
  }));
  expect(JSON.stringify(foreign)).toBe(before);
});

it('refuses immediate entry when a played score, table, scorer, cup or fixture slot cannot be reconciled', () => {
  const changes = [
    (s: CareerState) => { s.world![id].table[0].pts++; },
    (s: CareerState) => { const pairs = s.pairResults![id]; delete pairs[Object.keys(pairs)[0]]; },
    (s: CareerState) => { s.world![id].recordedBook!.s = 'changed'; },
    (s: CareerState) => { delete s.world![id].recordedBook; },
    (s: CareerState) => { s.world![id].fixtureClubs![0] = 'Lyon'; },
    (s: CareerState) => { s.spanishAwayCup!.bracket[0].winner = 'Lyon'; },
    (s: CareerState) => { s.spanishAwayCup!.scorers!.unresolved++; },
    (s: CareerState) => { delete s.spanishAwayCup; },
  ];
  for (const damage of changes) {
    const s = loadCareer(snapshot)!;
    damage(s);
    const before = JSON.stringify(s);
    expect(germanOfferRecord(s, club)).toBeNull();
    expect(joinClubNow(s)).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
  }
});

it('rejects conflicting archive flags and a foreign team in the cup without opting old saves in', () => {
  const s = loadCareer(snapshot)!;
  expect(loadCareer(save({ ...s, historicalSpanishCalendar: 1 }))).toBeNull();
  expect(loadCareer(save({ ...s, season: 2 }))).toBeNull();
  s.spanishAwayCup!.bracket[0].home = 'Arsenal';
  expect(loadCareer(save(s))).toBeNull();
  const old = loadCareer(save(open('AC Milan', false)))!;
  expect(old.historicalSpanishWorld).toBeUndefined();
  expect(old.spanishAwayCup).toBeUndefined();
  expect(germanOfferRecord(old, club)).toBeUndefined();
});

it('keeps Spain intact when a second foreign club hires the manager first', () => {
  const source = loadCareer(snapshot)!;
  const moved = loadCareer(save(joinClubNow(pending(source, 'AC Milan', 'seriea2015'))!))!;
  expect(moved.clubName).toBe('AC Milan');
  expect(moved.world![id]).toEqual(source.world![id]);
  expect(moved.spanishAwayCup).toEqual(source.spanishAwayCup);
  expect(moved.pairResults![id]).toEqual(source.pairResults![id]);
  const arrived = loadCareer(save(joinClubNow(pending(moved))!))!;
  expect(arrived.table).toEqual(source.world![id].table);
  expect(arrived.pairResults![id]).toEqual(source.pairResults![id]);
});
