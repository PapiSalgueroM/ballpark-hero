import { holdPendingSave } from '@/lib/safeStorage';

type DraftSlot = {
  accepted: string | null | undefined;
  pending: { scope: string; bytes: string } | null;
  stopHolding: (() => void) | null;
};

function readBytes(key: string): string | null | undefined {
  try { return localStorage.getItem(key); }
  catch { return undefined; }
}

function owns(slot: DraftSlot, raw: string | null): boolean {
  return raw === slot.accepted || (slot.accepted === undefined && raw === null);
}

function clearPending(slot: DraftSlot) {
  slot.pending = null;
  slot.stopHolding?.();
  slot.stopHolding = null;
}

function writeDraft(key: string, slot: DraftSlot, scope: string, bytes: string, keepOwner: boolean) {
  try {
    const raw = localStorage.getItem(key);
    if (!owns(slot, raw)) {
      clearPending(slot);
      if (!keepOwner) slot.accepted = raw;
      return { kind: 'moved', raw } as const;
    }
    slot.accepted = raw;
    localStorage.setItem(key, bytes);
    slot.accepted = bytes;
    clearPending(slot);
    return { kind: 'written' } as const;
  } catch {
    slot.pending = { scope, bytes };
    return { kind: 'failed' } as const;
  }
}

/** Retain refused drafts for this mount, independently for the Daily and Unlimited keys. */
export function createConnectionsDraftStorage(onSettled: (scope: string) => void) {
  const slots = new Map<string, DraftSlot>();
  function slotFor(key: string): DraftSlot {
    let slot = slots.get(key);
    if (!slot) {
      slot = { accepted: undefined, pending: null, stopHolding: null };
      slots.set(key, slot);
    }
    return slot;
  }

  return {
    load(key: string, scope: string, keepOwner = false) {
      const slot = slotFor(key);
      const raw = readBytes(key);
      const moved = keepOwner && (slot.accepted !== undefined || slot.pending !== null)
        && raw !== undefined && !owns(slot, raw);
      if (raw !== undefined) {
        if (!owns(slot, raw)) clearPending(slot);
        if (!moved) slot.accepted = raw;
      }
      const pending = slot.pending?.scope === scope ? slot.pending : null;
      return { raw: pending?.bytes ?? slot.accepted ?? null, failed: raw === undefined || pending !== null, moved };
    },

    save(key: string, scope: string, bytes: string, keepOwner = false) {
      const slot = slotFor(key);
      const result = writeDraft(key, slot, scope, bytes, keepOwner);
      if (result.kind === 'failed') {
        slot.stopHolding ??= holdPendingSave(() => {
          const pending = slot.pending;
          if (!pending) return true;
          // Another tab's accepted bytes stay in control and the older draft cannot retry over them.
          const retry = writeDraft(key, slot, pending.scope, pending.bytes, true);
          if (retry.kind === 'failed') return false;
          onSettled(pending.scope);
          return true;
        });
      }
      return result;
    },

    releasePending() {
      for (const slot of slots.values()) clearPending(slot);
    },
  };
}
