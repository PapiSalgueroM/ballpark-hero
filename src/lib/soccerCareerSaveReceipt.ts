import { sumOf } from '@/lib/saveKeeper';
import type { CareerState } from './soccerCareerEngine';
import { soccerCareerPhaseLabel } from './soccerCareerPhase';

export const soccerCareerReceiptKey = (saveKey: string) => `${saveKey}.saved-at`;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export const visitAttributes = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes'] as const;

// Only the before values needed for a comparison. Do not duplicate identity,
// club, contract, financial or pending outcome data in browser preferences.
function openingValues(career: CareerState) {
  return {
    phase: career.phase, year: career.seasons.at(-1)?.year, overall: career.overall,
    skills: visitAttributes.map(key => career[key]), queued: career.pendingEvents.length,
    banked: visitAttributes.map(key => career.statBoostNextSeason?.[key] ?? 0),
    trained: career.trainingSeasonYear === career.seasons.at(-1)?.year,
  };
}
export function startCareerVisit(career: CareerState) {
  return { before: openingValues(career), club: career.currentClub };
}
export type CareerVisit = ReturnType<typeof startCareerVisit>;
export type VisitSummary = CareerVisit['before'] & { clubChanged: boolean };
type Receipt = { at: string | null; playedAt: string | null; favorite: boolean; visit: VisitSummary | null };
const empty: Receipt = { at: null, playedAt: null, favorite: false, visit: null };

function timestamp(value: unknown) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value ? value : null;
}
function rating(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}
function validSummary(value: VisitSummary | null): value is VisitSummary {
  return !!value && !!soccerCareerPhaseLabel(value.phase) && Number.isSafeInteger(value.year)
    && typeof value.year === 'number' && value.year >= 1800 && value.year <= 9999 && rating(value.overall)
    && Array.isArray(value.skills) && value.skills.length === visitAttributes.length && value.skills.every(rating)
    && typeof value.trained === 'boolean' && Array.isArray(value.banked) && value.banked.length === visitAttributes.length
    && value.banked.every(n => Number.isSafeInteger(n) && Math.abs(n) <= 100)
    && Number.isSafeInteger(value.queued) && value.queued >= 0 && typeof value.clubChanged === 'boolean';
}

export function readSoccerCareerReceipt(storage: Pick<Storage, 'getItem'>, saveKey: string, raw: string): Receipt {
  try {
    const r = JSON.parse(storage.getItem(soccerCareerReceiptKey(saveKey)) ?? 'null');
    if (!r || r.length !== raw.length || r.sum !== sumOf(raw)) return empty;
    const playedAt = timestamp(r.playedAt);
    return { at: timestamp(r.at), playedAt, favorite: r.favorite === true,
      visit: playedAt && validSummary(r.visit) ? r.visit : null };
  } catch { return empty; }
}

export function readSoccerCareerSavedAt(storage: Pick<Storage, 'getItem'>, saveKey: string, raw: string) {
  return readSoccerCareerReceipt(storage, saveKey, raw).at;
}

function encoded(raw: string, receipt: Receipt) {
  return JSON.stringify({ length: raw.length, sum: sumOf(raw), at: receipt.at,
    ...(receipt.favorite && { favorite: true }), ...(receipt.playedAt && { playedAt: receipt.playedAt }),
    ...(receipt.visit && { visit: receipt.visit }) });
}

// Copy, restore and import are replacements. Only verified in-place updates
// (including migrations and renames) carry a preference to the new bytes.
export function recordSoccerCareerSavedAt(
  storage: Store, saveKey: string, raw: string, now = new Date(),
  update?: { original: string | null; played?: { start: CareerVisit; career: CareerState } },
): void {
  try {
    if (storage.getItem(saveKey) !== raw) return;
    const prior = update?.original ? readSoccerCareerReceipt(storage, saveKey, update.original) : empty;
    if (update?.original === raw && prior.at) return;
    const at = now.toISOString();
    const receipt = { ...prior, at };
    if (update?.played) {
      const { start, career } = update.played;
      receipt.playedAt = at;
      receipt.visit = { ...start.before, clubChanged: start.club !== career.currentClub };
    }
    const value = encoded(raw, receipt);
    if (storage.getItem(saveKey) === raw) storage.setItem(soccerCareerReceiptKey(saveKey), value);
  } catch {
    // Failing to record the time does not invalidate the save.
  }
}

// Never take a save fence or resave the career for a display preference.
export function setCareerFavorite(storage: Store, key: string, raw: string, favorite: boolean) {
  try {
    if (storage.getItem(key) !== raw) return 'changed';
    const current = readSoccerCareerReceipt(storage, key, raw);
    if (current.favorite === favorite) return 'saved';
    const value = encoded(raw, { ...current, favorite });
    if (storage.getItem(key) !== raw) return 'changed';
    storage.setItem(soccerCareerReceiptKey(key), value);
    if (storage.getItem(key) !== raw) return 'changed';
    return storage.getItem(soccerCareerReceiptKey(key)) === value ? 'saved' : 'failed';
  } catch { return 'failed'; }
}
