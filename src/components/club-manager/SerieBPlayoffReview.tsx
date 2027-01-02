import type { SerieBResult } from '@/lib/clubManagerItalianPlayoffs';

export function SerieBPlayoffReview({ result, club, admitted = true }: { result: SerieBResult; club: string; admitted?: boolean }) {
  if (!result.ties.length) return <p className="text-xs leading-relaxed text-muted-foreground">
    {result.third} finished {result.gap} points ahead of {result.fourth}{admitted ? ' and went up without a playoff.' : '. No playoff was needed.'}
  </p>;
  return <details className="group border-t border-border pt-1">
    <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
      <span>Serie B playoffs · {result.lastPlace - 2} clubs</span>
      <span aria-hidden className="text-lg text-primary group-open:rotate-45">+</span>
    </summary>
    <p className="mb-3 text-xs text-muted-foreground">{result.promoted} won {admitted ? 'the last spot in Serie A.' : 'the playoffs but can’t enter Serie A.'}
      {' '}These matches were simulated. Home team first.</p>
    <ItalianPlayoffTies ties={result.ties} club={club} blocked={admitted ? undefined : result.promoted} />
  </details>;
}

export function ItalianPlayoffTies({ ties, club, blocked }: { ties: SerieBResult['ties']; club?: string; blocked?: string }) {
  return <ol className="space-y-2">
      {ties.map(({ stage, games, winner, decision }) => {
        const [first, back] = games;
        const last = back ?? first;
        const [home, away] = [last.goals[0] + (last.extra?.[0] ?? 0), last.goals[1] + (last.extra?.[1] ?? 0)];
        const aggregate = back ? [home + first.goals[1], away + first.goals[0]] : null;
        const score = aggregate && (winner === last.home ? aggregate : [...aggregate].reverse());
        const pens = last.penalties && (winner === last.home ? last.penalties : [...last.penalties].reverse());
        const mine = first.home === club || first.away === club;
        const outcome = stage === 'Final' ? (winner === blocked ? 'win the final' : 'go up')
          : stage === 'Survival playoff' ? (winner === blocked ? 'win the playoff' : 'stay up') : 'advance';
        return <li key={stage + first.home} className={'rounded-xl border p-3 ' + (mine ? 'border-primary bg-primary/5' : 'border-border bg-surface-2')}>
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{stage}</div>
          {games.map(g => <div key={g.home} className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 py-1 text-xs">
            <span className="min-w-0 break-words">{g.home}</span>
            <strong className="tabular-nums">{g.goals[0] + (g.extra?.[0] ?? 0)}-{g.goals[1] + (g.extra?.[1] ?? 0)}</strong>
            <span className="min-w-0 break-words text-right">{g.away}</span>
          </div>)}
          {last.extra && <p className="text-center text-[11px] text-muted-foreground">
            {back ? 'Second leg' : 'Full time'} · {last.goals.join('-')} after 90 minutes
          </p>}
          <p className="mt-2 border-t border-border pt-2 text-xs font-semibold leading-relaxed">
            <span className="text-primary">{winner}</span>{' '}{outcome}
            {score && ' · ' + score.join('-') + ' on aggregate'}
            {pens ? ' · ' + pens.join('-') + ' on penalties'
              : decision === 'seed' ? ' · Higher league finish' : last.extra ? ' · After extra time' : ''}
          </p>
        </li>;
      })}
    </ol>;
}
