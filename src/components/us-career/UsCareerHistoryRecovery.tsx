import { useState } from 'react';
import { BACKUPS_KEPT, browserStorage, openGame, routeSaveEntry, setAsideSave } from '@/lib/brokenSaveRecovery';
import { localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';

export default function UsCareerHistoryRecovery({ path, saveKey, raw }: { path: string; saveKey: string; raw: string }) {
  const [status, setStatus] = useState<'ready' | 'saving' | 'changed' | 'failed'>('ready');
  const recover = async () => {
    setStatus('saving');
    try {
      const result = await withCareerSaveLock(localCareerSaveLockName(saveKey), () => {
        const storage = browserStorage();
        const entry = routeSaveEntry(path);
        if (!storage || entry?.saveKey !== saveKey) return 'failed';
        if (storage.getItem(saveKey) !== raw) return 'changed';
        return setAsideSave(entry, storage).ok ? 'saved' : 'failed';
      });
      if (result === 'saved') openGame(path);
      else setStatus(result);
    } catch {
      setStatus('failed');
    }
  };

  const buttonClass = 'min-h-11 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold';
  return <section className="mx-auto max-w-md space-y-3 rounded-2xl border border-border bg-card p-5" data-us-career-history-recovery>
    <p role="alert" className="font-semibold">This career's season history could not be read. Your save is still on this device.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={buttonClass} disabled={status === 'saving'} onClick={() => openGame(path)}>Try again</button>
      <button type="button" className={buttonClass} disabled={status === 'saving' || status === 'changed'} onClick={() => void recover()}>
        Back up save and start fresh
      </button>
    </div>
    <p className="text-sm text-muted-foreground">You can restore a backup from this game's page. The browser keeps the newest {BACKUPS_KEPT} backups.</p>
    {status === 'changed' && <p role="status" className="text-sm">This save changed in another tab. Try again to open that version.</p>}
    {status === 'failed' && <p role="status" className="text-sm">The backup could not be made. Your career save stayed in place.</p>}
  </section>;
}
