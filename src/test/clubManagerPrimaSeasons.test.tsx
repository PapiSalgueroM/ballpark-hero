// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { sortedTable } from '@/lib/clubManager';
import { italianPrimaOrder } from '@/lib/clubManagerItalianMovement';
import { primaPlayoffs, primaSeason, primaSurvival } from '@/lib/clubManagerPrimaDivisione';
import { primaDraw, primaExchange, primaSeasonReport } from '@/lib/clubManagerPrimaSeasons';
import { entrants2012, entrants2013 } from '@/lib/clubManagerPrimaClubs';
import { italianReturningSide } from '@/lib/clubManagerItalianPyramid';
import type { SerieBPeriod } from '@/lib/clubManagerItalianPlayoffs';
import { PrimaDivisioneReview } from '@/components/club-manager/PrimaDivisioneReview';

type Score = [number, number];
type Pairs = Record<string, Score>;
interface Archive {
  group: string;
  clubs: string[];
  homeScores: Record<string, string>;
  official: { club: string; deduction: number; points: number; record: number[] }[];
  firstHalf: string[];
  playoffs: Pairs;
  playouts: Pairs;
  extra: Pairs;
  penalties: Pairs;
}
const read = (tag: string | number): Archive[] =>
  JSON.parse(readFileSync('scripts/qa/fixtures/italy2010/prima-' + tag + '.json', 'utf8')).groups;

const replay = (archive: Archive, used: string[], survival = false): SerieBPeriod => (h, a, period) => {
  const id = h + '|' + a;
  used.push(period + ':' + id);
  const goals = period === 'regulation' ? (survival ? archive.playouts : archive.playoffs)[id] : archive[period][id];
  expect(goals, id + ' ' + period).toBeDefined();
  return goals;
};
const uses = (records: Pairs, label: string) => Object.keys(records).map(k => label + ':' + k);

it('replays the eight 2011/12 survival legs including Prato staying up on rank', () => {
  for (const [i, archive] of read('2011-survival').entries()) {
    const used: string[] = [];
    const order = read(2011)[i].official.map(r => r.club);
    const result = primaSurvival(order, replay(archive, used, true), 2011)!;
    expect(result.out).toEqual(i ? ['Bassano', 'Piacenza', 'Triestina'] : ['Foligno', 'Monza', 'SPAL']);
    expect(result.ties.map(t => t.winner)).toEqual(i ? ['Prato', 'Latina'] : ['Viareggio', 'Pavia']);
    expect(result.ties.filter(t => t.decision === 'seed').map(t => t.winner)).toEqual(i ? ['Prato'] : []);
    expect(used.sort()).toEqual(uses(archive.playouts, 'regulation').sort());
  }
});

for (const year of [2012, 2013]) {
  const archive = read(year);
  const field = archive.flatMap(g => g.clubs);
  it('places every recorded club in the right ' + year + ' group regardless of input order', () => {
    const draw = primaDraw([...field].reverse(), year);
    expect(draw).toEqual(archive.map(g => [...g.clubs].sort()));
    expect(primaDraw(field.slice(1), year)).toBeNull();
    expect(primaDraw([field[2], ...field.slice(1)], year)).toBeNull();
    expect(primaDraw(['X|Y', ...field.slice(1)], year)).toBeNull();
    expect(primaSeasonReport(year, [...field, 'Extra club'], 5, {})).toBeNull();
  });

  for (const [i, g] of archive.entries()) it('rebuilds every score and playoff in ' + year + ' group ' + g.group, () => {
    const { clubs, homeScores, official } = g;
    const ledger = primaSeason(clubs, (h, a) => homeScores[h].split(' ')[clubs.indexOf(a)].split('-').map(Number) as Score);
    const pairs = new Set<string>();
    const rests: string[] = [];
    for (const day of g.firstHalf) {
      const busy = day.split('|').flatMap(game => {
        const [h, a] = game.split('>');
        pairs.add(h + '|' + a);
        pairs.add(a + '|' + h);
        return [h, a];
      });
      expect(new Set(busy).size).toBe(16);
      rests.push(...clubs.filter(c => !busy.includes(c)));
    }
    expect(rests.sort()).toEqual(clubs.length === 17 ? [...clubs].sort() : []);
    expect([...pairs].sort()).toEqual(Object.keys(ledger.results).sort());
    expect(pairs.size).toBe(clubs.length === 17 ? 272 : 240);
    // Archive deductions never change a playable season.
    const table = italianPrimaOrder(ledger, 81, year)!;
    expect(table).toHaveLength(clubs.length);
    expect(italianPrimaOrder(ledger, 81)).toBeNull();
    const adjusted = table.map(r => {
      const record = official.find(t => t.club === r.club)!;
      expect([r.w, r.d, r.l, r.gf, r.ga], r.club).toEqual(record.record);
      expect(r.pts - record.deduction, r.club).toBe(record.points);
      return { ...r, pts: record.points };
    });
    const order = sortedTable(adjusted, { rule: 'h2h', pairs: ledger.results }).map(t => t.club);
    expect(order).toEqual(official.map(r => r.club));
    const used: string[] = [];
    const up = primaPlayoffs(order, replay(g, used), year)!;
    expect(used.sort()).toEqual([...uses(g.playoffs, 'regulation'), ...uses(g.extra, 'extra'), ...uses(g.penalties, 'penalties')].sort());
    const promoted = year === 2012 ? [['Trapani', 'Carpi'], ['Avellino', 'Latina']]
      : [['Virtus Entella', 'Pro Vercelli'], ['Perugia', 'Frosinone']];
    expect([up.direct, up.playoff]).toEqual(promoted[i]);
    if (i) expect(up.ties.at(-1)?.games[1]).toMatchObject({ goals: [1, 1], extra: [2, 0] });
    const playouts: string[] = [];
    const drop = primaSurvival(order, replay(g, playouts, true), year);
    if (year === 2012) {
      expect(drop?.out).toEqual(i ? ['Carrarese', 'Sorrento', 'Andria BAT'] : ['Treviso', 'Portogruaro', 'Cuneo']);
      expect(up.ties.filter(t => t.decision === 'seed').map(t => t.winner)).toEqual(i ? ['Latina'] : []);
    } else {
      expect(drop).toBeNull();
      expect(up.ties.filter(t => t.decision === 'penalties').map(t => t.winner))
        .toEqual(i ? ['Lecce'] : ['Savona', 'Cremonese', 'Südtirol']);
    }
    expect(playouts.sort()).toEqual(uses(g.playouts, 'regulation').sort());
    delete ledger.results[Object.keys(ledger.results)[0]];
    expect(italianPrimaOrder(ledger, 81, year)).toBeNull();
  });
}

