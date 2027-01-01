import { expect, it, vi } from 'vitest';
import { italianReturningSide, legaStrengths } from '@/lib/clubManagerItalianPyramid';
import { lega2014Groups, legaArrivals } from '@/lib/clubManagerLegaClubs';
import { legaDraw, legaExchange, legaPromotion, legaReport, legaSurvival } from '@/lib/clubManagerLegaPro';
import { prima2011, primaClubs } from '@/lib/clubManagerPrimaClubs';
import { primaExchange, primaSeasonReport } from '@/lib/clubManagerPrimaSeasons';

const field = lega2014Groups.flat();
const clubs = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => prefix + i);
const lower = clubs(12, 'Lower ');
const fromB = clubs(4, 'Serie B ');

it('uses each returning club’s own projected players without changing the playable league ratings', () => {
  const all = [...primaClubs, ...legaArrivals];
  const state = { season: 5, worldSeed: 12, clubStrengths: { Monza: 72.5 } };
  const first = legaStrengths(state, all);
  expect(first.Monza).toBe(72.5);
  expect(state.clubStrengths).toEqual({ Monza: 72.5 });
  expect(all.every(c => Number.isFinite(first[c]))).toBe(true);
  expect(new Set(Object.values(first)).size).toBeGreaterThan(20);
  expect(legaStrengths(state, [...all].reverse())).toEqual(first);
  const next = legaStrengths({ ...state, season: 6 }, all);
  for (const club of legaArrivals) {
    const top = italianReturningSide(12, club, 5, true, true)!.map(p => p.r).sort((a, b) => b - a).slice(0, 11);
    expect(next[club]).toBe(Math.round(top.reduce((sum, rating) => sum + rating, 0) / 11 * 10) / 10);
  }
  expect(next).not.toEqual(first);
});

it('preserves all sporting survivors at the merger without duplicating existing careers', () => {
  const returning = ['Bassano', 'Foggia', 'Monza', 'SPAL'];
  const previous = [...prima2011, 'Reggina'];
  expect(previous.filter(c => returning.includes(c)).sort()).toEqual(returning);
  const last = primaSeasonReport(2013, previous, 21, {})!;
  const waiting = clubs(16, 'Qualifying ');
  const original = primaExchange(last, fromB, waiting, 21, {})!;
  const merged = primaExchange(last, fromB, waiting, 21, {}, true)!;
  expect(original.outside).toHaveLength(36);
  expect(original.lowerPool).toHaveLength(13);
  expect(original.prima.legaNext).toBeUndefined();
  expect(merged.prima.legaNext).toBe(true);
  expect(merged.prima.intake?.results).toEqual(original.prima.intake?.results);
  expect(merged.prima.entries).toEqual([...merged.prima.intake!.table.slice(0, 4).map(t => t.club), ...legaArrivals]);
  expect(merged.outside).toHaveLength(60);
  expect(merged.lowerPool).toHaveLength(12);
  expect(merged.outside.filter(c => previous.includes(c)).sort()).toEqual(previous.filter(c => !last.promoted.includes(c)).sort());
  expect([...merged.outside, ...merged.lowerPool, ...last.promoted].sort())
    .toEqual([...previous, ...waiting, ...fromB, ...legaArrivals].sort());
  expect(primaExchange(last, fromB, [...waiting.slice(1), 'Matera'], 21, {}, true)).toBeNull();
});

