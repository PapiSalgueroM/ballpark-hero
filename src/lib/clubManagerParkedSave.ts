import LZString from 'lz-string';
import { PARKED_HISTORY_SAVE_VERSION, PARKED_PAIR_SAVE_VERSION, READABLE_SAVE_VERSION, pairLedgerSignature, readableClubManagerSave } from './clubManagerSaveKeys';
import type { CareerState } from './clubManager';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A season record has variable awards, lineups and competition data.
// Preserve its original JSON in full, including fields we don't yet read.
const ARCHIVE_AFTER = 15;
function validHistory(value: unknown): value is CareerState['history'] {
  return Array.isArray(value) && value.every(row => isRecord(row)
    && typeof row.season === 'number' && Number.isSafeInteger(row.season) && row.season > 0 && typeof row.club === 'string' && row.club.trim().length > 0
    && Number.isSafeInteger(row.position) && Number.isSafeInteger(row.points)
    && Array.isArray(row.trophies) && row.trophies.every(t => typeof t === 'string'));
}

/** The original result format stays byte-identical through season 15.
 * Only a newly serialized long history can use the extra compact field. */
export function packCareerPairs(career: CareerState): string | null {
  if (career.saveVersion !== READABLE_SAVE_VERSION || !isRecord(career.pairResults)) return null;
  const pairs = LZString.compressToUTF16(JSON.stringify(career.pairResults));
  if (validHistory(career.history) && career.history.length > ARCHIVE_AFTER
    && !('historySignature' in career)) {
    const text = JSON.stringify(career.history);
    const history = LZString.compressToUTF16(text);
    if (history.length + 64 < text.length && LZString.decompressFromUTF16(history) === text) {
      return JSON.stringify({
        ...career,
        saveVersion: PARKED_HISTORY_SAVE_VERSION,
        pairResults: pairs,
        pairSignature: pairLedgerSignature(pairs),
        history,
        historySignature: pairLedgerSignature(history),
      });
    }
  }
  return JSON.stringify({
    ...career,
    saveVersion: PARKED_PAIR_SAVE_VERSION,
    pairResults: pairs,
    pairSignature: pairLedgerSignature(pairs),
  });
}

export function serializeParkedCareer(career: CareerState): string {
  const plain = JSON.stringify(career);
  const packed = packCareerPairs(career);
  // A new season clears the results. Switching slots in that window used to
  // drop compression because an empty ledger saves no space. On resume the
  // entire next season would then fill up in plain text. Keep the established
  // compact format across rollover just as writeActivePairSave does.
  const rollover = career.season > 1 && career.week === 0;
  return packed && (rollover || packed.length < plain.length) ? packed : plain;
}

export function isPackedParkedCareer(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && (value.saveVersion === PARKED_PAIR_SAVE_VERSION || value.saveVersion === PARKED_HISTORY_SAVE_VERSION);
}

export function restoreParkedCareer(career: unknown): CareerState | null {
  if (!isPackedParkedCareer(career) || !readableClubManagerSave(career, true) || typeof career.pairResults !== 'string') return null;
  try {
    const text = LZString.decompressFromUTF16(career.pairResults);
    if (!text) return null;
    const pairs: unknown = JSON.parse(text);
    if (!isRecord(pairs) || !Object.values(pairs).every(league =>
      isRecord(league) && Object.values(league).every(score =>
        Array.isArray(score) && score.length === 2 && score.every(value => Number.isSafeInteger(value) && value >= 0),
      ),
    )) return null;
    const plain = { ...career };
    delete plain.pairSignature;
    if (career.saveVersion === PARKED_HISTORY_SAVE_VERSION) {
      if (typeof career.history !== 'string') return null;
      const saved = LZString.decompressFromUTF16(career.history);
      if (!saved || LZString.compressToUTF16(saved) !== career.history) return null;
      const history: unknown = JSON.parse(saved);
      if (!validHistory(history) || history.length <= ARCHIVE_AFTER) return null;
      plain.history = history;
      delete plain.historySignature;
    } else if (typeof career.history === 'string') return null;
    return { ...plain, saveVersion: READABLE_SAVE_VERSION, pairResults: pairs } as unknown as CareerState;
  } catch { return null; }
}

/** Legacy/current plain bytes pass through. null means a known packed save is damaged. */
export function unpackParkedCareer(raw: string): string | null {
  let career: unknown;
  try { career = JSON.parse(raw); } catch { return raw; }
  if (!isPackedParkedCareer(career)) return raw;
  const restored = restoreParkedCareer(career);
  return restored ? JSON.stringify(restored) : null;
}
