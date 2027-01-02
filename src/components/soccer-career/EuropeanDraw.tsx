import { useState } from 'react';
import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react';
import type { EuropeanRound, EuropeanTie } from '@/lib/soccerCareerGermanKnockout';

const names = { PO: 'Play-offs', R16: 'Round of 16', QF: 'Quarter-finals', SF: 'Semi-finals', Final: 'Final' };

const shortNames = { ...names, QF: 'Quarters', SF: 'Semis' };

function TieRows({ tie, club, final, single }: { tie: EuropeanTie; club: string; final: boolean; single: boolean }) {
  const { home, away, scores, winner, penalties } = tie;
  const mine = home === club || away === club;
  const total = (i: number) => scores.reduce((n, score) => n + score[i], 0);
  const reason = tie.suspended ? ' · ' + tie.suspended + ' suspended. No return leg.'
    : tie.byAwayGoals ? tie.extraTime ? ' · Away goals after extra time' : ' · Away goals'
    : penalties ? ' · Pens ' + penalties.join('-') : tie.extraTime ? ' · After extra time'
    : winner && total(0) === total(1) ? ' · Tiebreak' : '';
  return <tbody data-draw-tie="" className={'border-t border-border ' + (mine ? 'bg-primary/10' : '')}>
    {tie.dates && <tr><td colSpan={4} className="px-2 pt-2 text-left text-[11px] text-muted-foreground">
      {tie.dates.join(' · ')}
    </td></tr>}
    {[home, away].map((team, i) => <tr key={team} className={winner === team ? 'font-bold' : 'font-medium'}>
      <th scope="row" className={'px-2 py-1 text-left font-medium [overflow-wrap:anywhere] ' + (team === club ? 'text-primary' : '')}>
        {team}{team === club && <span className="sr-only"> (your club)</span>}
      </th>
      <td>{scores[0]?.[i] ?? '·'}</td>
      {!single && <><td>{tie.suspended ? 'N/A' : scores[1]?.[i] ?? '·'}</td><td className="font-bold">{tie.suspended ? 'N/A' : winner ? total(i) : '·'}</td></>}
    </tr>)}
    {(winner || tie.nextSeed) && <tr><td colSpan={single ? 2 : 4} className="px-2 pb-2 pt-0.5 text-left [overflow-wrap:anywhere]">
      {winner && <span data-draw-result="" className="font-semibold">
        {final ? <><Trophy className="mr-1 inline h-3.5 w-3.5 text-amber-500" aria-hidden="true" />{winner} win the cup</> : winner + ' through'}{reason}
      </span>}
      {tie.nextSeed && <span className="block text-muted-foreground">
        {winner ? 'Next up' : 'Winner plays'} · {tie.nextSeed}
      </span>}
    </td></tr>}
  </tbody>;
}

