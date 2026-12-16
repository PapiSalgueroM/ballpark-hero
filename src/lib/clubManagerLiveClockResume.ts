import type { CareerState } from './clubManager';
import type { ListableStorage } from './brokenSaveRecovery';
import { pairLedgerSignature } from './clubManagerSaveKeys';
import type { FenceStore } from './saveFence';

type SaveAnchor = { raw: string; generation: string | null };
type ClockReceipt = {
  length: number;
  signature: number;
  generation: string | null;
  week: number;
  opponent: string;
  minute: number;
  plus?: number;
};

const clockPrefix = (slot: number) => `dukb-cm-live-clock:${slot}:`;
const clockKey = (slot: number, anchor: SaveAnchor, signature: number) =>
  `${clockPrefix(slot)}${anchor.generation ?? 'unclaimed'}:${anchor.raw.length}:${signature}`;

function discardOlderClocks(storage: ListableStorage, slot: number, generation: string | null) {
  if (generation === null) return;
  const prefix = clockPrefix(slot);
  const current = Number(generation);
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const saved = key.slice(prefix.length).split(':', 1)[0];
    // A delayed tab may leave its own receipt, but cannot remove a newer generation's receipt.
    if (saved === 'unclaimed' || (/^\d+$/.test(saved) && Number(saved) < current)) storage.removeItem(key);
  }
}

function matchesSave(value: ClockReceipt, anchor: SaveAnchor, live: NonNullable<CareerState['live']>): boolean {
  return value.length === anchor.raw.length && value.signature === pairLedgerSignature(anchor.raw)
    && value.generation === anchor.generation && value.week === live.week && value.opponent === live.opponent;
}

export function rememberClubManagerClock(
  storage: ListableStorage, slot: number, anchor: SaveAnchor, live: NonNullable<CareerState['live']>,
) {
  const { minute, minutePlus: plus, week, opponent } = live;
  if (minute === undefined) return;
  try {
    const before = readClubManagerClock(storage, slot, anchor, live);
    if (before && (before.minute > minute || (before.minute === minute && (before.plus ?? 0) >= (plus ?? 0)))) return;
    const receipt: ClockReceipt = {
      length: anchor.raw.length, signature: pairLedgerSignature(anchor.raw), generation: anchor.generation, week, opponent, minute, plus,
    };
    storage.setItem(clockKey(slot, anchor, receipt.signature), JSON.stringify(receipt));
    discardOlderClocks(storage, slot, anchor.generation);
  } catch { /* The authoritative career is already saved. */ }
}

export function readClubManagerClock(
  storage: FenceStore, slot: number, anchor: SaveAnchor, live: NonNullable<CareerState['live']>,
): Pick<ClockReceipt, 'minute' | 'plus'> | null {
  try {
    const raw = storage.getItem(clockKey(slot, anchor, pairLedgerSignature(anchor.raw)));
    if (!raw) return null;
    const saved = JSON.parse(raw) as ClockReceipt;
    if (!saved || !matchesSave(saved, anchor, live)
      || !Number.isInteger(saved.minute) || saved.minute < 0 || saved.minute > 120
      || (saved.plus !== undefined && (!Number.isInteger(saved.plus) || saved.plus < 0))) return null;
    return { minute: saved.minute, plus: saved.plus };
  } catch { return null; }
}
