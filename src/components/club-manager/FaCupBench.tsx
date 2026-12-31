import { FA_CUP_BENCH_LIMIT, type CMPlayer } from '@/lib/clubManager';
import { MadeUpTag } from './SquadScreen';
import { cn } from '@/lib/utils';

type Props = {
  available: CMPlayer[];
  named: string[];
  suggested: string[];
  reserved: string[];
  onChange: (ids: string[]) => void;
};

export function FaCupBench({ available, named, suggested, reserved, onChange }: Props) {
  const full = named.length === FA_CUP_BENCH_LIMIT;
  const keeper = available.some(p => p.position === 'GK' && named.includes(p.id));
  const reset = [...new Set([...reserved, ...suggested])].slice(0, FA_CUP_BENCH_LIMIT);
  return <details data-cm-cup-bench className="min-w-0 rounded-xl border border-border bg-card px-3 text-xs">
    <summary className="min-h-11 cursor-pointer py-3 font-bold">
      FA Cup bench <span className="ml-1 text-primary" aria-live="polite">{named.length} of {FA_CUP_BENCH_LIMIT}</span>
      <span className="ml-2 font-normal text-muted-foreground">{keeper ? 'Keeper covered' : 'No keeper named'}</span>
    </summary>
    <div className="space-y-2 border-t border-border py-3">
      <p>Only these players can come on. Your list locks at kickoff for live play and Quick Sim.</p>
      <p className="text-muted-foreground" role="status">{!available.length ? 'No fit reserves for this one.' :
        full ? 'All nine spots are taken. Untick a name to free up a spot.' :
        'Pick up to nine. You can play with fewer.'}</p>
      {reserved.length > 0 && <p>Clear a planned change below before taking its player off the list.</p>}
      <div className="grid gap-1.5 sm:grid-cols-2">
        {available.map(p => {
          const picked = named.includes(p.id);
          const held = reserved.includes(p.id);
          return <label key={p.id} className={cn('flex min-h-12 min-w-0 items-center gap-2 rounded-lg border px-2 py-1',
            picked ? 'border-primary/40 bg-primary/5' : 'border-border', !picked && full ? 'text-muted-foreground' : 'cursor-pointer')}>
            <input type="checkbox" data-cm-reserve={p.id} className="h-4 w-4 shrink-0 accent-primary" checked={picked}
              disabled={held || (!picked && full)}
              onChange={() => onChange(picked ? named.filter(id => id !== p.id) : [...named, p.id])} />
            <span className="w-7 shrink-0 text-center font-bold">{p.position}</span>
            <span className="min-w-0 break-words font-semibold">{p.name} {p.generated && <MadeUpTag />}
              <span className="block text-[11px] font-normal text-muted-foreground">
                {p.rating} OVR · {Math.round(p.fitness)}% fit{held && ' · Planned sub'}
              </span>
            </span>
          </label>;
        })}
      </div>
      {available.length > 0 && <button type="button" className="min-h-11 rounded-lg bg-secondary px-3 font-bold"
        onClick={() => onChange(reset)}>Use coach picks</button>}
      <p className="text-muted-foreground">Five subs in three stops. If it goes to extra time, you get another sub and another stop.</p>
    </div>
  </details>;
}
