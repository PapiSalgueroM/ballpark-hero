import { afterEach, expect, it, vi } from 'vitest';
import { adjustClubsForYear } from '@/lib/careerEras';
import {
  FALLBACK_CLUBS as clubs, acceptOffer, advanceProSeason, advanceYouthYear, applyRehabChoice, careerPlayedDivision,
  determineTransferSituation, initCareer, readPendingPlayedLeague, spanishAcademyClubs, type CareerState,
} from '@/lib/soccerCareerEngine';
import { leagueKeyInYear, leagueSeasonLine } from '@/lib/soccerCareerLeague';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { clubKeyOf } from '@/lib/soccerCareerLeagueWorld';

afterEach(() => vi.restoreAllMocks());

function seed(value: number) {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  });
}

function reopen(s: CareerState) {
  const restored = parseSoccerCareerSave(serializeSoccerCareerSave(s, 1));
  if (!isSoccerCareerSave(restored)) throw Error('Invalid academy save');
  return restored as CareerState;
}

function youth(name: string, start: number, age?: 13, country = 'Spain') {
  seed(2311597295);
  return initCareer('Jo Fields', country, 'ST', '2010s',
    { pace: 81, shooting: 84, passing: 82, dribbling: 84, defending: 64, physical: 79, reflexes: 61 },
    81, start, clubs, null, 88, null, null, name, age);
}

function signing(name: string, year: number, age?: 13) {
  let player = youth(name, year - (age === 13 ? 5 : 2), age);
  seed(12309);
  while (player.age < 17) player = reopen(advanceYouthYear(player, clubs));
  const home = player.pendingOffers.filter(o => o.isHomegrown);
  expect(home).toHaveLength(1);
  expect(home[0].club.name).toBe(name);
  expect(leagueSeasonLine(home[0].club, year)).toBe('La Liga, ' + year + '-' + String(year + 1).slice(-2));
  seed(12310);
  return reopen({ ...acceptOffer(player, home[0]), historicalLeagueFields: 1,
    historicalLaLiga: 1, spanishCalendarEdition: 2 });
}

it('distinguishes academy dates, verified senior membership and the modern transfer pool', () => {
  expect(spanishAcademyClubs(2012, 16).find(c => c.name === 'Eibar')?.league).toBe('');
  expect(spanishAcademyClubs(2014, 16).find(c => c.name === 'Eibar')?.league).toBe('La Liga');
  expect(spanishAcademyClubs(2017, 16).find(c => c.name === 'Huesca')).toBeUndefined();
  expect(spanishAcademyClubs(2024, 16)).toHaveLength(0);
  expect(spanishAcademyClubs(1999, 13)).toHaveLength(0);
  const profile = clubs.find(c => c.name === 'Eibar')!;
  expect(profile.league).toBe('Segunda Division');
  expect(leagueKeyInYear(profile, 2014)).toBeNull();
  expect(adjustClubsForYear(clubs, 2014)).not.toContainEqual(profile);
  expect(leagueKeyInYear(profile, 2026)).toBe('Segunda Division');
  expect(youth('Eibar', 2011).spanishAcademyYear).toBeUndefined();
  expect(youth('Eibar', 2012, undefined, 'Italy').spanishAcademyYear).toBeUndefined();
  expect(youth('Girona', 2015).spanishAcademyYear).toBeUndefined();
});

it('keeps an old or mismatched youth save out of the dated intake', () => {
  const s = youth('Eibar', 2012);
  for (const year of [undefined, 2015]) {
    const legacy = reopen({ ...s, spanishAcademyYear: year });
    const offers = advanceYouthYear(legacy, clubs);
    expect(offers.pendingOffers.some(o => o.club.name === 'Eibar')).toBe(false);
  }
});

it('can reopen a full Huesca calendar after four academy advances', () => {
  const c = signing('Huesca', 2018, 13);
  expect(c.seasons.map(r => r.year)).toEqual([2013, 2014, 2015, 2016, 2017]);
  expect(careerPlayedDivision(c, clubs)).toBe('La Liga');
  seed(11422);
  const opening = reopen(advanceProSeason(c, clubs, true, false, false, true));
  const live = readPendingPlayedLeague(opening)!;
  expect(live).toMatchObject({ year: 2018, club: 'Huesca', league: 'La Liga', totalRounds: 38 });
  expect(new Set(live.table.map(r => r.club)).size).toBe(20);
});

it('keeps an injured debut on record and does not give relegated Huesca a 2019 La Liga matchday', () => {
  const c = signing('Huesca', 2018);
  seed(12);
  const injury = reopen(advanceProSeason(c, clubs, true, false, false, true));
  expect(injury.phase).toBe('rehab_choice');
  expect(injury.seasons[injury.seasons.length - 1]).toMatchObject({ year: 2018, injurySevere: true });
  expect(readPendingPlayedLeague(injury)).toBeNull();
  const recovered = reopen(applyRehabChoice(injury, 1));
  expect(careerPlayedDivision(recovered, clubs)).toBeNull();
  const next = advanceProSeason(recovered, clubs, true, false, false, true);
  expect(next.currentLeague).not.toBe('La Liga');
  expect(readPendingPlayedLeague(next)).toBeNull();
  expect(next.seasons.filter(r => r.year === 2018)).toHaveLength(1);
});

it('does not offer Cádiz a transfer to its modern spelling Cadiz', () => {
  const c = signing('Cádiz', 2023);
  const last = { ...c.seasons[c.seasons.length - 1], year: 2025, club: c.currentClub, type: 'playing' as const };
  const due = { ...c, seasons: [...c.seasons, last], overall: 53, contractYearsLeft: 1 };
  seed(778);
  for (let i = 0; i < 40; i++) {
    const market = determineTransferSituation(due, clubs);
    expect(market.type).toBe('contract_expiry');
    if (market.type !== 'contract_expiry') throw Error('Expected an expiring deal');
    expect(market.offers.length).toBeGreaterThan(0);
    expect(market.offers.some(o => clubKeyOf(o.club.name) === clubKeyOf(c.currentClub))).toBe(false);
  }
});
