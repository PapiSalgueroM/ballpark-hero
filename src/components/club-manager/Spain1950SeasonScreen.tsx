import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { SPAIN_1950_LEAGUE_RESULTS } from '@/data/clubManagerSpain1950SeasonResults';
import { SPAIN_1950_PLAYED_DATES, spain1950StandingsThrough } from '@/lib/clubManagerSpain1950Standings';

const matchDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const columns = [
  ['played', 'P', 'Played'], ['w', 'W', 'Won'], ['d', 'D', 'Drawn'], ['l', 'L', 'Lost'],
  ['gf', 'GF', 'Goals for'], ['ga', 'GA', 'Goals against'], ['points', 'Pts', 'Points'],
] as const;

export function Spain1950SeasonScreen({ onBack }: { onBack: () => void }) {
  const [date, setDate] = useState(SPAIN_1950_PLAYED_DATES[0]);
  const rows = spain1950StandingsThrough(date);
  const matches = SPAIN_1950_LEAGUE_RESULTS.filter(match => match.date === date);
  const seasonFinished = date === SPAIN_1950_PLAYED_DATES.at(-1);

  return <section aria-labelledby="spain-1950-season-title" className="mx-auto max-w-2xl space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
    <Button variant="ghost" type="button" onClick={onBack}>Back to historical matches</Button>
    <div>
      <h1 id="spain-1950-season-title" className="text-xl font-bold">1950-51 Spanish First Division</h1>
      <p className="text-sm text-muted-foreground">Recorded scores and standings by played date.</p>
    </div>
    <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
      Standings through
      <select value={date} onChange={event => setDate(event.target.value)} className="min-h-11 rounded-lg border border-border bg-background px-2">
        {SPAIN_1950_PLAYED_DATES.map(day => <option key={day} value={day}>{matchDate.format(new Date(day))}</option>)}
      </select>
    </label>
    <table className="w-full text-left text-[11px] sm:text-sm">
      <caption className="sr-only">Recorded standings</caption>
      <thead>
        <tr className="border-b border-border text-muted-foreground">
          <th scope="col" aria-label="Position" className="py-2 pr-1">#</th>
          <th scope="col" className="py-2 pr-1">Club</th>
          {columns.map(([id, text, label]) => <th key={id} scope="col" aria-label={label} className="px-0.5 text-right sm:px-1">{text}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(row => <tr key={row.club} className="border-b border-border/50">
          <td className="py-1.5 pr-1 tabular-nums">{row.rank}</td>
          <th scope="row" className="py-1.5 pr-1 font-medium">{row.club}</th>
          {columns.map(([id]) => <td key={id} className="px-0.5 text-right tabular-nums sm:px-1">{row[id]}</td>)}
        </tr>)}
      </tbody>
    </table>
    <p className="text-xs text-muted-foreground">A win was worth two points. {!seasonFinished && 'Clubs level on points share a place in this interim table.'}</p>
    <div>
      <h2 className="text-sm font-semibold">Scores on this date</h2>
      <ul aria-label="Recorded scores" className="mt-1 space-y-1 text-sm">
        {matches.map(match => <li key={match.home + ' vs ' + match.away}>
          {match.home} {match.homeGoals}-{match.awayGoals} {match.away} <span className="text-xs text-muted-foreground">· Round {match.round}</span>
        </li>)}
      </ul>
    </div>
  </section>;
}
