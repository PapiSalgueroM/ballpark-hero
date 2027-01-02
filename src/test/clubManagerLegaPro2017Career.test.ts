import { expect, it, vi } from 'vitest';
import type { CareerState } from '@/lib/clubManager';
import { italianMembership, italianReturningSide, legaStrengths } from '@/lib/clubManagerItalianPyramid';
import { italianFirstClubs, italianLowerClubs } from '@/lib/clubManagerItalianSlot';
import { lega2015Arrivals, lega2016Arrivals, lega2016Groups, lega2017Arrivals, lega2017Groups, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { legaDraw, legaExchange, legaReport } from '@/lib/clubManagerLegaPro';
import { primaClubs } from '@/lib/clubManagerPrimaClubs';

const seed = 37;
const state = { season: 8, worldSeed: seed, clubStrengths: {}, italianLega2015: 1, italianLega2016: 1, italianLega2017: 1 } as const;
const established = [...primaClubs, ...legaArrivals, ...lega2015Arrivals, ...lega2016Arrivals];
const reserve = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + i);
const ageTable = (field: string[]) => Object.fromEntries(field.map((c, i) => [c, 22 + i % 9]));

it('keeps each registered club in its group and rejects duplicate identities', () => {
  const clubs = lega2017Groups.flat();
  expect(legaDraw([...clubs].reverse(), 19)).toEqual(lega2017Groups.map(g => [...g].sort()));
  for (const [club, alias] of [['Siena', 'Robur Siena'], ['Bassano', 'Bassano Virtus'], ['Fondi', 'Racing Fondi'],
    ['Viterbese Castrense', 'Viterbese']]) {
    const renamed = clubs.map(c => c === club ? alias : c);
    expect(legaDraw(renamed, 19)![lega2017Groups.findIndex(g => g.includes(club))]).toContain(alias);
    expect(legaDraw([...clubs.slice(1), alias], 19)).toBeNull();
  }
  expect(legaReport(2017, clubs, seed, {}, reserve(36), true, true)).toBeNull();
  expect(legaReport(2017, clubs, seed, {}, reserve(36), true, false, undefined, true)).toBeNull();
  expect(legaReport(2017, clubs, seed, {}, reserve(25), true, true, undefined, true)).toBeNull();
  expect(legaReport(2017, clubs, seed, {}, [...reserve(35), 'Modena'], true, true, undefined, true)).toBeNull();
});

it('adds eight distinct simulated squads in summer 2017 without changing an earlier player', () => {
  const previous = [...italianLowerClubs, ...established].flatMap(c => italianReturningSide(seed, c, 7, true, true, true, true)!);
  const names = new Set(previous.map(p => p.n));
  const ids = new Set(previous.map(p => p.worldRosterKey));
  const qualification = legaStrengths({ ...state, season: 7 }, lega2017Arrivals);
  expect(Object.keys(qualification)).toHaveLength(8);
  expect(new Set(Object.values(qualification)).size).toBeGreaterThan(1);
  for (const c of lega2017Arrivals) {
    expect(italianReturningSide(seed, c, 6, true, true, true, true, true)).toBeUndefined();
    expect(italianReturningSide(seed, c, 7, true, true, true, true)).toBeUndefined();
    const team = italianReturningSide(seed, c, 7, true, true, true, true, true)!;
    expect(team).toHaveLength(24);
    expect(team.filter(p => p.p === 'GK')).toHaveLength(3);
    for (const p of team) {
      expect(p.n).toContain('(Simulated)');
      expect(p.g).toBe(true);
      expect(p.worldRosterKey).toBeTruthy();
      expect(ids.has(p.worldRosterKey), c + ' ' + p.worldRosterKey).toBe(false);
      expect(names.has(p.n), c + ' ' + p.n).toBe(false);
      ids.add(p.worldRosterKey);
      names.add(p.n);
    }
  }
});

