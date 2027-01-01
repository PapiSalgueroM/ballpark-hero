import { expect, it, vi } from 'vitest';
import { legaPromotion2017, legaSurvival2017, type Lega2017Draw } from '@/lib/clubManagerLegaPro2017';
import type { Lega2016Period } from '@/lib/clubManagerLegaPro2016';

// Names encode original positions, never the adjusted playoff slots.
function groups(shortB = false) {
  return ['A', 'B', 'C'].map((group, index) => {
    const short = shortB && index === 1;
    return Array.from({ length: short ? 18 : 19 }, (_, i) => {
      const pts = (short ? 60 : 63 - index) - 3 * i;
      const w = Math.floor(pts / 3);
      return { club: group + (i + 1), pts, w, gf: 2 * w, ga: i + 10 };
    });
  });
}

const level: Lega2016Period = (_home, _away, period) => period === 'penalties' ? [5, 4] : [0, 0];
const cup = { winner: 'C15', runnerUp: 'B7' };
const draw: Lega2017Draw = {
  national1: ['A5', 'A3', 'C4', 'C15', 'C5', 'C3', 'B5', 'A4', 'B4', 'B3'],
  national2: ['C4', 'A2', 'C3', 'B2', 'A4', 'C2', 'B3', 'A3'],
  semifinals: [0, 2, 1, 3],
};

it('admits 28 distinct entrants and awards the cup place before filling the three group fields', () => {
  for (const [winner, runnerUp, source, berth] of [
    ['A4', 'C1', 'winner', 'A4'], ['A10', 'B12', 'winner', 'A10'],
    ['A11', 'B9', 'winner', 'A11'], ['A15', 'B15', 'winner', 'A15'],
    ['A1', 'C5', 'runnerUp', 'C5'], ['B2', 'C15', 'runnerUp', 'C15'],
    ['A3', 'B4', 'runnerUp', 'B4'], ['B16', 'A8', 'runnerUp', 'A8'],
    ['A19', 'C3', 'fourth', 'A4'], ['C16', 'A17', 'fourth', 'C4'],
    ['B1', 'B2', 'fourth', 'B4'],
  ]) {
    const result = legaPromotion2017(groups(), 7, level, { winner, runnerUp })!;
    expect(result).toMatchObject({ cupSource: source, cupBerth: berth });
    expect(result.byes).toEqual(['A2', 'B2', 'C2', 'A3', 'B3', 'C3', berth]);
    expect(result.seeds).toHaveLength(28);
    expect(new Set(result.seeds).size).toBe(28);
    expect(result.firstFields.flat()).not.toContain(berth);
    for (const [i, group] of ['A', 'B', 'C'].entries()) {
      const shifted = berth.startsWith(group) && Number(berth.slice(1)) <= 10;
      expect(result.firstFields[i]).toHaveLength(7);
      expect(result.firstFields[i].at(-1)).toBe(group + (shifted ? 11 : 10));
      expect(result.firstFields[i][0]).toBe(group + (berth === group + '4' ? 5 : 4));
      expect(result.seeds).not.toContain(group + '1');
    }
  }
});

it('only extends cup eligibility to sixteenth for the shortened historical group', () => {
  for (const [winner, runnerUp, berth] of [
    ['B16', 'A5', 'B16'], ['A16', 'B16', 'B16'], ['C16', 'B17', 'C4'], ['B18', 'B17', 'B4'],
  ]) {
    expect(legaPromotion2017(groups(true), 33, level, { winner, runnerUp })?.cupBerth).toBe(berth);
  }
  expect(legaPromotion2017(groups(), 33, level, { winner: 'B16', runnerUp: 'A5' })?.cupBerth).toBe('A5');
});

