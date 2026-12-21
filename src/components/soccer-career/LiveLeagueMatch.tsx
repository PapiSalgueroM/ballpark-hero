import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { scoreLayout } from './leagueScoreLayout';
import { Button } from '@/components/ui/button';
import { matchMark, type LiveMatch, type LiveMatchAction, type LiveStop } from '@/lib/soccerCareerLiveMatch';
import type { PlayedLeagueFixture } from '@/lib/soccerCareerPlayedLeague';

const button = 'h-auto min-h-11 min-w-0 whitespace-normal px-2 py-2 text-sm';
const signed = (tenths: number) => (tenths > 0 ? '+' : '') + (tenths / 10).toFixed(1);

function MarkDetails({ mark }: { mark: NonNullable<ReturnType<typeof matchMark>> }) {
  return <div className="space-y-1 pb-2 text-xs">
    <p>{mark.minutes} min · {mark.scored} goals · {mark.assists} assists · {mark.conceded} conceded on the pitch</p>
    <p>Start at 6.0. Each 30 minutes adds 0.1, a goal 1.0 and an assist 0.7. Decisions this match {signed(mark.decisions)}.</p>
    <p>Each goal conceded costs 0.3 for keepers and defenders or 0.1 elsewhere, up to 1.2. A clean sheet after 60 minutes adds 0.7 for keepers and defenders when they finish playing.</p>
    <p className="text-muted-foreground">Your season rating covers all competitions and uses the final season totals.</p>
  </div>;
}

export function FinalMatchMark({ club, position, fixture }: { club: string; position: string; fixture: PlayedLeagueFixture }) {
  if (fixture.appearance === undefined || fixture.homeGoals === null) return null;
  const mark = matchMark({ position, home: fixture.home === club, appearance: fixture.appearance,
    goals: fixture.goals ?? [], plays: fixture.plays ?? [] }, 90);
  if (!mark) return null;
  return <details className="rounded-lg border border-border px-3 text-sm" data-matchday-rating>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">
      Match rating <strong className="text-primary tabular-nums">{mark.value.toFixed(1)}</strong> · {mark.minutes} min
    </summary>
    <MarkDetails mark={mark} />
    {!!fixture.plays?.length && <ol className="space-y-1 pb-3 text-xs">
      {fixture.plays.map(play => <li key={play.minute} className="space-y-1 border-t border-border pt-2">
        <p className="font-semibold">{play.minute}′ · {play.label}{play.points !== 0 && ' (' + signed(play.points) + ')'}</p>
        {play.review && <p className="text-muted-foreground">{play.review}</p>}
      </li>)}
    </ol>}
  </details>;
}

type MatchProps = {
  match: LiveMatch; club: string; disabled: boolean; onAction: (action: LiveMatchAction) => void;
  keyMoment: (stop: Exclude<LiveStop, { kind: 'duel' }>) => ReactNode;
};

function eventsFor(match: LiveMatch, home: string, away: string) {
  const app = match.appearance;
  const events = match.goals.map(g => ({
    minute: g.minute,
    label: g.credit === 'player' ? 'You score!' : (g.side === 'home' ? home : away) + (g.credit === 'assist' ? ' score from your assist.' : ' score.'),
    change: g.credit === 'player' ? 10 : g.credit === 'assist' ? 7 : 0,
  }));
  for (const p of match.plays) events.push({ minute: p.minute, label: p.label, change: p.points });
  if (app && app.onAt > 1) events.push({ minute: app.onAt, label: 'You come off the bench.', change: 0 });
  if (app && app.offAt <= 90) events.push({ minute: app.offAt, label: 'You come off the pitch.', change: 0 });
  return events.sort((a, b) => b.minute - a.minute);
}

