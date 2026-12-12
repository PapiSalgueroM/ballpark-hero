import type { Caf2027Window } from '@/data/clubManagerCaf2027Fixtures';
import { parseIsoDate, shortDate } from '@/lib/calDate';
import type { Caf2027Record } from '@/lib/clubManagerCaf2027';

function MatchDate({ start, end }: Caf2027Window) {
  return <><time dateTime={start}>{shortDate(parseIsoDate(start))}</time>
    {start !== end && <> to <time dateTime={end}>{shortDate(parseIsoDate(end))}</time></>}</>;
}

export function CafQualifierCard({ record }: { record: Caf2027Record }) {
  return (
    <details className="space-y-2 rounded-xl border border-border bg-card p-3 text-left" data-cm-caf-qualifier>
      <summary className="cursor-pointer text-sm font-bold">{record.champion} qualified for the 2027 Intercontinental Cup from Africa</summary>
      <p className="text-xs text-muted-foreground">CAF Champions League group scores, knockout draws and results from your save. A date range is a published fixture window.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(record.groups).map(([group, table]) => (
          <details key={group} className="min-w-0 rounded-lg border border-border px-2.5 text-xs">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">Group {group}</summary>
            <table className="w-full text-left">
              <caption className="sr-only">Group {group} standings</caption>
              <thead><tr><th scope="col">Club</th><th scope="col">Pts</th><th scope="col">GD</th></tr></thead>
              <tbody>{table.map(row => <tr key={row.club}><th scope="row" className="font-normal">{row.club}</th><td>{row.points}</td><td>{row.goalDifference}</td></tr>)}</tbody>
            </table>
            <ul className="divide-y divide-border" aria-label={`Group ${group} scores`}>
              {record.groupMatches.filter(match => match.group === group).map(match => (
                <li key={`${match.home}|${match.away}`} className="py-1.5">
                  <span className="block text-muted-foreground"><MatchDate {...match} /></span>{match.home} {match.homeGoals}:{match.awayGoals} {match.away}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <details className="rounded-lg border border-border px-2.5 text-xs">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Knockout scores</summary>
        <ol className="divide-y divide-border" aria-label="CAF Champions League knockout results">
          {record.knockout.map(tie => <li key={`${tie.stage}|${tie.legs[0].home}`} className="py-1.5">
            <strong>{tie.stage}</strong> · {tie.winner} won on {tie.decidedBy}
            <ul className="space-y-1" aria-label={`${tie.stage} legs`}>
              {tie.legs.map((match, index) => <li key={match.home}>
                <span className="block text-muted-foreground">Leg {index + 1} · <MatchDate {...match} /></span>{match.home} {match.homeGoals}:{match.awayGoals} {match.away}
              </li>)}
            </ul>
          </li>)}
        </ol>
      </details>
    </details>
  );
}