it('allows at most six new qualifiers in 2017, four into B in 2018 and none into A until 2019', () => {
  const top = [...italianFirstClubs()!], second = [...italianLowerClubs.slice(0, 22)];
  const third = [...italianLowerClubs.slice(22), ...established, ...lega2017Arrivals];
  const waiting = third.splice(57);
  const base: Partial<CareerState> = { ...state, eraId: 'era2010', startYear: 2010, clubName: top[0],
    italianCupReturns: 1, italianSurvival: 1, italianPrima2011: 1, italianPrima2012: 1,
    italianLega2014: 1, italianThirdTier: third, italianLowerPool: waiting,
    leagueOverrides: { seriea2010: top, serieb2010: second } };
  const membership = (season = 8, edit: Partial<CareerState> = {}) => italianMembership({ ...base, season, ...edit } as CareerState);
  expect(membership()).toEqual(base.leagueOverrides);
  expect(membership(8, { italianLega2016: undefined })).toBeNull();
  expect(membership(8, { italianLega2017: undefined })).toBeNull();
  for (let i = 0; i < 7; i++) {
    const j = waiting.indexOf(lega2017Arrivals[i]);
    expect(j).toBeGreaterThanOrEqual(0);
    [waiting[j], third[i]] = [third[i], waiting[j]];
    if (i < 6) expect(membership()).toEqual(base.leagueOverrides);
  }
  expect(membership()).toBeNull();
  third.push(...waiting.splice(0, 3));
  for (let i = 0; i < 5; i++) {
    [third[i], second[i]] = [second[i], third[i]];
    if (i < 4) expect(membership(9)).toEqual(base.leagueOverrides);
  }
  expect(membership(9)).toBeNull();
  [second[0], top[1]] = [top[1], second[0]];
  expect(membership(9)).toBeNull();
});

it('retains the 2016 season, admits six qualifiers, plays 36 games each and exchanges every club exactly once', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Shared RNG'); });
  try {
    let outside = lega2016Groups.flat(), lower = reserve(25), fromB = ['B1', 'B2', 'B3', 'B4'];
    const all = [...outside, ...lower, ...fromB, ...lega2017Arrivals];
    const prior = legaReport(2016, outside, seed, {}, lower, true, true, ageTable(outside))!;
    for (const [year, size, pool, places, nextSize, nextPool] of [
      [2016, 20, 33, 6, 57, 36], [2017, 19, 36, 9, 60, 33], [2018, 20, 33, 9, 60, 33],
    ]) {
      const ages = year === 2016 ? ageTable(outside) : undefined;
      const report = legaReport(year, outside, seed, {}, lower, true, true, ages, true)!;
      expect(legaReport(year, [...outside].reverse(), seed, {}, [...lower].reverse(), true, true, ages, true)).toEqual(report);
      expect(report.intake.table).toHaveLength(pool);
      expect(report.entries).toEqual(report.intake.table.slice(0, places).map(r => r.club));
      expect(report.groups.map(g => g.table.length)).toEqual([size, size, size]);
      expect(report.groups.map(g => Object.keys(g.results).length)).toEqual(Array(3).fill(size * (size - 1)));
      expect(report.groups.flatMap(g => g.survival.out)).toHaveLength(year === 2017 ? 6 : 9);
      expect(report.promoted).toHaveLength(4);
      expect(report.promotion.seeds).toHaveLength(year === 2018 ? 8 : 28);
      expect(report.promotion.ties.flatMap(t => t.games)).toHaveLength(year === 2016 ? 39 : year === 2017 ? 38 : 10);
      expect(!!report.cup).toBe(year < 2018);
      if (year === 2016) {
        expect(report.cup).toEqual(prior.cup);
        expect(report.promotion).toEqual(prior.promotion);
        expect(report.groups).toEqual(prior.groups);
      }
      if (year === 2017) {
        expect(report.cup!.groups).toHaveLength(10);
        expect(report.promotion).toHaveProperty('nationalSeeds');
        expect(report.ages).toBeUndefined();
      }
      const next = legaExchange(JSON.parse(JSON.stringify(report)), fromB)!;
      expect(next.outside).toHaveLength(nextSize);
      expect(next.lowerPool).toHaveLength(nextPool);
      expect([...next.outside, ...next.lowerPool, ...report.promoted].sort()).toEqual([...all].sort());
      expect(legaExchange(report, [...fromB.slice(1), report.promoted[0]])).toBeNull();
      outside = next.outside;
      lower = next.lowerPool;
      fromB = report.promoted;
    }
  } finally {
    random.mockRestore();
  }
});
