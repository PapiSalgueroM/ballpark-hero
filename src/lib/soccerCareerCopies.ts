import { soccerCareerPhaseLabel } from './soccerCareerPhase';
import { BROKEN_SAVE_MARK, type ListableStorage } from './brokenSaveRecovery';
import { ballonDorAwaitingReveal } from './soccerAwardReveal';
import type { CareerState } from './soccerCareerEngine';
import { soccerCareerCheckpointKey } from './soccerCareerCheckpoint';
import { decodeSoccerCareerSave, isSoccerCareerSave, serializeSoccerCareerSave } from './soccerCareerSave';
import { isSoccerCareerSaveKey, replaceSoccerCareerSave } from './soccerCareerSaveReplacement';

export type CopySource = { raw: string } & (
  | { kind: 'file' }
  | { kind: 'slot' | 'archive' | 'checkpoint'; slotKey: string; key: string }
);
export const MAX_COPY_NAME = 36;

export function careerCopyName(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, MAX_COPY_NAME) : '';
}

export function careerCopyDetails(career: CareerState) {
  const last = career.seasons.at(-1)!;
  const hidden = ballonDorAwaitingReveal(career);
  const awards = hidden === null ? career.awards.length
    : career.awards.filter(a => a.year !== hidden || a.name !== "Ballon d'Or").length;
  return {
    name: careerCopyName(career.careerCopyName),
    phase: soccerCareerPhaseLabel(career.phase) ?? 'Career', year: last.year, age: career.age,
    player: career.playerName.trim() || 'Unnamed player', club: career.currentClub,
    awards, position: career.position,
  };
}

function validSource(source: CopySource): boolean {
  if (source.kind === 'file') return true;
  if (!isSoccerCareerSaveKey(source.slotKey)) return false;
  if (source.kind === 'slot') return source.key === source.slotKey;
  if (source.kind === 'checkpoint') return source.key === soccerCareerCheckpointKey(source.slotKey);
  return source.kind === 'archive' && source.key.startsWith(source.slotKey + BROKEN_SAVE_MARK);
}

export function previewCareerCopy(source: CopySource) {
  try {
    const { value, version } = decodeSoccerCareerSave(source.raw);
    if (!validSource(source) || !isSoccerCareerSave(value)) return null;
    return { ...careerCopyDetails(value as CareerState), version };
  } catch { return null; }
}

// The label travels with this save, including exports and account copies.
// Changing it preserves the format, player identity and score eligibility.
export function renameCareerSave(
  storage: ListableStorage | null, saveKey: string, original: string, name: string,
): 'renamed' | 'changed' | 'failed' {
  const label = careerCopyName(name);
  if (!storage || !isSoccerCareerSaveKey(saveKey) || !label) return 'failed';
  try {
    if (storage.getItem(saveKey) !== original) return 'changed';
    const { value, version } = decodeSoccerCareerSave(original);
    if (!isSoccerCareerSave(value)) return 'failed';
    const previous = value as CareerState;
    if (careerCopyName(previous.careerCopyName) === label) return 'renamed';
    const raw = serializeSoccerCareerSave({ ...previous, careerCopyName: label }, version);
    const checked = decodeSoccerCareerSave(raw);
    if (checked.version !== version || !isSoccerCareerSave(checked.value)) return 'failed';
    const result = replaceSoccerCareerSave(storage, saveKey, original, raw, undefined, 'rename');
    return result === 'restored' ? 'renamed' : result;
  } catch { return 'failed'; }
}

// Only write to an empty career slot without a retained season checkpoint.
// Recheck the selected bytes while holding the destination's write generation.
// Preserve unknown fields, pending decisions and the old format until normal
// admission takes its migration backup. Never run the engine in the preview.
export function createCareerCopy(
  storage: ListableStorage | null, source: CopySource, destination: string, name: string,
): 'copied' | 'changed' | 'failed' {
  const label = careerCopyName(name);
  if (!storage || !isSoccerCareerSaveKey(destination) || !validSource(source) || !label) return 'failed';
  const stillCurrent = () => (source.kind === 'file' || storage.getItem(source.key) === source.raw)
    && storage.getItem(soccerCareerCheckpointKey(destination)) === null;
  try {
    if (storage.getItem(destination) !== null || !stillCurrent()) return 'changed';
    const { value, version } = decodeSoccerCareerSave(source.raw);
    if (!isSoccerCareerSave(value)) return 'failed';
    const copy: CareerState = { ...(value as CareerState), careerCopyName: label,
      ...(source.kind === 'file' ? { importedFromFile: true as const } : { restoredFromCheckpoint: true as const }) };
    const raw = serializeSoccerCareerSave(copy, version);
    const checked = decodeSoccerCareerSave(raw);
    if (checked.version !== version || !isSoccerCareerSave(checked.value)) return 'failed';
    const saved = replaceSoccerCareerSave(storage, destination, null, raw, stillCurrent);
    return saved === 'restored' ? 'copied' : saved;
  } catch { return 'failed'; }
}