export function LiveLeagueMatch({ match, club, disabled, onAction, keyMoment }: MatchProps) {
  const [minute, setMinute] = useState(match.startMinute);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [secondHalf, setSecondHalf] = useState(match.startMinute >= 45);
  const root = useRef<HTMLElement>(null);
  const actionBox = useRef<HTMLDivElement>(null);
  const home = match.home ? club : match.opponent, away = match.home ? match.opponent : club;
  const layout = scoreLayout(home, away);
  const stop = match.stop;
  const limit = Math.min(secondHalf ? 90 : 45, stop?.minute ?? 90);
  const decision = stop && minute === stop.minute ? stop : null;
  const half = !decision && minute === 45 && !secondHalf;
  const full = !decision && minute === 90;
  const app = match.appearance;
  const mark = matchMark(match, minute);
  const goals = match.goals.filter(event => event.minute <= minute);
  const left = goals.filter(event => event.side === 'home').length;
  const events = eventsFor(match, home, away);
  const next = Math.min(limit, ...events.filter(event => event.minute > minute).map(event => event.minute));
  const visible = events.filter(event => event.minute <= minute);
  const last = visible[0];
  const prompt = decision?.id ?? (half ? 'half' : full ? 'full' : '');
  const role = !app ? 'Not playing' : minute < app.onAt ? app.onAt === 1 ? 'Starting XI' : 'On the bench'
    : minute >= app.offAt ? 'Substituted' : full ? 'Finished' : 'On the pitch';
  useLayoutEffect(() => {
    root.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView?.({ block: 'start' });
  }, [match.fixture]);
  useLayoutEffect(() => {
    if (prompt && (!decision || decision.kind === 'duel')) actionBox.current?.focus({ preventScroll: true });
  }, [prompt, decision]);
  useEffect(() => {
    if (paused || disabled || minute >= limit) return;
    const timer = window.setTimeout(() => setMinute(prior => Math.min(limit, prior + 1)),
      (last?.minute === minute ? 1100 : 340) / speed);
    return () => window.clearTimeout(timer);
  }, [disabled, minute, paused, speed, limit, last?.minute]);

  return <section ref={root} aria-label={home + ' v ' + away + ' live match'} data-soccer-played-league="live" data-live-minute={minute} tabIndex={-1}
    className="mx-auto max-w-2xl scroll-mt-16 space-y-3 rounded-2xl border border-border bg-card p-3 outline-none sm:p-5">
    <div className="overflow-hidden rounded-xl border border-emerald-600/40 bg-[#092e2b] text-white">
      <div className="flex items-center justify-between gap-2 bg-black/25 px-3 py-2 text-xs font-semibold">
        <span>Matchday {match.round}</span>
        <span className="text-emerald-200 tabular-nums">{full ? 'Full time' : half ? 'Half-time' : decision ? 'Your call' : paused ? 'Paused' : 'Live'} · {minute}′</span>
      </div>
      <div className={'relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-6 text-center text-sm font-bold sm:text-base ' + layout.grid}
        style={{ background: 'repeating-linear-gradient(90deg,transparent 0 10%,#ffffff06 10% 20%)' }}>
        <div aria-hidden className="absolute inset-2 rounded-sm border border-white/20">
          <div className="absolute inset-y-0 left-1/2 border-l border-white/20" />
          <div className="absolute left-1/2 top-1/2 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
        </div>
        <span className="relative [overflow-wrap:anywhere]">{home}</span>
        <strong className={'relative rounded-lg bg-[#051c1d] px-2 py-1 text-2xl tabular-nums ' + layout.goals} data-live-score>
          <span>{left}</span><span className={layout.separator}>–</span><span>{goals.length - left}</span>
        </strong>
        <span className="relative [overflow-wrap:anywhere]">{away}</span>
      </div>
      <div role="progressbar" aria-label="Match minute" aria-valuenow={minute} aria-valuemin={0} aria-valuemax={90} className="relative h-1.5 bg-black/40">
        <div className="h-full bg-emerald-300" style={{ width: minute * 100 / 90 + '%' }} />
        <span className="absolute inset-y-0 left-1/2 border-l border-white" />
      </div>
    </div>
    <div className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
      <div><strong>{match.position} · {role}</strong>
        <p className="text-xs text-muted-foreground">{mark ? mark.minutes + ' min played' : app ? 'Waiting for your first minute' : 'Following from the stands'}</p>
      </div>
      <div className="flex items-center gap-2 text-xs"><span>{full ? 'Match rating' : 'Live rating'}</span>
        <strong data-live-rating className="rounded-lg bg-primary/15 px-2 py-1 text-xl tabular-nums text-primary">{mark ? mark.value.toFixed(1) : '—'}</strong>
      </div>
    </div>
    <div ref={actionBox} tabIndex={-1} className="space-y-2 outline-none">
      {decision ? decision.kind === 'duel' ? (
        <div key={decision.id} className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3" data-live-duel>
          <h3 className="font-bold" aria-live="polite">{decision.minute}′ · Make your move</h3>
          <p className="text-sm">{decision.read}</p>
          {app && decision.minute - app.onAt >= 60 && decision.role !== 'keeper'
            && <p className="text-xs text-muted-foreground">Tired legs · Either move is harder after an hour on the pitch.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {(['commit', 'support'] as const).map(choice =>
              <Button key={choice} variant="outline" className={button} disabled={disabled} data-live-call={choice}
                onClick={() => onAction({ kind: 'match-call', id: decision.id, choice })}>{decision[choice]}</Button>)}
          </div>
          <Button variant="ghost" className={button + ' w-full'} disabled={disabled}
            onClick={() => onAction({ kind: 'match-call', id: decision.id, choice: 'fast' })}>Let it play</Button>
        </div>
      ) : keyMoment(decision) : half ? (
        <Button className={button + ' w-full'} disabled={disabled} onClick={() => { setSecondHalf(true); setPaused(false); }}>Start second half</Button>
      ) : full ? (
        <Button className={button + ' w-full'} disabled={disabled}
          onClick={() => onAction({ kind: 'whistle', fixture: match.fixture })}>Confirm result</Button>
      ) : (
        <div className="grid grid-cols-[1fr_auto_1.2fr] gap-1.5">
          <Button variant="outline" className={button} onClick={() => setPaused(value => !value)}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button variant="outline" className={button + ' min-w-11'} aria-label={`Match speed ${speed}×`}
            onClick={() => setSpeed(value => value === 4 ? 1 : value * 2)}>{speed}×</Button>
          <Button className={button} onClick={() => setMinute(next)}>Next event</Button>
        </div>
      )}
    </div>
    <div className="space-y-2 rounded-xl bg-muted/40 p-3 text-sm">
      <h3 className="font-bold">Match feed</h3>
      <ol className="max-h-48 space-y-2 overflow-y-auto" aria-live="polite" aria-relevant="additions">
        {visible.map((event, index) => <li key={events.length - visible.length + index} className="flex items-baseline gap-2">
          <span className="font-semibold tabular-nums text-muted-foreground">{event.minute}′</span>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{event.label}</span>
          {!!event.change && <span className="tabular-nums">{signed(event.change)}</span>}
        </li>)}
        <li className="text-muted-foreground">Kickoff · {app?.onAt === 1 ? 'You start.' : app ? 'You start on the bench.' : 'No appearance today.'}</li>
      </ol>
    </div>
    {mark && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-3 font-semibold">How your rating works</summary>
      <MarkDetails mark={mark} /></details>}
    <p className="text-xs text-muted-foreground">{full ? 'Confirm to update the table and review your decisions in the match rating.'
      : 'Decisions save as you play. Reload from the last decision. Confirm the result at full time to update the table.'}</p>
  </section>;
}
