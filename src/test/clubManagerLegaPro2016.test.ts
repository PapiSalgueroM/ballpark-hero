import { expect, it } from 'vitest';
import { legaPromotion2016, legaSurvival2016, type Lega2016Period } from '@/lib/clubManagerLegaPro2016';

// Each pair plays a 1-1 draw and a 2-0 win for the higher-ranked club.
function groups() {
  return ['A', 'B', 'C'].map(group => Array.from({ length: 20 }, (_, i) => {
    const w = 19 - i;
    return { club: group + (i + 1), w, d: 19, l: i, gf: 19 + 2 * w, ga: 19 + 2 * i, pts: 19 + 3 * w };
  }));
}

const ages = Object.fromEntries(groups().flatMap((table, i) => table.map(r => [r.club, 24 + i])));
const cup = { winner: 'B1', runnerUp: 'C3' };
const level: Lega2016Period = (_h, _a, period) => period === 'penalties' ? [5, 4] : [0, 0];
const draw = ['A2', 'B2', 'C2', 'C3', 'A3', 'B3', 'C4', 'A4'];

it('gives the losing cup finalist a bye, replaces their first-round slot and follows the fixed chart after upsets', () => {
  const playoff = legaPromotion2016(groups(), 77, (h, a, p, n) => {
    if (h === 'A4' && a === 'A9') return [1, 2];
    if (h === 'C6' && a === 'C9') return [0, 1];
    // Split wins, level aggregate. The lower club scored an away goal.
    if (h === 'C9' && a === 'A2') return [1, 0];
    if (h === 'A2' && a === 'C9') return [2, 1];
    return level(h, a, p, n);
  }, cup, ages)!;
  expect(playoff.cupSource).toBe('runnerUp');
  expect(playoff.byes).toEqual(['A2', 'B2', 'C2', 'C3']);
  expect(new Set(playoff.seeds).size).toBe(28);
  expect(playoff.firstFields[2]).toEqual(['C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11']);
  const first = playoff.ties.slice(0, 12);
  expect(first.every(t => t.stage === 'First round' && t.games.length === 1 && !t.games[0].extra)).toBe(true);
  expect(first.map(t => t.winner)).toEqual(['A3', 'A9', 'A5', 'A6', 'B3', 'B4', 'B5', 'B6', 'C4', 'C5', 'C9', 'C7']);
  const second = playoff.ties.slice(12, 20);
  expect(second.map(t => t.games.map(g => g.home))).toEqual([
    ['C9', 'A2'], ['A6', 'B2'], ['B6', 'C2'], ['C7', 'C3'],
    ['C5', 'A3'], ['A5', 'B3'], ['B5', 'C4'], ['A9', 'B4'],
  ]);
  expect(second.every(t => t.stage === 'Second round' && t.decision === 'seed'
    && t.winner === t.games[1].home && !t.games[1].extra)).toBe(true);
});

it('can qualify the cup winner outside the top ten without shifting the other slots or guaranteeing the return at home', () => {
  const p = legaPromotion2016(groups(), 77, level, { winner: 'A15', runnerUp: 'B3' }, ages)!;
  expect(p).toMatchObject({ cupSource: 'winner', cupBerth: 'A15' });
  expect(p.firstFields.map(field => field[7])).toEqual(['A10', 'B10', 'C10']);
  expect(p.ties[15]).toMatchObject({ winner: 'C6', edge: { reason: 'rank', values: [6, 15] } });
  expect(p.ties[15].games.map(g => g.home)).toEqual(['A15', 'C6']);
  const mid = legaPromotion2016(groups(), 77, level, { winner: 'A7', runnerUp: 'C2' }, ages)!;
  expect(mid.firstFields[0]).toEqual(['A3', 'A4', 'A5', 'A6', 'A8', 'A9', 'A10', 'A11']);
  expect(mid.seeds.filter(c => c === 'A7')).toHaveLength(1);
});

it('resolves a duplicate second place or relegation conflict by points, wins, goals and finally mean age', () => {
  const field = groups();
  const blocked = { winner: 'A2', runnerUp: 'B16' };
  const best = () => legaPromotion2016(field, 71, level, blocked, ages)!;
  expect(best()).toMatchObject({ cupSource: 'best third', cupBerth: 'A3',
    cupEdge: { reason: 'younger mean age', values: [24, 25] } });
  expect(best().firstFields[0][7]).toBe('A11');
  field[2][2].gf++;
  expect(best()).toMatchObject({ cupBerth: 'C3', cupEdge: { reason: 'goals scored' } });
  Object.assign(field[1][2], { w: 18, d: 16, l: 4 });
  expect(best()).toMatchObject({ cupBerth: 'B3', cupEdge: { reason: 'wins', values: [18, 17] } });
  Object.assign(field[2][2], { w: 17, d: 20, l: 1, pts: 71 });
  expect(best()).toMatchObject({ cupBerth: 'C3', cupEdge: { reason: 'points', values: [71, 70] } });
  expect(legaPromotion2016(groups(), 71, level, { winner: 'C20', runnerUp: 'B19' }, ages)!.cupSource).toBe('best third');
  expect(legaPromotion2016(groups(), 71, level, blocked, {})).toBeNull();
});

