import { useState } from 'react';
import type { playerRecords } from '@/lib/clubManagerPlayerRecords';

type Props = {
  records: ReturnType<typeof playerRecords>;
  onFree?: () => void;
  onArrivals?: () => void;
};

export function PlayerSearchRecords({ records: { rows, freeCount }, onFree, onArrivals }: Props) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return null;
  const button = 'min-h-11 rounded-lg border border-border px-3 font-semibold text-primary hover:border-primary';
  return (
    <section aria-label="Player records" className="space-y-2 text-left text-xs" data-cm-player-records>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card px-3">
        {(expanded ? rows : rows.slice(0, 4)).map((row, i) => (
          <li key={i} className="break-words py-2.5 leading-relaxed">
            <div className="flex flex-wrap justify-between gap-x-2">
              <span className="font-bold text-foreground">{row.name}</span>
              <span className="font-medium text-primary">{row.title}</span>
            </div>
            <p className="text-pretty text-muted-foreground">{row.detail}</p>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {rows.length > 4 && <button type="button" className={button} aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer records' : 'Show all ' + rows.length + ' records'}</button>}
        {freeCount > 0 && onFree && <button type="button" className={button}
          onClick={onFree}>View free agents ({freeCount})</button>}
        {rows.some(row => row.review) && onArrivals && <button type="button" className={button}
          onClick={onArrivals}>Review historical arrivals</button>}
      </div>
    </section>
  );
}
