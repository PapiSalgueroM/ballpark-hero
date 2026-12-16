import { useState } from 'react';
import type { NbaOrdinaryDraftEdition } from '@/lib/nbaFoDraftArchive';

export function NbaOrdinaryDraftHistory({ entries, clubName }: {
  entries: NbaOrdinaryDraftEdition[];
  clubName: (team: string) => string;
}) {
  const [year, setYear] = useState<number>();
  const edition = entries.find(entry => entry.draftYear === year) ?? entries.at(-1);
  if (!edition) return null;
  const { draftYear, selections } = edition;

  return (
    <section aria-label="Ordinary draft history" className="mt-3 space-y-2 border-t border-border pt-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Ordinary draft history</h3>
        <label className="flex items-center gap-2 text-muted-foreground">
          Ordinary draft year
          <select className="min-h-11 rounded-lg border border-border bg-background px-2 text-foreground"
            value={draftYear} onChange={event => setYear(Number(event.target.value))}>
            {[...entries].reverse().map(entry => <option key={entry.draftYear} value={entry.draftYear}>{entry.draftYear}</option>)}
          </select>
        </label>
      </div>
      <p className="text-muted-foreground">Partial record. {selections.length} recorded {selections.length === 1 ? 'signing' : 'signings'}.</p>
      <ul aria-label={`${draftYear} ordinary draft signings`} tabIndex={0}
        className="grid max-h-64 gap-1 overflow-y-auto rounded-md text-left sm:grid-cols-2">
        {selections.map(pick => (
          <li key={pick.playerId} className="min-w-0 rounded-lg bg-muted/30 p-2">
            <span className="block font-medium">{pick.name} · {pick.position}</span>
            <span className="block text-muted-foreground">{clubName(pick.team)}{pick.rightRound ? ` · Round ${pick.rightRound} right` : ''}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
