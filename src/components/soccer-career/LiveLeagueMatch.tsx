import { cardsThroughMinute } from '@/lib/soccerCareerFrenchDiscipline';
import { CardLines } from './LeagueCards';
import { PersonalBookings } from './PersonalBookings';
import { survivalAwayGoals } from '@/lib/soccerSurvivalTie';
import { coppaRules } from '@/lib/soccerCareerCoppaRules';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cupShotTotals } from '@/lib/soccerCareerCupMoments';
import { scoreLayout } from './leagueScoreLayout';
import { Button } from '@/components/ui/button';
import { cardImpact, leagueControl, leagueShots, matchMark, type LiveMatch, type LiveMatchAction, type LiveStop } from '@/lib/soccerCareerLiveMatch';
import type { PlayoffLeg } from '@/lib/soccerCareerTwoLegMatch';
import type { DomesticView } from '@/lib/soccerCareerDomesticFinal';
import type { PlayedLeagueFixture } from '@/lib/soccerCareerPlayedLeague';

const button = 'h-auto min-h-11 min-w-0 whitespace-normal px-2 py-2 text-sm';
const signed = (tenths: number) => (tenths > 0 ? '+' : '') + (tenths / 10).toFixed(1);

function MarkDetails({ mark }: { mark: NonNullable<ReturnType<typeof matchMark>> }) {
  return <div className="space-y-1 pb-2 text-xs">
    <p>{mark.minutes} min · {mark.scored} goals · {mark.assists} assists · {mark.conceded} conceded on the pitch</p>
    <p>Start at 6.0. Each 30 minutes adds 0.1, a goal 1.0 and an assist 0.7. Decisions this match {signed(mark.decisions)}.</p>
    {!!mark.discipline && <p>Cards this match {signed(mark.discipline)}. {mark.discipline === cardImpact('yellow')
      ? 'Your yellow cost 0.3.' : mark.discipline === cardImpact('red')
        ? 'Your straight red cost 1.5.' : 'Your first yellow cost 0.3 and the second cost 1.5.'}</p>}
    <p>Each goal conceded costs 0.3 for keepers and defenders or 0.1 elsewhere, up to 1.2. A clean sheet after 60 minutes adds 0.7 for keepers and defenders when they finish playing.</p>
    <p className="text-muted-foreground">Your season rating covers all competitions and uses the final season totals.</p>
  </div>;
}

export function ShotLine({ shots, minute, cup, reverse }: {
  shots: DomesticView['shots']; minute: number; cup?: boolean; reverse?: boolean;
}) {
  const stats = cupShotTotals(shots, minute);
  return <div className="space-y-1 border-t border-white/10 px-5 py-2 text-xs tabular-nums"
    data-final-attempts={cup || undefined} data-league-attempts={cup ? undefined : true}>
    {([['Shots', stats.shots], ['On target', stats.onTarget], ['Saves', stats.saves]] as const)
      .map(([label, pair]) => <div key={label} className="flex justify-between">
        <strong>{pair[reverse ? 1 : 0]}</strong><span>{label}</span><strong>{pair[reverse ? 0 : 1]}</strong>
      </div>)}
  </div>;
}

type Control = ReturnType<typeof leagueControl>;

function BallStats({ flow, minute }: { flow: Control; minute: number }) {
  const { possession, corners } = flow.minutes[Math.min(minute, flow.minutes.length - 1)];
  return <div className="space-y-1 px-5 pb-2 text-xs tabular-nums" data-league-control>
    <div className="flex justify-between">
      <strong>{possession ? possession[0] + '%' : '–'}</strong><span>Possession</span>
      <strong>{possession ? possession[1] + '%' : '–'}</strong>
    </div>
    <div aria-hidden className="h-1 overflow-hidden rounded-full bg-sky-400/70">
      <div className="h-full bg-emerald-400" style={{ width: (possession?.[0] ?? 50) + '%' }} />
    </div>
    <div className="flex justify-between">
      <strong>{corners[0]}</strong><span>Corners</span><strong>{corners[1]}</strong>
    </div>
  </div>;
}

