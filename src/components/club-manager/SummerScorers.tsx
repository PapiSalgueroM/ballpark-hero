import { useMemo, useState } from 'react';
import { finishScore, summerScorers, type SummerCup } from '@/lib/clubManagerSummerScorers';

export function SummerScorers({ cup }: { cup: SummerCup }) {
  const scores = useMemo(() => summerScorers(cup), [cup]);
  const [club, select] = useState('');
  const [expanded, expand] = useState(false);
  if (!scores) return <p className="text-xs text-muted-foreground">
    {cup.scorers ? 'The scorer list doesn’t match the saved tournament.' : 'This save has no scorer list for this cup.'}
  </p>;
  const { race, fixtures } = scores;
  const rows = race.rows.filter(row => !club || row.club === club);
  const teams = [...new Set(fixtures.flatMap(f => [f.match.home, f.match.away]))].sort();
  const goals = race.rows.reduce((sum, r) => sum + r.goals, 0);
  const lines = expanded ? rows : rows.slice(0, 8);
  return <details className="rounded-lg border border-border px-3 text-xs">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Cup scorers · {fixtures.length} matches</summary>
    <section aria-label="Club World Cup scorers" className="space-y-2 pb-3">
      <p>{goals} credited to players · {race.ownGoals} own goals · {race.unresolved} unassigned</p>
      <p className="text-muted-foreground">Includes extra time. Shootouts don’t count. Clubs use their saved squads. Visitors without a squad use eligible names from the 2025 list.</p>
      {race.status === 'undecided' && <p>Some goals have no recorded scorer, so the lead is still unclear.</p>}
      {race.status === 'shared' && <p>{race.leaders.length} players finished level on goals at the top.</p>}
      <label className="block font-semibold">Show scorers for
        <select value={club} onChange={event => { select(event.target.value); expand(false); }}
          className="mt-1 block min-h-11 w-full max-w-full truncate rounded-md border border-border bg-background px-2">
          <option value="">All clubs</option>
          {teams.map(team => <option key={team}>{team}</option>)}
        </select>
      </label>
      {rows.length === 0 && <p>No goals credited to a player here.</p>}
      {lines.map(row => <details key={row.id} className="border-t border-border">
        <summary className="min-h-11 cursor-pointer break-words py-2">
          <span className="float-right pl-2 font-bold tabular-nums">{row.goals}</span>
          <span className="font-semibold">{row.name}</span>{row.generated ? ' · Generated' : ''}
          <span className="block text-muted-foreground">{row.club}</span>
        </summary>
        <ul className="space-y-1 pb-2">{fixtures.map(({ match, credits }, i) => {
          const count = credits.filter(c => c && c !== 'own-goal' && c.id === row.id).length;
          if (!count) return null;
          const { hg, ag } = finishScore(match);
          return <li key={i} className="rounded-lg bg-secondary/50 p-2">
            <b>{count} {count === 1 ? 'goal' : 'goals'} · {match.stage}</b>
            <p>{match.home} {hg}-{ag} {match.away}{match.extraTime && ' after extra time'}</p>
            {match.penalties && <p>{match.penalties} won on penalties.</p>}
          </li>;
        })}</ul>
      </details>)}
      {rows.length > 8 && <button type="button" className="min-h-11 rounded-md border border-border px-3"
        aria-expanded={expanded} onClick={() => expand(!expanded)}>
        {expanded ? 'Show fewer' : 'Show all ' + rows.length + ' scorers'}
      </button>}
    </section>
  </details>;
}
