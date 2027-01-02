import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { useClubManager } from '@/hooks/useClubManager';
import {
  SAVE_KEY, applyTargets, buildMarket, careerLeagueOf, loadCareer, matchRuleOf, openingGermanField,
  registerLeagueOverrides, startCareer, trimCareer, worldLeagueDefs, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { ensureAllEraRosters, historicGermanData } from '@/lib/clubManagerEras';
import { summerFinanceQuote } from '@/lib/clubManagerSummerForecast';
import { germanDivisionClock } from '@/lib/clubManagerGermanClock';
import { germanChallengers } from '@/lib/clubManagerGermanMembership';
import { keyedRng } from '@/lib/keyedRng';
import { saveFence } from '@/lib/saveFence';

vi.mock('@/lib/completions', () => ({
  recordCompletion: vi.fn(), recordActivity: vi.fn(), recordStreakDay: vi.fn(),
}));
const options = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalMatchdayCover: 1 } as const;
const open = (year: number, club: string) =>
  startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, options);
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
const reset = () => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
};
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  reset();
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('historical appointment'));
});
afterEach(reset);

it('projects the three automatic places through 2007 and leaves the 2008 playoff open without changing either league', () => {
  const lower = open(2005, 'Bochum');
  const upper = open(2005, 'Bayern Munich');
  const first = 'Bundesliga', second = '2. Bundesliga';
  const world = worldLeagueDefs(upper).map(l => l.id);
  expect(world).not.toContain('zweite2005');
  expect(summerFinanceQuote(upper, 18)).toMatchObject({ division: second, divisionBasis: 'projected' });
  expect(worldLeagueDefs(upper).map(l => l.id)).toEqual(world);
  expect(upper.leagueOverrides?.zweite2005).toBeUndefined();
  for (const state of [lower, upper]) {
    const bottom = state.clubName === 'Bochum';
    const edge = bottom ? 3 : 16;
    const destination = bottom ? first : second;
    const current = bottom ? second : first;
    const before = JSON.stringify(state);
    const early = { ...state, season: 3 };
    const later = { ...state, season: 4 };
    expect(summerFinanceQuote(early, edge)).toMatchObject({ division: destination, divisionBasis: 'projected' });
    expect(summerFinanceQuote(later, edge)).toMatchObject({ division: current, divisionBasis: 'playoff' });
    expect(summerFinanceQuote(later, bottom ? 2 : 17)).toMatchObject({ division: destination, divisionBasis: 'projected' });
    expect(summerFinanceQuote(later, bottom ? 4 : 15)).toMatchObject({ division: current, divisionBasis: 'projected' });
    expect(JSON.stringify(state)).toEqual(before);
    expect(careerLeagueOf(state).name).toBe(current);
  }
});

it.each([2005, 2010, 2015, 2020])('opens a second-tier squad in the played %i world with the right league rules', year => {
  const era = 'era' + year;
  const second = 'zweite' + year;
  const first = 'bundesliga' + year;
  const name = year === 2020 ? 'St. Pauli' : '1860 München';
  const s = reload(open(year, name))!;
  expect(s.historicalGermanOpening).toBe(1);
  expect(s.leagueOverrides).toEqual(openingGermanField(era));
  expect(careerLeagueOf(s).id).toBe(second);
  expect(s.leagueClubs.slice().sort()).toEqual(germanChallengers(year));
  expect(s.calendar.filter(e => e.type === 'league')).toHaveLength(34);
  expect(s.world?.[first].table).toHaveLength(18);
  expect(s.world?.[second]).toBeUndefined();
  expect(germanDivisionClock(s)).toBeNull();
  expect(matchRuleOf(s)).toEqual({ subs: year < 2020 ? 3 : 5, stops: year < 2020 ? null : 3, partial: false });
  expect(applyTargets(s)).toHaveLength(115);
  const opening = historicGermanData!.germanSide(year, s.worldSeed!, name, 0)!;
  expect(s.squad.filter(p => !p.isYouth).map(p => [p.worldRosterKey, p.name, p.age, p.rating]).sort())
    .toEqual(opening.map(p => [p.worldRosterKey, p.n, p.a, p.r]).sort());
  const entrants = s.cupBracket!.flatMap(t => [t.home, t.away]);
  expect(new Set(entrants).size).toBe(16);
  expect(entrants.filter(club => club === name)).toHaveLength(1);
  expect(entrants.some(club => s.leagueOverrides![first].includes(club))).toBe(true);
  const market = buildMarket(s);
  expect(new Set(market.filter(p => s.leagueClubs.includes(p.club)).map(p => p.club)).size).toBe(17);
  expect(market.some(p => p.club === name)).toBe(false);
});

