import { useState } from 'react';
import { ListFilter, Maximize2, Minimize2 } from 'lucide-react';
import { safeLocalStorage } from '@/lib/safeStorage';
import { cn } from '@/lib/utils';
import type { PitchBeat } from '@/components/pitch-motion/scene';
import type { MotionFrame, MotionPlayer } from '@/components/pitch-motion/motion';
import type { PitchSide } from '@/components/pitch-motion/contract';

export const LIVE_VIEW_KEY = 'dukb-club-manager-live-view';

/** A preference on this device, independent of a manager's save and match clock. */
export function useCompactMatch() {
  const [compact, setCompact] = useState(() => safeLocalStorage.getItem(LIVE_VIEW_KEY) === 'compact');
  const toggleView = () => {
    safeLocalStorage.setItem(LIVE_VIEW_KEY, compact ? 'full' : 'compact');
    setCompact(!compact);
  };
  return { compact, toggleView };
}

export function MatchViewButton({ compact, toggleView }: ReturnType<typeof useCompactMatch>) {
  const Icon = compact ? Maximize2 : Minimize2;
  const label = compact ? 'Full view' : 'Compact';
  return (
    <button
      type="button" onClick={toggleView} aria-label={compact ? 'Switch to full view' : 'Switch to compact view'}
      className="flex h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card text-[9px] font-bold leading-none text-foreground hover:border-primary/60 min-[1150px]:flex-row min-[1150px]:px-2 min-[1150px]:text-xs"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </button>
  );
}

/** Describe the ball in the current frame. Shot outcomes stay hidden in flight,
 * including goals that still have to go through a review. */
export function livePhase(beat: PitchBeat, motion: MotionFrame<MotionPlayer>, striking?: PitchSide | 'none') {
  const attacking = striking === 'me' || striking === 'opp' ? striking : beat.side;
  if (motion.action !== 'pass') {
    if (motion.phase === 'caught') return { side: attacking === 'me' ? 'opp' : 'me', label: 'Keeper saves' };
    if (motion.phase === 'wide') return { side: attacking, label: 'Shot wide' };
    return { side: attacking, label: motion.phase === 'plant' ? 'Shaping to shoot' : 'Shot' };
  }
  if (motion.cue) return { side: beat.side, label: 'Free kick' };
  const progress = beat.side === 'me' ? 100 - beat.anchor.y : beat.anchor.y;
  const label = beat.state === 'kickoff' ? 'Kickoff'
    : beat.state === 'corner' ? 'Corner'
    : beat.state === 'throwin' ? 'Throw-in'
    : beat.state === 'goalkick' ? 'Goal kick'
    : beat.state === 'freekick' ? 'Free kick'
    : beat.state === 'keeper' ? 'Keeper in possession'
    : beat.reset === 'switch' ? 'Switch of play'
    : beat.reset === 'press' || beat.pressed ? 'Under pressure'
    : progress >= 67 ? 'Final third'
    : progress >= 33 ? 'Through midfield' : 'Building from the back';
  return { side: beat.side, label };
}

export function MatchFocus({ phase, club, opponent, count, open, toggle }: {
  phase: ReturnType<typeof livePhase> | null;
  club: string;
  opponent: string;
  count: number;
  open: boolean;
  toggle: () => void;
}) {
  return (
    <div className="cm-eventline flex !h-11 items-center justify-between gap-3 text-xs">
      <div className="flex min-w-0 flex-col gap-0.5 leading-tight" data-cm-live-phase={phase?.side}>
        {phase && <>
          <span className={cn('truncate font-bold', phase.side === 'me' ? 'text-primary' : 'text-foreground')}>
            {phase.side === 'me' ? club : opponent}
          </span>
          <span className="truncate text-muted-foreground">{phase.label}</span>
        </>}
      </div>
      <button
        type="button" className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 font-bold hover:bg-secondary"
        aria-expanded={open} aria-controls="cm-live-side" onClick={toggle}
      >
        <ListFilter className="h-4 w-4" aria-hidden="true" /> Key moments
        <span className="rounded-full bg-secondary px-2 py-0.5 tabular-nums">{count}</span>
      </button>
    </div>
  );
}
