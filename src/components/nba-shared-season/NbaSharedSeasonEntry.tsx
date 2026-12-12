import { lazy, Suspense, type ReactNode } from 'react';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import { GameNavbar } from '@/components/game/GameNavbar';
import PageSeo from '@/components/seo/PageSeo';
import { NBA_SHARED_DEFAULT_SLOT, nbaSharedRequestedSlot, nbaSharedSeasonHref } from '@/lib/nbaSharedSeasonSlots';
import { NbaSharedWorldPicker } from './NbaSharedWorldPicker';

const Board = lazy(() => import('./NbaSharedSeasonBoard'));
type Role = 'career' | 'front-office';

export function NbaSharedSeasonLink({ role }: { role: Role }) {
  const path = role === 'career' ? '/nba-my-career' : '/nba-front-office';
  return (
    <div className="mb-4 text-center">
      <a href={nbaSharedSeasonHref(path, NBA_SHARED_DEFAULT_SLOT)} className="inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-4 text-sm font-semibold text-primary hover:bg-primary/10">
        Open Shared Season
      </a>
    </div>
  );
}

function NbaSharedSeasonRoute({ role, children }: { role: Role; children: ReactNode }) {
  const [search] = useSearchParams();
  if (search.get('season') !== 'shared') return children;

  const career = role === 'career';
  const path = career ? '/nba-my-career' : '/nba-front-office';
  const slot = nbaSharedRequestedSlot(search);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <PageSeo
        title={career ? 'Shared Season - NBA My Career | DoUKnowBall' : 'Shared Season - NBA Front Office | DoUKnowBall'}
        description="Play a basketball season from the athlete or front office view. Both views share the same team, games and standings."
        path={path}
      />
      <GameNavbar />
      <main id="dukb-main" tabIndex={-1} className="container mx-auto max-w-2xl px-4 py-6 pb-20">
        {slot === null ? (
          <div className="space-y-3">
            <h1 className="font-display text-2xl font-bold">Choose a shared NBA world</h1>
            <NbaSharedWorldPicker path={path} />
          </div>
        ) : (
          <Suspense fallback={<p role="status" className="text-sm text-muted-foreground">Opening Shared Season...</p>}>
            <Board key={`${role}:${slot}`} role={role} slot={slot} />
          </Suspense>
        )}
      </main>
    </div>
  );
}

export default function NbaSharedSeasonEntry({ role, children }: { role: Role; children: ReactNode }) {
  return useInRouterContext() ? <NbaSharedSeasonRoute role={role}>{children}</NbaSharedSeasonRoute> : children;
}
