import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, careerLeagueOf, careerPlace, englishOpeningBoard, eraClubDefFor, loadCareer,
  openingEnglishField, registerLeagueOverrides, roundPairs, seasonExpectation, sortedLeagueTable, startCareer,
  trimCareer, worldLeagueDefs, type CareerState,
} from '@/lib/clubManager';
import { englishDivisionSquad, ensureAllEraRosters } from '@/lib/clubManagerEras';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { leagueOne2020, leagueTwo2020 } from '@/lib/clubManagerEnglishMovement';
import { lowerEnglishSquad2020, nationalClubs2020 } from '@/lib/clubManagerNationalLeague';
import { keyedRng } from '@/lib/keyedRng';

const options = { historicalGermanPyramid: 1, historicalGermanTier: 1, historicalEnglishPyramid: 1,
  historicalAcademyIds: 1, historicalMatchdayCover: 1 } as const;
const start = (year: number, club: string, openingEnglishSeed: number) =>
  startCareer(club, 'era' + year, undefined, undefined, undefined, undefined, { ...options, openingEnglishSeed });
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('direct English start'));
});
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it.each([
  [2005, 'Leeds United', 0], [2010, 'Coventry City', 143],
  [2015, 'Ipswich Town', 4294967295], [2020, 'Sheffield Wednesday', 143],
] as const)('starts the %i Championship with the actual draw shown in the picker', (year, name, seed) => {
  const era = 'era' + year;
  const lower = 'championship' + year;
  const board = englishOpeningBoard(era, seed);
  const chosen = board.get(name)!;
  const field = openingEnglishField(era)!;
  const s = read(start(year, name, seed))!;
  expect(s.worldSeed).toBe(seed);
  expect(s.leagueOverrides).toEqual(field);
  expect(s.historicalGermanOpening).toBeUndefined();
  expect(careerLeagueOf(s).id).toBe(lower);
  expect(s.calendar.filter(e => e.type === 'league')).toHaveLength(46);
  expect(entryDatesOf(s)[0]).toMatchObject({ y: year, m: year === 2020 ? 9 : 8 });
  const expected = englishDivisionSquad(era, seed, field[lower], name, 0);
  expect(s.squad.map(p => [p.worldRosterKey, p.name, p.position, p.age, p.rating]).sort())
    .toEqual(expected.map(p => [p.worldRosterKey, p.n, p.p, p.a, p.r]).sort());
  const def = eraClubDefFor(name, era, s);
  expect(s.budget).toBe(def.budget);
  expect(s.boardObjectives.find(o => o.id === 'league')).toMatchObject({ target: chosen.target, label: chosen.label });
  expect(seasonExpectation(s, def)).toBe(chosen.rank);
  expect(seasonExpectation({ ...s, squad: s.squad.slice(3) }, def)).toBe(chosen.rank);
  expect(seasonExpectation({ ...s, season: 2 }, def)).toBe(def.expectation);
  expect(s.clubStrengths[name]).toBe(chosen.rating);
  expect(s.table.find(r => r.club === name)?.pts).toBe(0);
  expect(sortedLeagueTable(s).find(r => r.club === name)?.pts).toBe(year === 2020 ? -6 : 0);
  expect(buildMarket(s).some(p => p.club === name)).toBe(false);
});

it('rounds a best eleven once when the strength ends in a rounded half point', () => {
  const field = openingEnglishField('era2020')!;
  const clubs = field.championship2020;
  let halfPoints = 0;
  for (const seed of [143, 902]) {
    const board = englishOpeningBoard('era2020', seed);
    for (const name of clubs) {
      const ratings = englishDivisionSquad('era2020', seed, clubs, name, 0).map(p => p.r).sort((a, b) => b - a);
      const total = ratings.slice(0, 11).reduce((sum, r) => sum + r, 0);
      const row = board.get(name)!;
      expect(row.displayRating).toBe(Math.round(total / 11));
      if (total % 11 === 5) {
        expect(row.displayRating).toBe(Math.round(row.rating) - 1);
        halfPoints++;
      }
    }
  }
  expect(halfPoints).toBeGreaterThan(0);
});

