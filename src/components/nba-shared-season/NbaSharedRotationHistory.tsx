import type { NbaSharedRotationEvent } from '@/lib/nbaSharedRotationHistory';
import { NBA_SHARED_ROUNDS } from '@/lib/simulationCompetitionRules';

export function nbaSharedRotationSlotName(slot: number) {
  return slot < 5 ? `Starter ${slot + 1}` : `Bench ${slot - 4}`;
}

export function NbaSharedRotationHistory({ events }: { events?: readonly NbaSharedRotationEvent[] }) {
  if (!events?.length) return null;
  return <details className="rounded-xl border border-border px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Rotation history</summary>
    <ol tabIndex={0} aria-label="Rotation changes" className="max-h-52 space-y-2 overflow-y-auto pb-3 text-sm">
      {[...events].reverse().map(({ id, timestamp, payload }) => <li key={id}>
        <p className="font-semibold">{timestamp.round > NBA_SHARED_ROUNDS ? 'Postseason' : `Round ${timestamp.round}`}</p>
        {payload.moves.map(move => <p key={move.slot} className="break-words">
          {move.to.name} takes {nbaSharedRotationSlotName(move.slot)}
        </p>)}
      </li>)}
    </ol>
  </details>;
}
