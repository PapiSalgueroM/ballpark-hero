import { describe, expect, it, vi } from 'vitest';
import { recallQuestions } from '@/lib/playerBingoRecall';
import { dealRetro, encodeRetro, playRetro, recallRetro, restoreRetro, retroClues, retroScore, veterans, type RetroBoard } from '@/lib/retroBingo';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

// Search the actual 60 cards independently from the dealer. Fit the most
// constrained clue first, backtracking on a dead end. Only use public actions.
function solve(run: RetroBoard) {
  const placements = new Map<number, string>();
  const options = run.tiles.map(t => ({ id: t.id, fits: run.deck.flatMap((p, i) => t.test(p) ? [i] : []) }));
  function search(remaining: typeof options): boolean {
    if (!remaining.length) return true;
    const [clue, ...rest] = remaining.sort((a, b) => a.fits.length - b.fits.length);
    for (const index of clue.fits) {
      placements.set(index, clue.id);
      if (search(rest.map(c => ({ id: c.id, fits: c.fits.filter(i => i !== index) })))) return true;
      placements.delete(index);
    }
    return false;
  }
  if (!search(options)) throw new Error('No solution for seed ' + run.seed);
  while (!run.end) {
    const next = playRetro(run, run.choice ? 'extend' : placements.get(run.history.length) ?? 'skip');
    if (next === run) throw new Error('Illegal move');
    run = next;
  }
  return run;
}

describe('2005–06 football archive', () => {
  it('keeps the edition distinct and applies exact single-club, role and double clues', () => {
    expect(new Set(veterans.map(p => p.name)).size).toBe(233);
    expect(new Set(veterans.map(p => p.club)).size).toBe(60);
    expect(new Set(veterans.map(p => p.nation)).size).toBe(41);
    expect(new Set(retroClues.map(t => t.label)).size).toBe(retroClues.length);
    for (const clue of retroClues) expect(veterans.filter(clue.test).length).toBeGreaterThanOrEqual(5);
    const matches = (name: string) => retroClues.filter(t => t.test(veterans.find(p => p.name === name)!)).map(t => t.label);
    expect(matches('Thierry Henry')).toEqual(expect.arrayContaining(['Arsenal', 'France', 'Premier League · Forward', 'Striker']));
    expect(matches('Thierry Henry')).not.toContain('Barcelona');
    expect(matches('Luís Figo')).toContain('Serie A · Forward');
    expect(matches('David Beckham')).toContain('La Liga · Midfielder');
    expect(matches('Dida')).not.toContain('Serie A · Defender');
    expect(matches('Patrick Vieira')).toContain('Juventus');
  });

  it('solves and plays 1,024 distinct boards to blackout with unique cards, correct quotas and points', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1024; i++) {
      const board = dealRetro(Math.imul(2654435761, i) >>> 0);
      expect(new Set(board.deck.map(p => p.name)).size).toBe(60);
      expect(new Set(board.tiles.map(t => t.id)).size).toBe(24);
      expect(['club', 'nation', 'league', 'role', 'pair'].map(g => board.tiles.filter(t => t.group === g).length)).toEqual([7, 5, 3, 5, 4]);
      seen.add(board.tiles.map(t => t.id).join());
      const result = solve(board);
      expect(result.end).toBe('blackout');
      expect(result.extended).toBe(true);
      expect(result.lines).toBe(12);
      expect(retroScore(result)).toBe(1700);
      expect(result.history.reduce((n, row) => n + row.points, 0)).toBe(1700);
    }
    expect(seen.size).toBe(1024);
  }, 90000);

  it('preserves three single-use scouting reports, a first-line choice, extra life, banked score and recall answers', () => {
    let run = dealRetro(0xffffffff);
    for (const move of ['profile', 'club', 'profile']) {
      run = playRetro(run, move);
      expect(run.report).toBe(move);
      expect(playRetro(run, 'club')).toBe(run);
      expect(restoreRetro(encodeRetro(run))).toEqual(run);
      run = playRetro(run, 'skip');
      expect(run.report).toBeNull();
      expect(run.strikes).toBe(0);
    }
    expect(playRetro(run, 'profile')).toBe(run);
    const win = solve(dealRetro(10));
    run = win.moves.slice(0, win.moves.indexOf('extend')).reduce(playRetro, dealRetro(10));
    expect(run.choice).toBe(true);
    expect(playRetro(run, 'skip')).toBe(run);
    expect(playRetro(run, Object.keys(run.locked)[0])).toBe(run);
    const saved = playRetro(run, 'finish');
    expect(saved.end).toBe('banked');
    expect(playRetro(saved, 'extend')).toBe(saved);
    run = playRetro(run, 'extend');
    expect(playRetro(run, Object.keys(run.locked)[0])).toBe(run);
    for (let i = 0; i < 4; i++) {
      const player = run.deck[run.history.length];
      expect(run.end).toBeNull();
      run = playRetro(run, run.tiles.find(t => !run.locked[t.id] && !t.test(player))!.id);
    }
    expect(run.end).toBe('strikes');
    expect(retroScore(run)).toBe(retroScore(saved));
    expect(recallRetro(run, 0, 'unknown')).toBe(run);
    recallQuestions(run.tiles, run.locked).forEach((q, i) => {
      run = recallRetro(run, i, q.player);
      expect(recallRetro(run, i, q.player)).toBe(run);
    });
    expect(run.answers).toHaveLength(3);
    expect(restoreRetro(encodeRetro(run))).toEqual(run);
    const replay = dealRetro(run.seed, true);
    expect(replay.deck).toEqual(run.deck);
    expect(replay.tiles).toEqual(run.tiles);
    expect(retroScore(replay)).toBe(0);
    expect(restoreRetro(encodeRetro(replay))?.practice).toBe(true);
  });

  it('rejects forged histories, stale versions, extra actions, out-of-range seeds and answers before play', () => {
    const base = JSON.parse(encodeRetro(dealRetro(0)));
    for (const invalid of [{ v: 0 }, { seed: -1 }, { seed: 4294967296 }, { practice: 1 }, { lines: 12 },
      { moves: ['finish', 'extend'] }, { moves: ['profile', 'club'] }, { answers: ['Dida'] }, { moves: ['toString'] },
      { moves: Array(61).fill('skip') }, { moves: [null] }]) {
      expect(restoreRetro(JSON.stringify({ ...base, ...invalid }))).toBeNull();
    }
    expect(restoreRetro('x'.repeat(4097))).toBeNull();
    const empty = Array<string>(60).fill('skip').reduce(playRetro, dealRetro(0));
    expect(empty.end).toBe('deck');
    expect(restoreRetro(encodeRetro(empty))).toEqual(empty);
    let miss = dealRetro(19);
    for (let i = 0; i < 3; i++) miss = playRetro(miss, miss.tiles.find(t => !t.test(miss.deck[i]))!.id);
    expect(miss.end).toBe('strikes');
  });
});
