import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { UsCareerDraft } from '@/components/us-career/UsCareerCreator';
import { holdPendingSave } from '@/lib/safeStorage';
import { keepUsCareerCreatorDraft, type CreatorDraftSaveResult } from '@/lib/usCareerCreatorDraft';
import type { UsSport } from '@/lib/usCareerToCoach';

export function useUsCareerCreatorDraftSave(
  sport: UsSport | null, careerKey: string, draft: UsCareerDraft, initialBytes: string | null, enabled: boolean,
) {
  const initialDraft = useRef(draft);
  const storedDraft = useRef(initialBytes);
  const pending = useRef<{ expected: string | null; bytes: string } | null>(null);
  const [status, setStatus] = useState<Exclude<CreatorDraftSaveResult, 'saved'> | null>(null);

  const retry = useCallback((): boolean => {
    const held = pending.current;
    if (!sport || !held) return true;
    const result = keepUsCareerCreatorDraft(sport, careerKey, held.expected, held.bytes);
    if (result === 'saved') {
      storedDraft.current = held.bytes;
      pending.current = null;
      setStatus(null);
      return true;
    }
    setStatus(result);
    return false;
  }, [careerKey, sport]);

  useLayoutEffect(() => {
    if (!enabled || !sport || draft === initialDraft.current) {
      pending.current = null;
      setStatus(null);
      return;
    }
    const bytes = JSON.stringify(draft);
    if (bytes === storedDraft.current) {
      pending.current = null;
      setStatus(null);
      return;
    }
    pending.current = { expected: storedDraft.current, bytes };
    retry();
  }, [draft, enabled, retry, sport]);

  useEffect(() => {
    if (enabled && status) return holdPendingSave(retry);
  }, [enabled, retry, status]);

  return { initialDraft, storedDraft, status, retry };
}
