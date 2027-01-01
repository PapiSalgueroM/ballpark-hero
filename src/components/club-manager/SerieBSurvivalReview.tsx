import { PrimaDivisioneReview } from './PrimaDivisioneReview';
import { LegaProReview } from './LegaProReview';
import type { PrimaReport } from '@/lib/clubManagerPrimaDivisione';
import type { LegaReport } from '@/lib/clubManagerLegaPro';
import type { SerieBSurvival } from '@/lib/clubManagerItalianSurvival';
import { juventusReserve } from '@/lib/clubManagerLegaClubs';

export function SerieBSurvivalReview({ result, promoted, club, prima, lega }: {
  result: SerieBSurvival; promoted: string[]; club: string; prima?: PrimaReport; lega?: LegaReport;
}) {
  const { games, decision, upper, lower, gap, stayed, out } = result;
  const blocked = stayed === juventusReserve && lega?.admission?.status === 'parent';
  const [first, last] = games;
  const total = last && [first.goals[1] + last.goals[0] + (last.extra?.[0] ?? 0),
    first.goals[0] + last.goals[1] + (last.extra?.[1] ?? 0)];
  return <section className="space-y-2 border-t border-border pt-3" aria-label="Serie B survival">
    <h4 className="font-bold">Serie B survival</h4>
    {out.includes(club) && <p className="text-destructive font-semibold">You’ve gone down with {club}.</p>}
    {total ? <div className="space-y-2 rounded-lg bg-muted/50 p-3">
      <p className="text-xs text-muted-foreground">Survival playoff · {gap ? gap + (gap === 1 ? ' point apart' : ' points apart') : 'Level on points'}</p>
      {games.map(g => <div key={g.home} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs">
        <span className="min-w-0 break-words">{g.home}</span>
        <strong>{g.goals[0] + (g.extra?.[0] ?? 0)}-{g.goals[1] + (g.extra?.[1] ?? 0)}</strong>
        <span className="text-right min-w-0 break-words">{g.away}</span>
      </div>)}
      {last.extra && <p className="text-xs">Second leg after 90 minutes · {last.goals.join('-')}</p>}
      <p className="text-xs text-muted-foreground">Aggregate · {upper} {total.join('-')} {lower}</p>
      <p className="font-semibold">{stayed} {blocked ? 'win the playoff' : 'stay up'}{decision === 'seed' ? ' on league position'
        : last.penalties ? ' on penalties, ' + (stayed === upper ? last.penalties : [...last.penalties].reverse()).join('-')
        : last.extra ? ' after extra time' : ''}.</p>
    </div> : <p>{upper} finished {gap} points ahead of {lower}, so there’s no survival playoff.</p>}
    <p><strong>Down to the third tier</strong> · {out.join(', ')}</p>
    <p><strong>Up to Serie B</strong> · {promoted.join(', ')}</p>
    {lega ? <LegaProReview report={lega} /> : prima ? <PrimaDivisioneReview report={prima} /> :
      <p className="text-xs text-muted-foreground">Promotion from below is simulated. Four groups of nine play home and away. Each group winner goes up.</p>}
  </section>;
}
