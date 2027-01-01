// @vitest-environment node
import { expect, it, vi } from 'vitest';
import type { CareerState } from '@/lib/clubManager';
import { italianMembership, italianReturningSide, legaStrengths } from '@/lib/clubManagerItalianPyramid';
import { italianFirstClubs, italianLowerClubs } from '@/lib/clubManagerItalianSlot';
import { resizeSerieB } from '@/lib/clubManagerItalianSizes';
import { juventusReserve as reserve, lega2015Arrivals, lega2016Arrivals, lega2017Arrivals, lega2018Groups,
  lega2018Arrivals, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { legaExchange, legaReport } from '@/lib/clubManagerLegaPro';
import { serieCAdmission, serieCGroups2018 } from '@/lib/clubManagerSerieCRegistration';
import { primaClubs } from '@/lib/clubManagerPrimaClubs';

const previous = [...italianLowerClubs.slice(22), ...primaClubs, ...legaArrivals, ...lega2015Arrivals, ...lega2016Arrivals, ...lega2017Arrivals];
const seed = 37;
const field = previous.slice(0, 57);
const lower = previous.slice(57);
const drops = ['Drop 1', 'Drop 2', 'Drop 3', 'Drop 4'];
const opening = { parentInA: true, reserveInB: false, fromB: drops };

function membership() {
  const a = [...italianFirstClubs()!];
  const b = [...italianLowerClubs.slice(0, 19)];
  const state: Partial<CareerState> = {
    eraId: 'era2010', startYear: 2010, season: 9, worldSeed: seed, clubName: a[0], historicalItalianPyramid: 1,
    italianCupReturns: 1, italianSurvival: 1, italianPrima2011: 1, italianPrima2012: 1,
    expandedItalianPlayoffs: 1, italianLeagueSizes: 1, italianLega2014: 1, italianLega2015: 1,
    italianLega2016: 1, italianLega2017: 1, italianLega2018: 1, italianReserveClubs: [...italianLowerClubs.slice(19, 22)],
    italianThirdTier: [...previous.slice(0, 58), reserve],
    italianLowerPool: [...previous.slice(58), ...lega2018Arrivals],
    leagueOverrides: { seriea2010: a, serieb2010: b },
  };
  return { a, b, state: state as CareerState, c: state.italianThirdTier!, d: state.italianLowerPool!, waiting: state.italianReserveClubs! };
}

it('keeps all 59 regional slots and stable club identities when the original field changes', () => {
  const registered = lega2018Groups.flat();
  const expected = lega2018Groups.map(g => g.slice().sort());
  expect(serieCGroups2018([...registered].reverse())).toEqual(expected);
  expect(serieCGroups2018(registered.slice(1))).toBeNull();
  expect(serieCGroups2018(['Robur Siena', ...registered.slice(1)])).toBeNull();
  const changed = registered.map(n => n === 'Imolese' ? 'Bassano' : n);
  expect(serieCGroups2018(changed)![1]).toEqual(expect.arrayContaining(['Bassano', 'Vicenza']));
  expect(serieCGroups2018(['Bassano Virtus', ...changed.slice(1)])).toBeNull();
});

it('validates the registration year, the parent division, waiting clubs, inactive reserve and vacancies', () => {
  const { state, a, b, c, d, waiting } = membership();
  const parent = a.indexOf('Juventus');
  expect(parent).toBeGreaterThanOrEqual(0);
  expect(italianMembership(state)).toEqual(state.leagueOverrides);
  for (const patch of [{ italianLega2017: undefined }, { italianLega2018: undefined }, { italianReserveExit: 2017 },
    { italianReserveExit: 2019 }, { clubName: reserve }, { italianLowerPool: d.slice(1) },
    { italianReserveClubs: [reserve, ...waiting.slice(1)] }]) {
    expect(italianMembership({ ...state, ...patch })).toBeNull();
  }
  const place = c.indexOf(reserve);
  for (const [other, index] of [[a, 1], [b, 1], [d, 0], [waiting, 2]] as const) {
    [other[index], c[place]] = [c[place], other[index]];
    expect(italianMembership(state)).toBeNull();
    [other[index], c[place]] = [c[place], other[index]];
  }
  [a[parent], b[1]] = [b[1], a[parent]];
  expect(italianMembership(state)).toBeNull();
  c[place] = d.pop()!;
  expect(italianMembership({ ...state, italianReserveExit: 2018 })).toEqual(state.leagueOverrides);
  expect(italianMembership(state)).toBeNull();
});

it('adds no extra twentieth club when the fifth promotion has already restored Serie B', () => {
  const { state, b, waiting } = membership();
  const expanded = [...b, 'Extra'];
  expect(resizeSerieB(state, expanded, [])).toEqual({ second: expanded, waiting: waiting.slice(1) });
  expect(resizeSerieB(state, b, [])).toBeNull();
  expect(resizeSerieB({ ...state, italianLega2018: undefined }, b, [])).toEqual({
    second: [...b, waiting[0]], returning: waiting[0], waiting: waiting.slice(1),
  });
});

it('projects nine unique intakes and an independent U23 sheet that ages out at 23', () => {
  const squad = (club: string, years: number) => italianReturningSide(seed, club, years, true, true, true, true, true, true);
  const earlier = (club: string) => italianReturningSide(seed, club, 8, true, true, true, true, true);
  const names = new Set([...italianLowerClubs, ...previous].flatMap(c => earlier(c)?.map(p => p.n) ?? []));
  const ids = new Set<string>();
  const qualification = legaStrengths({ season: 8, worldSeed: seed, clubStrengths: {}, italianLega2018: 1 }, lega2018Arrivals);
  expect(new Set(Object.values(qualification)).size).toBeGreaterThan(1);
  for (const club of [...lega2018Arrivals, reserve]) {
    expect(squad(club, 7)).toBeUndefined();
    expect(earlier(club)).toBeUndefined();
    const players = squad(club, 8)!;
    expect(players).toHaveLength(club === reserve ? 23 : 24);
    expect(players.filter(p => p.p === 'GK')).toHaveLength(3);
    for (const p of players) {
      expect(p.g).toBe(true);
      expect(names.has(p.n)).toBe(false);
      names.add(p.n);
      expect(p.worldRosterKey).toBeTruthy();
      ids.add(p.worldRosterKey!);
    }
  }
  expect(ids.size).toBe(239);
  for (let i = 8; i < 30; i++) {
    const current = squad(reserve, i)!;
    const after = squad(reserve, i + 1)!;
    expect(current.every(p => p.a >= 18 && p.a <= 22)).toBe(true);
    expect(new Set(current.map(p => p.n)).size).toBe(23);
    for (const p of current) {
      const returning = after.find(q => q.worldRosterKey === p.worldRosterKey);
      expect(returning?.a).toBe(p.a === 22 ? undefined : p.a + 1);
    }
  }
});

it('retains the 2017 results and changes only qualifying, then settles the fifth promotion once', () => {
  const rng = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Shared RNG'); });
  try {
    const original = legaReport(2017, field, seed, {}, lower, true, true, undefined, true)!;
    for (const parentInA of [true, false]) {
      const a = legaReport(2017, field, seed, {}, lower, true, true, undefined, true, { ...opening, parentInA })!;
      expect(a.groups).toEqual(original.groups);
      expect(a.promotion).toEqual(original.promotion);
      expect(a.cup).toEqual(original.cup);
      expect(a.intake.table).toHaveLength(45);
      expect(a.entries).toHaveLength(parentInA ? 7 : 8);
      const next = legaExchange(a, drops)!;
      expect(next.outside).toHaveLength(59);
      expect(next.outside.includes(reserve)).toBe(parentInA);
      expect(next.lowerPool).toHaveLength(parentInA ? 44 : 43);
      const ctx = { ...opening, waiting: 'Waiting', fromB: a.promoted };
      const play = (teams: string[], pool: string[]) => legaReport(2018, teams, seed, {}, pool, true, true, undefined, true, ctx)!;
      const b = play(next.outside, next.lowerPool);
      expect(play([...next.outside].reverse(), [...next.lowerPool].reverse())).toEqual(b);
      expect(b.groups.map(g => g.table.length)).toEqual([20, 20, 19]);
      expect(b.groups.flatMap(g => g.survival.out)).toHaveLength(7);
      expect(b.promoted).toHaveLength(5);
      const end = legaExchange(b, ctx.fromB)!;
      expect(end.outside).toHaveLength(60);
      expect(end.lowerPool).toContain('Waiting');
      expect(end.lowerPool).not.toContain(reserve);
      expect(legaExchange(b, [...ctx.fromB].reverse())).toBeNull();
      expect(legaExchange(b, [...ctx.fromB.slice(1), 'Waiting'])).toBeNull();
    }
  } finally { rng.mockRestore(); }
});

it('resolves blocked and sporting reserve exits separately and never awards two replacements', () => {
  const ctx = { ...opening, parentInA: false, waiting: 'Waiting' };
  const league = lega2018Groups.flat();
  const others = league.filter(c => c !== reserve);
  const down = others.slice(-7), up = others.slice(0, 5);
  const safe = serieCAdmission(2018, ctx, league, up, down)!;
  expect(safe).toEqual({ status: 'parent', places: 10, drops, promoted: up, waiting: 'Waiting' });
  const away = serieCAdmission(2018, ctx, league, [reserve, ...up.slice(1)], down)!;
  expect(away.reprieve).toBe(drops[0]);
  expect(away.drops).toEqual(drops.slice(1));
  expect(away.promoted).toEqual(up.slice(1));
  expect(away.places).toBe(10);
  const lost = serieCAdmission(2018, ctx, league, up, [reserve, ...down.slice(1)])!;
  expect(lost.status).toBe('relegated');
  expect(lost.places).toBe(9);
  const set = Array.from({ length: 60 }, (_, i) => 'Side ' + i);
  const inB = { ...opening, parentInA: false, reserveInB: true };
  const relegated = set.slice(-9), promoted = set.slice(0, 4);
  const retained = serieCAdmission(2019, inB, set, promoted, relegated)!;
  expect(retained.places).toBe(10);
  expect(retained.reprieve).toBe(drops[0]);
  const alsoDown = serieCAdmission(2019, { ...inB, fromB: [reserve, ...drops.slice(1)] }, set, promoted, relegated)!;
  expect(alsoDown.places).toBe(10);
  expect(alsoDown.reprieve).toBeUndefined();
  const accepted = serieCAdmission(2019, { ...inB, parentInA: true, fromB: [reserve, ...drops.slice(1)] }, set, promoted, relegated)!;
  expect(accepted.drops).toContain(reserve);
  expect(accepted.places).toBe(9);
});
