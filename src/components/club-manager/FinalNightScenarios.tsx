import { useState } from 'react';
import { finalNight, type FinalNight, type ScenarioScore } from '@/lib/clubManagerFinalNight';
import type { WorldCompView } from '@/lib/clubManagerWorldView';
import { uclGroupRule, type CareerState } from '@/lib/clubManager';
import { leaguePhaseZone } from '@/lib/uclLeaguePhase';
import { G8_SHAPE } from '@/lib/worldCompetition';

function route(rank: number, group: boolean) {
  if (group) return rank <= G8_SHAPE.advance ? 'Last 16' : 'Out';
  return { r16: 'Last 16', playoff: 'Play-offs', out: 'Out' }[leaguePhaseZone(rank)];
}

const action = 'min-h-11 min-w-11 rounded-lg border border-border px-2 text-xs font-semibold';
function Calculator({ data, club }: { data: FinalNight; club: string }) {
  const { matches, current, calculate } = data;
  const group = current.length === G8_SHAPE.groupSize;
  const [focus, setFocus] = useState(current.find(row => row.club === club)?.club ?? current[0].club);
  const [predictions, setPredictions] = useState<string[][]>(() => matches.map(() => ['0', '0']));
  const change = (i: number, score: string[]) => setPredictions(old => old.map((s, j) => i === j ? score : s));
  const scores: ScenarioScore[] = predictions.map(pair => pair.map(n => n === '' ? NaN : Number(n)) as ScenarioScore);
  const table = calculate(scores);
  const own = matches.findIndex(m => m.home === focus || m.away === focus);
  const original = current.findIndex(r => r.club === focus) + 1;
  const fixture = (i: number) => {
    const { home, away } = matches[i];
    return <div key={i} className="grid min-h-12 grid-cols-[minmax(0,1fr)_44px_44px_minmax(0,1fr)] items-center gap-1 [overflow-wrap:anywhere]">
      <span className="text-right">{home}</span>
      {[home, away].map((name, side) => <input key={name} inputMode="numeric" maxLength={2} aria-label={name + ' goals'}
        className="min-h-11 w-full rounded-md border border-border bg-background text-center text-base tabular-nums"
        value={predictions[i][side]} onFocus={e => e.currentTarget.select()}
        onChange={e => {
          const text = e.target.value;
          if (/^\d{0,2}$/.test(text)) change(i, predictions[i].map((n, j) => j === side ? text : n));
        }} />)}
      <span>{away}</span>
    </div>;
  };
  return <div className="space-y-3 px-2 pb-3 text-xs">
    <p>Try scores for the final matchday. Every game starts at 0-0, home team first. Nothing here changes your save.</p>
    <label className="block font-medium">Follow a club
      <select value={focus} onChange={e => setFocus(e.target.value)}
        className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-2 text-base">
        {current.map(row => <option key={row.club}>{row.club}</option>)}
      </select>
    </label>
    {fixture(own)}
    <div className="grid grid-cols-3 gap-1">
      {([[1,0], [0,0], [0,1]] as ScenarioScore[]).map(pair => {
        const projected = calculate(scores.map((s, i) => i === own ? pair : s));
        const at = projected && projected.findIndex(r => r.club === focus) + 1;
        return <button key={pair.join()} type="button" className={action + ' py-2 aria-pressed:bg-primary/15'}
          aria-pressed={pair.every((g, i) => g === scores[own][i])} onClick={() => change(own, pair.map(String))}>
          {pair.join('-')}{at && <span className="block text-[11px]">#{at} · {route(at, group)}</span>}
        </button>;
      })}
    </div>
    <p className="text-muted-foreground">Each example keeps the other scores you entered. A different margin can change the tiebreak.</p>
    {group ? fixture(1 - own) : <details>
      <summary className="min-h-11 cursor-pointer py-3 font-medium">Other matches · {matches.length - 1}</summary>
      {matches.map((_, i) => i === own ? null : fixture(i))}
    </details>}
    {table ? <>
      {table.map((row, i) => row.club === focus && <p role="status" key={row.club} className="rounded-lg bg-primary/10 p-2 font-bold [overflow-wrap:anywhere]">
        {focus} · #{original} to #{i + 1} · {row.pts} pts · {route(i + 1, group)}
      </p>)}
      <div className="max-h-64 overflow-y-auto">
        <table aria-label="Projected standings" className="w-full text-right tabular-nums">
          <thead><tr><th>#</th><th className="px-2 text-left">Club</th><th>GD</th><th>Pts</th><th>Route</th></tr></thead>
          <tbody>{table.map((row, i) => <tr key={row.club} className={row.club === focus ? 'bg-primary/10 font-bold' : 'border-t border-border/40'}>
            <td>{i + 1}</td><td className="p-2 text-left [overflow-wrap:anywhere]">{row.club}</td>
            <td>{row.gf - row.ga}</td><td className="px-1">{row.pts}</td><td>{route(i + 1, group)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </> : <p role="alert">Enter every score to see the table.</p>}
    <button type="button" className={action} onClick={() => setPredictions(matches.map(() => ['0', '0']))}>Reset scores</button>
  </div>;
}

export function FinalNightScenarios({ career, view, letter }: { career: CareerState; view: WorldCompView; letter?: string }) {
  const [open, setOpen] = useState(false);
  const data = finalNight(view, uclGroupRule(career), letter);
  if (!data) return null;
  return <section aria-label="Final matchday scores" className="rounded-xl border border-border bg-card">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-11 w-full items-center justify-between px-3 text-sm font-bold">
      Try final matchday scores <span aria-hidden="true">{open ? '−' : '+'}</span>
    </button>
    {open && <Calculator key={JSON.stringify(data.matches)} data={data} club={view.myClub} />}
  </section>;
}
