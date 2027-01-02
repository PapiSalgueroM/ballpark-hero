import { useState } from 'react';
import type { CareerState, TableRow } from '@/lib/clubManager';
import { gamesPlayed, premierRunIn } from '@/lib/clubManagerRunIn';
import { ordinal } from '@/lib/clubManagerRetire';

const headlines = {
  above: 'Above the drop line for now',
  below: 'In the drop zone for now',
  secured: 'Survival secured on points',
  out: 'The drop line is out of reach',
  finishedAbove: 'Finished above the drop line',
  finishedBelow: 'Finished in the relegation places',
};
const gamesLeft = (count: number) => `${count} league ${count === 1 ? 'game' : 'games'} left`;

export default function PremierRunIn({ career, rows, leagueId }: { career: CareerState; rows: TableRow[]; leagueId: string }) {
  const [selection, setSelection] = useState<'Win' | 'Draw' | 'Loss'>('Win');
  const race = premierRunIn(career, rows, leagueId);
  if (!race) return null;
  const scenario = race.scenarios.find(row => row.result === selection);
  const rival = race.watched;
  const gap = race.gap;
  const margin = gap && Math.abs(gap.points);
  return <section aria-label="Premier League run-in" className="rounded-2xl border border-border bg-card p-3 md:p-4">
    <h3 className="text-sm font-bold">{headlines[race.status]}</h3>
    <p className="mt-1 text-xs">{career.clubName} are {ordinal(race.position)} on {race.points} points with {gamesLeft(race.left)}.</p>
    {race.tiebreak && <p className="mt-1 text-xs text-muted-foreground">{race.tiebreak}</p>}
    {gap && <p className="mt-1 text-xs text-muted-foreground">
      {gap.points === 0 ? 'Level on points with' : `${margin} ${margin === 1 ? 'point' : 'points'} ${gap.points > 0 ? 'ahead of' : 'behind'}`}{' '}
      {gap.club} in {ordinal(gap.position)}. The bottom three go down.
    </p>}
    {rival && <p className="mt-1 text-xs text-muted-foreground">{rival.club} have {rival.pts} points and {gamesLeft(38 - gamesPlayed(rival))}.</p>}
    {scenario && <div className="mt-3 border-t border-border pt-3">
      <h4 className="text-sm font-semibold">Final day against {race.opponent}</h4>
      <div role="group" aria-label="Try a final-day result" className="my-2 flex gap-1">
        {race.scenarios.map(option => <button key={option.result} type="button" aria-pressed={selection === option.result}
          onClick={() => setSelection(option.result)} className="min-h-11 flex-1 rounded-lg border border-border px-2 text-sm font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10">{option.result}</button>)}
      </div>
      <div aria-live="polite" aria-atomic="true" className="space-y-1 text-xs">
        <p><strong>{scenario.points} points.</strong> {scenario.verdict === 'above' ? 'Enough to stay up whatever happens elsewhere.'
          : scenario.verdict === 'below' ? 'That leaves your club in the bottom three on points.'
          : 'Survival depends on the scores. Level points go to the league tiebreaks.'}</p>
        {scenario.watch.length > 0 && <p className="text-muted-foreground">Follow {scenario.watch.join(' · ')}.</p>}
      </div>
    </div>}
  </section>;
}