it('rebuilds the same scores across reloads without using game draws or applying external rulings', () => {
  const draw = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('global draw'); });
  try {
    const report = legaReport(2014, field, 736, {}, lower)!;
    expect(legaReport(2014, [...field].reverse(), 736, {}, [...lower].reverse())).toEqual(report);
    expect(legaReport(2014, field, 737, {}, lower)!.groups[0].results).not.toEqual(report.groups[0].results);
    expect(report.promoted).toEqual([...report.groups.map(g => g.table[0].club), report.promotion.winner]);
    expect(report.groups.flatMap(g => Object.keys(g.results))).toHaveLength(1140);
    for (const g of report.groups) {
      for (const t of g.table) expect([t.pts, t.w + t.d + t.l]).toEqual([t.w * 3 + t.d, 38]);
    }
    const next = legaExchange(report, fromB)!;
    expect(next.outside).toHaveLength(60);
    expect(next.lowerPool).toHaveLength(12);
    expect(next.lowerPool.filter(c => field.includes(c)).sort()).toEqual(report.groups.flatMap(g => g.survival.out).sort());
    expect(next.outside.filter(c => lower.includes(c))).toEqual(report.entries);
    expect(next.outside.some(c => report.promoted.includes(c))).toBe(false);
    expect(legaExchange(report, [field[0], ...fromB.slice(1)])).toBeNull();
  } finally { draw.mockRestore(); }
});

it('resolves a level survival aggregate by rank and level promotion ties by kicks, even after an upset', () => {
  const report = legaReport(2014, field, 91, {}, lower)!;
  const order = report.groups[0].table.map(r => r.club);
  const drop = legaSurvival(order, (_h, _a, period) => {
    expect(period).toBe('regulation');
    return [2, 1];
  })!;
  expect(drop.out).toEqual([order[19], order[18], order[17]]);
  expect(drop.ties.map(t => t.decision)).toEqual(['seed', 'seed']);
  const tables = report.groups.map(g => g.table);
  const playoff = legaPromotion(tables, 91, (_h, _a, period) => period === 'penalties' ? [2, 4] : [0, 0])!;
  expect(playoff.ties.map(t => t.games.length)).toEqual([1, 1, 1, 1, 2, 2, 2]);
  expect(playoff.ties.every(t => t.decision === 'penalties')).toBe(true);
  expect(playoff.ties.slice(4).map(t => t.games[1].home)).toEqual([playoff.seeds[4], playoff.seeds[5], playoff.seeds[6]]);
  expect(playoff.winner).toBe(playoff.seeds[7]);
});

it('refuses overlapping pools, missing entrants, invalid seeds and incomplete groups before awarding places', () => {
  for (const invalid of [field.slice(1), [...field, 'Other'], ['X|Y', ...field.slice(1)], [' ', ...field.slice(1)], [field[1], ...field.slice(1)]]) {
    expect(legaDraw(invalid)).toBeNull();
  }
  expect(legaReport(2013, field, 17, {}, lower)).toBeNull();
  expect(legaReport(2014, field, -1, {}, lower)).toBeNull();
  expect(legaReport(2014, field, 1, {}, [field[0], ...lower.slice(1)])).toBeNull();
  expect(legaReport(2014, field, 1, {}, lower.slice(1))).toBeNull();
  const tables = legaReport(2014, field, 1, {}, lower)!.groups.map(g => g.table);
  const never = (): never => { throw new Error('played a match with invalid teams'); };
  expect(legaPromotion(tables.slice(1), 1, never)).toBeNull();
  expect(legaPromotion([tables[0], tables[1], tables[0]], 1, never)).toBeNull();
  expect(legaPromotion([[...tables[0]].reverse(), ...tables.slice(1)], 1, never)).toBeNull();
  expect(legaSurvival(field.slice(0, 19), never)).toBeNull();
});

it('keeps existing player identities while adding 23 distinct squads at their first possible promotion', () => {
  const previous = primaClubs.map(c => italianReturningSide(12, c, 5, true)!);
  const names = new Set(previous.flatMap(team => team.map(p => p.n)));
  for (const club of legaArrivals) {
    expect(italianReturningSide(12, club, 4, true, true)).toBeUndefined();
    expect(italianReturningSide(12, club, 5, true)).toBeUndefined();
    const team = italianReturningSide(12, club, 5, true, true)!;
    expect(team).toHaveLength(24);
    for (const player of team) {
      expect(player.g).toBe(true);
      expect(player.n).toContain('(Simulated)');
      expect(names.has(player.n), player.n).toBe(false);
      names.add(player.n);
    }
  }
  expect(primaClubs.map(c => italianReturningSide(12, c, 5, true, true))).toEqual(previous);
});
