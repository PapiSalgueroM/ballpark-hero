import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { WorldTablesCard } from '@/components/club-manager/WorldTablesCard';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  loadCareer, registerLeagueOverrides, sortedLeagueTable, sortedWorldTable,
  startCareer, trimCareer, type CareerState, type TableRow,
} from '@/lib/clubManager';
import { spanishTable, spanishHeadToHead, type SpanishStep } from '@/lib/laLigaTiebreak';
import records from './fixtures/laLigaTiedClubs.json';

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('Spanish table')); });
afterEach(() => {
  cleanup();
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

function start(year: number, club: string, marked = true) {
  return startCareer(club, 'era' + year, undefined, undefined, undefined, undefined,
    marked ? { historicalSpanishTable: 1 } : {});
}
function restore(s: CareerState) {
  return loadCareer(JSON.stringify(trimCareer(s)));
}

it('replays every points tie from 2004-05 to 2025-26 in published order, from the results alone', () => {
  let ties = 0, matches = 0, triples = 0;
  for (const season of records) {
    expect(season.sha256).toMatch(/^[a-f0-9]{64}$/);
    for (const { teams, pairs } of season.groups) {
      const scores: Record<string, [number, number]> = {};
      for (const [key, score] of Object.entries(pairs)) {
        if (!score || score.length !== 2) throw Error('Incomplete result in ' + season.year);
        scores[key] = [score[0], score[1]];
      }
      const n = teams.length;
      expect(Object.keys(scores)).toHaveLength(n * (n - 1));
      for (const a of teams) for (const b of teams) if (a !== b) expect(scores[a.club + '|' + b.club]).toBeDefined();
      expect(spanishTable(teams.slice().reverse(), scores), String(season.year)).toEqual(teams);
      ties++;
      triples += +(n === 3);
      matches += n * (n - 1);
    }
  }
  expect([records.length, ties, triples, matches]).toEqual([22, 67, 15, 194]);
});

// Generated season 255. Mallorca drop out before goal difference matters.
// Barcelona beat Málaga at home and drew away. Málaga's +3 includes Mallorca.
const lines: TableRow[] = [
  { club: 'Málaga', w: 20, d: 7, l: 11, gf: 53, ga: 40, pts: 67 },
  { club: 'Barcelona', w: 18, d: 13, l: 7, gf: 60, ga: 40, pts: 67 },
  { club: 'Mallorca', w: 20, d: 7, l: 11, gf: 52, ga: 36, pts: 67 },
];
const meetings: Record<string, [number, number]> = {
  'Barcelona|Mallorca': [2, 1], 'Barcelona|Málaga': [1, 0], 'Mallorca|Barcelona': [3, 0],
  'Mallorca|Málaga': [0, 3], 'Málaga|Barcelona': [1, 1], 'Málaga|Mallorca': [2, 1],
};
const id = 'laliga2010';

it('compares only the remaining clubs after a split, without changing the inputs', () => {
  const steps: SpanishStep<TableRow>[] = [];
  const ranked = spanishHeadToHead(lines, (a, b) => meetings[a.club + '|' + b.club], steps);
  expect(ranked).toEqual([[lines[1]], [lines[0]], [lines[2]]]);
  expect(steps.map(s => s.lines.map(row => [row.points, row.difference]))).toEqual([
    [[7, 3], [7, -1], [3, -2]], [[1, -1], [4, 1]],
  ]);
  expect(lines.map(t => t.club)).toEqual(['Málaga', 'Barcelona', 'Mallorca']);
  expect(steps.map(s => s.decidedBy)).toEqual(['points', 'points']);
});

it('keeps incomplete or damaged meetings provisional and preserves genuine ties', () => {
  const scores = { ...meetings };
  delete scores['Mallorca|Málaga'];
  expect(spanishTable(lines, scores)).toEqual([lines[1], lines[2], lines[0]]);
  expect(spanishTable(lines, { ...scores, 'Mallorca|Málaga': [3, -1] })).toEqual([lines[1], lines[2], lines[0]]);
  const level = lines.map(row => ({ ...row, gf: 51, ga: 34 }));
  expect(spanishHeadToHead(level, () => [0, 0])).toEqual([level]);
  const winEach = spanishHeadToHead(lines.slice(0, 2), home => home === lines[0] ? [4, 0] : [1, 0]);
  expect(winEach).toEqual([[lines[0]], [lines[1]]]);
});

it.each([2005, 2010, 2015, 2020])('remembers new Spanish rules in %i and leaves the other tables alone', year => {
  const current = restore(start(year, 'Barcelona'))!;
  expect(current.historicalSpanishTable).toBe(1);
  const previous = restore(start(year, 'Barcelona', false))!;
  expect(previous.historicalSpanishTable).toBeUndefined();
  const league = 'laliga' + year;
  const pairResults = { [league]: meetings, ['seriea' + year]: meetings, laliga: meetings };
  expect(sortedWorldTable({ ...current, pairResults }, league, lines)).toEqual([lines[1], lines[0], lines[2]]);
  for (const other of ['seriea' + year, 'laliga']) {
    // The existing 2005 Italian save uses overall GD (20, 16, 13).
    // The Spanish opt-in must not change that or later Italy's head-to-head order.
    const expected = other === 'seriea2005' ? [lines[1], lines[2], lines[0]] : lines;
    expect(sortedWorldTable({ ...previous, pairResults }, other, lines)).toEqual(expected);
    expect(sortedWorldTable({ ...current, pairResults }, other, lines)).toEqual(expected);
  }
  expect(sortedWorldTable({ ...previous, pairResults }, league, lines)).toEqual(lines);
  expect(restore({ ...current, historicalSpanishTable: 2 } as unknown as CareerState)).toBeNull();
});

it('shows the decisive scores at home and when a manager abroad opens the table', () => {
  const make = (club: string) => {
    const career = start(2010, club);
    const pairResults = { ...career.pairResults, [id]: meetings };
    const table = (career.world?.[id]?.table ?? career.table).map(t => lines.find(r => r.club === t.club) ?? t);
    const state = club === 'Barcelona' ? { ...career, table, pairResults }
      : { ...career, pairResults, world: { ...career.world, [id]: { ...career.world![id], table, round: 38 } } };
    return restore(state)!;
  };
  for (const club of ['Barcelona', 'Arsenal']) {
    const s = make(club);
    const { container, unmount } = render(<WorldTablesCard career={s} myRows={sortedLeagueTable(s)} />);
    if (club === 'Arsenal') {
      fireEvent.click(screen.getByRole('button', { name: 'Browse leagues' }));
      fireEvent.click(container.querySelector('[data-world-league="laliga2010"]')!);
    }
    const panel = container.querySelector<HTMLElement>('[data-spanish-ties]')!;
    fireEvent.click(within(panel).getByText('How the table breaks ties'));
    const group = within(panel).getByText('3 clubs on 67 points').parentElement!;
    expect(within(group).getByText(/Only these clubs/)).toBeVisible();
    expect(within(group).getByText('4 pts · +1 GD')).toBeVisible();
    fireEvent.click(within(group).getByText('Matches between these clubs'));
    expect(group).toHaveTextContent('Barcelona 1-0 Málaga');
    expect(group).toHaveTextContent('Málaga 1-1 Barcelona');
    unmount();
  }
});