it('promotes the strongest bye into round two and reseeds after an upset, without losing the original league ranks', () => {
  const p = legaPromotion2017(groups(), 35, (h, a, period, neutral) => {
    if (h === 'A5' && a === 'A11') return [1, 2];
    return level(h, a, period, neutral);
  }, { winner: 'A7', runnerUp: 'C6' })!;
  expect(p.firstFields[0]).toEqual(['A4', 'A5', 'A6', 'A8', 'A9', 'A10', 'A11']);
  const group = p.ties.slice(0, 15);
  expect(group.every(t => t.games.length === 1 && !t.neutral && !t.games[0].extra)).toBe(true);
  expect(group.map(t => t.stage)).toEqual([...Array(9).fill('First round'), ...Array(6).fill('Second round')]);
  expect(group.filter(t => t.games[0].home.startsWith('A')).map(t => {
    const { home, away } = t.games[0];
    return [home, away, t.winner];
  })).toEqual([
    ['A5', 'A11', 'A11'], ['A6', 'A10', 'A6'], ['A8', 'A9', 'A8'],
    ['A4', 'A11', 'A4'], ['A6', 'A8', 'A6'],
  ]);
  expect(group.slice(1).every(t => t.decision === 'seed')).toBe(true);
});

it('uses rank before points and distinguishes the two draws from the aggregate decider', () => {
  const p = legaPromotion2017(groups(), 33, (h, a, period, neutral) => {
    if (h === 'B4' && a === 'B3') return [0, 0];
    if (h === 'B3' && a === 'B4') return [1, 1];
    if (h === 'A5' && a === 'A3') return [2, 1];
    if (h === 'A3' && a === 'A5') return [2, 1];
    return level(h, a, period, neutral);
  }, cup, undefined, draw)!;
  expect(p.nationalSeeds).toEqual([['A3', 'B3', 'C3', 'C15', 'A4'], ['A2', 'B2', 'C2', 'A3']]);
  expect(p.nationalEdges).toEqual([
    { clubs: ['A4', 'B4'], reason: 'points', values: [54, 53] },
    { clubs: ['A3', 'B3'], reason: 'points', values: [57, 56] },
  ]);
  const national = p.ties.slice(15, 24);
  expect(national.slice(0, 5).every(t => t.stage === 'National first round')).toBe(true);
  expect(national.slice(5).every(t => t.stage === 'National second round')).toBe(true);
  expect(national.flatMap(t => t.games.map(g => g.home))).toEqual([...draw.national1, ...draw.national2]);
  expect(national.every(t => t.decision === 'seed' && t.games.length === 2 && !t.neutral
    && t.games.every(g => !g.extra && !g.penalties))).toBe(true);
  expect(national[0].winner).toBe('A3');
  // The seeded cup winner hosted the return, but came 15th. Fourth place
  // beats 15th, even though C4 was unseeded. Same-group ties are valid.
  expect(national[1]).toMatchObject({ winner: 'C4', edge: { clubs: ['C4', 'C15'], reason: 'rank', values: [4, 15] } });
  // B4's away goal in a drawn tie is no advantage.
  expect(national[4].winner).toBe('B3');
  expect(p.finalEight).toEqual(draw.national2);
  expect(p.ties).toHaveLength(27);
  expect(p.ties.flatMap(t => t.games)).toHaveLength(38);
});

it('prefers second place to a fourth-place side with more points, without using a draw or away goals', () => {
  const field = groups();
  for (const row of field[0]) {
    row.pts += 9;
    row.w += 3;
  }
  expect(field[0][3].pts).toBeGreaterThan(field[2][1].pts);
  const result = legaPromotion2017(field, 12, level, cup, undefined, draw)!;
  expect(result.ties[22]).toMatchObject({
    winner: 'C2', decision: 'seed', edge: { clubs: ['C2', 'A4'], reason: 'rank', values: [2, 4] },
  });
});

