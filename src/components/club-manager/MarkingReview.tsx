import { minuteLabel, type PlayEvent } from '@/lib/clubManager';
import { isMarkingPlan } from '@/lib/clubManagerMarking';
import { MadeUpTag } from './SquadScreen';

export function MarkingReview({ play, live = false }: { play: PlayEvent[]; live?: boolean }) {
  const rows = play.filter(e => e.kind === 'buildup' && isMarkingPlan(e.markingMove?.plan) && typeof e.markingMove?.marker?.name === 'string'
    && typeof e.markingMove?.runner?.name === 'string').sort((a,b) => a.minute - b.minute || (a.plus ?? 0) - (b.plus ?? 0));
  if (!rows.length) return null;
  function describe(event: PlayEvent) {
    const move = event.markingMove!;
    const shot = play.find(e => e.kind === 'shot' && e.markingChance === move.id);
    return <p key={move.id} className="break-words border-l-2 border-primary/50 pl-2 text-left text-xs">
      <b>{minuteLabel(event)} · {move.plan.lane} · {move.line === 1 ? 'high line' : move.line === -1 ? 'deep line' : 'standard line'}</b><br/>
      {move.marker.name}{move.marker.generated && <MadeUpTag className="ml-1" />}
      {move.covering && ' took over and '}{move.plan.task === 'tight' ? ' marked ' : move.plan.task === 'track' ? ' tracked ' : ' covered '}
      {move.runner.name}{move.runner.generated && <MadeUpTag className="ml-1" />}{move.outcome === 'won' ? ' and won it.' : move.outcome === 'blocked' ? ' and stopped the run.' : ' but got beaten.'}
      {typeof move.outlet?.name === 'string' && <> {move.outlet.name}{move.outlet.generated && <MadeUpTag className="ml-1" />} stayed forward.</>}
      {shot && <> {shot.who}{shot.whoGenerated && <MadeUpTag className="ml-1" />}{shot.goal ? ' scored.' : shot.on ? ' tested the keeper.' : ' missed.'}</>}
      {!live && move.chance === 'overturned' && ' The goal was ruled out.'}
    </p>;
  }
  if (live) return <section aria-label="Latest marking job">{describe(rows[rows.length - 1])}</section>;
  const count = (outcome: string) => rows.filter(e => e.markingMove!.outcome === outcome).length;
  return <details className="mt-3 rounded-lg border border-border bg-card px-3 text-left">
    <summary className="min-h-11 cursor-pointer py-3 text-xs font-bold">Defending breaks · {count('won')} won · {count('blocked')} stopped · {count('beaten')} beaten</summary>
    <div className="space-y-3 pb-3">{rows.map(describe)}</div>
  </details>;
}
