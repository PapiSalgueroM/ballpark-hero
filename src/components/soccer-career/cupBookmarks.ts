import { keyedRng } from '@/lib/keyedRng';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import { savedCupSteps, type CupStep } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions, type SavedSeasonCompetition } from '@/lib/soccerSeasonCompetitions';

// A viewing preference like the league resume point. Never write a career,
// duplicate the commentary in storage or trust saved text for a match result.
type Cup = SavedSeasonCompetition['id'];
export type CupBookmark = { year: number; cup: Cup; game: number; at: number; id: string };
export type CupReplayKey = { slot: string; year: number; cup: Cup; game: number; tie: string };
export const bookmarkKey = (slot: string) => 'seasonCentre:cupBookmarks:v1:' + slot;

// Short, deterministic change detector. This uses its own keyed stream,
// never the career's random draws. A name is never part of a storage key.
function stamp(data: unknown) {
  const value = JSON.stringify(data);
  return ['a', 'b'].map(salt => Math.floor(keyedRng(salt + value)() * 0x100000000).toString(36)).join('.');
}

export function cupReplayKey(slot: string, career: CareerState, row: SeasonRecord,
  competition: SavedSeasonCompetition, game: number, steps: CupStep[]): CupReplayKey {
  const first = career.seasons?.[0];
  const match = competition.matches[game];
  const tie = stamp([slot, career.playerName, career.nationality, first?.year, first?.club,
    row.year, row.club, competition.id, competition.name, game, match.round, match.opponent, steps]);
  return { slot, year: row.year, cup: competition.id, game, tie };
}

export function cupBookmark({ year, cup, game, tie }: CupReplayKey, at: number): CupBookmark {
  // An index distinguishes two incidents in the same minute and the
  // signature binds it to both the leg and the whole recorded sequence.
  return { year, cup, game, at, id: stamp([tie, at]) };
}

function validRecord(value: unknown): value is CupBookmark {
  if (!value || typeof value !== 'object') return false;
  const mark = value as CupBookmark;
  return Number.isSafeInteger(mark.year) && typeof mark.cup === 'string' && mark.cup.length <= 32
    && Number.isSafeInteger(mark.game) && mark.game >= 0 && Number.isSafeInteger(mark.at) && mark.at >= 0
    && typeof mark.id === 'string' && /^[a-z0-9]{1,7}\.[a-z0-9]{1,7}$/.test(mark.id);
}

function readList(slot: string): CupBookmark[] {
  const raw = localStorage.getItem(bookmarkKey(slot));
  if (!raw) return [];
  if (raw.length > 65536) throw new Error('Oversized cup bookmark list');
  const list: unknown = JSON.parse(raw);
  if (!Array.isArray(list) || list.length > 256) throw new Error('Invalid cup bookmark list');
  const unique = new Map<string, CupBookmark>();
  for (const mark of list) {
    if (!validRecord(mark)) continue;
    const { id, year, cup, game, at } = mark;
    unique.set(id, { id, year, cup, game, at });
  }
  return Array.from(unique.values());
}

export function readCupBookmarks(slot: string): CupBookmark[] {
  try { return readList(slot); } catch { return []; }
}

export function matchesReplay(mark: CupBookmark, key: CupReplayKey, count: number) {
  return mark.year === key.year && mark.cup === key.cup && mark.game === key.game
    && mark.at < count && mark.id === cupBookmark(key, mark.at).id;
}

export function changeCupBookmark(key: CupReplayKey, at: number, keep: boolean) {
  const name = bookmarkKey(key.slot);
  const mark = cupBookmark(key, at);
  try {
    // Re-read on each toggle so a second window's other bookmarks survive.
    const list = readList(key.slot).filter(other => other.id !== mark.id);
    if (keep) list.unshift(mark);
    if (list.length > 256) return 'full';
    const value = list.length ? JSON.stringify(list) : null;
    if (value) localStorage.setItem(name, value);
    else localStorage.removeItem(name);
    return localStorage.getItem(name) === value ? list : 'blocked';
  } catch { return 'blocked'; }
}

export type SavedCupMoment = {
  row: SeasonRecord; mark: CupBookmark; competition: string; opponent: string; step: CupStep;
};

/** Resolve only the matches with bookmarks. Ignore missing games, stale
 * draws, different players and older summaries without a usable replay. */
export function savedCupBookmarks(slot: string, career: CareerState): SavedCupMoment[] {
  const list = readCupBookmarks(slot);
  if (!list.length) return [];
  const found = new Map<string, SavedCupMoment>();
  for (const row of career.seasons) {
    const year = list.filter(mark => mark.year === row.year);
    if (!year.length || row.type !== 'playing') continue;
    for (const competition of savedSeasonCompetitions(career, row)) {
      const marks = year.filter(mark => mark.cup === competition.id);
      for (const game of new Set(marks.map(mark => mark.game))) {
        const opponent = competition.matches[game]?.opponent;
        if (!opponent) continue;
        const steps = savedCupSteps(career, row, competition, game);
        if (steps.length < 2) continue;
        const key = cupReplayKey(slot, career, row, competition, game, steps);
        for (const mark of marks) {
          if (matchesReplay(mark, key, steps.length)) found.set(mark.id, {
            row, mark, competition: competition.name, opponent, step: steps[mark.at],
          });
        }
      }
    }
  }
  return list.flatMap(({ id }) => found.get(id) ?? []);
}
