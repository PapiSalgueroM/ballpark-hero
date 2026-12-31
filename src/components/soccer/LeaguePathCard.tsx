import { useState } from 'react';
import { awayGoalsInQualifying, singleFrenchTie, qualifyingLegDate, leaguePathView, qualifyingLegs, validLeaguePath, type LeaguePath, type PathCall, type PathTie } from '@/lib/soccerEuropeanQualifying';

const tactics = {
  contain: ['Stay compact', 'Give up some attacking chances to limit theirs.'],
  balance: ['Balanced', 'Keep the usual shape and take chances as they come.'],
  attack: ['Push forward', 'Create more chances and leave space on the counter.'],
} as const;

function QualifyingTie({ tie, path, single, round }: { tie: PathTie; path: LeaguePath; single: boolean; round: number }) {
  const { club } = path;
  return <div className="space-y-1.5 rounded-lg bg-muted/40 p-2">
    {tie.legs.map((leg, i) => (
      <div key={i}>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <span className={leg.home === club ? 'font-semibold text-primary' : ''}>{leg.home}</span>
          <span className="font-bold tabular-nums">{leg.goals[0] + (leg.extra?.[0] ?? 0)} - {leg.goals[1] + (leg.extra?.[1] ?? 0)}</span>
          <span className={'text-right ' + (leg.away === club ? 'font-semibold text-primary' : '')}>{leg.away}</span>
        </div>
        <p className="text-[11px] text-muted-foreground">{single ? 'Single match' : 'Leg ' + (i+1)}{(path.german || path.spanish || path.frenchThird || path.frenchDirect) && <> · {qualifyingLegDate(path, i + 1, round)}</>}{leg.call ? ' · ' + tactics[leg.call][0] : ''}
          {leg.extra && ` · After extra time (90 min ${leg.goals.join('-')})`}</p>
        {leg.shootout && <details>
          <summary className="cursor-pointer py-2">Penalties · {leg.shootout.score.join('-')}</summary>
          {[leg.home, leg.away].map((name, side) => <div key={name} className="flex flex-wrap items-center gap-1 py-1">
            <span>{name}</span>
            {Array.from(leg.shootout!.kicks).filter((_, index) => index % 2 === side).map((kick, index) =>
              <span key={index} aria-label={'Kick ' + (index + 1) + (kick === '1' ? ' scored' : ' missed')}
                className={kick === '1' ? 'font-bold text-primary' : 'text-muted-foreground'}>{kick === '1' ? '✓' : '×'}</span>)}
          </div>)}
        </details>}
      </div>
    ))}
    {tie.winner && <p className="border-t border-border pt-1.5 font-semibold">{!single && <>{tie.teams[0]} {tie.aggregate.join('-')} {tie.teams[1]} on aggregate · </>}{tie.winner} through{tie.byAwayGoals && ' on away goals'}</p>}
  </div>;
}

