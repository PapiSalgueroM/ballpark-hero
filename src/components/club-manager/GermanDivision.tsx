import { lazy, Suspense, useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { germanDivisionClock } from '@/lib/clubManagerGermanClock';

const Division = lazy(() => import('./GermanDivisionPanel'));

export function GermanDivision({ career, league }: { career: CareerState; league: string }) {
  const [open, setOpen] = useState(false);
  if (league !== 'bundesliga' + career.startYear) return null;
  const clock = germanDivisionClock(career);
  if (!clock) return null;
  return (
    <details className="border-b border-border" data-german-division onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">
        2. Bundesliga · {clock.archive ? 'Opening season' : 'Round ' + clock.completed + ' of 34'}
      </summary>
      {open && <Suspense fallback={<p role="status">Loading the second division…</p>}>
        <Division key={clock.year + ':' + clock.seed} year={clock.year} seed={clock.seed} completed={clock.completed} elapsed={career.season - 1}
          linked={career.historicalGermanPyramid === 1} />
      </Suspense>}
    </details>
  );
}