export function GroupTables({ groups, history, club }: {
  groups?: EuropeanRound['groups']; history?: EuropeanRound['groupHistory']; club: string;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const days = history?.[index];
  const last = (days?.length ?? 0) - 1;
  const day = Math.min(picked ?? last, last);
  const tables = groups ?? history?.map(list => list.at(-1)!.table);
  const table = days?.[day]?.table ?? tables?.[index];
  if (!table || !tables) return null;
  return <details className="mx-1.5 mb-2 rounded-lg border border-border bg-background">
    <summary className="min-h-11 cursor-pointer px-2 py-3 font-semibold">All eight groups</summary>
    <select className="mx-1.5 h-11 w-[calc(100%-0.75rem)] rounded-lg border border-border bg-background text-xs"
      aria-label="Champions League group" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {tables.map((rows, i) => <option key={rows[0].club} value={i}>
        {i === 0 ? 'Group 1 (yours)' : 'Group ' + (i + 1)}
      </option>)}
    </select>
    {days && <select className="mx-1.5 mt-1.5 h-11 w-[calc(100%-0.75rem)] rounded-lg border border-border bg-background text-xs"
      aria-label="Group matchday" value={day} onChange={e => {
        const n = Number(e.target.value);
        setPicked(n === last ? null : n);
      }}>
      {days.map((_, i) => <option key={i} value={i}>Matchday {i + 1} of 6</option>)}
    </select>}
    <table data-european-group="" className="w-full table-fixed text-center tabular-nums">
      <caption className="px-2 py-2 text-left text-muted-foreground">
        {day >= 0 && day < 5 ? 'Top two go through. These are the standings after matchday ' + (day + 1) + '.'
          : 'Top two go through. Winners host the second leg. No rematches or clubs from the same country in the last 16.'}
      </caption>
      <thead><tr><th scope="col" className="px-2 text-left">Club</th>
        <th scope="col" className="w-14" aria-label="Goals for and against">Goals</th>
        <th scope="col" className="w-10">Pts</th></tr></thead>
      <tbody>{table.map((row, i) => <tr key={row.club} className={i < 2 ? 'bg-primary/10' : ''}>
        <th scope="row" className={'px-2 py-1.5 text-left [overflow-wrap:anywhere] ' + (row.club === club ? 'text-primary' : 'font-medium')}>
          {i + 1}. {row.club}
        </th>
        <td>{row.gf}-{row.ga}</td><td className="font-bold">{row.pts}</td>
      </tr>)}</tbody>
    </table>
    {days?.[day] && <div data-group-results="" aria-live="polite" className="border-t border-border px-2 py-2">
      <p className="mb-1 text-[11px] font-semibold text-muted-foreground">Matchday {day + 1} · Simulated</p>
      {days[day].results.map(({ home, away, homeGoals, awayGoals }) => (
        <div key={home} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 py-1 [overflow-wrap:anywhere]">
          <span className={'text-right ' + (home === club ? 'font-semibold text-primary' : '')}>{home}</span>
          <span className="rounded bg-secondary px-1.5 py-1 font-bold tabular-nums">{homeGoals}-{awayGoals}</span>
          <span className={away === club ? 'font-semibold text-primary' : ''}>{away}</span>
        </div>
      ))}
    </div>}
  </details>;
}

export function EuropeanDraw({ rounds, club }: { rounds: EuropeanRound[]; club: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const latest = rounds.length - 1;
  const index = Math.min(picked ?? latest, latest);
  const stage = rounds[index];
  if (!stage) return null;
  const final = stage.round === 'Final';
  const single = final || !!stage.neutral;
  const control = 'inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-background disabled:opacity-40';
  const active = rounds[latest];
  const title = active.round === 'Final' && active.ties[0].winner ? active.ties[0].winner + ' won the cup' : names[active.round];
  return <details data-european-draw="" className="my-2 min-w-0 rounded-xl border border-border bg-card text-xs text-foreground">
    <summary className="min-h-11 cursor-pointer px-2 py-3 font-bold [overflow-wrap:anywhere]">
      Knockout draw <span className="font-medium text-muted-foreground">· {title}</span>
    </summary>
    {rounds[0].groups && <GroupTables groups={rounds[0].groups} history={rounds[0].groupHistory} club={club} />}
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-1 px-1.5">
      <button type="button" aria-label="Previous knockout round" className={control}
        disabled={index === 0} onClick={() => setPicked(index - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>
      <select aria-label="Knockout round" className="h-11 min-w-0 rounded-lg border border-border bg-background px-0.5 text-xs font-semibold"
        value={index} onChange={event => setPicked(Number(event.target.value))}>
        {rounds.map((r, i) => <option key={r.round} value={i}>{shortNames[r.round]}</option>)}
      </select>
      <button type="button" aria-label="Next knockout round" className={control}
        disabled={index === latest} onClick={() => setPicked(index + 1)}><ChevronRight size={17} aria-hidden="true" /></button>
    </div>
    <p aria-live="polite" className="px-2 py-2 text-center font-medium [overflow-wrap:anywhere]">
      <span className="sr-only">{names[stage.round]} </span>{stage.dates.length ? stage.dates.join(' · ') : names[stage.round]}
    </p>
    <table data-draw-round={stage.round} className="w-full table-fixed text-center tabular-nums">
      <caption className="px-2 pb-2 text-left text-muted-foreground">
        {single ? stage.venue ? 'One game at a neutral ground. ' + stage.venue : 'One game at a neutral ground.'
          : 'The top team in each tie hosts the first leg.'}
        {stage.awayGoalsRule && ' Away goals break a tie, including in extra time.'}
      </caption>
      <thead className="bg-secondary text-secondary-foreground">
        <tr><th scope="col" className="px-2 py-2 text-left">Club</th>
          {single ? <th scope="col" className="w-14">Goals</th> : <>
            <th scope="col" className="w-8" aria-label="First leg">1st</th>
            <th scope="col" className="w-8" aria-label="Second leg">2nd</th>
            <th scope="col" className="w-9" aria-label="Aggregate">Agg</th>
          </>}
        </tr>
      </thead>
      {stage.ties.map(tie => <TieRows key={tie.home} tie={tie} final={final} single={single} club={club} />)}
    </table>
    <p className="border-t border-border p-2 text-muted-foreground">
      Other clubs’ results are simulated from this draw.{!rounds[0].awayGoalsRule && ' Their tiebreaks show the winner only.'}
    </p>
  </details>;
}
