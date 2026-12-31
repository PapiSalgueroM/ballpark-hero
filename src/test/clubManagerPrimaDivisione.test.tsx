import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { primaDivisione2011, primaGroups, primaPlayoffs, primaSeason, primaTiebreak } from '@/lib/clubManagerPrimaDivisione';
import { italianPrimaOrder } from '@/lib/clubManagerItalianMovement';
import { sortedTable } from '@/lib/clubManager';
import { PrimaDivisioneReview } from '@/components/club-manager/PrimaDivisioneReview';

interface Archive {
  group: string;
  clubs: string[];
  homeScores: Record<string, string>;
  official: { club: string; deduction: number; points: number; record: number[] }[];
  playoffs: Record<string, [number, number]>;
}
const records = JSON.parse(readFileSync('scripts/qa/fixtures/italy2010/prima-2011.json', 'utf8')).groups as Archive[];
const field = records.flatMap(g => g.clubs);

describe('Prima Divisione 2011/12', () => {
  it.each(records)('rebuilds group $group from 306 results and six playoff legs', archive => {
    const { clubs, homeScores, official, playoffs } = archive;
    const ledger = primaSeason(clubs, (h, a) => {
      const [x, y] = homeScores[h].split(' ')[clubs.indexOf(a)].split('-').map(Number);
      return [x, y];
    });
    expect(Object.keys(ledger.results)).toHaveLength(306);
    const unpenalised = italianPrimaOrder(ledger, 75)!;
    expect(unpenalised).toHaveLength(18);
    // Deductions only belong to the historical comparison, never a simulated career.
    const adjusted = unpenalised.map(row => {
      const record = official.find(r => r.club === row.club)!;
      expect([row.w, row.d, row.l, row.gf, row.ga]).toEqual(record.record);
      expect(row.pts - record.deduction).toBe(record.points);
      return { ...row, pts: record.points };
    });
    const order = sortedTable(adjusted, { rule: 'h2h', pairs: ledger.results }).map(r => r.club);
    expect(order).toEqual(official.map(r => r.club));
    const used: string[] = [];
    const result = primaPlayoffs(order, (h, a, phase) => {
      expect(phase).toBe('regulation');
      const pair = h + '|' + a;
      used.push(pair);
      return playoffs[pair];
    })!;
    expect(used.sort()).toEqual(Object.keys(playoffs).sort());
    expect([result.direct, result.playoff]).toEqual(archive.group === 'A'
      ? ['Ternana', 'Pro Vercelli'] : ['Spezia', 'Virtus Lanciano']);
    expect(result.ties.filter(t => t.decision === 'seed').map(t => t.winner))
      .toEqual(archive.group === 'A' ? ['Carpi'] : ['Trapani']);
  });

  it('keeps group A intact and assigns the four exits to group B, independent of order', () => {
    const replaced = ['Frosinone', 'Piacenza', 'Portogruaro', 'Triestina'];
    const exits = ['Ascoli', 'Novara', 'Padova', 'Reggina'];
    const updated = field.filter(c => !replaced.includes(c)).concat(exits);
    const draw = primaGroups([...updated].reverse())!;
    expect(draw[0]).toEqual(records[0].clubs);
    expect(draw[1]).toEqual(records[1].clubs.filter(c => !replaced.includes(c)).concat(exits));
    expect(primaGroups(field.slice(1))).toBeNull();
    expect(primaGroups(['Absent', ...field.slice(1)])).toBeNull();
    expect(primaGroups([field[1], ...field.slice(1)])).toBeNull();
    expect(primaPlayoffs(field, () => [0, 0])).toBeNull();
  });

  it('decides level semifinals on rank and gives only the final extra time', () => {
    const order = records[0].clubs;
    const stages: string[] = [];
    const result = primaPlayoffs(order, (home, away, period) => {
      stages.push(period);
      if (period === 'extra') return [0, 1];
      return order.indexOf(home) > order.indexOf(away) ? [0, 0] : [2, 2];
    })!;
    expect(stages).toEqual([...Array(6).fill('regulation'), 'extra']);
    expect(result.ties.map(t => t.winner)).toEqual([order[1], order[2], order[2]]);
    expect(result.ties.map(t => t.games[1].home)).toEqual([order[1], order[2], order[1]]);
    expect(primaPlayoffs(order, () => [0, 0])!.playoff).toBe(order[1]);
  });

  it('rejects missing scores and honours a head-to-head win over a better overall goal difference', () => {
    const clubs = records[0].clubs;
    const [a, b, c] = clubs;
    const ledger = primaSeason(clubs, (h, away) => {
      if (h === a && away === b) return [1, 0];
      if (h === b && away === c) return [5, 0];
      if (h === clubs[3] && away === a) return [2, 0];
      if (h === clubs[3] && away === c) return [1, 0];
      return [0, 0];
    });
    const pair = c + '|' + a;
    const order = italianPrimaOrder(ledger, 5)!;
    const group = { table: order, results: ledger.results, direct: order[0].club, playoff: '', ties: [] };
    const place = order.findIndex(row => row.club === a) + 1;
    expect(primaTiebreak(group, place)).toEqual({
      higher: a, lower: b, count: 2, reason: 'head-to-head points', values: [4, 1],
    });
    expect(primaTiebreak(group, 1)).toBeNull();
    expect(order.findIndex(row => row.club === a)).toBeLessThan(order.findIndex(row => row.club === b));
    delete ledger.results[pair];
    expect(italianPrimaOrder(ledger, 5)).toBeNull();
  });

  it('keeps the same winners after reopening and never consumes a transfer draw', () => {
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('global draw'); });
    try {
      const run = primaDivisione2011(field, 12345, {})!;
      expect(primaDivisione2011([...field].reverse(), 12345, {})).toEqual(run);
      expect(primaDivisione2011(field, 12346, {})).not.toEqual(run);
      expect(new Set(run.promoted).size).toBe(4);
      const html = renderToStaticMarkup(<PrimaDivisioneReview report={run} />);
      // Two league tables and the two initially selected result lists.
      const tables = [...html.matchAll(/<table[^>]*aria-label="Group [AB] final table"[^>]*>(.*?)<\/table>/g)];
      expect(tables).toHaveLength(2);
      expect(tables.map(t => (t[1].match(/scope="row"/g) ?? []).length)).toEqual([18, 18]);
      expect(html.match(/<tbody>/g)).toHaveLength(4);
      expect(html.match(/scope="row"/g)).toHaveLength(70);
      expect(html.match(/on aggregate/g)).toHaveLength(6);
      expect(html).not.toContain('on penalties');
    } finally { random.mockRestore(); }
  });
});
