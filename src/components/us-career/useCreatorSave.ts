import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { keepUsCareerCreatorDraft } from '@/lib/usCareerCreatorDraft';
import type { UsSport } from '@/lib/usCareerToCoach';
import type { UsCareerDraft } from './UsCareerCreator';

export function useCreatorSave(sport: UsSport, key: string, draft: UsCareerDraft, raw: string | null, active: boolean) {
  const initial = useRef(draft);
  const stored = useRef(raw);
  const [issue, setIssue] = useState<'changed' | 'unavailable' | null>(null);
  const retry = useCallback(() => {
    if (!active || draft === initial.current) {
      setIssue(null);
      return;
    }
    const bytes = JSON.stringify(draft);
    const outcome = keepUsCareerCreatorDraft(sport, key, stored.current, bytes);
    if (outcome === 'saved') stored.current = bytes;
    setIssue(outcome === 'saved' ? null : outcome);
  }, [draft, sport, key, active]);
  useLayoutEffect(retry, [retry]);
  return { initial, stored, issue, retry };
}
