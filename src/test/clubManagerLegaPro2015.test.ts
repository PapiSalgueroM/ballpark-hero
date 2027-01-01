import { expect, it, vi } from 'vitest';
import type { CareerState } from '@/lib/clubManager';
import { italianMembership, italianReturningSide, legaStrengths } from '@/lib/clubManagerItalianPyramid';
import { italianFirstClubs, italianLowerClubs } from '@/lib/clubManagerItalianSlot';
import { lega2014Groups, lega2015Arrivals, lega2015Groups, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { lega2015Edge, legaDraw, legaExchange, legaPromotion, legaReport, legaSurvival, legaTable2015 } from '@/lib/clubManagerLegaPro';
import { completeLeagueFinish } from '@/lib/clubManagerLeagueFinish';
import { serieBMatchStream } from '@/lib/clubManagerItalianPlayoffs';
import { sortItalianGroup } from '@/lib/clubManagerItalianMovement';
import { primaSeason } from '@/lib/clubManagerPrimaDivisione';
import { primaClubs } from '@/lib/clubManagerPrimaClubs';

const field = lega2014Groups.flat();
const reserve = Array.from({ length: 12 }, (_, i) => 'Qualifier ' + i);
const fromB = ['First down', 'Second down', 'Third down', 'Fourth down'];

it('uses the same 2014 scores and winners, with a separate competition for three places', () => {
  const legacy = legaReport(2014, field, 31, {}, reserve)!;
  const year = legaReport(2014, field, 31, {}, reserve, true)!;
  expect(year.groups).toEqual(legacy.groups);
  expect(year.promotion).toEqual(legacy.promotion);
  expect(year.promoted).toEqual(legacy.promoted);
  expect(year.intake.table.map(r => r.club).sort()).toEqual([...reserve, ...lega2015Arrivals].sort());
  expect(year.entries).toEqual(year.intake.table.slice(0, 3).map(r => r.club));
  const next = legaExchange(year, fromB)!;
  const down = year.groups.flatMap(g => g.survival.out);
  const kept = field.filter(c => !year.promoted.includes(c) && !down.includes(c));
  expect(kept).toHaveLength(47);
  expect(next.outside.slice().sort()).toEqual([...kept, ...fromB, ...year.entries].sort());
  expect(next.lowerPool.slice().sort()).toEqual([...year.intake.table.slice(3).map(r => r.club), ...down].sort());
  const oldNext = legaExchange(legacy, fromB)!;
  expect(oldNext.outside).toHaveLength(60);
  expect(oldNext.lowerPool).toHaveLength(12);
  const oldYear = legaReport(2015, oldNext.outside, 31, {}, oldNext.lowerPool)!;
  expect(oldYear.groups.map(g => g.table.length)).toEqual([20, 20, 20]);
  expect(oldYear.entries).toHaveLength(9);
  expect(legacy.contraction).toBeUndefined();
});

it('keeps the whole field accounted for through contraction, expansion and the next summer', () => {
  const unseeded = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Unexpected shared draw'); });
  try {
    let outside = field, lowerPool = reserve, relegated = fromB;
    const original = [...field, ...reserve, ...fromB, ...lega2015Arrivals].sort();
    const seed = 0xffffffff;
    for (const [year, size, contenders, places, after, waiting] of [
      [2014, 20, 18, 3, 54, 24], [2015, 18, 24, 15, 60, 18], [2016, 20, 18, 9, 60, 18],
    ]) {
      const report = legaReport(year, outside, seed, {}, lowerPool, true)!;
      expect(legaReport(year, outside.slice().reverse(), seed, {}, lowerPool.slice().reverse(), true)).toEqual(report);
      expect(report.promoted).toHaveLength(4);
      for (const group of report.groups) {
        expect(group.table).toHaveLength(size);
        expect(group.table.every(r => r.w + r.d + r.l === 2 * (size - 1))).toBe(true);
        expect(Object.keys(group.results)).toHaveLength(size * (size - 1));
        expect(group.survival.out).toContain(group.table.at(-1)!.club);
      }
      expect(report.intake.table).toHaveLength(contenders);
      expect(report.entries).toEqual(report.intake.table.slice(0, places).map(row => row.club));
      const next = legaExchange(JSON.parse(JSON.stringify(report)), relegated)!;
      expect(next.outside).toHaveLength(after);
      expect(next.lowerPool).toHaveLength(waiting);
      expect([...next.outside, ...next.lowerPool, ...report.promoted].sort()).toEqual(original);
      expect(next.outside).toEqual(expect.arrayContaining(relegated));
      expect(next.lowerPool).toEqual(expect.arrayContaining(report.groups.flatMap(group => group.survival.out)));
      outside = next.outside;
      lowerPool = next.lowerPool;
      relegated = report.promoted;
    }
  } finally {
    unseeded.mockRestore();
  }
});

it('sends 18th down and keeps 14th and 15th on level aggregates without extra time or away goals', () => {
  const order = lega2015Groups[1];
  const ties = legaSurvival(order, (home, _away, period) => {
    expect(period).toBe('regulation');
    return order.indexOf(home) >= 15 ? [1, 1] : [0, 0];
  })!;
  expect(ties.ties.map(t => [t.games[0].home, t.games[1].home, t.winner])).toEqual([
    [order[16], order[13], order[13]], [order[15], order[14], order[14]],
  ]);
  expect(ties.out).toEqual([order[17], order[16], order[15]]);
});

it('rejects the wrong edition, a duplicate new club or an incomplete field before any promotion', () => {
  const small = lega2015Groups.flat(), waiting = [...reserve, ...reserve.map(n => 'Other ' + n)];
  expect(legaDraw(small)).toBeNull();
  expect(legaDraw(field, 18)).toBeNull();
  expect(legaReport(2015, small, 18, {}, waiting)).toBeNull();
  expect(legaReport(2015, field, 18, {}, reserve, true)).toBeNull();
  expect(legaReport(2014, field, 18, {}, [...reserve.slice(1), lega2015Arrivals[0]], true)).toBeNull();
  expect(legaReport(2014, [...field.slice(1), lega2015Arrivals[0]], 18, {}, reserve, true)).toBeNull();
  expect(legaReport(2015, small, 18, {}, waiting.slice(1), true)).toBeNull();
  const normal = legaReport(2014, field, 18, {}, reserve)!;
  const shrunk = legaReport(2015, small, 18, {}, waiting, true)!;
  const never = (): never => { throw new Error('Incomplete draw played'); };
  expect(legaPromotion([shrunk.groups[0].table, ...normal.groups.slice(1).map(g => g.table)], 1, never)).toBeNull();
  expect(legaExchange({ ...shrunk, contraction: undefined }, fromB)).toBeNull();
  expect(legaExchange(shrunk, [...fromB.slice(1), small[0]])).toBeNull();
});

it('allows up to three new qualifiers to reach Serie B in 2016 and none to skip straight to Serie A', () => {
  const top = [...italianFirstClubs()!];
  const second = [...italianLowerClubs.slice(0, 22)];
  const pool = [...italianLowerClubs.slice(22), ...primaClubs, ...legaArrivals, ...lega2015Arrivals];
  const waiting = pool.splice(60);
  const field: Partial<CareerState> = { eraId: 'era2010', startYear: 2010, worldSeed: 37, clubName: top[0],
    italianCupReturns: 1, italianSurvival: 1, italianPrima2011: 1, italianPrima2012: 1,
    italianLega2014: 1, italianLega2015: 1, italianThirdTier: pool, italianLowerPool: waiting,
    leagueOverrides: { seriea2010: top, serieb2010: second } };
  const membership = (season = 7) => italianMembership({ ...field, season } as CareerState);
  expect(membership()).toEqual(field.leagueOverrides);
  for (let i = 0; i < 4; i++) {
    const j = waiting.indexOf(lega2015Arrivals[i]);
    expect(j).toBeGreaterThanOrEqual(0);
    [waiting[j], second[i]] = [second[i], waiting[j]];
    if (i < 3) expect(membership()).toEqual(field.leagueOverrides);
  }
  expect(membership()).toBeNull();
  [top[1], second[0]] = [second[0], top[1]];
  expect(membership()).toBeNull();
  expect(membership(8)).toEqual(field.leagueOverrides);
});

it('adds six independently rated squads without changing old identities or opening the market early', () => {
  const existing = [...primaClubs, ...legaArrivals];
  const earlier = existing.flatMap(c => italianReturningSide(37, c, 5, true, true)!);
  const names = new Set(earlier.map(p => p.n));
  const ids = new Set(earlier.map(p => p.worldRosterKey));
  const state = { season: 6, worldSeed: 37, clubStrengths: {}, italianLega2015: 1 as const };
  const powers = legaStrengths(state, lega2015Arrivals);
  expect(new Set(Object.values(powers)).size).toBeGreaterThan(1);
  for (const club of lega2015Arrivals) {
    expect(italianReturningSide(37, club, 4, true, true, true)).toBeUndefined();
    expect(italianReturningSide(37, club, 5, true, true)).toBeUndefined();
    const team = italianReturningSide(37, club, 5, true, true, true)!;
    expect(team).toHaveLength(24);
    const eleven = team.map(p => p.r).sort((a, b) => b - a).slice(0, 11);
    expect(powers[club]).toBe(Math.round(eleven.reduce((sum, n) => sum + n, 0) * 10 / 11) / 10);
    for (const p of team) {
      expect(p.g).toBe(true);
      expect(p.n).toContain('(Simulated)');
      expect(p.worldRosterKey).toBeTruthy();
      expect(names.has(p.n)).toBe(false);
      expect(ids.has(p.worldRosterKey)).toBe(false);
      names.add(p.n);
      ids.add(p.worldRosterKey);
    }
  }
  expect(existing.flatMap(c => italianReturningSide(37, c, 5, true, true, true)!)).toEqual(earlier);
});

// Lega Pro 159/DIV, pp. 389 and 392. Create complete 34-game records
// from scores, so a late tiebreak cannot rely on an impossible stat line.
type Fixture = [home: number, away: number, scored: number, conceded: number];
function season2015(group: number, edits: Fixture[]) {
  const clubs = lega2015Groups[group];
  const season = primaSeason(clubs, (home, away) => {
    const h = clubs.indexOf(home), a = clubs.indexOf(away);
    const edit = edits.find(([i, j]) => i === h && j === a);
    if (edit) return [edit[2], edit[3]];
    // Four contenders beat the teams ranked below them in their mini-league.
    // Each takes 16 wins, eight draws and four losses against the other 14.
    if (h < 4 && a < 4) return h < a ? [1, 0] : [0, 1];
    if (h < 4) return a < 10 ? [2, 0] : a < 14 ? [2, 1] : a < 16 ? [1, 1] : [1, 0];
    if (a < 4) return h < 10 ? [1, 1] : h < 14 ? [0, 1] : h < 16 ? [1, 0] : [2, 0];
    return (h + a) % 2 ? [2, 1] : [1, 1];
  });
  expect(completeLeagueFinish(season, 18)).toBe(true);
  const table = season.table.map(({ club, pts, w, d, l, gf, ga }) => ({ club, pts, w, d, l, gf, ga }));
  return { results: season.results, table };
}

it('keeps Taranto safe and sends Akragas to Melfi in the simulated seed 42 season', () => {
  // Freeze the 18 strengths from the linked three-year run. This was the
  // first change in 512 seeds and decided who played for survival.
  const strengths = {
    Akragas: 62, Benevento: 63.6, Casertana: 68.2, Cosenza: 65.2, 'Ischia Isolaverde': 59.9,
    'Juve Stabia': 63.6, Matera: 64.6, Melfi: 62.1, Messina: 67.5, Paganese: 59.9, Spezia: 64.4,
    Taranto: 63.7, Ternana: 61.8, Trapani: 66.8, Tritium: 67.6, Venezia: 66.8, Viareggio: 66.8, 'Vigor Lamezia': 67.8,
  };
  const play = serieBMatchStream(2015, 42, strengths, 'lega-league');
  const season = primaSeason(Object.keys(strengths), (h, a) => play(h, a, 'regulation'));
  expect(completeLeagueFinish(season, 18)).toBe(true);
  expect(sortItalianGroup(season, 18, 42)!.slice(12, 14).map(r => r.club)).toEqual(['Akragas', 'Taranto']);
  const table = legaTable2015(season.table, season.results, 42);
  expect(table.slice(12, 14)).toMatchObject([
    { club: 'Taranto', w: 11, d: 10, l: 13, gf: 38, ga: 43, pts: 43 },
    { club: 'Akragas', w: 10, d: 13, l: 11, gf: 38, ga: 43, pts: 43 },
  ]);
  const playOut = serieBMatchStream(2015, 42, strengths, 'lega-survival');
  const survival = legaSurvival(table.map(row => row.club), playOut)!;
  expect(survival.ties[0].games[0]).toMatchObject({ home: 'Melfi', away: 'Akragas', goals: [1, 2] });
});

it('uses direct points, then direct goal difference, before the full-season margin', () => {
  // Second wins two more away matches, or wins one match by more goals.
  // In each case the leader wins the direct comparison despite a worse GD.
  const cases: Fixture[][] = [
    [[14, 1, 0, 2], [15, 1, 0, 2]],
    [[0, 1, 2, 0], [1, 0, 1, 0], [1, 4, 5, 0]],
  ];
  for (const edits of cases) {
    const { table, results } = season2015(0, edits);
    const [a, b] = table;
    expect(a.pts).toBe(b.pts);
    expect(lega2015Edge(a, b, [results])?.reason).toBe('goal difference');
    expect(a.gf - a.ga).toBeLessThan(b.gf - b.ga);
    expect(legaTable2015([...table].reverse(), results, 15).slice(0, 2)).toEqual([a, b]);
  }
});

it('keeps all three level clubs in the direct standings even when two would reverse in isolation', () => {
  // A sweeps B, B sweeps C, C sweeps A by two goals each time. All
  // take six direct points. A's emphatic win outside this tie cannot help.
  const { table, results } = season2015(2, [[0, 2, 0, 2], [2, 0, 2, 0], [0, 4, 7, 0]]);
  const [a, b, c] = table;
  expect([a.pts, b.pts, c.pts]).toEqual([68, 68, 68]);
  expect(a.gf - a.ga).toBeGreaterThan(c.gf - c.ga);
  expect(legaTable2015(table, results, 392).slice(0, 3)).toEqual([c, b, a]);
});

const twoDraws: Fixture[] = [[0, 1, 1, 1], [1, 0, 1, 1]];

it('counts goals scored before venue records when the overall margins are level', () => {
  const { table, results } = season2015(0, [...twoDraws, [5, 0, 2, 2], [1, 4, 1, 1], [4, 1, 0, 2]]);
  const [a, b] = table;
  expect(a.gf - a.ga).toBe(b.gf - b.ga);
  expect(a.gf).toBe(b.gf + 1);
  expect(lega2015Edge(a, b, [results])).toMatchObject({ reason: 'goals scored', values: [a.gf, b.gf] });
  expect(legaTable2015(table, results, 389).slice(0, 2)).toEqual([a, b]);
});

const lateEdges: [string, number[], Fixture[]][] = [
  // A 2-0 win and two 0-1 losses versus three draws with the same goals.
  ['wins', [20, 19], [[1, 4, 0, 0], [14, 1, 1, 1], [15, 1, 1, 1]]],
  // Swap venues only. Points, W-D-L and total goals stay identical.
  ['away wins', [7, 6], [[0, 4, 1, 1], [4, 0, 0, 2]]],
  ['fewer home losses', [0, 1], [[1, 14, 0, 1], [14, 1, 1, 1]]],
];
it.each(lateEdges)('separates identical direct records and goal totals by %s', (reason, values, edits) => {
  const { table, results } = season2015(1, [...twoDraws, ...edits]);
  const [a, b] = table;
  expect([a.pts, a.gf, a.ga]).toEqual([b.pts, b.gf, b.ga]);
  const forward = lega2015Edge(a, b, [results])!;
  const reverse = lega2015Edge(b, a, [results])!;
  expect(forward).toMatchObject({ reason, values });
  expect(forward.order).toBeLessThan(0);
  expect(reverse).toMatchObject({ reason, values: [...values].reverse() });
  expect(reverse.order).toBeGreaterThan(0);
  expect(legaTable2015([...table].reverse(), results, 159).slice(0, 2)).toEqual([a, b]);
});

it('draws reproducible lots only after all the 2015 comparisons tie', () => {
  const { table, results } = season2015(2, twoDraws);
  const [a, b] = table;
  expect(lega2015Edge(a, b, [results])).toBeNull();
  const first = new Set<string>();
  for (let seed = 0; seed < 16; seed++) {
    const ordered = legaTable2015([...table], results, seed);
    expect(legaTable2015([...table].reverse(), results, seed)).toEqual(ordered);
    first.add(ordered[0].club);
  }
  expect(first).toEqual(new Set([a.club, b.club]));
});

it('seeds the runners-up and third-place teams by away wins, then cuts fourth place by home losses', () => {
  // In A/B/C, move 0/1/2 victories away for second, and 1/2/0 for third.
  // Fourth has 2/0/1 additional home losses. No season totals change.
  const groups = lega2015Groups.map((_, i) => {
    const edits: Fixture[] = [];
    for (const [club, count] of [[1, i], [2, (i + 1) % 3]]) {
      for (let j = 4; j < 4 + count; j++) edits.push([club, j, 1, 1], [j, club, 0, 2]);
    }
    for (let j = 14; j < 14 + (i + 2) % 3; j++) edits.push([3, j, 0, 1], [j, 3, 1, 1]);
    const { table, results } = season2015(i, edits);
    return { table: legaTable2015(table, results, 2015), results };
  });
  const [a, b, c] = lega2015Groups;
  const expected = [c[1], b[1], a[1], b[2], a[2], c[2], b[3], c[3]];
  for (const field of [groups, [...groups].reverse()]) {
    const scores = field.map(g => g.results);
    for (const seed of [159, 2015, 0xffffffff]) {
      const promotion = legaPromotion(field.map(g => g.table), seed, () => [1, 0], scores)!;
      expect(promotion.seeds).toEqual(expected);
      expect(promotion.ties.slice(0, 4).map(t => [t.games[0].home, t.games[0].away]))
        .toEqual([[c[1], c[3]], [b[1], b[3]], [a[1], c[2]], [b[2], a[2]]]);
    }
  }
});
