import type { LocalCareerSave } from '@/hooks/useLocalCareerSave';

export function DailyResultSaveNotice({ status, retry }: { status: LocalCareerSave['status']; retry: () => void }) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-4 text-sm">
      {status === 'failed' ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2">
          <p>Your Daily result is ready. Keep this page open and retry saving it.</p>
          <button type="button" onClick={retry} className="min-h-11 px-2 font-semibold text-primary">Retry save</button>
        </div>
      ) : status === 'moved' ? (
        <p role="alert">Your Daily save changed in another tab. Reload to open it.</p>
      ) : <p role="status">Saving your Daily result...</p>}
    </div>
  );
}
