import { useState } from 'react';
import type { NbaEarnedDraftEdition } from '@/lib/nbaFoDraftArchive';

export function NbaEarnedDraftHistory({ entries, clubName }: {
  entries: NbaEarnedDraftEdition[];
  clubName: (team: string) => string;
}) {
  const [year, setYear] = useState<number>();
  const edition = entries.find(entry => entry.draftYear === year) ?? entries.at(-1);
  if (!edition) return null;
  const { draftYear, firstSlot, throughSlot, totalSlots, selections } = edition;
  const partial = firstSlot !== 1 || throughSlot !== totalSlots;

  return (
    <section aria-label="Earned draft history" className="mt-3 space-y-2 border-t border-border pt-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Earned draft history</h3>
        <label className="flex items-center gap-2 text-muted-foreground">
          Draft year
          <select className="min-h-11 rounded-lg border border-border bg-background px-2 text-foreground"
            value={draftYear} onChange={event => setYear(Number(event.target.value))}>
            {[...entries].reverse().map(entry => <option key={entry.draftYear} value={entry.draftYear}>{entry.draftYear}</option>)}
          </select>
        </label>
      </div>
      <p className="text-muted-foreground">
        {partial ? `Partial record. Recorded slots ${firstSlot} to ${throughSlot} of ${totalSlots}.`
          : `${selections.length} ${selections.length === 1 ? 'signing' : 'signings'} across ${totalSlots} slots.`}
      </p>
      {selections.length ? (
        <ol aria-label={`${draftYear} earned draft selections`} tabIndex={0}
          className="grid max-h-64 gap-1 overflow-y-auto rounded-md text-left sm:grid-cols-2">
          {selections.map(pick => (
            <li key={pick.overall} value={pick.overall} className="min-w-0 rounded-lg bg-muted/30 p-2">
              <span className="block font-medium">#{pick.overall} {pick.name} · {pick.position}</span>
              <span className="block text-muted-foreground">{clubName(pick.team)} · Round {pick.round}, pick {pick.slot}</span>
            </li>
          ))}
        </ol>
      ) : <p className="text-muted-foreground">No signings in the recorded slots.</p>}
    </section>
  );
}
