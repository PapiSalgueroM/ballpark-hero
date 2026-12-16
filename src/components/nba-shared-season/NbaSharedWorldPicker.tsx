import { Link } from 'react-router-dom';
import { NBA_SHARED_SLOTS, nbaSharedSeasonHref, type NbaSharedPath, type NbaSharedSlot } from '@/lib/nbaSharedSeasonSlots';
import { cn } from '@/lib/utils';

export function NbaSharedWorldPicker({ path, selected }: { path: NbaSharedPath; selected?: NbaSharedSlot }) {
  return (
    <nav aria-label="Shared NBA worlds" className="grid grid-cols-3 gap-2">
      {NBA_SHARED_SLOTS.map(slot => (
        <Link key={slot} to={nbaSharedSeasonHref(path, slot)} aria-current={selected === slot ? 'page' : undefined}
          className={cn('inline-flex min-h-11 items-center justify-center rounded-lg border px-2 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            selected === slot ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary')}>
          World {slot}
        </Link>
      ))}
    </nav>
  );
}
