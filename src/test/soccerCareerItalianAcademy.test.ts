import { afterEach, expect, it, vi } from 'vitest';
import { adjustClubsForYear } from '@/lib/careerEras';
import { FALLBACK_CLUBS as clubs, acceptOffer, advanceProSeason, advanceYouthYear, careerPlayedDivision,
  determineTransferSituation, initCareer, italianAcademyClubs, readPendingPlayedLeague, type CareerState } from '@/lib/soccerCareerEngine';
import { academyCohortPreview, withAcademyCohortChoice } from '@/lib/soccerCareerAcademyCohort';
import { clubCupEntry, currentCupClub, entryReason } from '@/lib/soccerCareerCupEntry';
import { clubKeyOf } from '@/lib/soccerCareerLeagueWorld';
import { leagueKeyInYear, leagueSeasonLine } from '@/lib/soccerCareerLeague';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';

afterEach(() => vi.restoreAllMocks());
function seed(n: number) {
  vi.spyOn(Math, 'random').mockImplementation(() => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296));
}

function reopen(s: CareerState) {
  const saved = parseSoccerCareerSave(serializeSoccerCareerSave(s, 1));
  if (!isSoccerCareerSave(saved)) throw Error('Invalid academy save');
  return saved as CareerState;
}

function youth(club: string, year: number, age?: 13, country = 'Italy') {
  seed(2311597295);
  const player = initCareer('Gio Ferri', country, 'ST', '2000-04',
    { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 },
    81, year, clubs, null, 88, null, null, club, age);
  return reopen({ ...player, historicalSerieA: 1, historicalLeagueFields: 1 });
}

function graduate(start: CareerState) {
  let state = start;
  seed(12309);
  while (state.age < 17) state = reopen(advanceYouthYear(state, clubs));
  const home = state.pendingOffers.filter(o => o.isHomegrown);
  expect(home).toHaveLength(1);
  expect(home[0].club.name).toBe(start.academyClubName);
  seed(12310);
  return reopen(acceptOffer(state, home[0]));
}

function play(state: CareerState) {
  seed(11422);
  return reopen(advanceProSeason(state, clubs, true, false, false, true));
}

it('keeps a promoted Pisa academy player at Pisa from age 13 through an opening match and reload', () => {
  const c = youth('Pisa', 2020, 13);
  expect(c.academyClubName).toBe('Pisa');
  expect(c.currentLeague).toBe('');
  const signed = graduate(c);
  expect(signed.seasons.map(r => r.year)).toEqual([2020, 2021, 2022, 2023, 2024]);
  expect(signed.currentLeague).toBe('Serie A');
  expect(readPendingPlayedLeague(play(signed))).toMatchObject({ year: 2025, club: 'Pisa', league: 'Serie A', totalRounds: 38 });
});

it('keeps the home contract but leaves Juventus out of the 2006 top flight', () => {
  for (const age of [13, undefined] as const) {
    const signed = graduate(youth('Juventus', age === 13 ? 2001 : 2004, age));
    expect(signed.currentClub).toBe('Juventus');
    expect(signed.currentLeague).toBe('');
    expect(careerPlayedDivision(signed, clubs)).toBeNull();
    const outside = play(signed);
    expect(readPendingPlayedLeague(outside)).toBeNull();
    expect(outside.seasons.at(-1)?.year).toBe(2006);
    expect(clubCupEntry(outside, 2007, currentCupClub(outside))).toMatchObject({ status: 'out', reason: 'absent' });
    const returned = play({ ...outside, phase: 'playing' });
    expect(returned.currentLeague).toBe('Serie A');
    expect(readPendingPlayedLeague(returned)).toMatchObject({ year: 2007, club: 'Juventus', league: 'Serie A' });
  }
});

it('updates the youth label before the senior offer on the Juventus return', () => {
  const c = youth('Juventus', 2005);
  expect(c.currentLeague).toBe('Serie A');
  const offers = advanceYouthYear(c, clubs);
  expect(offers.currentLeague).toBe('');
  const home = offers.pendingOffers.find(o => o.isHomegrown)!;
  expect(leagueSeasonLine(home.club, 2007)).toBe('Serie A, 2007-08');
  expect(careerPlayedDivision(acceptOffer(offers, home), clubs)).toBe('Serie A');
});

it('keeps home and trial contracts distinct even at a club outside the market pool', () => {
  const c = youth('Carpi', 2013);
  const cohort = academyCohortPreview(c, clubs);
  expect(cohort?.academy).toBe('Carpi');
  const trial = reopen(withAcademyCohortChoice(c, clubs, 'trial'));
  const offers = advanceYouthYear(trial, clubs);
  expect(offers.pendingOffers.filter(o => o.club.name === cohort?.trialClub)).toHaveLength(1);
  expect(offers.pendingOffers.filter(o => o.club.name === 'Carpi' && o.isHomegrown)).toHaveLength(1);
  expect(offers.pendingOffers.find(o => o.club.name === cohort?.trialClub)?.contractYears).toBe(1);
  expect(adjustClubsForYear(clubs, 2015).some(c => c.name === 'Carpi')).toBe(false);
});

