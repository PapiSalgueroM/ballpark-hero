import { judgeLineupLinksGuess, type LineupLinksPuzzle } from './soccerConnectionsLineupLinks';

const SAVE_VERSION = 1;
export const LINEUP_LINKS_MAX_MISTAKES = 4;

export interface LineupLinksProgress {
  attempts: string[][];
  selectedIds: string[];
  solvedGroupIds: string[];
  mistakes: number;
}

export type LineupLinksPhase = 'playing' | 'won' | 'lost';
export type LineupLinksTurn =
  | { kind: 'correct'; groupId: string; progress: LineupLinksProgress }
  | { kind: 'miss' | 'overlap' | 'repeat' | 'idle'; progress: LineupLinksProgress };

export function lineupLinksStorageKey(puzzleId: string): string {
  return 'soccer-connections-lineup-links-v1:' + puzzleId;
}

export function emptyLineupLinksProgress(): LineupLinksProgress {
  return { attempts: [], selectedIds: [], solvedGroupIds: [], mistakes: 0 };
}

export function lineupLinksPhase(progress: LineupLinksProgress): LineupLinksPhase {
  if (progress.solvedGroupIds.length === 4) return 'won';
  return progress.mistakes >= LINEUP_LINKS_MAX_MISTAKES ? 'lost' : 'playing';
}

function activePlayerIds(puzzle: LineupLinksPuzzle, progress: LineupLinksProgress): Set<string> {
  const solved = new Set(puzzle.groups.filter(group => progress.solvedGroupIds.includes(group.id)).flatMap(group => group.playerIds));
  return new Set(puzzle.players.filter(player => !solved.has(player.id)).map(player => player.id));
}

function validPicks(picks: unknown, active: Set<string>): picks is string[] {
  return Array.isArray(picks) && picks.length <= 4 && new Set(picks).size === picks.length
    && picks.every(id => typeof id === 'string' && active.has(id));
}

export function toggleLineupLinksPlayer(puzzle: LineupLinksPuzzle, progress: LineupLinksProgress, id: string): LineupLinksProgress {
  if (lineupLinksPhase(progress) !== 'playing' || !activePlayerIds(puzzle, progress).has(id)) return progress;
  const { selectedIds } = progress;
  if (selectedIds.includes(id)) return { ...progress, selectedIds: selectedIds.filter(selected => selected !== id) };
  return selectedIds.length < 4 ? { ...progress, selectedIds: [...selectedIds, id] } : progress;
}

export function submitLineupLinksGuess(puzzle: LineupLinksPuzzle, progress: LineupLinksProgress): LineupLinksTurn {
  const { selectedIds, solvedGroupIds } = progress;
  if (lineupLinksPhase(progress) !== 'playing' || selectedIds.length !== 4
    || !validPicks(selectedIds, activePlayerIds(puzzle, progress))) return { kind: 'idle', progress };
  const guess = [...selectedIds].sort();
  const signature = JSON.stringify(guess);
  if (progress.attempts.some(attempt => JSON.stringify(attempt) === signature)) return { kind: 'repeat', progress };

  const result = judgeLineupLinksGuess(puzzle, guess, solvedGroupIds);
  if (result.kind === 'overlap') return { kind: 'overlap', progress };
  const attempts = [...progress.attempts, guess];
  if (result.kind === 'correct') {
    const group = puzzle.groups.find(group => group.id === result.groupId);
    if (!group || solvedGroupIds.includes(group.id)
      || JSON.stringify([...group.playerIds].sort()) !== signature) return { kind: 'idle', progress };
    return { kind: 'correct', groupId: group.id, progress: { ...progress, attempts, selectedIds: [], solvedGroupIds: [...solvedGroupIds, group.id] } };
  }
  const mistakes = progress.mistakes + 1;
  return { kind: 'miss', progress: { ...progress, attempts, mistakes, selectedIds: mistakes === LINEUP_LINKS_MAX_MISTAKES ? [] : selectedIds } };
}

export function serializeLineupLinksProgress(puzzleId: string, progress: LineupLinksProgress): string {
  return JSON.stringify({ version: SAVE_VERSION, puzzleId, attempts: progress.attempts, selectedIds: progress.selectedIds });
}

/** Replay the counted sets for this exact board. The saved record carries no verdicts. */
export function restoreLineupLinksProgress(puzzle: LineupLinksPuzzle, raw: string | null): LineupLinksProgress | null {
  if (!raw || raw.length > 5_000) return null;
  let stored: { version?: number; puzzleId?: string; attempts?: unknown[]; selectedIds?: unknown };
  try { stored = JSON.parse(raw); } catch { return null; }
  if (!stored || stored.version !== SAVE_VERSION || stored.puzzleId !== puzzle.id
    || !Array.isArray(stored.attempts) || stored.attempts.length > 7) return null;
  let progress = emptyLineupLinksProgress();
  for (const guess of stored.attempts) {
    if (!validPicks(guess, activePlayerIds(puzzle, progress))) return null;
    const turn = submitLineupLinksGuess(puzzle, { ...progress, selectedIds: guess });
    if (turn.kind !== 'correct' && turn.kind !== 'miss') return null;
    progress = turn.progress;
  }
  const selectedIds = stored.selectedIds;
  if (!validPicks(selectedIds, activePlayerIds(puzzle, progress))
    || (lineupLinksPhase(progress) !== 'playing' && selectedIds.length > 0)) return null;
  return { ...progress, selectedIds };
}
