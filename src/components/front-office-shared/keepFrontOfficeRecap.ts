import { backupKeysOf, copyAside, routeSaveEntry } from '@/lib/brokenSaveRecovery';

/** Preserve the exact old recap once before installing its generated draft. */
export function keepFrontOfficeRecap(path: string, raw: string, current: string | null): boolean {
  const entry = routeSaveEntry(path);
  if (!entry) return false;
  const backup = backupKeysOf(entry, localStorage).find(key => localStorage.getItem(key) === raw);
  if (backup !== undefined) return true;
  if (current !== raw) return false;
  const copy = copyAside(entry, localStorage, undefined, false, { raw, slot: 1 });
  return !!(copy.ok && copy.backupKey && localStorage.getItem(copy.backupKey) === raw);
}
