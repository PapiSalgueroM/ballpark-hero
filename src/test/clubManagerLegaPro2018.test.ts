import { expect, it, vi } from 'vitest';
import { legaPromotion2018, legaSurvival2018, type Lega2018Draw } from '@/lib/clubManagerLegaPro2018';
import type { Lega2016Period } from '@/lib/clubManagerLegaPro2016';

// Names encode regular-season ranks, never the adjusted playoff slots.
function groups(archive = false) {
  const sizes = archive ? [19, 20, 18] : [20, 20, 19];
  return sizes.map((size, group) => Array.from({ length: size }, (_, i) => {
    const pts = [66, 65, 62][group] - i * 3;
    const w = Math.floor(pts / 3);
    return { club: 'ABC'[group] + (i + 1), pts, w, gf: 2 * w, ga: 10 + i };
  }));
}

const level: Lega2016Period = (_h, _a, p) => p === 'penalties' ? [5, 4] : [0, 0];
const cup = { winner: 'C16', runnerUp: 'B5' };
const draw: Lega2018Draw = {
  national1: ['A5', 'A3', 'C4', 'C16', 'B4', 'B3', 'C5', 'C3', 'B5', 'A4'],
  national2: ['C16', 'A2', 'C3', 'B2', 'B3', 'C2', 'A4', 'A3'],
  finals: [0, 2, 3, 1],
};

it('checks both finalists against the correct survival ranks and fills exactly 28 places', () => {
  for (const archive of [false, true]) {
    for (const [winner, runnerUp, source, berth] of [
      ['A4', 'A2', 'winner', 'A4'], ['B10', 'A1', 'winner', 'B10'],
      ['C11', 'C5', 'winner', 'C11'], ['A17', 'C6', 'winner', 'A17'],
      ['B17', 'C4', 'winner', 'B17'], ['C16', 'A4', 'winner', 'C16'],
      ['A1', 'B7', 'runnerUp', 'B7'], ['B2', 'C16', 'runnerUp', 'C16'],
      ['C3', 'B4', 'runnerUp', 'B4'], ['A18', 'B17', 'runnerUp', 'B17'],
      ['B18', 'A17', 'runnerUp', 'A17'], ['C17', 'B18', 'fourth', 'C4'],
      ['A19', 'C18', 'fourth', 'A4'], ['B20', 'A3', 'fourth', 'B4'],
    ]) {
      const p = legaPromotion2018(groups(archive), 9, level, { winner, runnerUp })!;
      expect(p).toMatchObject({ cupBerth: berth, cupSource: source });
      expect(p.byes).toEqual(['A2', 'B2', 'C2', 'A3', 'B3', 'C3', berth]);
      expect(p.seeds).toHaveLength(28);
      expect(new Set(p.seeds).size).toBe(28);
      for (const [i, group] of ['A', 'B', 'C'].entries()) {
        const order = groups(archive)[i].map(r => r.club);
        expect(p.firstFields[i]).toEqual(order.slice(3).filter(c => c !== berth).slice(0, 7));
        expect(p.seeds).not.toContain(group + '1');
      }
    }
  }
});

it('reseeds the two local matches after an upset and keeps the original ranks for the national draw', () => {
  const p = legaPromotion2018(groups(), 17, (h, a, period) =>
    h === 'A5' && a === 'A11' ? [1, 2] : level(h, a, period), { winner: 'A7', runnerUp: 'C1' })!;
  const local = p.ties.slice(0, 15);
  expect(local.map(t => t.stage)).toEqual([...Array(9).fill('First round'), ...Array(6).fill('Second round')]);
  expect(local.every(t => t.games.length === 1 && !t.games[0].extra)).toBe(true);
  expect(local.filter(t => t.games[0].home.startsWith('A')).map(({ games: [g], winner }) =>
    [g.home, g.away, winner])).toEqual([
    ['A5', 'A11', 'A11'], ['A6', 'A10', 'A6'], ['A8', 'A9', 'A8'],
    ['A4', 'A11', 'A4'], ['A6', 'A8', 'A6'],
  ]);
  const field = groups();
  for (const row of field[1]) row.pts += 18;
  const p2 = legaPromotion2018(field, 7, (h, a, period) =>
    h === 'C4' ? [0, 1] : level(h, a, period), { winner: 'B4', runnerUp: 'C5' })!;
  expect(p2.firstFields[1][0]).toBe('B5');
  expect(p2.nationalEdges[0]).toEqual({ clubs: ['A4', 'A5'], reason: 'rank', values: [4, 5] });
});

