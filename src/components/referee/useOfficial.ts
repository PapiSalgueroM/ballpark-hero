import { useEffect, useRef, useState } from 'react';
import { saveFence } from '@/lib/saveFence';
import { newOfficial, officiate, OFFICIAL_SAVE, readOfficial, type OfficialCareer, type RefAction } from '@/lib/refereeCareer';
import { recordActivity, recordStreakDay } from '@/lib/completions';

function openOfficial() {
  try {
    saveFence.adopt(OFFICIAL_SAVE);
    const raw = localStorage.getItem(OFFICIAL_SAVE);
    if (raw !== null) return { raw, state: readOfficial(raw) };
    return { raw, state: newOfficial(crypto.getRandomValues(new Uint32Array(1))[0]) };
  } catch { return { raw: null, state: null }; }
}
export function useOfficial() {
  const [held, setHeld] = useState(openOfficial);
  const [notice, setNotice] = useState<'failed' | 'moved' | null>(null);
  const latest = useRef(held);
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if ((e.key === OFFICIAL_SAVE || e.key === null) && e.newValue !== latest.current.raw) setNotice('moved');
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function save(next: OfficialCareer | null, count: boolean) {
    if (!next || latest.current !== held || notice === 'moved') return false;
    const raw = JSON.stringify(next);
    let changed = false;
    const status = saveFence.write(OFFICIAL_SAVE, () => {
      if (localStorage.getItem(OFFICIAL_SAVE) !== held.raw) { changed = true; return false; }
      localStorage.setItem(OFFICIAL_SAVE, raw);
      return true;
    }, true);
    if (status !== 'written') {
      setNotice(changed ? 'moved' : status);
      return false;
    }
    latest.current = { raw, state: next };
    setHeld(latest.current);
    setNotice(null);
    // An actual kickoff earns activity. Reopening, advice and reviews do not.
    if (count) {
      recordActivity('/soccer-career');
      recordStreakDay('/soccer-career');
    }
    return true;
  }
  return {
    state: held.state, notice, hasSave: held.raw !== null,
    act: (action: RefAction) => !!held.state && save(officiate(held.state, action), action.type === 'prepare'),
    restart: () => !!held.state && save(newOfficial(crypto.getRandomValues(new Uint32Array(1))[0]), false),
  };
}
