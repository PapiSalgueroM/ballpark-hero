import { ChevronDown } from 'lucide-react';
import type { DerivedGame } from '@/lib/season/core';
import { soccerLiveRating, soccerVisibleStats } from '@/lib/season/soccerLiveRating';

export function SoccerMatchStats({ game, minute, role }: { game: DerivedGame; minute: number; role: 'GK' | 'DEF' | 'ATT' }) {
  const grade = soccerLiveRating(game, minute, role);
  const stats = soccerVisibleStats(game, minute);
  // Before a substitute enters, the feed must look the same as an unused bench spot.
  const waiting = minute === 0 ? 'Awaiting kick-off' : minute >= 90 ? 'No appearance' : 'On the bench';
  return <details className="group mb-1 rounded-lg bg-muted/40 px-2 text-xs" data-soccer-grade>
    <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-x-2 py-1">
      <span className="flex flex-wrap items-center gap-x-1">
        {grade ? <>
          {grade.final ? 'Match rating' : 'Live estimate'} <strong className="text-sm tabular-nums text-primary">{grade.rating.toFixed(1)}</strong>
          <span className="text-muted-foreground">· {grade.reason}</span>
        </> : stats ? 'Grade unavailable' : waiting}
      </span>
      <span className="inline-flex items-center gap-1 font-semibold">Your stats <ChevronDown size={14} aria-hidden className="group-open:rotate-180" /></span>
    </summary>
    {stats ? <div className="space-y-2 border-t border-border py-2" data-soccer-visible-stats>
      <dl className="grid grid-cols-3 gap-2">
        {[
          ['Minutes', stats.minutes], ['Goals', stats.goals], ['Assists', stats.assists],
          ['Yellows', stats.yellows], ['Reds', stats.reds], ['Own goals', stats.ownGoals],
        ].map(([title, count]) => <div key={title} className="rounded-md bg-background/60 px-2 py-1.5 text-center">
          <dt className="text-muted-foreground">{title}</dt>
          <dd className="text-sm font-bold tabular-nums">{count}</dd>
        </div>)}
      </dl>
      <p>While you played · <strong>{stats.scored} for, {stats.conceded} against</strong></p>
      {stats.off && <p>{stats.reds ? 'Sent off' : stats.injured ? 'Left injured' : 'Substituted'} after {stats.minutes} min. Your totals are frozen.</p>}
    </div> : <p className="border-t border-border py-2 text-muted-foreground">No minutes played yet.</p>}
  </details>;
}
