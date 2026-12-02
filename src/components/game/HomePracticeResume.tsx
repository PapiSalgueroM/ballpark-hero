import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react';
import { useInRouterContext, useLocation } from 'react-router-dom';
import { safeSetItem } from '@/lib/safeStorage';

interface Props {
  mode: 'confidence' | 'shortlist';
  eligible: boolean;
  resumedFromHome?: MutableRefObject<boolean>;
  setOpen: (open: boolean) => void;
}

function ResumeFromLocation({ mode, eligible, resumedFromHome, setOpen }: Props) {
  const { key, state } = useLocation();
  const handled = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (handled.current === key) return;
    handled.current = key;
    if (!eligible || state?.resumePractice !== mode) return;
    if (resumedFromHome) resumedFromHome.current = true;
    setOpen(true);
  }, [eligible, key, mode, resumedFromHome, setOpen, state]);
  return null;
}

export function HomePracticeResume(props: Props) {
  return useInRouterContext() ? <ResumeFromLocation {...props} /> : null;
}

export function usePracticePageRules(key: string) {
  const [showRules, setShowRules] = useState(false);
  const resumedFromHome = useRef(false);
  useEffect(() => {
    if (resumedFromHome.current) return;
    try { if (localStorage.getItem(key)) return; } catch { /* Show the rules when storage is unavailable. */ }
    setShowRules(true);
    safeSetItem(key, '1');
  }, [key]);
  return { showRules, setShowRules, resumedFromHome };
}
