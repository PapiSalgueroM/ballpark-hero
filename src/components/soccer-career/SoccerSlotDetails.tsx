import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { VisitSummary } from '@/lib/soccerCareerSaveReceipt';
import type { inspectCareerSlot } from '@/lib/soccerCareerSlotPreview';

function dataSize(raw: string) {
  const bytes = new TextEncoder().encode(raw).byteLength;
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

export default function SoccerSlotDetails({ number, raw, visit }: { number: number; raw: string; visit: VisitSummary | null }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ raw: string; details: ReturnType<typeof inspectCareerSlot> }>();
  // The save picker stays lightweight. Only load the season engine after
  // the player requests a preview. A changed slot hides stale terms at once.
  useEffect(() => {
    if (!open) return;
    let active = true;
    import('@/lib/soccerCareerSlotPreview').then(module => {
      if (active) setPreview({ raw, details: module.inspectCareerSlot(raw, visit) });
    }).catch(() => { if (active) setPreview({ raw, details: null }); });
    return () => { active = false; };
  }, [open, raw, visit]);
  const details = preview?.raw === raw ? preview.details : undefined;
  const id = `soccer-save-details-${number}`;
  const fixture = details?.fixture;
  return <div className="rounded-lg bg-muted/40 text-xs">
    <button type="button" aria-expanded={open} aria-controls={id} onClick={() => { setPreview(undefined); setOpen(!open); }}
      className="flex min-h-11 w-full items-center justify-between gap-1 rounded-lg px-3 text-left font-semibold hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
      <span>Career details<span className="sr-only"> for slot {number}</span></span>
      <ChevronDown aria-hidden className={open ? 'h-4 w-4 rotate-180' : 'h-4 w-4'} />
    </button>
    <div hidden={!open} id={id} className="space-y-3 break-words px-3 pb-3 leading-relaxed">
      {open && <>
        {details === undefined && <p role="status">Reading career…</p>}
        {details === null && <p>Match and offer details unavailable. Close and reopen to retry.</p>}
        {details && <p className="font-semibold">{details.position} · {details.overall} OVR</p>}
        {!!details?.changes.length && <div>
          <p className="font-semibold text-primary">Last session</p>
          <ul>{details.changes.map(change => <li key={change}>{change}</li>)}</ul>
        </div>}
        {fixture && <div>
          <p className="font-semibold text-primary">{fixture.interrupted ? 'Match in progress' : 'Next league match'}</p>
          <p className="text-sm font-semibold">{fixture.opponent} · {fixture.venue}</p>
          <p className="text-muted-foreground">Round {fixture.round} · {fixture.date
            ? <time dateTime={fixture.date}>{fixture.date}</time> : `Season ${fixture.year}`}</p>
        </div>}
        {details?.last && <div><p className="font-semibold text-muted-foreground">Last league match</p><p>{details.last}</p></div>}
        {!!details?.terms.length && <div>
          <p className="font-semibold text-primary">Pending offers ({details.terms.length})</p>
          <ul className="divide-y divide-border">{details.terms.map((term, index) => <li key={index} className="py-1">{term}</li>)}</ul>
        </div>}
        {details?.incomplete && <p className="font-medium text-amber-600 dark:text-amber-300">Some offer details are missing. Check the checkpoint before resuming.</p>}
        <p className="text-muted-foreground">Save data · {dataSize(raw)} (UTF-8)</p>
      </>}
    </div>
  </div>;
}
