import { useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { archivedCopaField, copaRouteNote } from '@/lib/soccerCareerCopaField';
import { copaDayText, type CopaView } from '@/lib/soccerCareerCopaCalendar';
import type { PlayedCareerAction } from '@/lib/soccerCareerEngine';
import type { PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';

function When({ match, resumed }: { match: NonNullable<CopaView['next']>; resumed?: boolean }) {
  const date = resumed && match.interruption ? match.interruption.resumes : match.date;
  return <time dateTime={date}>{copaDayText(date)}</time>;
}

export function CopaTrail({ copa }: { copa: CopaView }) {
  const next = copa.next;
  return <details className="rounded-xl border border-border px-3 text-sm" data-copa-trail="">
    <summary className="cursor-pointer py-3 font-bold">Copa del Rey · {next
      ? <>{next.round} · <When match={next} resumed={!!copa.pause} /></>
      : copa.done.at(-1)?.outcome}</summary>
    <div className="space-y-2 pb-3">
      {copa.done.map(m => <div key={m.fixture} className="border-t border-border pt-2">
        <p className="text-xs text-muted-foreground"><When match={m} /> · {m.round} · {m.ground}</p>
        <p>{m.opponent} · <strong>{m.score}</strong>{m.aggregate && ' (' + m.aggregate + ' on aggregate)'} · {m.outcome}</p>
        {m.interruption && <p>Stopped at {m.interruption.minute}′ · Finished in {m.interruption.venue} on <When match={m} resumed /></p>}
        {m.decision && <p>{m.decision}</p>}
      </div>)}
      {copa.pause && <p>Suspended at {next?.interruption?.minute}′ · {copa.pause.score} · Restart in {next?.interruption?.venue}</p>}
      {next && <p>{next.ground} vs {next.opponent} · After league game {next.afterLeague}</p>}
      <p className="text-xs text-muted-foreground">Your score comes first. Cup dates can move around league games.</p>
    </div>
  </details>;
}

export function CopaMatchday({ view, liveFixture, disabled, onAction }: {
  view: PlayedLeagueView; liveFixture?: string; disabled: boolean; onAction: (action: PlayedCareerAction) => void;
}) {
  const copa = view.copa!;
  const result = copa.review ? copa.done.at(-1) : undefined;
  const m = result ?? copa.next!;
  const pause = copa.pause;
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { title.current?.focus(); }, [m.fixture, copa.review, pause?.notice]);
  const final = m.ground === 'Neutral';
  const route = !copa.done.length && !result
    ? copaRouteNote(view.year, view.club, archivedCopaField(view.year, view.club)?.replaced) : null;
  const control = 'min-h-11 h-auto w-full whitespace-normal py-2 text-sm';
  return <section className="space-y-3 rounded-2xl border border-primary/40 bg-card p-4 text-sm" data-copa-match={result ? 'result' : 'ready'}>
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-primary">
      <span>Copa del Rey · {view.year}/{String(view.year + 1).slice(-2)}</span>
      <When match={m} resumed={pause && !pause.notice} />
    </div>
    <h2 ref={title} tabIndex={-1} className="text-xl font-black outline-none">{m.round}</h2>
    {route && <p className="text-xs text-muted-foreground" data-copa-route="">{route}</p>}
    <div className="rounded-xl bg-muted/50 p-3" aria-live="polite">
      <p className="text-xs text-muted-foreground">{m.ground}{m.ground === 'Neutral' && ' ground'}</p>
      <p className="break-words text-base font-semibold">{view.club} {result || pause
        ? <strong className="px-1 text-primary tabular-nums" data-copa-score="">{result?.score ?? pause?.score}</strong> : 'vs'} {m.opponent}</p>
      {(pause || result) && m.interruption && <p data-copa-restart="" className="font-semibold">
        Stopped at {m.interruption.minute}′ on <When match={m} /> · {result ? 'Finished' : 'Restart'} in {m.interruption.venue} on <When match={m} resumed />
        {m.interruption.closedDoors && ' · Behind closed doors'}
      </p>}
      {m.firstLeg && <p>First leg · {m.firstLeg}</p>}
      {result && <p className="mt-1 font-bold">{[result.outcome, result.aggregate && result.aggregate + ' on aggregate', result.decision].filter(Boolean).join(' · ')}</p>}
    </div>
    {result?.mark && <p className="text-sm tabular-nums" data-copa-mark="">
      Rating {result.mark.value.toFixed(1)} · {result.mark.minutes} min · <span className="whitespace-nowrap">Goals {result.mark.scored}</span>
      {' · '}<span className="whitespace-nowrap">Assists {result.mark.assists}</span>
      {result.mark.clean && ' · Clean sheet'}</p>}
    {final && view.year === 2019 && <p>The 2019/20 final got pushed back to April 2021. It still counts for this season.</p>}
    {m.movedFrom && <p className="text-xs text-muted-foreground">Moved from {copaDayText(m.movedFrom)} to fit the league schedule.</p>}
    {!result && m.firstLeg && <p>{view.year <= 2020
      ? 'Away goals break a tie on aggregate.' : 'No away goals rule. Level on aggregate means extra time.'}</p>}
    {pause ? <Button type="button" data-game-entry="" className={control} disabled={disabled}
      onClick={() => onAction({ kind: pause.notice ? 'copa-leave' : 'copa-resume', fixture: m.fixture })}>
      {pause.notice ? 'Back to La Liga' : pause.played ? 'Resume match' : 'Sim the rest'}</Button>
      : result ? <Button type="button" data-game-entry="" className={control} disabled={disabled}
          onClick={() => onAction({ kind: 'copa-continue', fixture: m.fixture })}>
          {view.roundsPlayed === view.totalRounds ? 'Back to season review' : 'Back to La Liga'}</Button>
      : <>
        {copa.canPlayLeg && <>
          <p>You start. Make the calls in each half. Your goals and assists count this season.</p>
          <Button type="button" data-game-entry="" className={control} disabled={disabled}
            onClick={() => onAction({ kind: 'copa-leg', action: { kind: 'cup-start', fixture: m.fixture } })}>
            {m.round === 'Round of 16' || m.round === 'Quarter-final' ? 'Play ' + m.round.toLowerCase()
              : m.firstLeg ? 'Play second leg' : 'Play first leg'}</Button>
        </>}
        {liveFixture && <p>You start. If it’s level after 90, you get extra time and then penalties.</p>}
        {liveFixture && <Button type="button" data-game-entry="" className={control} disabled={disabled}
          onClick={() => onAction({ kind: 'cup-start', fixture: liveFixture })}>Play the Copa del Rey final</Button>}
        <Button type="button" className={control} disabled={disabled} variant={liveFixture || copa.canPlayLeg ? 'outline' : 'default'}
          data-game-entry={liveFixture || copa.canPlayLeg ? undefined : ''} onClick={() => onAction({ kind: 'copa-sim', fixture: m.fixture })}>
          {final ? 'Sim the final' : 'Sim cup match'}</Button>
      </>}
    <p className="text-center text-xs text-muted-foreground">La Liga · {view.roundsPlayed} of {view.totalRounds} played</p>
  </section>;
}