function LeagueReport({ fixture, position, club }: { fixture: PlayedLeagueFixture; position: string; club: string }) {
  if (!fixture.goals || !fixture.plays?.length) return null;
  const result = { fixture: fixture.id, home: fixture.home === club, position, goals: fixture.goals,
    plays: fixture.plays, homeShare: fixture.homeShare, englishShots: fixture.englishShots, spanishShots: fixture.spanishShots,
    germanModel: fixture.germanModel, frenchModel: fixture.frenchModel, italianModel: fixture.italianModel, stop: null };
  const shots = leagueShots(result);
  return <>
    <p className="break-words text-center text-xs">Match stats · {fixture.home} vs {fixture.away}</p>
    <ShotLine shots={shots} minute={90} />
    <BallStats flow={leagueControl(result, shots)} minute={90} />
  </>;
}

export function FinalMatchMark({ club, position, fixture }: { club: string; position: string; fixture: PlayedLeagueFixture }) {
  if (fixture.appearance === undefined || fixture.homeGoals === null) return null;
  const mark = matchMark({ position, home: fixture.home === club, appearance: fixture.appearance,
    goals: fixture.goals ?? [], plays: fixture.plays ?? [], personalDiscipline: fixture.personalDiscipline }, 90);
  if (!mark) return null;
  return <details className="rounded-lg border border-border px-3 text-sm" data-matchday-rating>
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">
      Match rating <strong className="text-primary tabular-nums">{mark.value.toFixed(1)}</strong> · {mark.minutes} min
    </summary>
    <LeagueReport fixture={fixture} position={position} club={club} />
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
  lastLeagueGame?: boolean;
  paused?: boolean; onPause?: (minute: number, paused: boolean) => void;
  match: LiveMatch; club: string; disabled: boolean; onAction: (action: LiveMatchAction) => void;
  final?: { cup: string; ground?: string; playoff?: PlayoffLeg; extra: boolean; extraNeeded: boolean; shots: DomesticView['shots']; shootout?: ReactNode };
  keyMoment: (stop: Exclude<LiveStop, { kind: 'duel' }>) => ReactNode;
};

function eventsFor(match: LiveMatch, home: string, away: string, shots: DomesticView['shots'], flow?: Control) {
  const app = match.appearance;
  const events = match.goals.map(g => ({
    minute: g.minute,
    label: g.credit === 'player' ? 'You score!' : (g.side === 'home' ? home : away) + (g.credit === 'assist' ? ' score from your assist.' : ' score.'),
    change: g.credit === 'player' ? 10 : g.credit === 'assist' ? 7 : 0,
  }));
  for (const { minute, side, colour } of match.bookings ?? []) {
    const label = (side === 'home' ? home : away) + (colour === 'yellow' ? ' · Yellow card' : ' · Red card');
    events.push({ minute, label, change: 0 });
  }
  const cards = match.personalDiscipline?.cards ?? [];
  for (const { minute, kind } of cards) {
    const label = kind === 'yellow' ? 'You get a yellow card.'
      : kind === 'second-yellow' ? 'Second yellow. You’re off.' : 'Straight red. You’re off.';
    events.push({ minute, label, change: cardImpact(kind) });
  }
  for (const { minute, side } of flow?.awards ?? []) {
    events.push({ minute, label: (side ? away : home) + ' win a corner.', change: 0 });
  }
  for (const [minute, side, result] of shots) {
    if (result === 'goal' || match.plays.some(p => p.minute === minute)) continue;
    const label = (side ? away : home) + ' · ' + ({ block: 'Shot blocked', wide: 'Shot wide', save: 'Shot saved' })[result];
    events.push({ minute, label, change: 0 });
  }
  for (const p of match.plays) events.push({ minute: p.minute, label: p.label, change: p.points });
  if (app && app.onAt > 1) events.push({ minute: app.onAt, label: 'You come off the bench.', change: 0 });
  if (app && app.offAt <= 90 && !cards.some(c => c.kind !== 'yellow')) {
    events.push({ minute: app.offAt, label: 'You come off the pitch.', change: 0 });
  }
  return events.sort((a, b) => b.minute - a.minute);
}