it('validates the debut year, country and spelling without changing modern profiles', () => {
  for (const year of [1999, 2000, 2024, 2026, NaN, 2014.5]) expect(italianAcademyClubs(year, 16)).toHaveLength(0);
  expect(italianAcademyClubs(2004, 16).some(c => c.name === 'Juventus')).toBe(false);
  expect(italianAcademyClubs(2005, 16).some(c => c.name === 'Juventus')).toBe(true);
  expect(italianAcademyClubs(2015, 16).find(c => c.name === 'SPAL')?.league).toBe('');
  expect(leagueSeasonLine({ name: 'SPAL', league: 'Serie A' }, 2017)).toBe('Serie A, 2017-18');
  const pisa = clubs.find(c => c.name === 'Pisa')!;
  expect(leagueKeyInYear(pisa, 2025)).toBeNull();
  expect(leagueKeyInYear(pisa, 2026)).toBe('Serie B');
  expect(youth('Pisa', 2022).academyClubName).not.toBe('Pisa');
  expect(youth('Pisa', 2023, undefined, 'Spain').academyClubName).not.toBe('Pisa');
  expect(youth('Pisa', 2023, undefined, 'Spain').italianAcademyYear).toBeUndefined();
});

it('rejects fabricated or mismatched archived placements and preserves old offers', () => {
  const c = youth('Pisa', 2023);
  expect(c.academyClubName).toBe('Pisa');
  for (const patch of [{ italianAcademyYear: undefined }, { italianAcademyYear: 2024 },
    { nationality: 'Spain' }, { currentClub: 'Roma Youth' }, { academyClubName: 'Empoli' }]) {
    const s = reopen({ ...c, ...patch });
    expect(advanceYouthYear(s, clubs).pendingOffers.some(o => o.club.name === 'Pisa')).toBe(false);
  }
  const legacy = reopen({ ...youth('Juventus', 2004), italianAcademyYear: undefined });
  expect(graduate(legacy).currentLeague).toBe('Serie A');
});

it.each([['Pisa', 'Serie B'], ['Hellas Verona', 'Serie B'], ['Napoli', 'Serie A'], ['Cremonese', 'Serie B']])(
  'hands %s to the 2026 league world once without an offer to its own alias', (name, league) => {
    const signed = graduate(youth(name, 2023));
    expect(signed.currentClub).toBe(name);
    const row = { ...signed.seasons.at(-1)!, year: 2025, type: 'playing' as const, club: name };
    const ready = reopen({ ...signed, seasons: [...signed.seasons, row] });
    expect(careerPlayedDivision(ready, clubs)).toBe(league);
    const next = play(ready);
    expect(next.currentLeague).toBe(league);
    const live = readPendingPlayedLeague(next)!;
    expect(live).toMatchObject({ year: 2026, league });
    expect(live.table.filter(r => clubKeyOf(r.club) === clubKeyOf(name))).toHaveLength(1);
    expect(next.pendingPlayedLeague?.ledger.italianCalendar).toBeUndefined();
    seed(778);
    for (let i = 0; i < 24; i++) {
      const market = determineTransferSituation({ ...ready, overall: 53, contractYearsLeft: 1 }, clubs);
      if (market.type !== 'contract_expiry') throw Error('Expected an expiring deal');
      expect(market.offers.some(o => clubKeyOf(o.club.name) === clubKeyOf(name))).toBe(false);
    }
  });

it.each([
  ['Juventus', 2006, 'out'], ['Juventus', 2007, 'out'], ['Chievo Verona', 2006, 'draw'],
  ['AC Milan', 2006, 'draw'], ['AC Milan', 2007, 'in'], ['Lazio', 2007, 'draw'],
  ['Udinese', 2012, 'draw'], ['Napoli', 2017, 'draw'], ['Napoli', 2018, 'in'],
  ['Bologna', 2024, 'in'], ['Bologna', 2025, 'out'], ['Atalanta', 2025, 'in'],
] as const)('uses the real entry route for %s in %i before the first senior match', (name, year, status) => {
  const c = graduate(youth(name, year - 2));
  const club = currentCupClub(c);
  const entry = clubCupEntry(c, year, club);
  expect(entry).toMatchObject({ reason: 'opening', league: 'Serie A', status });
  expect(clubCupEntry(c, year, { ...club, tier: 5 - club.tier }).status).toBe(status);
  if (status === 'draw') expect(entryReason(entry, club.tier)).toContain('qualifier');
  for (const changed of [{ italianAcademyYear: undefined }, { historicalSerieA: undefined },
    { seasons: c.seasons.map(row => ({ ...row, year: row.year - 1 })) }]) {
    expect(clubCupEntry({ ...c, ...changed }, year, club).reason).not.toBe('opening');
  }
});
