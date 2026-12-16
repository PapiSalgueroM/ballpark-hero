import type { ReactNode, SyntheticEvent } from 'react';
import SaveMovedNotice from '@/components/SaveMovedNotice';
import type { LocalCareerSave } from '@/hooks/useLocalCareerSave';

export function CareerSaveGate({ save, children, subject = 'franchise' }: {
  save: LocalCareerSave;
  children: ReactNode;
  subject?: string;
}) {
  if (save.status === 'moved') return <SaveMovedNotice message={`This ${subject} changed in another tab. Reload to continue.`} />;
  const blocked = save.status === 'pending' || (save.status === 'failed' && !save.canContinue);
  const stop = blocked ? (event: SyntheticEvent) => { event.preventDefault(); event.stopPropagation(); } : undefined;
  const heading = subject.charAt(0).toUpperCase() + subject.slice(1);
  return <>
    {save.status === 'pending' && <p role="status" data-no-prerender className="text-sm">Saving {subject}...</p>}
    {save.status === 'failed' && (
      <div role="alert" data-no-prerender className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs">
        <p>{save.failureMessage ?? `${heading} progress is not saved on this device. Keep this page open and retry.`}</p>
        <button type="button" onClick={save.retry} className="mt-2 min-h-11 min-w-11 rounded-full border border-destructive/50 px-3 font-bold">Retry save</button>
      </div>
    )}
    <div className="contents" aria-busy={blocked || undefined} onClickCapture={stop}
      onKeyDownCapture={event => { if (event.key !== 'Tab') stop?.(event); }}
      onChangeCapture={stop} onSubmitCapture={stop}>
      {children}
    </div>
  </>;
}
