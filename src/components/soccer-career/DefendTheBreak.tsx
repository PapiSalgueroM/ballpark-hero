import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { PlayedLeagueDefenseChoice, PlayedLeagueDefenseMoment, PlayedLeagueDefenseReceipt } from '@/lib/soccerCareerPlayedLeague';

type Move = Exclude<PlayedLeagueDefenseChoice, 'fast'>;
type Point = [x: number, y: number];
type Situation = PlayedLeagueDefenseMoment['situation'];

const moves: Record<Move, { label: string; commitment: string; report: string }> = {
  'narrow-angle': { label: 'Narrow the angle', commitment: 'Step off your line to give the carrier less goal to aim at.', report: 'You stepped off your line to narrow the angle.' },
  'guard-cutback': { label: 'Guard the cutback', commitment: 'Stay set across goal for a pass back to the runner.', report: 'You stayed set for the cutback.' },
  'press-carrier': { label: 'Press the carrier', commitment: 'Leave your covering position to challenge the ball.', report: 'You stepped out to press the carrier.' },
  'cover-runner': { label: 'Cover the runner', commitment: 'Track the runner and try to cut out the pass.', report: 'You tracked the runner across goal.' },
};

const shapes: Record<Situation, { read: string; review: string; carrier: Point; runner: Point; teammate: Point; ball: Point }> = {
  'loose-touch': {
    read: 'The carrier has pushed the ball ahead. Your teammate is tight to the runner across goal.',
    review: 'The carrier took a heavy touch with the runner marked.',
    carrier: [26, 24], runner: [40, 72], teammate: [63, 70], ball: [46, 22],
  },
  'free-runner': {
    read: 'Your teammate closes on the carrier near the byline. The runner arriving for the cutback is unmarked.',
    review: 'The runner was free for the cutback.',
    carrier: [74, 18], runner: [44, 74], teammate: [48, 24], ball: [79, 16],
  },
  'recovering-cover': {
    read: 'Your teammate has recovered goal side of the runner. The carrier has room to shoot.',
    review: 'The carrier had a shooting lane while your teammate covered the runner.',
    carrier: [46, 23], runner: [32, 73], teammate: [59, 70], ball: [51, 22],
  },
  'open-channel': {
    read: 'Your teammate has stepped out to the ball. A runner is cutting into the space behind them.',
    review: 'The runner broke into the space behind your teammate.',
    carrier: [27, 22], runner: [58, 74], teammate: [53, 25], ball: [32, 21],
  },
};

function Marker({ point, label, side }: { point: Point; label: string; side: 'attack' | 'defense' | 'you' }) {
  const color = side === 'attack' ? 'rounded-full bg-amber-300' : side === 'you' ? 'rotate-45 bg-white' : 'rounded-sm bg-sky-300';
  return (
    <span className="absolute grid size-3 -translate-x-1/2 -translate-y-1/2 place-items-center" style={{ left: point[0] + '%', top: point[1] + '%' }}>
      <span className={`size-3 border border-black/60 ${color}`} />
      <span className="absolute top-3.5 whitespace-nowrap rounded bg-[#0b3228] px-1 text-[11px] font-bold leading-tight text-white">{label}</span>
    </span>
  );
}

export function DefendTheBreak({ moment, disabled, onResolve, children }: {
  moment: PlayedLeagueDefenseMoment;
  disabled: boolean;
  onResolve?: (id: string, choice: PlayedLeagueDefenseChoice) => void;
  children: ReactNode;
}) {
  const [choice, setChoice] = useState<Move | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const keeper = moment.role === 'keeper';
  const shape = shapes[moment.situation];
  const options: Move[] = keeper ? ['narrow-angle', 'guard-cutback'] : ['press-carrier', 'cover-runner'];
  const locked = disabled || !onResolve;
  return (
    <div data-played-league-defense={moment.id} data-played-league-defense-situation={moment.situation} data-game-entry-panel="" className="space-y-1 sm:space-y-2">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-black outline-none">Defend the break</h3>
      {children}
      <figure className="overflow-hidden rounded-xl border border-border bg-card sm:grid sm:grid-cols-[3fr_2fr]">
        <div aria-hidden="true" className="relative h-28 overflow-hidden bg-[#145441] bg-[repeating-linear-gradient(90deg,transparent_0%,transparent_16.5%,rgb(0_0_0/8%)_16.5%,rgb(0_0_0/8%)_33%)] sm:h-40">
          <div className="absolute inset-2 rounded-sm border border-white/50" />
          <div className="absolute inset-y-[12%] right-2 w-[32%] border-y border-l border-white/50" />
          <div className="absolute inset-y-[29%] right-2 w-[13%] border-y border-l border-white/50" />
          <div className="absolute inset-y-[38%] right-0 w-2 border-2 border-white" />
          <Marker point={shape.carrier} label="Carrier" side="attack" />
          <Marker point={shape.runner} label="Runner" side="attack" />
          <Marker point={shape.teammate} label="Teammate" side="defense" />
          <Marker point={[87, 45]} label={keeper ? 'You (GK)' : 'Keeper'} side={keeper ? 'you' : 'defense'} />
          {!keeper && <Marker point={[66, 46]} label="You" side="you" />}
          <span className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-black bg-white" style={{ left: shape.ball[0] + '%', top: shape.ball[1] + '%' }} />
        </div>
        <figcaption className="self-center px-3 py-1 text-sm sm:px-4 sm:py-2"><strong>{keeper ? 'In goal.' : 'In defense.'}</strong> {shape.read}</figcaption>
      </figure>
      <div role="group" aria-label="Choose your defensive move" className="grid grid-cols-2 gap-2">
        {options.map(move => <Button type="button" key={move} data-game-entry={move === options[0] ? '' : undefined} data-played-league-defense-choice={move} aria-pressed={move === choice}
          variant={move === choice ? 'default' : 'outline'} className="h-auto min-h-11 whitespace-normal px-2 py-2" disabled={locked}
          onClick={() => setChoice(move)}>{moves[move].label}</Button>)}
      </div>
      <p aria-live="polite" className="min-h-10 text-sm">{choice ? moves[choice].commitment : 'Take your time. The match waits for your call.'}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" className="min-h-11 px-2" data-played-league-defense-commit="" disabled={locked || !choice}
          onClick={() => { if (choice) onResolve?.(moment.id, choice); }}>Make the play</Button>
        <Button type="button" className="min-h-11 px-2" variant="outline" data-played-league-simulate="" disabled={locked}
          onClick={() => onResolve?.(moment.id, 'fast')}>Let it play</Button>
      </div>
      <p className="text-sm text-muted-foreground">Pick a move, then make the play. For example, a teammate tracking the runner can free you to close down the ball.</p>
    </div>
  );
}

export function DefenseReport({ receipt }: { receipt: PlayedLeagueDefenseReceipt }) {
  const action = receipt.choice === 'fast' ? 'You let the break play out.' : moves[receipt.choice].report;
  const result = receipt.outcome === 'stopped' ? 'Your side stopped the break.' : `${receipt.opponent} scored.`;
  return (
    <p className="text-sm" data-played-league-defense-receipt={receipt.id}>
      <strong>{receipt.minute}′</strong> {shapes[receipt.situation].review} {action} {result}
    </p>
  );
}
