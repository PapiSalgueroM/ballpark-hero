import { getStorageTrouble } from '@/lib/safeStorage';

// Web Locks order writers, but another renderer can still see the old
// localStorage value just after the first renderer releases its lock.
// Only this revision lives in IndexedDB. The career keeps its existing key.
export function nbaCampSaveRevision(expected?: number): Promise<number | null> {
  // Blocked browser storage already gives each tab its own in-memory career.
  if (getStorageTrouble() === 'blocked') return Promise.resolve(expected === undefined ? 0 : expected + 1);
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('dukb-nba-rotation-camp', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('revision');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('revision', expected === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('revision');
      const read = store.get('career');
      let next: number | null = null;
      read.onsuccess = () => {
        const current: number = read.result ?? 0;
        if (expected === undefined) next = current;
        else if (current === expected) {
          next = current + 1;
          store.put(next, 'career');
        }
      };
      tx.oncomplete = () => { db.close(); resolve(next); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