it('uses the fixed bracket and lets a lower seed win every level tie on kicks in 2013/14', () => {
  const order = read(2013)[0].clubs;
  const up = primaPlayoffs(order, (_h, _a, period) => period === 'penalties' ? [3, 4] : [0, 0], 2013)!;
  expect(up.ties.map(t => order.indexOf(t.winner))).toEqual([8, 5, 6, 7, 8, 7, 8]);
  expect(up.ties.map(t => t.games.length)).toEqual([1, 1, 1, 1, 2, 2, 2]);
  expect(up.ties.every(t => t.decision === 'penalties')).toBe(true);
  expect(up.playoff).toBe(order[8]);
  expect(primaPlayoffs(order, () => [1, 0], 2014)).toBeNull();
});

it('keeps the two incoming groups and previous waiting clubs separate across three summers', () => {
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('global draw'); });
  try {
    let field = read(2011).flatMap(g => g.clubs);
    let pool: string[] = [];
    for (const year of [2011, 2012, 2013]) {
      const fromB = Array.from({ length: 4 }, (_, i) => 'Drop ' + year + '-' + i);
      const report = primaSeasonReport(year, field, 951, {})!;
      expect(primaSeasonReport(year, [...field].reverse(), 951, {})).toEqual(report);
      const exchange = primaExchange(report, fromB, pool, 951, {})!;
      expect(primaExchange(report, [fromB[0], ...fromB.slice(0, 3)], pool, 951, {})).toBeNull();
      expect(primaExchange(report, fromB, [...pool, 'extra'], 951, {})).toBeNull();
      const { outside, lowerPool, prima } = exchange;
      expect(outside).toHaveLength(year === 2013 ? 36 : 33);
      expect(lowerPool).toHaveLength(year === 2011 ? 10 : year === 2012 ? 16 : 13);
      expect(new Set([...outside, ...lowerPool, ...prima.promoted]).size).toBe(outside.length + lowerPool.length + 4);
      expect(outside).toEqual(expect.arrayContaining(fromB));
      expect(prima.promoted.every(c => field.includes(c))).toBe(true);
      for (const g of report.groups) {
        expect(g.ties).toHaveLength(year === 2013 ? 7 : 3);
        if (year === 2013) expect(g.survival).toBeUndefined();
        else {
          expect(lowerPool).toEqual(expect.arrayContaining(g.survival!.out));
          expect(outside).toEqual(expect.arrayContaining(g.survival!.ties.map(t => t.winner)));
        }
      }
      if (year === 2012) expect(prima.entries).toEqual(entrants2013);
      else {
        expect(prima.entries).toEqual(prima.intake!.table.slice(0, 3).map(t => t.club));
        expect(prima.entries.every(c => (year === 2011 ? entrants2012 : pool).includes(c))).toBe(true);
      }
      const html = renderToStaticMarkup(<PrimaDivisioneReview report={prima} />);
      expect(html).toContain('Road to Serie B · ' + year + '/' + String(year + 1).slice(-2));
      expect(html.includes('Who stayed up?')).toBe(year !== 2013);
      expect(html.includes('Quarterfinal')).toBe(year === 2013);
      expect(html).not.toContain('—');
      field = outside;
      pool = lowerPool;
    }
  } finally { random.mockRestore(); }
});

it('generates distinct players for all 13 newcomers and respects their first possible year in Serie B', () => {
  const seen = new Set<string>();
  for (const club of [...entrants2012, ...entrants2013]) {
    const years = entrants2012.includes(club) ? 3 : 4;
    expect(italianReturningSide(12, club, years - 1, true)).toBeUndefined();
    expect(italianReturningSide(12, club, years)).toBeUndefined();
    const team = italianReturningSide(12, club, years, true)!;
    expect(team.length).toBeGreaterThanOrEqual(24);
    for (const p of team) {
      expect(p.g).toBe(true);
      expect(p.n).toContain('(Simulated)');
      expect(seen.has(p.n), p.n).toBe(false);
      seen.add(p.n);
    }
  }
});
