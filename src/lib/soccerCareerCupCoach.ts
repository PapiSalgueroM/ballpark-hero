import type { CupShot } from './soccerCareerCupMoments';
import type { LivePlay, matchMark } from './soccerCareerLiveMatch';
import type { PokalAppearance } from './soccerCareerPokalPlayer';
import type { CoppaSheet } from './soccerCareerCoppaMatch';

type Pair = [number, number];
type Mark = NonNullable<ReturnType<typeof matchMark>>;
type Moment = { at: number; minute: number } & (
  | { play: LivePlay }
  | { side: 0 | 1; kind: CupShot[2]; choice?: string; credit?: string }
);
export type CupCoachNote = {
  leg?: number; score: Pair; shots: Pair; onTarget: Pair; extra: boolean; interruptedAt?: number;
  player?: { role: string; position?: string; minutes: number; onAt: number; offAt: number;
    goals: number; assists: number; grade?: number; clean?: boolean };
  focus?: { at: number; minute: number; title: string; tip: string };
};
export type CupReview = { notes: CupCoachNote[]; offset: number; leg?: number };

function performance(mark?: Mark | null, position?: string, sheet?: CoppaSheet, player?: PokalAppearance): CupCoachNote['player'] {
  if (player) {
    const role = { starter: 'Starter', sub: 'Substitute', injured: 'Injured', suspended: 'Suspended', rested: 'Rested' }[player.role];
    return { role, position, minutes: player.offAt - player.onAt, onAt: player.onAt, offAt: player.offAt,
      goals: player.goals.length, assists: player.assists.length, clean: player.clean };
  }
  if (!sheet && !mark) return;
  const onAt = sheet?.appearance?.onAt ?? (mark ? 1 : 0);
  const minutes = mark?.minutes ?? 0;
  return { role: sheet?.role ?? 'Starter', position, minutes, onAt, offAt: onAt + minutes,
    goals: mark?.scored ?? 0, assists: mark?.assists ?? 0, grade: mark?.value, clean: mark?.clean };
}

// Keep the actual replay index. A shot and the decision behind it can share a minute.
export function cupCoach(review: CupReview, totals: Pick<CupCoachNote, 'score' | 'shots' | 'onTarget' | 'extra' | 'interruptedAt'>,
  mark?: Mark | null, position?: string, sheet?: CoppaSheet, german?: PokalAppearance) {
  const player = performance(mark, position, sheet, german);
  const note: CupCoachNote = { ...totals, leg: review.leg, player };
  review.notes.push(note);
  let priority = 0;
  return (moment: Moment) => {
    const { minute } = moment;
    const active = player && minute >= player.onAt && minute < player.offAt;
    const suggest = (weight: number, title: string, tip: string) => {
      if (weight <= priority) return;
      priority = weight;
      note.focus = { at: review.offset + moment.at, minute, title, tip };
    };
    if ('play' in moment) {
      const { review: tip, points, label } = moment.play;
      if (active && tip?.trim()) suggest(points < 0 ? 7 : 6, label, tip);
      return;
    }
    const { side, kind, choice, credit } = moment;
    if (active && choice) {
      const result = { goal: 'Goal', save: 'Shot saved', wide: 'Shot wide', block: 'Shot blocked' }[kind];
      const attacking = kind === 'goal' ? 'That move paid off. Look for the same opening next time.'
        : 'Check where the keeper is before you pick the pass or the shot.';
      const defending = kind === 'goal' ? 'They got through. Watch the gap between the ball and the near post.'
        : 'We stopped that shot. Watch when you made your move.';
      suggest(6, choice + ' · ' + result, side ? defending : attacking);
    } else if (!side && kind === 'goal' && active && (credit === 'player' || credit === 'assist')) {
      suggest(5, credit === 'player' ? 'Your goal' : 'Your assist', credit === 'player'
        ? 'Watch the finish again. Where could you get a shot away next time?'
        : 'The pass set up a goal. Look for that run again.');
    } else if (side && kind === 'goal') {
      suggest(4, 'Goal conceded', 'Check how early we could close down the shot. Can we force them wide?');
    } else if (!side && kind === 'goal') {
      suggest(3, 'Our breakthrough', 'Watch the finish. Look for a way to create that chance again.');
    } else if (!side) {
      const tip = kind === 'block' ? 'Draw the defender out and look for a clear shooting lane.'
        : kind === 'wide' ? 'Make the keeper work. Pick the corner before you hit it.'
          : 'Their keeper got to it. Follow the shot in for a rebound.';
      suggest(2, kind === 'block' ? 'Shot blocked' : kind === 'wide' ? 'Shot wide' : 'Shot saved', tip);
    } else {
      suggest(1, 'Defending a chance', 'We kept this one out. Stay close enough to cut off the next pass.');
    }
  };
}
