import deck from '@/data/collegeGrid/draftWindowsV1.json';
import { COLLEGE_LABELS, CRITERIA_LABELS, MIN_POOL_SIZE, judgeLabel, type CollegeGridData, type CollegeJudgeEntry, type CollegeLabel, type Verdict } from '@/lib/collegeGrid';
import { dailyIndex, dateSeed } from '@/lib/dateUtils';
import { fetchStaticJson, normalizeGridName } from '@/lib/gridEngine';
import type { GridAttribute, GridPuzzle } from '@/types/footballGrid';

export const DRAFT_WINDOWS_GAME_SLUG = 'college-grid-draft-windows-v1';
export const DRAFT_WINDOWS_GUESS_LIMIT = 9;

export interface DraftWindow {
  position: CollegeLabel;
  first: number;
  last: number;
}

export interface DraftWindowsBoard extends GridPuzzle {
  windows: DraftWindow[];
}

const bandOf = ({ first, last }: DraftWindow) => deck.bands.findIndex(([low, high]) => low === first && high === last);

const windows = deck.positions.flatMap(group => {
  const position = CRITERIA_LABELS.find(clue => clue.kind === 'position' && clue.group === group);
  if (!position) throw new Error('A Draft Windows position is missing from College Grid.');
  return deck.bands.map(([first, last]) => ({ position, first, last }));
});

export function draftWindowsBoardFor(dateStr: string): DraftWindowsBoard {
  const recipe = deck.recipes[dailyIndex(dateStr, deck.recipes.length)];
  const indices = Array.from(recipe, code => deck.alphabet.indexOf(code));
  const rows = indices.slice(0, 3).map(index => deck.schools[index]);
  const columns = indices.slice(3).map(index => windows[index]);
  if (indices.length !== 6 || rows.some(school => !COLLEGE_LABELS.some(clue => clue.label === school)) || columns.some(window => !window)) {
    throw new Error('The saved Draft Windows deck is invalid.');
  }
  return {
    id: `cg-draft-windows-v1-${dateSeed(dateStr)}`,
    rows: rows.map(label => ({ label, type: 'college' })),
    cols: columns.map(({ position, first, last }) => ({ label: `${position.label} + picks ${first}-${last}`, type: 'draft' })),
    windows: columns,
  };
}

/** The school, recorded position and best NFL draft pick all belong to one confirmed identity. */
export function judgeDraftWindow(entry: CollegeJudgeEntry, school: string | GridAttribute, window: DraftWindow | undefined): Verdict {
  if (!window || window.position.kind !== 'position' || bandOf(window) < 0 || entry.identityOpen || judgeLabel(entry, school) !== 'yes') return 'unknown';
  const position = judgeLabel(entry, window.position.label);
  if (position === 'unknown') return 'unknown';
  const pick = entry.bestPick;
  if (pick === null) return entry.undrafted ? 'no' : 'unknown';
  if (!Number.isSafeInteger(pick) || pick < 1 || entry.undrafted) return 'unknown';
  return position === 'yes' && pick >= window.first && pick <= window.last ? 'yes' : 'no';
}

function stampedCount(key: unknown): number | null {
  if (!key || typeof key !== 'object') return null;
  const { v, stamp, count } = key as { v?: number; stamp?: string; count?: number };
  return v === 1 && stamp === deck.keyStamp && typeof count === 'number' && Number.isInteger(count) && count >= MIN_POOL_SIZE ? count : null;
}

export function draftWindowsKeyPairMatches(search: unknown, judge: unknown): boolean {
  const count = stampedCount(search);
  return count !== null && count === stampedCount(judge);
}

/** The College Grid loader shares these static asset reads with the mode's proof check. */
export async function draftWindowsKeyMatches(urls: { search: string; judge: string }): Promise<boolean> {
  const [search, judge] = await Promise.all([fetchStaticJson(urls.search), fetchStaticJson(urls.judge)]);
  return draftWindowsKeyPairMatches(search, judge);
}

function hasDistinctAnswers(answers: Set<string>[]): boolean {
  const owner = new Map<string, number>();
  const assign = (cell: number, seen: Set<string>): boolean => {
    for (const person of answers[cell]) {
      if (seen.has(person)) continue;
      seen.add(person);
      const current = owner.get(person);
      if (current === undefined || assign(current, seen)) {
        owner.set(person, cell);
        return true;
      }
    }
    return false;
  };
  return answers.every((_, cell) => assign(cell, new Set()));
}

/** Pair this runtime answer check with the key stamp that preserves the offline two-source proof. */
export function draftWindowsBoardPlayable(board: DraftWindowsBoard, data: CollegeGridData): boolean {
  const bands = board.windows.map(bandOf);
  if (board.rows.length !== 3 || board.windows.length !== 3 || new Set(board.rows.map(row => row.label)).size !== 3
    || new Set(board.windows.map(window => window.position.group)).size !== 3 || new Set(bands).size !== 3 || bands.includes(-1)) return false;
  const answers = board.rows.flatMap(row => {
    const players = data.players.filter(player => player.colleges.includes(row.label));
    return board.windows.map(window => new Set(players.filter(player => judgeDraftWindow(player, row, window) === 'yes')
      .map(player => normalizeGridName(player.name))));
  });
  return answers.every(cell => cell.size >= 3 && cell.size <= 18) && hasDistinctAnswers(answers);
}
