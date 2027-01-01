import { useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { coppaRules } from '@/lib/soccerCareerCoppaRules';
import { coppaMark, type CoppaAction } from '@/lib/soccerCareerCoppaMatch';
import { ShotLine } from './LiveLeagueMatch';
import { CoppaBoard } from './CoppaBoard';
import { DomesticFinalMatch } from './DomesticFinalMatch';

export function CoppaMatchday({ view, disabled, onAction }: {
  view: PlayedLeagueView; disabled: boolean; onAction: (action: CoppaAction) => void;
}) {
  const { day, live, review } = view.coppaMatch!;
  const reviewing = !!review;
  const title = useRef<HTMLHeadingElement>(null);
  const { fixture, ground, date, round, first, opponent, role } = day;
  const neutral = round === 'Final' && ground !== 'Home' && ground !== 'Away';
  const venue = neutral ? ground + ' · Neutral ground' : ground;
  const { awayGoals, straightToPenalties } = coppaRules(view.year, round, view.league);
  useLayoutEffect(() => {
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView?.({ block: 'start' });
  }, [fixture, reviewing]);
  if (live) return <DomesticFinalMatch view={live} club={view.club} disabled={disabled} onAction={onAction}
    ground={venue + ' · ' + date} paused={live.paused}
    onPause={(minute, paused) => onAction({ kind: 'clock', fixture, minute, paused })} />;
  const single = day.single;
  const canPlay = role === 'Starter' || role === 'Substitute';
  const mark = review && coppaMark(review.sheet);
  const total = review && first && [first[0] + review.score[0], first[1] + review.score[1]];
  const clubFirst = day.host ? day.host === view.club : ground !== 'Away';
  const playoff = view.betweenLegs;
  const resume = playoff && !playoff.simulated ? 'Play the second leg'
    : view.roundsPlayed < view.totalRounds ? 'Back to ' + view.league
    : view.league === 'Ligue 1' && round !== 'Final' ? 'Continue' : 'Back to season review';
  const button = 'w-full h-auto min-h-11 px-3 py-2 whitespace-normal';
  return <section data-coppa-match={review ? 'result' : 'offer'} className="mx-auto max-w-xl space-y-3 rounded-2xl border border-border bg-card p-3 text-sm sm:p-5">
    <h2 ref={title} tabIndex={-1} className="scroll-mt-16 text-lg font-bold outline-none">{view.league === 'Ligue 1' ? 'Coupe de France' : 'Coppa Italia'}</h2>
    <div className="space-y-2 rounded-xl border border-emerald-700/40 bg-[#092e2b] p-3 text-center text-white">
      <p className="text-xs font-semibold text-emerald-200">{round}{!single && ' · Leg ' + day.leg}</p>
      <div data-cup-scoreline="" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 font-bold [overflow-wrap:anywhere]">
        <span>{clubFirst ? view.club : opponent}</span>
        <strong className="text-xl tabular-nums">{review ? (clubFirst ? review.score : [...review.score].reverse()).join('-') : 'vs'}</strong>
        <span>{clubFirst ? opponent : view.club}</span>
      </div>
      <p className="text-xs">{venue} · {date}</p>
      {review && <ShotLine shots={review.sheet.shots} minute={review.extra ? 120 : 90} cup reverse={!clubFirst} />}
      {first && <p>First leg · {view.club} {first.join('-')} {opponent}</p>}
      {total && <p>Aggregate · {view.club} {total.join('-')} {opponent}</p>}
      {review?.result && <p role="status" className="font-bold text-emerald-200">{review.result}</p>}
    </div>
    {view.league === 'Serie A' && view.nextOwn?.personalDiscipline?.suspended && <p data-league-ban=""
      className="rounded-lg bg-muted/60 px-3 py-2 text-xs font-semibold leading-relaxed">
      This cup game doesn’t count toward your league ban. You still miss the next Serie A game.
    </p>}
    {playoff && <p data-between-legs="" className="rounded-lg bg-muted/50 p-3">
      Playoff first leg · {view.club} {playoff.firstLeg.join('-')} {playoff.opponent}.{' '}
      {playoff.simulated ? 'We’ll sim the second leg' : 'You host the second leg'} on {playoff.returnDate}.
    </p>}
    {review ? <>
      <div className="space-y-1 rounded-lg bg-muted/50 p-3">
        <h3 className="font-bold">{view.club} · {review.extra ? 'After extra time' : 'Full time'}</h3>
        <p>{role}{mark && ' · ' + mark.minutes + ' min · Rating ' + mark.value.toFixed(1)}</p>
        {mark && <p>{mark.scored} {mark.scored === 1 ? 'goal' : 'goals'} · {mark.assists} {mark.assists === 1 ? 'assist' : 'assists'}
          {mark.clean && ' · Clean sheet'}</p>}
      </div>
      <Button className={button} disabled={disabled} onClick={() => onAction({ kind: 'continue', fixture })}>{resume}</Button>
    </> : <>
      <p>{role === 'Starter' ? 'You’re in the starting XI.' : role === 'Substitute' ? 'You start on the bench. Be ready to come on.'
        : role === 'Injured' ? 'You’re still recovering from injury.' : role === 'Suspended' ? 'You’re serving a ban.' : 'The coach is resting you.'}</p>
      <p className="text-xs text-muted-foreground">{single
        ? straightToPenalties ? 'Level after 90? Straight to penalties.' : 'Level after 90? It goes to extra time and then penalties.'
        : !awayGoals ? 'No away goals rule. Level after both legs? Extra time, then penalties.'
        : straightToPenalties ? 'Away goals count. Still level after both legs? Straight to penalties.'
        : first ? 'Away goals break a tie on aggregate. Still level? Extra time, then penalties.'
          : 'Two legs. Away goals count if the aggregate score is level.'}</p>
      {canPlay && <Button className={button} disabled={disabled} onClick={() => onAction({ kind: 'cup-start', fixture })}>
        {neutral ? 'Play the final' : single ? 'Play match' : 'Play leg ' + day.leg}
      </Button>}
      <Button className={button} variant={canPlay ? 'outline' : 'default'} disabled={disabled}
        onClick={() => onAction({ kind: 'sim', fixture })}>Sim match</Button>
    </>}
    <CoppaBoard view={view} />
  </section>;
}
