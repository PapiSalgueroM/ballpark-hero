import { expect, it, vi } from 'vitest';
import type { CareerState } from '@/lib/clubManager';
import { italianMembership, italianReturningSide, legaAges, legaStrengths } from '@/lib/clubManagerItalianPyramid';
import { italianFirstClubs, italianLowerClubs } from '@/lib/clubManagerItalianSlot';
import { lega2014Groups, lega2015Arrivals, lega2016Arrivals, lega2016Groups, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { legaDraw, legaExchange, legaReport } from '@/lib/clubManagerLegaPro';
import { primaClubs } from '@/lib/clubManagerPrimaClubs';

const seed = 37;
const state = { season: 7, worldSeed: seed, clubStrengths: {}, italianLega2015: 1, italianLega2016: 1 } as const;
const reserve = (n: number) => Array.from({ length: n }, (_, i) => 'Qualifier ' + i);
const ageTable = (field: string[]) => Object.fromEntries(field.map((c, i) => [c, 22 + i % 9]));

it('keeps the old name in its group slot without duplicating Racing Roma or absorbing Lupa Roma', () => {
  const field = lega2016Groups.flat();
  const clubs = field.map(c => c === 'Racing Roma' ? 'Lupa Castelli Romani' : c);
  const draw = legaDraw([...clubs].reverse(), 20, true)!;
  expect(draw[0]).toContain('Lupa Castelli Romani');
  expect(draw[0]).toContain('Lupa Roma');
  expect(draw.flat()).not.toContain('Racing Roma');
  expect(legaDraw([...clubs.slice(1), 'Racing Roma'], 20, true)).toBeNull();
  const report = legaReport(2016, clubs, seed, {}, reserve(25), true, true, ageTable(clubs))!;
  const cup = report.cup!;
  const cupField = [...cup.direct, ...cup.groups.flatMap(g => g.table.map(r => r.club))];
  expect(cupField.sort()).toEqual([...clubs].sort());
  expect(cup.groups[8].table.map(r => r.club).sort()).toEqual(['Lupa Castelli Romani', 'Lupa Roma', 'Olbia']);
});

it('uses only the projected keeper and strongest ten outfield players when the age tiebreak matters', () => {
  const established = [...primaClubs, ...legaArrivals, ...lega2015Arrivals];
  const previous = established.flatMap(c => italianReturningSide(seed, c, 6, true, true, true)!);
  const names = new Set(previous.map(p => p.n));
  const ids = new Set(previous.map(p => p.worldRosterKey));
  const ages = legaAges(state, lega2016Arrivals);
  const qualification = legaStrengths({ ...state, season: 6 }, lega2016Arrivals);
  expect(Object.keys(qualification)).toHaveLength(7);
  expect(new Set(Object.values(qualification)).size).toBeGreaterThan(1);
  for (const c of lega2016Arrivals) {
    expect(italianReturningSide(seed, c, 5, true, true, true, true)).toBeUndefined();
    expect(italianReturningSide(seed, c, 6, true, true, true)).toBeUndefined();
    const team = italianReturningSide(seed, c, 6, true, true, true, true)!;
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
    const side = (keeper: boolean) => team.filter(p => (p.p === 'GK') === keeper).sort((a, b) => b.r - a.r);
    const selected = [...side(true).slice(0, 1), ...side(false).slice(0, 10)];
    expect(ages[c]).toBe(selected.reduce((sum, p) => sum + p.a, 0) / 11);
  }
});

it('does not admit a new registration to Serie B before 2017 or Serie A before 2018', () => {
  const top = [...italianFirstClubs()!];
  const second = [...italianLowerClubs.slice(0, 22)];
  const third = [...italianLowerClubs.slice(22), ...primaClubs, ...legaArrivals, ...lega2015Arrivals, ...lega2016Arrivals];
  const waiting = third.splice(60);
  const base: Partial<CareerState> = { ...state, eraId: 'era2010', startYear: 2010, clubName: top[0],
    italianCupReturns: 1, italianSurvival: 1, italianPrima2011: 1, italianPrima2012: 1,
    italianLega2014: 1, italianThirdTier: third, italianLowerPool: waiting,
    leagueOverrides: { seriea2010: top, serieb2010: second } };
  const membership = (season = 7, edit: Partial<CareerState> = {}) => italianMembership({ ...base, season, ...edit } as CareerState);
  expect(membership()).toEqual(base.leagueOverrides);
  expect(membership(7, { italianLega2015: undefined })).toBeNull();
  expect(membership(7, { italianLega2016: undefined })).toBeNull();
  expect(membership(7, { italianLowerPool: waiting.slice(0, 18) })).toBeNull();
  expect(membership(7, { italianLowerPool: waiting.slice(0, 18), italianLega2016: undefined })).toEqual(base.leagueOverrides);
  for (let i = 0; i < 5; i++) {
    const j = waiting.indexOf(lega2016Arrivals[i]);
    expect(j).toBeGreaterThanOrEqual(0);
    [waiting[j], second[i]] = [second[i], waiting[j]];
    expect(membership()).toBeNull();
    if (i < 4) expect(membership(8)).toEqual(base.leagueOverrides);
  }
  expect(membership(8)).toBeNull();
  [second[0], top[1]] = [top[1], second[0]];
  expect(membership(8)).toBeNull();
});

it('keeps the new edition opt-in and rejects missing ages, duplicate registrations and the wrong field', () => {
  const field = lega2016Groups.flat(), ages = ageTable(field);
  const opening = legaReport(2016, field, seed, {}, reserve(18), true)!;
  expect(opening.promotion.seeds).toHaveLength(8);
  expect(opening).not.toHaveProperty('cup');
  expect(opening).not.toHaveProperty('expanded');
  expect(legaReport(2016, field, seed, {}, reserve(25), false, true, ages)).toBeNull();
  expect(legaReport(2016, field, seed, {}, reserve(25), true, true)).toBeNull();
  expect(legaReport(2016, field, seed, {}, reserve(25), true, true, { ...ages, Como: NaN })).toBeNull();
  expect(legaReport(2016, field, seed, {}, reserve(25), true, true, ageTable(field.slice(1)))).toBeNull();
  expect(legaReport(2016, field, seed, {}, reserve(18), true, true, ages)).toBeNull();
  expect(legaReport(2016, field, seed, {}, [...reserve(24), 'Como'], true, true, ages)).toBeNull();
});

it('keeps every club and result through the 2014 merger, 2015 contraction, new cup berth and later continuation', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Shared RNG'); });
  try {
    let outside = lega2014Groups.flat(), lower = reserve(12), fromB = ['B1', 'B2', 'B3', 'B4'];
    const all = [...outside, ...lower, ...fromB, ...lega2015Arrivals];
    for (const [year, size, pool, places, nextSize, nextPool] of [
      [2014, 20, 18, 3, 54, 24], [2015, 18, 31, 15, 60, 25], [2016, 20, 25, 9, 60, 25], [2017, 20, 25, 9, 60, 25],
    ]) {
      if (year === 2015) all.push(...lega2016Arrivals);
      const ages = year === 2016 ? ageTable(outside) : undefined;
      const report = legaReport(year, outside, seed, {}, lower, true, true, ages)!;
      expect(legaReport(year, [...outside].reverse(), seed, {}, [...lower].reverse(), true, true, ages)).toEqual(report);
      expect(report.intake.table).toHaveLength(pool);
      expect(report.entries).toEqual(report.intake.table.slice(0, places).map(r => r.club));
      expect(report.groups.map(g => g.table.length)).toEqual([size, size, size]);
      expect(report.groups.flatMap(g => g.survival.out)).toHaveLength(9);
      expect(report.promoted).toHaveLength(4);
      expect(report.promotion.seeds).toHaveLength(year === 2016 ? 28 : 8);
      expect(report.promotion.ties.flatMap(t => t.games)).toHaveLength(year === 2016 ? 39 : 10);
      expect(!!report.cup).toBe(year === 2016);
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