it('uses 36/34 on points, wins and goals only for B, then draws lots independently of age and goal difference', () => {
  const field = groups(true);
  const row = field[1][3];
  const result = (seed = 7) => legaPromotion2017(field, seed, level, cup, { A4: 99, B4: 18 })!;
  row.pts = 53;
  field[2][3].pts = 55;
  expect(result().nationalEdges[0]).toEqual({ clubs: ['B4', 'C4'], reason: 'points', values: [53 * 36 / 34, 55] });
  expect(result().nationalSeeds[0][4]).toBe('B4');
  field[2][3].pts = 52;
  row.pts = 51; // 51 * 36/34 equals 54, and 17 wins become 18.
  row.w = 16;
  expect(result().nationalEdges[0]).toEqual({ clubs: ['A4', 'B4'], reason: 'wins', values: [18, 16 * 36 / 34] });
  row.w = 17;
  row.gf = 35;
  expect(result().nationalEdges[0]).toEqual({ clubs: ['B4', 'A4'], reason: 'goals scored', values: [35 * 36 / 34, 36] });
  row.gf = 34;
  row.ga = 1;
  const lot = result();
  expect(lot.nationalEdges[0]).toMatchObject({ reason: 'drawing lots', values: null });
  row.ga = 51;
  expect(legaPromotion2017(field, 7, level, cup, { A4: 18, B4: 99 })).toEqual(lot);
  expect(new Set(Array.from({ length: 24 }, (_, seed) => result(seed).nationalSeeds[0][4]))).toEqual(new Set(['A4', 'B4']));
  const ordinary = groups();
  ordinary[1][3].pts = 53;
  expect(legaPromotion2017(ordinary, 7, level, cup)?.nationalSeeds[0][4]).toBe('A4');
});

it('keeps the semifinal paths fixed before the last eight play, and only the one-game final is neutral', () => {
  const neutralCalls: string[] = [];
  const played = legaPromotion2017(groups(), 7, (h, a, period, neutral) => {
    if (neutral) neutralCalls.push(h + '|' + a + '|' + period);
    if (h === 'C4' && a === 'A2') return [2, 0];
    if (h === 'C2' && a === 'C4' && period === 'extra') return [0, 1];
    if (h === 'A3' && a === 'B2' && period === 'penalties') return [3, 4];
    return level(h, a, period, neutral);
  }, cup, undefined, draw)!;
  expect(played.semifinals).toEqual(draw.semifinals);
  expect(played.ties.slice(24).map(t => t.games.map(g => g.home)))
    .toEqual([['C4', 'C2'], ['B2', 'A3'], ['C4']]);
  expect(played.ties.slice(24).map(t => t.winner)).toEqual(['C4', 'B2', 'C4']);
  expect(played.ties[24].games[1]).toMatchObject({ extra: [0, 1] });
  expect(played.ties[25].games[1]).toMatchObject({ extra: [0, 0], penalties: [3, 4] });
  expect(played.ties[26]).toMatchObject({ stage: 'Final', neutral: true, decision: 'penalties' });
  expect(played.ties.filter(t => t.neutral)).toHaveLength(1);
  expect(neutralCalls).toEqual(['C4|B2|regulation', 'C4|B2|extra', 'C4|B2|penalties']);
  expect(played.winner).toBe('C4');
});

it('draws each stage reproducibly without using the shared stream or changing the input', () => {
  const field = groups(), copy = structuredClone(field);
  const spy = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('Shared stream'); });
  try {
    for (const seed of [0, 1, 42, 0xffffffff]) {
      const p = legaPromotion2017(field, seed, level, cup)!;
      const replay = { national1: p.ties.slice(15, 20).flatMap(t => t.games.map(g => g.home)),
        national2: p.finalEight, semifinals: p.semifinals };
      expect(legaPromotion2017(field, seed, level, cup)).toEqual(p);
      expect(legaPromotion2017(field, seed, level, cup, undefined, replay)).toEqual(p);
      expect(new Set(p.semifinals)).toEqual(new Set([0, 1, 2, 3]));
    }
    expect(legaPromotion2017(field, 0, level, cup)?.finalEight).not.toEqual(legaPromotion2017(field, 42, level, cup)?.finalEight);
    expect(field).toEqual(copy);
  } finally {
    spy.mockRestore();
  }
});

it('plays both survival legs at eight points, cancels only the pair above eight, and never applies away goals', () => {
  const [a] = groups();
  a[15].pts--; // 8 points above 19th
  const both = legaSurvival2017(a, (h, a, period) => {
    expect(period).toBe('regulation');
    if (h === 'A19') return [0, 0];
    if (h === 'A16') return [1, 1]; // A19 scored the only away goal
    if (h === 'A18') return [2, 0];
    return [1, 0];
  })!;
  expect(both.gaps).toEqual([8, 3]);
  expect(both.direct).toEqual([]);
  expect(both.out).toEqual(['A17', 'A19']);
  expect(both.ties.map(t => t.games.map(g => g.home))).toEqual([['A19', 'A16'], ['A18', 'A17']]);
  expect(both.ties[0]).toMatchObject({ decision: 'seed', winner: 'A16' });
  expect(both.ties[1]).toMatchObject({ decision: 'score', winner: 'A18' });
  a[15].pts++;
  expect(legaSurvival2017(a, level)).toMatchObject({ direct: ['A19'], gaps: [9, 3], out: ['A18', 'A19'] });
  for (const r of a.slice(17)) r.pts -= 6;
  expect(legaSurvival2017(a, () => { throw Error('Cancelled tie'); }))
    .toEqual({ gaps: [15, 9], direct: ['A18', 'A19'], out: ['A18', 'A19'], ties: [] });
});

