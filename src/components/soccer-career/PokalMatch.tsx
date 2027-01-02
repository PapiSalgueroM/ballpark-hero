import { useLayoutEffect, useRef } from 'react';
import { Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { pokalDateText } from '@/lib/soccerCareerPokalCalendar';
import { pokalKickText } from '@/lib/soccerCareerPokalShootout';
import { pokalOptions, type PokalAction, type PokalView } from '@/lib/soccerCareerPokalMatch';

const availability = {
  starter: 'You start', sub: 'You’re on the bench', suspended: 'You’re suspended',
  injured: 'You’re out injured', rested: 'You’re not in the squad',
};
const button = 'min-h-11 h-auto whitespace-normal px-2 py-2 font-bold';

export function PokalMatch({ view, onAction, disabled }: {
  view: PokalView; onAction: (action: PokalAction) => void; disabled: boolean;
}) {
  const { fixture, club, opponent, round, role, step, score, chance, kick, result, minute } = view;
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRevealScroll<HTMLDivElement>(fixture + step, { skipFirst: false, revealWholeIfFits: true });
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, [fixture, step]);
  const send = (action: PokalAction['step']) => onAction({ kind: 'pokal', step: action, fixture,
    ...(step === 'extra' && { extraMinute: minute }) });
  const available = role === 'starter' || role === 'sub';
  const final = round === 'Final';
  const time = kick ? '120′ · Penalties' : step === 'extra' ? minute + '′ · Extra time' : chance ? minute + '′' : result ? result.penalties ? 'Penalties' : minute > 90 ? 'After extra time' : 'Full-time' : 'Kickoff';
  const title = result ? result.won ? final ? 'Cup winners!' : 'You’re through' : 'Out of the cup'
    : kick ? kick.keeper ? 'Make the save' : 'Take your penalty' : chance ? 'Your call' : 'DFB-Pokal';
  const appearance = result?.appearance;
  const shootout = result?.shootout;
  const penalties = kick?.before ?? result?.penalties;
  const cameOn = view.events.find(e => e.label === 'You come on');
  return <section aria-label="DFB-Pokal match" data-pokal-step={step} className="mx-auto w-full max-w-lg space-y-3">
    <div ref={panel} className="overflow-hidden rounded-2xl border border-border bg-card shadow-md">
      <div className="space-y-3 border-b border-border bg-gradient-to-b from-primary/10 to-transparent p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-semibold">
          <span className="flex items-center gap-1.5"><Trophy size={15} className="text-amber-400" aria-hidden />{round} · {view.venue}</span>
          <span className="rounded-md bg-background/70 px-2 py-1 tabular-nums text-primary">{time}</span>
        </div>
        {view.window && <p className="text-center text-xs text-muted-foreground">{view.window} · Simulated draw</p>}
        {view.opening && <time dateTime={view.opening.date} className="block text-center text-xs font-semibold text-muted-foreground">
          {pokalDateText(view.opening)}
        </time>}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm font-bold leading-tight sm:text-base">
          <span className="min-w-0 break-words">{club}</span>
          <span data-pokal-score="" className="text-3xl font-black tabular-nums">{step === 'ready' ? 'vs' : score.join('-')}</span>
          <span className="min-w-0 break-words">{opponent}</span>
        </div>
        {penalties && <p data-pokal-penalties="" className="text-center text-sm font-bold">Penalties {penalties.join('-')}</p>}
        {minute > 0 && <div className="h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary" style={{ width: Math.min(100, minute / (minute > 90 ? 120 : 90) * 100) + '%' }} />
        </div>}
      </div>
      <div className="space-y-3 p-3 text-center sm:p-4">
        <div className="space-y-1" aria-live="polite">
          <h2 ref={heading} tabIndex={-1} className="text-xl font-black tracking-tight outline-none">{title}</h2>
          <p className="text-xs font-semibold text-primary">{view.position} · {cameOn ? 'Came on at ' + cameOn.minute + '′' : availability[role]}</p>
          {step === 'ready' && <p className="text-sm">{available
            ? 'If a chance comes your way, it’s your call. A draw goes to extra time.'
            : 'Follow the team from the stands. This game won’t count as an appearance.'}</p>}
          {view.previousChoice && <p className="text-xs text-muted-foreground">{view.previousChoice}</p>}
          {chance && <p className="text-sm">{chance.cue}</p>}
          {kick && <p className="text-sm">{kick.kicks.length === 0 ? 'You’re up first.' : kick.kicks[0] === '1'
            ? kick.keeper ? 'Your team scored first.' : 'They scored first.'
            : kick.keeper ? 'Your team missed first.' : 'They missed first.'} {kick.keeper
              ? 'Their taker looks ' + kick.hint + '. Where will you dive?' : 'The keeper leans ' + kick.hint + '. Where will you aim?'}</p>}
          {shootout?.player && <p className="text-sm font-bold text-primary">{pokalKickText(shootout.player)}</p>}
          {result?.choice && <p className="text-sm font-semibold">{result.choice}</p>}
          {result?.extraChoice && <p className="text-sm font-semibold">{result.extraChoice}</p>}
          {appearance && appearance.onAt > 0 && <p className="text-xs tabular-nums text-muted-foreground">
            {appearance.offAt - appearance.onAt} min · Goals {appearance.goals.length} · Assists {appearance.assists.length}
            {appearance.clean && ' · Clean sheet'}
          </p>}
          {result?.nextOpponent && <p className="text-sm">Next up in the cup · {result.nextOpponent}</p>}
        </div>
        {step === 'ready' && <div className={available ? 'grid grid-cols-2 gap-2' : 'grid'}>
          {available && <Button type="button" className={button} data-game-entry="" disabled={disabled} onClick={() => send('play')}>Play key moment</Button>}
          <Button type="button" variant={available ? 'outline' : 'default'} className={button} data-game-entry={available ? undefined : ''}
            disabled={disabled} onClick={() => send('sim')}>Sim match</Button>
        </div>}
        {kick && <div className="grid grid-cols-3 gap-2" role="group" aria-label={kick.keeper ? 'Pick your dive' : 'Pick your shot'}>
          {(['left', 'centre', 'right'] as const).map(aim => <Button key={aim} type="button" variant="outline"
            className={button} data-game-entry={aim === 'left' ? '' : undefined} disabled={disabled}
            onClick={() => send(aim)}>{aim === 'centre' ? 'Centre' : aim === 'left' ? 'Left' : 'Right'}</Button>)}
        </div>}
        {chance && <div className="grid grid-cols-2 gap-2">
          {chance.options.map((option, index) => <Button type="button" key={step + option} className={button} variant="outline"
            data-game-entry={index === 0 ? '' : undefined} disabled={disabled} onClick={() => send(option)}>{pokalOptions[option]}</Button>)}
        </div>}
        {result && <Button type="button" data-game-entry="" className={button + ' w-full'} disabled={disabled}
          onClick={() => send('confirm')}>{result?.nextCup ? 'Next cup tie' : final && !view.leagueToPlay ? 'Back to the season' : 'Back to the league'}</Button>}
      </div>
    </div>
    <details key={fixture} className="rounded-xl border border-border bg-card px-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">How a draw works</summary>
      <p className="pb-3">Level after 90 minutes? You play two more halves of 15 minutes each. A goal doesn’t end the game early. If it’s still level after 120, you go to penalties.</p>
      <p className="pb-3">Each side gets up to five kicks. If it’s level after five each, you take one each until someone wins. Shootout kicks don’t count towards your season goals.</p>
    </details>
    {shootout && <div className="rounded-xl border border-border bg-card p-3 text-sm">
      <h3 className="font-bold">Shootout</h3>
      <ol className="divide-y divide-border" aria-label="Shootout kicks">
        {Array.from(shootout.kicks, (goal, i) => {
          const team = (shootout.first + i) % 2 === 0 ? club : opponent;
          return <li key={i} className="flex items-center gap-2 py-2">
            <span className="w-5 shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1 break-words">{team}{shootout.player?.mine === i && (shootout.player.keeper ? ' · Your dive' : ' · Your kick')}</span>
            <span className={goal === '1' ? 'font-bold text-primary' : 'font-semibold'}>{goal === '1' ? 'Scored' : 'Missed'}</span>
          </li>;
        })}
      </ol>
    </div>}
    {view.events.length > 0 && <ol aria-label="Match events" className="divide-y divide-border rounded-xl border border-border bg-card px-3 text-sm">
      {view.events.map((event, i) => <li className="flex items-baseline gap-2 py-2" key={i}>
        <span className="w-9 shrink-0 font-bold tabular-nums text-primary">{event.minute}′</span>
        <span className="min-w-0 break-words">{event.label}</span>
      </li>)}
    </ol>}
  </section>;
}
