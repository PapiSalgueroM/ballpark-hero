import { useLayoutEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { PlayedLeaguePreparationChoice, PlayedLeagueView } from '@/lib/soccerCareerPlayedLeague';
import { PLAYER_PREPARATION_ROUNDS } from '@/lib/soccerCareerMatchPreparation';
import type { PlayerPreparationChoice, PlayerPreparationResult } from '@/lib/soccerCareerMatchPreparation';

type Preparation = NonNullable<PlayedLeagueView['preparation']>;
type Receipt = NonNullable<Preparation['last']>;
type Moment = NonNullable<NonNullable<Preparation['current']>['moment']>;

const options: Record<PlayedLeaguePreparationChoice, string> = {
  retain: 'Keep possession',
  release: 'Release the pass',
  turn: 'Turn upfield',
  'track-runner': 'Track the runner',
  'close-carrier': 'Close down the carrier',
  'hold-shape': 'Hold your shape',
  'offer-support': 'Offer a passing option',
  'clear-danger': 'Clear the danger',
};

const situations: Record<Moment['situation'], { title: string; cue: string; positive: string; negative: string }> = {
  pressure: {
    title: 'Under pressure in midfield', cue: 'A marker is at your back and the lane ahead is covered. A teammate is showing for a short pass.',
    positive: 'You kept the ball moving under pressure.', negative: 'Turning took you into the covered lane.',
  },
  'open-lane': {
    title: 'Space to carry the ball', cue: 'Your first touch has taken you clear of the nearest marker. The forward passes are covered, but you have a clear lane to carry the ball.',
    positive: 'You carried the ball through the opening.', negative: 'The opening to carry the ball went unused.',
  },
  overlap: {
    title: 'A runner on the overlap', cue: 'Your teammate is near the carrier, who dribbles inside. A runner is going past you on the outside.',
    positive: 'You stayed with the overlapping runner.', negative: 'The runner got free on the outside.',
  },
  'isolated-carrier': {
    title: 'The carrier is isolated', cue: 'Your teammate has the runner covered. The carrier is alone near your touchline.',
    positive: 'You closed down the carrier before they could settle.', negative: 'The carrier had time to play the next ball.',
  },
  'cover-space': {
    title: 'Cover the space', cue: 'A teammate has stepped forward to support the attack. The space behind them is yours to cover.',
    positive: 'You kept the space behind your teammate covered.', negative: 'The space behind your teammate was left open.',
  },
  'support-lane': {
    title: 'Show for a pass', cue: 'A teammate has drawn a marker. There is space to move sideways and give them a short pass.',
    positive: 'You gave your teammate a way out.', negative: 'Your teammate was left without a short pass.',
  },
  'keeper-outlet': {
    title: 'Find the short outlet', cue: 'You have the ball at your feet. Your nearest defender is unmarked and showing in a clear passing lane.',
    positive: 'You found the free defender with a short pass.', negative: 'You passed up a clear short outlet.',
  },
  'keeper-press': {
    title: 'A forward is closing you down', cue: 'A forward is sprinting at you and both short passing lanes are marked. There is room to clear upfield.',
    positive: 'Your clearance took the ball away from pressure.', negative: 'Your short pass played into the press.',
  },
};

const reasons: Record<PlayerPreparationResult['reason'], string> = {
  unavailable: 'You were unavailable for this match.',
  'outside-chapter': 'This fixture is outside the preparation chapter.',
  'invalid-input': 'No selection reason was recorded.',
  'role-training': 'Your role training helped your selection.',
  recovery: 'Your recovery helped your selection.',
  'coach-trust': 'Your recent play affected the coach’s selection.',
  'heavy-load': 'Your recent minutes weighed on the coach’s selection.',
  'usual-role': 'The coach leaned on your usual squad role.',
  competition: 'The coach picked other players for this match.',
};

function lineupText(selection: PlayerPreparationResult): string {
  if (selection.status === 'starter') return 'Starting XI';
  if (selection.status === 'out') return 'Out of the squad';
  return selection.appearance ? `On the bench, coming on at ${selection.appearance.onAt}′` : 'Unused substitute';
}

function trustText(trust: number): string {
  return trust > 0 ? `+${trust}` : `${trust}`;
}

function playAssessment(moment: Moment, outcome: 'positive' | 'negative'): string {
  return situations[moment.situation][outcome];
}

export function PreparationReceipt({ receipt, roundLimit = PLAYER_PREPARATION_ROUNDS }: { receipt: Receipt; roundLimit?: number }) {
  return (
    <div data-played-league-preparation-receipt={receipt.round} className="space-y-1 rounded-lg border border-border p-3 text-sm">
      <h3 className="font-bold">Preparation report · Matchday {receipt.round}</h3>
      <p data-played-league-preparation-minutes={receipt.minutes}>
        {receipt.choice === 'skip' ? 'Usual preparation' : receipt.choice === 'train' ? 'Role training' : 'Recovery'} · {receipt.minutes} minutes played
      </p>
      <p className="text-muted-foreground">{lineupText(receipt.selection)}. {reasons[receipt.selection.reason]}</p>
      {receipt.moment && receipt.decision && <p data-played-league-preparation-outcome={receipt.decision.outcome}>
        {receipt.moment.minute}′ · {options[receipt.decision.choice]} · {playAssessment(receipt.moment, receipt.decision.outcome)}
      </p>}
      <p className="text-muted-foreground" data-played-league-preparation-trust={receipt.trustAfter}>
        Coach trust {trustText(receipt.trustBefore)} to {trustText(receipt.trustAfter)}.
        {receipt.round < roundLimit ? ' This carries into your next selection.' : ' The preparation chapter is complete.'}
      </p>
    </div>
  );
}

export function PreparationChapter({ preparation, disabled, onPrepare, onDecision }: {
  preparation: Preparation;
  disabled: boolean;
  onPrepare?: (choice: PlayerPreparationChoice) => void;
  onDecision?: (id: string, choice: PlayedLeaguePreparationChoice) => void;
}) {
  const { current, phase, previousMinutes, trust, round, available, canSkip } = preparation;
  const moment = current?.moment;
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPhase = useRef<Preparation['phase'] | null>(null);
  useLayoutEffect(() => {
    if (phase === 'moment' || (previousPhase.current !== null && previousPhase.current !== phase)) {
      heading.current?.focus({ preventScroll: true });
    }
    previousPhase.current = phase;
  }, [phase]);

  return (
    <div data-played-league-preparation={phase} className="space-y-2 text-sm">
      {phase === 'choose' ? <>
        <h4 ref={heading} tabIndex={-1} className="font-bold outline-none">Prepare for the match</h4>
        <p className="text-muted-foreground">
          {round > 1 && `${previousMinutes} minutes last match · `}Coach trust {trustText(trust)}
        </p>
        <p className="text-muted-foreground">{available ? 'Work on your role while fresh, or recover before the coach picks the squad.'
          : canSkip ? 'You’re unavailable for this match. You can recover or play the matchday.' : 'You’re unavailable for this match. Recover to continue.'}</p>
        <div className={`grid gap-2 ${available ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {available && <Button type="button" variant="outline" className="min-h-11 whitespace-normal px-2" data-played-league-prepare="train"
            disabled={disabled || !onPrepare} onClick={() => onPrepare?.('train')}>Train your role</Button>}
          <Button type="button" variant="outline" className="min-h-11 whitespace-normal px-2" data-played-league-prepare="recover"
            disabled={disabled || !onPrepare} onClick={() => onPrepare?.('recover')}>Recover</Button>
        </div>
      </> : current && <>
        <h4 ref={heading} tabIndex={-1} className="font-bold outline-none">Coach’s selection</h4>
        <div data-played-league-selection={current.selection.status}>
          <p className="font-semibold">{lineupText(current.selection)}</p>
          <p className="text-muted-foreground">{reasons[current.selection.reason]}</p>
        </div>
        {phase === 'moment' && moment && <div data-played-league-preparation-decision={moment.id} className="space-y-2 rounded-lg bg-muted/50 p-3">
          <p className="text-xs font-semibold text-muted-foreground tabular-nums">{moment.minute}′</p>
          <h5 className="font-bold">{situations[moment.situation].title}</h5>
          <p>{situations[moment.situation].cue}</p>
          <div role="group" aria-label="Choose your move" className="grid gap-2 sm:grid-cols-2">
            {moment.choices.map(choice => <Button key={choice} type="button" variant="outline"
              className="h-auto min-h-11 whitespace-normal px-2 py-2" data-played-league-preparation-choice={choice}
              disabled={disabled || !onDecision} onClick={() => onDecision?.(moment.id, choice)}>{options[choice]}</Button>)}
          </div>
        </div>}
        {phase === 'ready' && moment && current.decision && <p className="text-muted-foreground" aria-live="polite">
          {moment.minute}′ · {playAssessment(moment, current.decision.outcome)}
        </p>}
      </>}
    </div>
  );
}