export function LeaguePathCard({ path, completed = false, onPlay, scheduled, disabled }: {
  scheduled?: 'play' | 'review';
  disabled?: boolean;
  path: LeaguePath; completed?: boolean; onPlay?: (call: PathCall) => void;
}) {
  const [plan, setPlan] = useState<PathCall | null>(null);
  if (!validLeaguePath(path)) return <p>These qualifying results are unavailable.</p>;
  const { next, rounds, through, winners } = leaguePathView(path, completed);
  const single = next && qualifyingLegs(path.year, next.round) === 1;
  const awayGoals = next && awayGoalsInQualifying(path.year, next.round);
  const direct = path.exempt === path.club;
  const home = next?.home === path.club;
  const opponent = home ? next?.away : next?.home;
  const oneTie = path.german || path.spanish || singleFrenchTie(path);
  const stage = (index: number) => index === 0 && (!oneTie || path.year < 2009) ? 'Third qualifying round' : 'Playoff';
  return <section aria-label="Champions League qualifying" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 text-left text-xs text-foreground [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-bold">Champions League qualifying</h3>
      <span className="text-muted-foreground">{path.year}-{String(path.year+1).slice(-2)}</span>
    </header>
    <div aria-live="polite" className="space-y-1">
      {next && scheduled === 'review' ? <p className="font-semibold">Full time · First leg</p> : next ? <>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{stage(next.round)} · {single ? 'Single match' : 'Leg ' + next.leg + ' of 2'}</div>
        {(oneTie || path.frenchThird || path.frenchDirect) && <p className="text-muted-foreground">{qualifyingLegDate(path, next.leg, next.round)}</p>}
        <p className="text-base font-bold">{home ? 'Home to' : 'Away at'} {opponent}</p>
        <p>{single ? 'One game. Win it to reach the playoff.'
          : next.leg === 2 ? next.lead === 0 ? 'Level on aggregate.' : `You ${next.lead > 0 ? 'lead' : 'trail'} by ${Math.abs(next.lead)} on aggregate.`
          : awayGoals ? 'Two legs.' : 'Two legs. Every goal counts the same.'}{' '}
          {awayGoals ? 'Away goals break a tie on aggregate, even in extra time. Still level after that? It goes to penalties.'
            : 'A tie goes to extra time, then penalties.'}</p>
      </> : <p className={'text-sm font-bold ' + (through ? 'text-primary' : '')}>
        {direct ? 'You’re already in the groups. No qualifying needed.' : through ? (path.frenchDirect ? 'You made the league phase!' : 'You made the group stage!') : 'Your run ends in qualifying.'}</p>}
    </div>
    {rounds.map((ties, i) => {
      const mine = ties.find(t => t.teams.includes(path.club));
      return mine?.legs.length ? <div key={i} className="space-y-1">
        <p className="font-semibold">{stage(i)}</p>
        <QualifyingTie tie={mine} round={i} path={path} single={qualifyingLegs(path.year, i) === 1} />
      </div> : null;
    })}
    {next && onPlay && scheduled !== 'review' && <>
      <div role="group" aria-label="Approach" className="flex flex-wrap gap-1.5">
        {(['contain','balance','attack'] as const).map(call => <button type="button" key={call} disabled={disabled} aria-pressed={plan === call}
          className={'min-h-11 flex-1 rounded-lg border p-1.5 font-semibold ' + (call === plan ? 'border-primary bg-primary/10 text-primary' : 'border-border')}
          onClick={() => setPlan(call)}>{tactics[call][0]}</button>)}
      </div>
      <p className="text-muted-foreground">{plan ? tactics[plan][1] : scheduled ? 'Pick how you want to play this leg.' : single ? 'Pick your approach for this match. Advance the season to sim on Balanced.' : 'Pick how to approach this leg. Advance the season to sim any remaining legs on Balanced.'}</p>
      <button type="button" disabled={disabled || !plan} onClick={() => { if (plan) { onPlay(plan); setPlan(null); } }}
        className="min-h-11 w-full rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50">{single ? 'Play match' : 'Play leg ' + next.leg}</button>
    </>}
    {winners.length === 2 && <p>{path.frenchDirect ? 'Into the league phase' : 'Into the groups'} · {winners.join(' and ')}</p>}
    <details>
      <summary className="cursor-pointer py-2 text-muted-foreground">{oneTie ? 'Qualifying draw' : 'League Path draw'}</summary>
      {rounds.map((ties, i) => <div key={i} className="mt-1 space-y-1">
        <h4 className="font-bold">{stage(i)}</h4>
        {ties.map(t => <div key={t.teams[0]}>{t.teams[0]} {t.legs.length ? t.aggregate.join('-') : 'vs'} {t.teams[1]}
          {t.byAwayGoals && ` · ${t.winner} on away goals`}
          {t.legs.at(-1)?.shootout && ` · ${t.winner} on pens`}</div>)}
      </div>)}
      <p className="mt-2 text-muted-foreground">{path.spanish
        ? `Your club takes Spain’s ${path.spanish === 3 ? 'third' : 'fourth'} place in that season’s draw. Win this tie to reach the groups.`
        : path.frenchDirect ? 'You have France’s fourth spot. Win both ties to reach the 36-team league phase.'
        : path.frenchThird && path.year < 2009 ? 'You finished third in France. Win this tie to reach the groups.'
        : singleFrenchTie(path) ? 'Third in France takes you straight to the playoff. Win this tie to reach the groups.'
        : path.german ? 'Your club takes the last German qualifying spot against that season’s opponent.' :
        'Your club takes France’s third-place spot. The draw uses that season’s opponents.'} These are team scores. Qualifying goals stay separate from the main tournament.</p>
    </details>
  </section>;
}
