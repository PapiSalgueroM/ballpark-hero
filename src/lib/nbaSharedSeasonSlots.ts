export const NBA_SHARED_SLOTS = [1, 2, 3] as const;
export const NBA_SHARED_DEFAULT_SLOT = 1;
export type NbaSharedSlot = typeof NBA_SHARED_SLOTS[number];
export type NbaSharedPath = '/nba-my-career' | '/nba-front-office';

export function nbaSharedRequestedSlot(search: URLSearchParams): NbaSharedSlot | null {
  const entries = search.getAll('slot');
  if (entries.length === 0) return NBA_SHARED_DEFAULT_SLOT;
  if (entries.length !== 1) return null;
  return NBA_SHARED_SLOTS.find(slot => String(slot) === entries[0]) ?? null;
}

export function nbaSharedSlotKey(slot: NbaSharedSlot): 'active' | 'slot-2' | 'slot-3' {
  return slot === NBA_SHARED_DEFAULT_SLOT ? 'active' : `slot-${slot}`;
}

export function nbaSharedSeasonHref(path: NbaSharedPath, slot: NbaSharedSlot): string {
  return `${path}?season=shared${slot === NBA_SHARED_DEFAULT_SLOT ? '' : `&slot=${slot}`}`;
}