it('compares the 38/36 and 38/37 fractions before rounding, and does not scale full Group A', () => {
  for (const archive of [false, true]) {
    const field = groups(archive);
    field[0][3].pts = 55;
    // 53 * 38 / 36 = 55.94..., below B4. 55 * 38 / 37 = 56.48..., above it.
    const result = legaPromotion2018(field, 8, level, cup)!;
    expect(result.nationalEdges[0]).toEqual(archive
      ? { clubs: ['A4', 'B4'], reason: 'points', values: [55 * 38 / 37, 56] }
      : { clubs: ['B4', 'C4'], reason: 'points', values: [56, 53 * 38 / 36] });
  }
});

it('breaks exact normalized ties by wins, goals and finally lots, independent of goals conceded', () => {
  const field = groups();
  const c = field[2][3];
  const first = (seed = 70) => legaPromotion2018(field, seed, level, cup)!.nationalEdges[0];
  c.pts = 54; // 54 * 38/36 equals A4 on 57.
  expect(first()).toEqual({ clubs: ['A4', 'C4'], reason: 'wins', values: [19, 17 * 38 / 36] });
  c.w = 18;
  c.gf = 37;
  expect(first()).toEqual({ clubs: ['C4', 'A4'], reason: 'goals scored', values: [37 * 38 / 36, 38] });
  c.gf = 36;
  const lot = first();
  expect(lot).toMatchObject({ reason: 'drawing lots', values: null });
  c.ga = 100;
  expect(first()).toEqual(lot);
  expect(new Set(Array.from({ length: 32 }, (_, seed) => first(seed).clubs[0]))).toEqual(new Set(['A4', 'C4']));
});

it('advances the seed on equal national aggregates even against better-ranked sides with more away goals', () => {
  const p = legaPromotion2018(groups(), 33, (h, a, period, neutral) => {
    expect(neutral).toBe(false);
    if (h === 'C16' && a === 'C4') return [1, 1];
    if ([h, a].sort().join('|') === 'A3|A5') return [2, 1];
    return level(h, a, period);
  }, cup, draw)!;
  expect(p.nationalSeeds).toEqual([['A3', 'B3', 'C3', 'C16', 'A4'], ['A2', 'B2', 'C2', 'A3']]);
  expect(p.nationalEdges[1]).toEqual({ clubs: ['A3', 'C3'], reason: 'points', values: [60, 56 * 38 / 36] });
  expect(p.finalEight).toEqual(draw.national2);
  const national = p.ties.slice(15, 24);
  expect(national.map(t => t.stage)).toEqual([...Array(5).fill('National first round'), ...Array(4).fill('National second round')]);
  expect(national.flatMap(t => t.games.map(g => g.home))).toEqual([...draw.national1, ...draw.national2]);
  expect(national.every(t => t.decision === 'seed' && t.winner === t.games[1].home
    && t.games.length === 2 && t.games.every(g => !g.extra && !g.penalties))).toBe(true);
  expect(national[1].winner).toBe('C16');
  expect(p.ties).toHaveLength(26);
  expect(p.ties.flatMap(t => t.games)).toHaveLength(37);
});

