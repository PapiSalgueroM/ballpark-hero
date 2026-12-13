type DraftSlot = {
  accepted: string | null | undefined;
  pending: { scope: string; bytes: string } | null;
};

function readBytes(key: string): string | null | undefined {
  try { return localStorage.getItem(key); }
  catch { return undefined; }
}

function owns(slot: DraftSlot, raw: string | null): boolean {
  return raw === slot.accepted || (slot.accepted === undefined && raw === null);
}

/** Retain refused drafts for this mount, independently for the Daily and Unlimited keys. */
export function createConnectionsDraftStorage() {
  const slots = new Map<string, DraftSlot>();
  function slotFor(key: string): DraftSlot {
    let slot = slots.get(key);
    if (!slot) {
      slot = { accepted: undefined, pending: null };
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
        if (!owns(slot, raw)) slot.pending = null;
        if (!moved) slot.accepted = raw;
      }
      const pending = slot.pending?.scope === scope ? slot.pending : null;
      return { raw: pending?.bytes ?? slot.accepted ?? null, failed: raw === undefined || pending !== null, moved };
    },

    save(key: string, scope: string, bytes: string, keepOwner = false) {
      const slot = slotFor(key);
      const raw = readBytes(key);
      if (raw !== undefined) {
        if (!owns(slot, raw)) {
          slot.pending = null;
          if (!keepOwner) slot.accepted = raw;
          return { kind: 'moved', raw } as const;
        }
        slot.accepted = raw;
        try {
          localStorage.setItem(key, bytes);
          slot.accepted = bytes;
          slot.pending = null;
          return { kind: 'written' } as const;
        } catch { /* The open game can keep the unsaved draft. */ }
      }
      slot.pending = { scope, bytes };
      return { kind: 'failed' } as const;
    },
  };
}
