import type { NbaSharedInjuryEvent } from '@/lib/nbaSharedInjuries';

export function NbaSharedInjuryHistory({ events }: { events?: readonly NbaSharedInjuryEvent[] }) {
  if (!events?.length) return null;
  return <details className="rounded-xl border border-border px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary">Injury history</summary>
    <ul className="list-inside list-disc space-y-1 pb-3 text-sm">
      {events.map(({ id, timestamp, payload }) => <li key={id}>
        Round {timestamp.round} · Initial recovery estimate {payload.initialRecoveryRounds} {payload.initialRecoveryRounds === 1 ? 'round' : 'rounds'}
      </li>)}
    </ul>
  </details>;
}