it('keeps the two final paths fixed after a quarterfinal upset and awards both promotions', () => {
  const p = legaPromotion2018(groups(), 7, (h, a, period) => {
    if (h === 'C16' && a === 'A2') return [2, 0];
    if (h === 'C2' && a === 'C16' && period === 'extra') return [0, 1];
    if (h === 'B2' && a === 'A3' && period === 'extra') return [1, 1];
    return level(h, a, period);
  }, cup, draw)!;
  expect(p.finals).toEqual([0, 2, 3, 1]);
  const finals = p.ties.slice(24);
  expect(finals.map(t => t.games.map(g => g.home))).toEqual([['C16', 'C2'], ['A3', 'B2']]);
  expect(finals.every(t => t.stage === 'Final' && !t.games[0].extra)).toBe(true);
  expect(finals[0].games[1]).toEqual({ home: 'C2', away: 'C16', goals: [0, 0], extra: [0, 1] });
  expect(finals[1].games[1]).toMatchObject({ extra: [1, 1], penalties: [5, 4] });
  expect(finals.map(t => t.decision)).toEqual(['score', 'penalties']);
  expect(p.winners).toEqual(['C16', 'B2']);
});

it('plays at eight points and skips at nine, with both survivors still meeting across groups after any byes', () => {
  for (const archive of [false, true]) {
    for (let mask = 0; mask < 8; mask++) {
      const field = groups(archive);
      const gaps = field.map((rows, group) => {
        const gap = mask & (1 << group) ? 9 : 8;
        for (const r of rows.slice(group === 2 ? 17 : 18)) r.pts -= gap - 3;
        return gap;
      });
      const result = legaSurvival2018(field, 5, level, 'A18')!;
      expect(result.groups.flatMap(g => g.gaps)).toEqual(gaps);
      for (const [i, group] of result.groups.entries()) {
        const clubs = field[i].map(r => r.club);
        const high = i === 2 ? 16 : 17;
        expect(group.direct).toEqual(clubs.slice(high + (gaps[i] === 9 ? 1 : 2)));
        expect(group.out).toEqual(clubs.slice(high + (i === 0 ? 0 : 1)));
        expect(group.ties.flatMap(t => t.games.map(g => g.home))).toEqual(gaps[i] === 9 ? [] :
          [clubs[high + 1], clubs[high]]);
      }
      const second = archive ? 'C17' : 'B18';
      expect(result.cross.games.map(g => g.home)).toEqual(['A18', second]);
      expect(result.cross).toMatchObject({ stage: 'Survival playoff', decision: 'penalties', winner: second });
      expect(new Set(result.groups.flatMap(g => g.out)).size).toBe(archive ? 5 : 7);
    }
  }
});

it('lets a lower-ranked survivor reach the drawn decider and records the losing club in its own group once', () => {
  const result = legaSurvival2018(groups(), 17, (h, a, period) => {
    if (h === 'B19' && a === 'B18') return [2, 0];
    if (h === 'A18' && a === 'A19') return [1, 1];
    if (h === 'A18' && a === 'B19' && period === 'extra') return [1, 0];
    return level(h, a, period);
  }, 'B19')!;
  expect(result.groups[0].ties[0]).toMatchObject({ winner: 'A18', decision: 'seed' });
  expect(result.groups[1].ties[0]).toMatchObject({ winner: 'B19', decision: 'score' });
  expect(result.groups.map(g => g.out)).toEqual([['A19', 'A20'], ['B18', 'B19', 'B20'], ['C18', 'C19']]);
  expect(result.cross).toMatchObject({ winner: 'A18', decision: 'score' });
  expect(result.cross.games[1].extra).toEqual([1, 0]);
});

