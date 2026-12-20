import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { racingDrivers } from '@/data/formulaBingo';
import { dealFormula, driverTiles, encodeFormula, formulaRecall, formulaScore, playFormula, restoreFormula, type FormulaBoard } from '@/lib/formulaBingo';

// Work backwards from the scarcest clue. Actually play the resulting plan
// through the same move API as the page, including the mid-game choice.
function solve(run: FormulaBoard) {
  const available = run.tiles.map(tile => ({ tile, options: run.queue.filter(tile.test).map(d => d.name) }));
  const allocated = new Map<string, typeof available[number]>();
  function place(clue: typeof available[number], used: Set<string>): boolean {
    for (const name of clue.options) {
      if (used.has(name)) continue;
      used.add(name);
      const former = allocated.get(name);
      if (!former || place(former, used)) {
        allocated.set(name, clue);
        return true;
      }
    }
    return false;
  }
  for (const clue of available.sort((a, b) => a.options.length - b.options.length)) {
    if (!place(clue, new Set())) throw new Error('Unsolvable board ' + run.seed);
  }
  const opening = run.queue;
  for (const d of opening) {
    if (run.choice) run = playFormula(run, 'extend');
    if (run.end) break;
    run = playFormula(run, allocated.get(d.name)?.tile.id ?? 'skip');
  }
  return run;
}

describe('Formula racing in Player Bingo', () => {
  it('reproduces every fact for all 8+ GP winners from 76 verified final standings', () => {
    const data = JSON.parse(readFileSync('scripts/data/f1ChampionsVerified2026-09.json', 'utf8'));
    const history = new Map<string, { year: number; wins: number; place: number | null }[]>();
    for (let year = 1950; year <= 2025; year++) {
      for (const row of data.seasons[year].rows) {
        const [, , name, , , place, , wins] = row;
        if (!history.has(name)) history.set(name, []);
        history.get(name)!.push({ year, wins, place });
      }
    }
    const records = [...history].map(([name, years]) => ({
      name, wins: years.reduce((sum, y) => sum + y.wins, 0), peak: Math.max(...years.map(y => y.wins)),
      seasons: years.length, second: years.filter(y => y.place === 2).length,
      topThree: years.filter(y => [1, 2, 3].includes(y.place!)).length,
      titles: years.filter(y => y.place === 1).map(y => y.year),
      winYears: years.filter(y => y.wins > 0).map(y => y.year),
    })).filter(d => d.wins >= 8);
    expect(records.length).toBe(42);
    expect(Object.fromEntries(racingDrivers.map(d => [d.name, d]))).toEqual(Object.fromEntries(records.map(d => [d.name, d])));
    expect(new Set(driverTiles.map(t => t.label)).size).toBe(driverTiles.length);
    for (const t of driverTiles) expect(racingDrivers.filter(t.test).length, t.label).toBeGreaterThanOrEqual(4);
  });

  it('deals distinct, repeatable, fully playable grids and settles the actual blackout', () => {
    const boards = new Set<string>();
    for (let seed = 0; seed < 64; seed++) {
      const board = dealFormula(seed);
      expect(new Set(board.tiles.map(t => t.id)).size).toBe(24);
      expect(new Set(board.queue.map(d => d.name)).size).toBe(42);
      boards.add(board.tiles.map(t => t.id).join(','));
      const won = solve(board);
      expect(won.end).toBe('blackout');
      expect(won.lines).toBe(12);
      expect(formulaScore(won)).toBe(1700);
      expect(won.strikes).toBe(0);
      if (!seed) expect(restoreFormula(encodeFormula(won))).toEqual(won);
    }
    expect(boards.size).toBe(64);
  }, 30000);

  it('moves a driver to the back only twice, keeps skips final and ends on depletion', () => {
    const run = dealFormula(9);
    const pitted = playFormula(playFormula(run, 'pit'), 'pit');
    expect(pitted.queue).toEqual([...run.queue.slice(2), ...run.queue.slice(0, 2)]);
    expect(playFormula(pitted, 'pit')).toBe(pitted);
    const final = run.queue.reduce(b => playFormula(b, 'skip'), pitted);
    expect(final.end).toBe('deck');
    expect(formulaScore(final)).toBe(0);
    expect(playFormula(final, 'skip')).toBe(final);
    expect(restoreFormula(encodeFormula(final))).toEqual(final);
  });

  it('protects a first line, grants one extra strike and rejects duplicate claims', () => {
    let b = dealFormula(35);
    for (const action of solve(b).moves) {
      b = playFormula(b, action);
      if (b.choice) break;
      if (b.locked[action]) expect(playFormula(b, action)).toBe(b);
    }
    expect(b.choice).toBe(true);
    expect(playFormula(b, 'skip')).toBe(b);
    const saved = restoreFormula(encodeFormula(b))!;
    expect(saved).toEqual(b);
    const banked = playFormula(saved, 'finish');
    expect(banked.end).toBe('banked');
    expect(formulaScore(banked)).toBe(100 * b.lines);
    const name = banked.locked[banked.tiles.find(t => banked.locked[t.id])!.id];
    const recalled = formulaRecall(banked, 0, name);
    expect(recalled.answers).toEqual([name]);
    expect(formulaRecall(recalled, 0, name)).toBe(recalled);
    expect(restoreFormula(encodeFormula(recalled))).toEqual(recalled);
    b = playFormula(b, 'extend');
    for (let strikes = 1; strikes <= 4; strikes++) {
      b = playFormula(b, b.tiles.find(t => !b.locked[t.id] && !t.test(b.queue[0]))!.id);
      expect(b.strikes).toBe(strikes);
      expect(b.end).toBe(strikes === 4 ? 'strikes' : null);
    }
    expect(formulaScore(b)).toBe(formulaScore(banked));
  });

  it('refuses forged scores, invalid history, early recall and moves after settlement', () => {
    const baseline = { seed: 7, moves: [], answers: [] };
    for (const patch of [{ score: 1700 }, { seed: -1 }, { seed: 1.5 }, { moves: ['bad'] }, { moves: ['extend'] },
      { moves: ['finish', 'skip'] }, { answers: ['Alain Prost'] }, { moves: ['pit', 'pit', 'pit'] }]) {
      expect(restoreFormula(JSON.stringify({ ...baseline, ...patch }))).toBeNull();
    }
    expect(restoreFormula('bad')).toBeNull();
  });
});
