import type { Afc2027Record } from '@/lib/clubManagerAfc2027';
import { QualificationMatchDate } from './QualificationMatchDate';

export function AfcQualifierCard({ record }: { record: Afc2027Record }) {
  return (
    <details className="space-y-2 rounded-xl border border-border bg-card p-3 text-left" data-cm-afc-qualifier>
      <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-bold">{record.champion} qualified for the 2027 Intercontinental Cup from Asia</summary>
      <p className="text-xs text-muted-foreground">Simulated AFC Champions League Elite results from your save. Date ranges show the published match windows.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(record.regions).map(([region, { table, shootouts }]) => (
          <details key={region} className="min-w-0 rounded-lg border border-border px-2.5 text-xs">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{region} region</summary>
            <table className="w-full text-left">
              <caption className="sr-only">{region} league table</caption>
              <thead><tr><th scope="col">Club</th><th scope="col">Pts</th><th scope="col">GD</th></tr></thead>
              <tbody>{table.map(row => <tr key={row.club}><th scope="row" className="font-normal">{row.club}</th><td>{row.points}</td><td>{row.goalDifference}</td></tr>)}</tbody>
            </table>
            <details>
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">{region} league scores</summary>
              <ul className="divide-y divide-border" aria-label={`${region} league results`}>
                {record.leagueMatches.filter(match => match.region === region).map(match => {
                  const shootout = shootouts.find(s => s.home === match.home && s.away === match.away);
                  return <li key={`${match.home}|${match.away}`} className="py-1.5">
                    <span className="block text-muted-foreground">Matchday {match.round} · <QualificationMatchDate start={match.date} end={match.date} /></span>
                    {match.home} {match.homeGoals}:{match.awayGoals} {match.away}{shootout && <span> ({shootout.winner} won the ranking shootout)</span>}
                  </li>;
                })}
              </ul>
            </details>
          </details>
        ))}
      </div>
      <details className="rounded-lg border border-border px-2.5 text-xs">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Asian knockout scores</summary>
        <ol className="divide-y divide-border" aria-label="AFC Champions League Elite knockout results">
          {record.knockout.map(tie => <li key={`${tie.stage}|${tie.legs[0].home}`} className="py-1.5">
            <strong>{tie.stage}</strong> · {tie.winner}{tie.decidedBy === 'full time' ? ' won' : tie.decidedBy === 'extra time' ? ' won after extra time' : ` won on ${tie.decidedBy}`}
            <ul className="space-y-1" aria-label={`${tie.stage} scores`}>
              {tie.legs.map((match, index) => <li key={match.home}>
                <span className="block text-muted-foreground">{tie.legs.length === 2 && <>Leg {index + 1} · </>}<QualificationMatchDate {...match} /></span>
                {match.home} {match.homeGoals}:{match.awayGoals} {match.away}
              </li>)}
            </ul>
          </li>)}
        </ol>
      </details>
    </details>
  );
}