it('replays seeded draws, paths and cross-group hosts independently without mutating input', () => {
  const field = groups(), copy = structuredClone(field);
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Shared stream'); });
  try {
    const hosts = new Set<string>(), paths = new Set<string>();
    for (const seed of [0, 1, 2, 7, 13, 18, 192, 0xffffffff]) {
      const p = legaPromotion2018(field, seed, level, cup)!;
      const s = legaSurvival2018(field, seed, level)!;
      const replay = { national1: p.ties.slice(15, 20).flatMap(t => t.games.map(g => g.home)),
        national2: p.finalEight, finals: p.finals };
      expect(legaPromotion2018(field, seed, level, cup, replay)).toEqual(p);
      expect(legaPromotion2018(field, seed, level, cup)).toEqual(p);
      expect(new Set(p.finals)).toEqual(new Set([0, 1, 2, 3]));
      expect(legaSurvival2018(field, seed, level, s.cross.games[0].home)).toEqual(s);
      hosts.add(s.cross.games[0].home);
      paths.add(p.finals.join());
    }
    expect(hosts).toEqual(new Set(['A18', 'B18']));
    expect(paths.size).toBeGreaterThan(1);
    expect(field).toEqual(copy);
  } finally {
    spy.mockRestore();
  }
});

it('rejects substituted, duplicate and reversed draws and any invalid cross-group host', () => {
  for (const override of [
    { national1: draw.national1.slice(2) }, { national2: draw.national2.slice(2) },
    { national1: ['A3', 'A5', ...draw.national1.slice(2)] },
    { national1: ['A2', ...draw.national1.slice(1)] },
    { national2: ['C3', ...draw.national2.slice(1)] },
    { national2: ['A2', 'C16', ...draw.national2.slice(2)] },
    { finals: [0, 1, 2] }, { finals: [0, 0, 2, 3] }, { finals: [0, 1, 2, 4] },
  ]) expect(legaPromotion2018(groups(), 10, level, cup, { ...draw, ...override })).toBeNull();
  for (const host of ['A19', 'B20', 'C17', '']) expect(legaSurvival2018(groups(), 10, level, host)).toBeNull();
  expect(legaSurvival2018(groups(true), 10, level, 'B18')).toBeNull();
});

it('rejects mixed season shapes, invalid standings and invalid periods including level shootouts', () => {
  for (const change of [
    (t: ReturnType<typeof groups>) => t[0].pop(),
    (t: ReturnType<typeof groups>) => t[1].pop(),
    (t: ReturnType<typeof groups>) => t[2].pop(),
    (t: ReturnType<typeof groups>) => { t[2][2].club = 'A1'; },
    (t: ReturnType<typeof groups>) => { t[2][2].club = 'A|B'; },
    (t: ReturnType<typeof groups>) => { t[0][2].pts = 100; },
    (t: ReturnType<typeof groups>) => { t[0][0].pts = Number.MAX_SAFE_INTEGER; },
    (t: ReturnType<typeof groups>) => { t[0][3].gf = Number.MAX_SAFE_INTEGER; },
    (t: ReturnType<typeof groups>) => { t[0][3].ga = -1; },
    (t: ReturnType<typeof groups>) => { t[2][0].w = 37; },
  ]) {
    const t = groups();
    change(t);
    expect(legaPromotion2018(t, 5, level, cup)).toBeNull();
    expect(legaSurvival2018(t, 5, level)).toBeNull();
  }
  expect(legaPromotion2018(groups(), 5, level, { ...cup, winner: 'unknown' })).toBeNull();
  expect(legaPromotion2018(groups(), 5, level, { ...cup, runnerUp: cup.winner })).toBeNull();
  for (const seed of [-1, 0x100000000, 1.5]) {
    expect(legaPromotion2018(groups(), seed, level, cup)).toBeNull();
    expect(legaSurvival2018(groups(), seed, level)).toBeNull();
  }
  for (const period of ['regulation', 'extra', 'penalties', 'level']) {
    const invalid: Lega2016Period = (h, a, p) => p === period ? [0, -1]
      : period === 'level' ? [1, 1] : level(h, a, p);
    expect(legaPromotion2018(groups(), 1, invalid, cup)).toBeNull();
    expect(legaSurvival2018(groups(), 1, invalid)).toBeNull();
  }
});