it('uses career-local academy IDs across other starts, elapsed time and reloads', () => {
  const random = vi.mocked(Math.random);
  const now = vi.spyOn(Date, 'now').mockReturnValue(1800000000000);
  const repeat = () => {
    random.mockImplementation(keyedRng('first-german|2005|Energie Cottbus'));
    return reload(open(2005, 'Energie Cottbus'))!;
  };
  const first = repeat();
  expect(first.squad.some(p => p.isYouth)).toBe(true);
  open(2015, '1860 München');
  open(2005, 'Bayern Munich');
  now.mockReturnValue(1801000000000);
  const second = repeat();
  expect(second.squad).toEqual(first.squad);
  expect(second.xiIds).toEqual(first.xiIds);
  expect(second.cupBracket).toEqual(first.cupBracket);
  expect(second.worldSeed).toBe(first.worldSeed);
});

it('requires both saved tables to contain their actual opening members before the first promotion', () => {
  const s = open(2005, '1860 München');
  expect(reload({ ...s, historicalGermanOpening: undefined })).toBeNull();
  expect(reload({ ...s, historicalGermanPyramid: undefined })).toBeNull();
  expect(reload({ ...s, leagueOverrides: undefined })).toBeNull();
  expect(reload({ ...s, table: s.table.slice(1) })).toBeNull();
  const top = s.world!.bundesliga2005;
  expect(reload({ ...s, world: { ...s.world, bundesliga2005: { ...top, table: s.table } } })).toBeNull();
  const field = openingGermanField('era2005')!;
  const a = field.bundesliga2005, b = field.zweite2005;
  [a[1], b[2]] = [b[2], a[1]];
  expect(reload({ ...s, leagueOverrides: field })).toBeNull();
  expect(reload(s)?.leagueOverrides).toEqual(openingGermanField('era2005'));
});

it('uses the real picker hook and persists a 2015 job without changing a first-tier start', async () => {
  const { result } = renderHook(() => useClubManager());
  await waitFor(() => expect(result.current.phase).toBe('clubSelect'));
  act(() => result.current.chooseClub('1860 München', 'era2015'));
  act(() => result.current.confirmClub('era2015'));
  await waitFor(() => expect(result.current.phase).toBe('hub'));
  const s = loadCareer()!;
  expect(s.clubName).toBe('1860 München');
  expect(s.historicalGermanOpening).toBe(1);
  expect(s.squad.some(p => p.name === 'Christopher Schindler')).toBe(true);
  expect(s.squad.some(p => p.name === 'Daniel Baier')).toBe(false);
  const top = reload(open(2015, 'Bayern Munich'))!;
  expect(top.historicalGermanOpening).toBeUndefined();
  expect(worldLeagueDefs(top).flatMap(l => l.clubs)).toHaveLength(98);
  expect(worldLeagueDefs(s).flatMap(l => l.clubs)).toHaveLength(116);
  expect(careerLeagueOf(s).id).toBe('zweite2015');
});

it('compares 72 second-tier rosters and switches divisions without adding them to old careers', () => {
  let players = 0;
  for (const year of [2005, 2010, 2015, 2020]) for (const club of germanChallengers(year)!) {
    const edition = clubEditions(club, true).find(e => e.startYear === year)!;
    const sheet = openingSnapshot(edition)!;
    expect(sheet.leagueId).toBe('zweite' + year);
    expect(sheet.partial).toBe(true);
    expect(sheet.europeanPlace).toBe(false);
    expect(sheet.rule.subs).toBe(year < 2020 ? 3 : 5);
    players += sheet.players.length;
  }
  expect(players).toBe(1572);
  expect(clubEditions('Hamburg', true).map(e => e.leagueId)).toContain('bundesliga2005');
  expect(clubEditions('Hamburg', true).map(e => e.leagueId)).toContain('zweite2020');
  expect(clubEditions('1860 München')).toHaveLength(0);
});