export function LiveLeagueMatch({ match, club, disabled, onAction, keyMoment, final, lastLeagueGame = false, paused: savedPause, onPause }: MatchProps) {
  const [minute, setMinute] = useState(match.startMinute);
  const [localPause, setPaused] = useState(false);
  const paused = onPause ? !!savedPause : localPause;
  const [speed, setSpeed] = useState(1);
  const kickoff = final?.extra ? 90 : 0;
  const interval = final?.extra ? 105 : 45;
  const end = final?.extra ? 120 : 90;
  const [secondHalf, setSecondHalf] = useState(match.startMinute >= interval);
  const root = useRef<HTMLElement>(null);
  const actionBox = useRef<HTMLDivElement>(null);
  const home = match.home ? club : match.opponent, away = match.home ? match.opponent : club;
  const layout = scoreLayout(home, away);
  const stop = match.stop;
  const interruptAt = final?.playoff?.interruptAt;
  const limit = Math.min(secondHalf ? end : interval, stop?.minute ?? end, interruptAt ?? end);
  const suspended = minute === interruptAt;
  const decision = stop && minute === stop.minute ? stop : null;
  const half = !decision && minute === interval && !secondHalf;
  const full = !decision && minute === end;
  const level = full && final?.extraNeeded;
  const playoff = final?.playoff;
  const cupRules = playoff && final?.cup === 'Coupe de France' ? coppaRules(playoff.year, playoff.round, 'Ligue 1')
    : playoff && final?.cup === 'Coppa Italia' ? coppaRules(playoff.year, playoff.round) : null;
  const first = playoff?.firstLeg;
  const app = match.appearance;
  const mark = matchMark(match, minute);
  const goals = match.goals.filter(event => event.minute <= minute);
  const left = goals.filter(event => event.side === 'home').length;
  const shots = useMemo(() => final?.shots ?? leagueShots(match), [final?.shots, match]);
  const flow = useMemo(() => final ? undefined : leagueControl(match, shots), [final, match, shots]);
  const events = eventsFor(match, home, away, shots, flow);
  const next = Math.min(limit, ...events.filter(event => event.minute > minute).map(event => event.minute));
  const visible = events.filter(event => event.minute <= minute);
  const last = visible[0];
  const prompt = decision?.id ?? (suspended ? 'suspended' : half ? 'half' : full ? 'full' : '');
  const sentOff = match.personalDiscipline?.cards.some(c => c.kind !== 'yellow' && c.minute <= minute);
  const role = match.personalDiscipline?.suspended ? 'Suspended' : sentOff ? 'Sent off'
    : !app ? 'Not playing' : minute < app.onAt ? app.onAt === 1 ? 'Starting XI' : 'On the bench'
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
        <span>{playoff?.copa ? final.cup + ' · ' + (final?.extra ? 'Extra time' : playoff.single ? playoff.round : first ? 'Leg 2' : 'Leg 1')
          : playoff ? (first ? final?.extra ? 'Playoff · Extra time' : 'Playoff · Leg 2' : 'Playoff · Leg 1')
          : final ? final.cup + (final.extra ? ' · Extra time' : ' final') : 'Matchday ' + match.round}</span>
        <span className="text-emerald-200 tabular-nums">{suspended ? 'Suspended' : level ? 'Level' : full ? 'Full time' : half ? 'Half-time' : decision ? 'Your call' : paused ? 'Paused' : 'Live'} · {minute}′</span>
      </div>
      {final?.ground && <p data-live-final-ground="" className="bg-black/15 px-3 py-1 text-center text-xs">{final.ground}</p>}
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
      {playoff && <div className="space-y-1 border-t border-white/10 px-3 py-2 text-center text-xs [overflow-wrap:anywhere]" data-live-playoff>
        {playoff.round && !playoff.single && <p className="font-bold">{playoff.round}</p>}
        {playoff.single ? (!full && <p>{final?.extra ? 'Still level after 120? It goes to penalties.'
          : cupRules?.straightToPenalties ? 'Level after 90? Straight to penalties.'
          : 'Level after 90? Extra time, then penalties if needed.'}</p>) : first ? <>
          <p>First leg · {club} {first.join('-')} {match.opponent}</p>
          <p className="font-bold tabular-nums">Aggregate · {home} {first[match.home ? 0 : 1] + left}-{first[match.home ? 1 : 0] + goals.length - left} {away}</p>
        </> : match.home ? <p>You host first. The second leg is at {match.opponent}.</p>
          : <p>You’re away first. You host the return leg.</p>}
        {!playoff.single && <p>{(cupRules?.awayGoals ?? survivalAwayGoals(playoff.year, final?.cup === 'Ligue 1 playoff' ? 'Ligue 1' : 'Bundesliga')) ? 'Away goals count.' : 'No away goals rule.'}
          {cupRules?.straightToPenalties && ' Still level after both legs? Straight to penalties.'}</p>}
        {full && playoff.verdict && <p className="font-bold" role="status">{playoff.verdict}</p>}
      </div>}
      <ShotLine shots={shots} minute={minute} cup={!!final} />
      {flow && <BallStats flow={flow} minute={minute} />}
      {match.bookings && <CardLines home={home} away={away} cards={cardsThroughMinute(match.bookings, minute)} />}
      <div role="progressbar" aria-label="Match minute" aria-valuenow={minute} aria-valuemin={kickoff} aria-valuemax={end} className="relative h-1.5 bg-black/40">
        <div className="h-full bg-emerald-300" style={{ width: (minute - kickoff) * 100 / (end - kickoff) + '%' }} />
        <span className="absolute inset-y-0 left-1/2 border-l border-white" />
      </div>
    </div>
    <div className="grid grid-cols-[1fr_auto] items-center gap-2 text-sm">
      <div><strong>{match.position} · {role}</strong>
        <p className="text-xs text-muted-foreground">{mark ? mark.minutes + ' min played' : app ? 'Waiting for your first minute' : 'Following from the stands'}</p>
      </div>
      <div className="flex items-center gap-2 text-xs"><span>{full ? 'Match rating' : 'Live rating'}</span>
        <strong data-live-rating className="rounded-lg bg-primary/15 px-2 py-1 text-xl tabular-nums text-primary">{mark ? mark.value.toFixed(1) : 'N/A'}</strong>
      </div>
    </div>
    <PersonalBookings record={match.personalDiscipline} when={minute} lastGame={lastLeagueGame} />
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
      ) : suspended ? (
        <Button className={button + ' w-full'} disabled={disabled}
          onClick={() => onAction({ kind: 'whistle', fixture: match.fixture })}>Match suspended · See restart</Button>
      ) : full ? final?.shootout ?? (
        <Button className={button + ' w-full'} disabled={disabled}
          onClick={() => onAction({ kind: 'whistle', fixture: match.fixture })}>{level ? 'Play extra time' : playoff?.cupNext ? 'Go to the cup final' : playoff && !first && !playoff.copa ? 'Start second leg' : 'Confirm result'}</Button>
      ) : (
        <div className="grid grid-cols-[1fr_auto_1.2fr] gap-1.5">
          <Button variant="outline" className={button} disabled={!!onPause && disabled}
            onClick={() => onPause ? onPause(minute, !paused) : setPaused(value => !value)}>{paused ? 'Resume' : 'Pause'}</Button>
          <Button variant="outline" className={button + ' min-w-11'} aria-label={`Match speed ${speed}×`}
            onClick={() => setSpeed(value => value === 4 ? 1 : value * 2)}>{speed}×</Button>
          <Button className={button} disabled={!!onPause && (paused || disabled)} onClick={() => setMinute(next)}>Next event</Button>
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
        <li className="text-muted-foreground">Kickoff · {match.personalDiscipline?.suspended ? 'You’re serving a league ban.'
          : app?.onAt === 1 ? 'You start.' : app ? 'You start on the bench.' : 'No appearance today.'}</li>
      </ol>
    </div>
    {mark && <details className="text-sm"><summary className="min-h-11 cursor-pointer py-3 font-semibold">How your rating works</summary>
      <MarkDetails mark={mark} /></details>}
    <p className="text-xs text-muted-foreground">{playoff?.copa
      ? 'Your decisions save as you play. Confirm the result to go back to the calendar. Shootout kicks don’t count as goals.'
      : playoff
      ? first ? 'Your decisions save as you play. If the tie is still level after extra time, it goes to penalties. Shootout kicks don’t count as goals.'
        : 'Your decisions save as you play. Both legs count toward your season stats. The league table is final.'
      : final ? (full && !level
      ? 'Confirm to finish the season. Shootout kicks don’t count as goals.'
      : 'Decisions save as you go. Level after 90? Play another 30 minutes, then penalties if needed.')
      : full ? 'Confirm to update the table and review your decisions in the match rating.'
      : 'Decisions save as you play. Reload from the last decision. Confirm the result at full time to update the table.'}</p>
  </section>;
}
