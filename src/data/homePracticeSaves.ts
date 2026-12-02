import { ALL_GAMES } from './gameRegistry';
import type { SavedGame } from './continueSaves';
import { CONFIDENCE_ROUNDS, confidenceSaveKey, parseConfidence, unfinishedConfidence } from '@/lib/higherLowerConfidence';
import { readShortlist, shortlistSaveKey, unfinishedShortlist } from '@/lib/careerShortlist';

const confidenceRoutes = {
  soccer: '/higher-lower', nfl: '/nfl-higher-lower', nba: '/nba-higher-lower', nhl: '/hockey-higher-lower',
  mlb: '/mlb-higher-lower', cfb: '/cfb-higher-lower', f1: '/f1-higher-lower', tennis: '/tennis-higher-lower',
  golf: '/golf-higher-lower', afl: '/afl-higher-lower',
};
const shortlistRoutes = { nfl: '/nfl-career', nba: '/nba-career', mlb: '/baseball-career', nhl: '/hockey-career' };
const modes = [
  ...Object.entries(confidenceRoutes).map(([sport, path]) => ({ kind: 'confidence' as const, path, saveKey: confidenceSaveKey(sport) })),
  ...Object.entries(shortlistRoutes).map(([sport, path]) => ({ kind: 'shortlist' as const, path, saveKey: shortlistSaveKey(sport) })),
];

export const practiceSaveKeys = modes.map(mode => mode.saveKey);

export function homePracticeSaves(storage: Pick<Storage, 'getItem'>): SavedGame[] {
  const saved: SavedGame[] = [];
  for (const { kind, path, saveKey } of modes) {
    let raw: string | null;
    try { raw = storage.getItem(saveKey); } catch { continue; }
    if (!raw) continue;
    let description: string;
    if (kind === 'confidence') {
      const run = parseConfidence(raw);
      if (!run || !unfinishedConfidence(run)) continue;
      const round = run.answers.length + (run.reveal ? 0 : 1);
      description = `Confidence challenge · Matchup ${round} of ${CONFIDENCE_ROUNDS}`;
    } else {
      const run = readShortlist(raw);
      if (!run || !unfinishedShortlist(run)) continue;
      description = `Scout’s Shortlist · Case ${run.stage + 1} of ${run.cases.length}`;
    }
    const game = ALL_GAMES.find(candidate => candidate.path === path);
    if (game) saved.push({ entry: { path, saveKey }, game, description, resumeState: { resumePractice: kind } });
  }
  return saved;
}