it('applies the same cross-group criteria to the second round and draws lots only after a complete tie', () => {
  const field = groups();
  const last = () => legaPromotion2016(field, 51, level, cup, ages)!.ties[19];
  expect(last()).toMatchObject({ winner: 'A4', edge: { clubs: ['A4', 'B4'], reason: 'younger mean age' } });
  expect(legaPromotion2016(field, 51, level, cup, {})).toBeNull();
  const even = { ...ages, B4: ages.A4 };
  const lots = legaPromotion2016(field, 51, level, cup, even)!;
  expect(lots.ties[19].edge).toMatchObject({ reason: 'drawing lots', values: null });
  expect(legaPromotion2016(field, 51, level, cup, even)).toEqual(lots);
  field[1][3].gf++;
  expect(last()).toMatchObject({ winner: 'B4', edge: { reason: 'goals scored' } });
  Object.assign(field[0][3], { w: 17, d: 16, l: 5 });
  expect(last()).toMatchObject({ winner: 'A4', edge: { reason: 'wins' } });
  field[0][3].pts--;
  expect(last()).toMatchObject({ winner: 'B4', edge: { reason: 'points' } });
});

it('draws the final eight once and resolves level quarterfinals and neutral games with extra time then kicks', () => {
  const neutralCalls: string[] = [];
  const p = legaPromotion2016(groups(), 27, (h, a, period, neutral) => {
    if (neutral) neutralCalls.push(h + '|' + a + '|' + period);
    if (h === 'A2' && a === 'B2') return [1, 1];
    if (h === 'B2' && a === 'A2' && period === 'extra') return [0, 1];
    if (h === 'B3' && a === 'A4' && period === 'extra') return [0, 1];
    return level(h, a, period);
  }, cup, ages, draw)!;
  expect(p.ties).toHaveLength(27);
  expect(p.ties.flatMap(t => t.games)).toHaveLength(39);
  expect(p.finalEight).toEqual(draw);
  const quarters = p.ties.slice(20, 24);
  expect(quarters.flatMap(t => t.games.map(g => g.home))).toEqual(draw);
  expect(quarters[0]).toMatchObject({ winner: 'A2', decision: 'score' });
  expect(quarters[0].games[1]).toEqual({ home: 'B2', away: 'A2', goals: [0, 0], extra: [0, 1] });
  expect(quarters.slice(1).every(t => t.decision === 'penalties' && !t.games[0].extra)).toBe(true);
  expect(p.ties.slice(24).every(t => t.neutral && t.games.length === 1)).toBe(true);
  expect(neutralCalls).toEqual([
    'A2|C3|regulation', 'A2|C3|extra', 'A2|C3|penalties', 'B3|A4|regulation', 'B3|A4|extra',
    'A2|A4|regulation', 'A2|A4|extra', 'A2|A4|penalties',
  ]);
  expect(p.winner).toBe('A2');
  const simulated = legaPromotion2016(groups(), 27, level, cup, ages)!;
  expect(new Set(simulated.finalEight)).toEqual(new Set(draw));
  expect(legaPromotion2016(groups(), 27, level, cup, ages)).toEqual(simulated);
  expect(legaPromotion2016(groups(), 28, level, cup, ages)!.finalEight).not.toEqual(simulated.finalEight);
});

it('plays at an eight-point gap, skips each pair above eight and returns losing clubs in league order', () => {
  const [table] = groups();
  const one = legaSurvival2016(table, level)!;
  expect(one).toMatchObject({ direct: ['A19', 'A20'], gaps: [9, 3], out: ['A18', 'A19', 'A20'] });
  expect(one.ties).toHaveLength(1);
  expect(one.ties[0]).toMatchObject({ decision: 'seed', winner: 'A17' });
  table[15].pts--;
  const both = legaSurvival2016(table, (h, a, period) => {
    expect(period).toBe('regulation');
    if (h === 'A19') return [2, 0];
    if (h === 'A16') return [1, 0];
    return level(h, a, period);
  })!;
  expect(both).toMatchObject({ direct: ['A20'], gaps: [8, 3], out: ['A16', 'A18', 'A20'] });
  expect(both.ties.map(t => t.games.map(g => g.home))).toEqual([['A19', 'A16'], ['A18', 'A17']]);
  for (const row of table.slice(17)) row.pts -= 6;
  const drop = legaSurvival2016(table, () => { throw Error('Neither tie should be played'); });
  expect(drop).toEqual({ gaps: [14, 9], ties: [], out: ['A18', 'A19', 'A20'], direct: ['A18', 'A19', 'A20'] });
});

it('rejects invalid fields, cup participants, substituted quarterfinalists, invalid scores and tied shootouts', () => {
  const field = groups();
  const run = (clubs: string[]) => legaPromotion2016(field, 51, level, cup, ages, clubs);
  expect(run(draw.slice(1))).toBeNull();
  expect(run(['A1', ...draw.slice(1)])).toBeNull();
  expect(run(['B2', ...draw.slice(1)])).toBeNull();
  expect(legaPromotion2016(field, -1, level, cup, ages)).toBeNull();
  expect(legaPromotion2016(field, 0, level, { winner: 'B1', runnerUp: 'B1' }, ages)).toBeNull();
  expect(legaPromotion2016(field, 0, level, { winner: 'Unknown', runnerUp: 'A4' }, ages)).toBeNull();
  expect(legaPromotion2016(field, 0, () => [1, 1], cup, ages)).toBeNull();
  expect(legaPromotion2016(field, 0, () => [NaN, 2], cup, ages)).toBeNull();
  expect(legaSurvival2016(field[0], () => [0, -1])).toBeNull();
  expect(legaSurvival2016(field[0].slice(0, 18), level)).toBeNull();
  field[1][1].club = 'A2';
  expect(run(draw)).toBeNull();
  field[0][5].pts = 120;
  expect(legaSurvival2016(field[0], level)).toBeNull();
});