it('keeps the preview draw with its slot when another job is opened', () => {
  const a = start(2010, 'Swansea City', 42);
  const b = start(2010, 'Swansea City', 43);
  expect(a.squad.map(p => p.name)).not.toEqual(b.squad.map(p => p.name));
  const again = read(a)!;
  expect(again.worldSeed).toBe(42);
  expect(again.squad.map(p => p.worldRosterKey)).toEqual(a.squad.map(p => p.worldRosterKey));
  expect(careerPlace(again)?.home).toBe('Wales');
  expect(again.cupBracket).toEqual(a.cupBracket);
});

it('rejects mismatched divisions and keeps the previous unlinked top flight untouched', () => {
  const s = start(2020, 'Sheffield Wednesday', 12);
  const top = s.world!.premier2020;
  expect(read({ ...s, world: { ...s.world, premier2020: { ...top, table: top.table.slice(1) } } })).toBeNull();
  expect(read({ ...s, table: s.table.slice(1) })).toBeNull();
  expect(read({ ...s, leagueOverrides: openingEnglishField('era2010') })).toBeNull();
  expect(read({ ...s, historicalEnglishPyramid: undefined })).toBeNull();
  const old = read(startCareer('Everton', 'era2020'))!;
  expect(old.historicalEnglishPyramid).toBeUndefined();
  expect(worldLeagueDefs(old).map(l => l.id)).not.toContain('championship2020');
  expect(englishOpeningBoard('now', 42).size).toBe(0);
  expect(careerLeagueOf(read(s)!).id).toBe('championship2020');
});

it('keeps 2020 English openings distinct without changing an existing Championship career', () => {
  const seed = 143;
  const old = start(2020, 'Sheffield Wednesday', seed);
  const field = openingEnglishField('era2020')!;
  const divisions = [field.championship2020, leagueOne2020, leagueTwo2020, nationalClubs2020];
  const keys = new Map<string, string>();
  for (const year of [0, 1, 20]) {
    const names = new Set<string>(), ids = new Set<string>();
    const averages = divisions.map((clubs, i) => {
      const active = year && i === 3 ? [...clubs, 'Dover Athletic'] : clubs;
      const totals = active.map(club => {
        const squad = i ? lowerEnglishSquad2020(seed, club, year)!
          : englishDivisionSquad('era2020', seed, clubs, club, year);
        expect(squad).toHaveLength(24);
        expect(squad.filter(p => p.p === 'GK')).toHaveLength(3);
        for (const p of squad) {
          const key = JSON.stringify(['era2020', club, p.n, p.p, 2020 + year - p.a, p.since]);
          if (!p.g || p.worldRosterKey !== key || (keys.has(p.n) && keys.get(p.n) !== key)) throw Error(p.n);
          keys.set(p.n, key);
          names.add(p.n);
          ids.add(key);
        }
        return squad.map(p => p.r).sort((a, b) => b - a).slice(0, 11).reduce((a, b) => a + b, 0);
      });
      return totals.reduce((a, b) => a + b, 0) / (11 * active.length);
    });
    expect(ids.size).toBe((year ? 95 : 94) * 24);
    expect(names.size).toBe(ids.size);
    for (let i = 1; i < averages.length; i++) expect(averages[i]).toBeLessThan(averages[i - 1]);
  }
  const side = lowerEnglishSquad2020(seed, 'Oxford United', 0)!;
  const first = side[0].r;
  side[0].r--;
  expect(lowerEnglishSquad2020(seed, 'Oxford United', 0)![0].r).toBe(first);
  expect(lowerEnglishSquad2020(seed, 'Dover Athletic', 0)).toBeNull();
  expect(lowerEnglishSquad2020(seed, 'Macclesfield Town', 0)).toBeNull();
  const again = read(old)!;
  expect(again.leagueOverrides).toEqual(field);
  expect(again.squad.map(p => p.worldRosterKey)).toEqual(old.squad.map(p => p.worldRosterKey));
});

it.each([leagueOne2020, leagueTwo2020].map((clubs, i) => ({ clubs, tier: i + 3 })))('pairs tier $tier once per venue over 46 rounds', ({ clubs }) => {
  const games = new Set<string>();
  for (let round = 0; round < 46; round++) {
    const pairs = roundPairs([...clubs], round, true);
    expect(pairs.flat().sort()).toEqual([...clubs].sort());
    for (const [home, away] of pairs) games.add(home + '|' + away);
  }
  expect(games.size).toBe(552);
});