it('uses a single 17th vs 18th tie after the exclusion and two in each full group', () => {
  const short = groups(true);
  const b = short[1];
  b[17].pts -= 5;
  const result = legaSurvival2017(b, level)!;
  expect(result.gaps).toEqual([8]);
  expect(result.out).toEqual(['B18']);
  expect(result.ties.flatMap(t => t.games.map(g => g.home))).toEqual(['B18', 'B17']);
  b[17].pts--;
  expect(legaSurvival2017(b, level)).toEqual({ gaps: [9], direct: ['B18'], out: ['B18'], ties: [] });
  expect(short.flatMap(t => legaSurvival2017(t, level)!.out)).toHaveLength(5);
  expect(groups().flatMap(t => legaSurvival2017(t, level)!.out)).toHaveLength(6);
});

it('rejects a substituted club, repeated seed, reversed venue or an altered semifinal draw', () => {
  for (const override of [
    { national1: draw.national1.slice(2) }, { national2: draw.national2.slice(2) },
    { national1: ['C2', ...draw.national1.slice(1)] }, { national2: ['B3', ...draw.national2.slice(1)] },
    { national1: ['A3', 'A5', ...draw.national1.slice(2)] },
    { national2: ['A2', 'C4', ...draw.national2.slice(2)] },
    { semifinals: [0, 1, 2] }, { semifinals: [0, 1, 2, 2] }, { semifinals: [0, 1, 2, 4] },
  ]) expect(legaPromotion2017(groups(), 1, level, cup, undefined, { ...draw, ...override })).toBeNull();
});

it('rejects malformed tables, unknown cup clubs, broken periods and tied shootouts', () => {
  for (const change of [
    (tables: ReturnType<typeof groups>) => tables[0].pop(),
    (tables: ReturnType<typeof groups>) => tables[2].pop(),
    (tables: ReturnType<typeof groups>) => tables[1].splice(17),
    (tables: ReturnType<typeof groups>) => { tables[1][0].club = 'A2'; },
    (tables: ReturnType<typeof groups>) => { tables[1][1].club = 'B1'; },
    (tables: ReturnType<typeof groups>) => { tables[1][1].club = 'bad|club'; },
    (tables: ReturnType<typeof groups>) => { tables[2][3].pts = 80; },
    (tables: ReturnType<typeof groups>) => { tables[2][3].gf = -1; },
    (tables: ReturnType<typeof groups>) => { tables[2][3].gf = Number.MAX_SAFE_INTEGER; },
    (tables: ReturnType<typeof groups>) => { tables[2][3].w = NaN; },
  ]) {
    const field = groups();
    change(field);
    expect(legaPromotion2017(field, 7, level, cup)).toBeNull();
  }
  expect(legaPromotion2017(groups(), 7, level, { ...cup, runnerUp: cup.winner })).toBeNull();
  expect(legaPromotion2017(groups(), 7, level, { ...cup, winner: 'unknown' })).toBeNull();
  for (const seed of [-1, 0x100000000, 1.5]) expect(legaPromotion2017(groups(), seed, level, cup)).toBeNull();
  for (const period of ['regulation', 'extra', 'penalties']) {
    expect(legaPromotion2017(groups(), 1, (h, a, p) => p === period ? [0, -1] : level(h, a, p), cup)).toBeNull();
  }
  expect(legaPromotion2017(groups(), 1, () => [1, 1], cup)).toBeNull();
  expect(legaSurvival2017(groups()[0], () => [NaN, 1])).toBeNull();
  expect(legaSurvival2017(groups()[0].slice(2), level)).toBeNull();
});
