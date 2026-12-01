import { Button } from '@/components/ui/button';
import type { CupFirstRotationView, SeasonRecord } from '@/lib/soccerCareerEngine';
import { readCupFirstRotation, type CupFirstRotationReceipt } from '@/lib/soccerCareerCupRotation';

export function CupFirstRotationCard({ view, onSet }: { view: CupFirstRotationView; onSet: (enabled: boolean) => void }) {
  const projection = view.leagueMin !== null && view.leagueMax !== null ? `${view.leagueMin} to ${view.leagueMax}` : null;
  return (
    <section data-cup-first-plan={view.status} className="space-y-3 rounded-xl border border-border bg-background/40 p-3 text-sm">
      <h3 className="font-bold">Cup-first rotation</h3>
      {view.cup && <p className="font-medium">{view.club} · {view.cup} · {view.year}</p>}
      {projection && <p className="text-xs text-muted-foreground">The base projection is {projection} league appearances.</p>}
      {view.status === 'unavailable' ? <p>{view.reason}</p> : <>
        <p>Take up to {view.maxExchanges} domestic cup appearances in place of league appearances. Each selected cup tie uses one league place.</p>
        <p className="text-xs text-muted-foreground">The club has to reach the ties and you have to be available. An early exit can leave only the opening tie.</p>
        {view.status === 'planned' && <p className="font-medium" role="status">Cup-first rotation is saved for this season.</p>}
      </>}
      {view.status === 'available' || view.canUndo ? (
        <Button type="button" variant={view.canUndo ? 'outline' : 'default'}
          className="min-h-11 h-auto w-full whitespace-normal px-3 py-2 text-xs" data-cup-first-toggle
          onClick={() => onSet(!view.canUndo)}>
          {view.canUndo ? 'Cancel Cup-first rotation' : 'Choose Cup-first rotation'}
        </Button>
      ) : null}
    </section>
  );
}

const roundLabel = { early: 'Opening tie', QF: 'Quarter-final', SF: 'Semi-final' } as const;
const unavailable: Record<NonNullable<CupFirstRotationReceipt['reason']>, string> = {
  injury: 'Injury prevented selection through this plan.',
  suspension: 'A suspension prevented selection through this plan.',
  interrupted: 'The season was interrupted before the plan could apply.',
  'no-league-place': 'There were no league appearances available to exchange.',
  'unavailable-cup': 'There was no qualifying recorded domestic cup tie.',
  'selection-conflict': 'The plan could not apply alongside the active club selection terms.',
};

export function CupFirstSeasonReview({ season }: { season: SeasonRecord }) {
  const result = readCupFirstRotation(season);
  if (!result) return null;
  return (
    <section data-cup-first-review={result.status} className="space-y-2 rounded-lg border border-border bg-card p-3 text-xs">
      <h3 className="text-sm font-bold">Cup-first review</h3>
      {result.status === 'selected' ? <>
        <p>{result.club} · {result.cup}. {result.leaguePlacesExchanged} league {result.leaguePlacesExchanged === 1 ? 'place went' : 'places went'} to cup appearances.</p>
        <ul className="space-y-1">
          {result.fixtures.map(tie => <li key={tie.stage} data-cup-first-fixture={tie.stage}>
            {roundLabel[tie.stage]} · {tie.opponent}{tie.home === null ? '' : tie.home ? ' (home)' : ' (away)'} · {tie.goalsFor}-{tie.goalsAgainst}
          </li>)}
        </ul>
      </> : <p>{result.reason ? unavailable[result.reason] : 'No league places were exchanged.'}</p>}
    </section>
  );
}
