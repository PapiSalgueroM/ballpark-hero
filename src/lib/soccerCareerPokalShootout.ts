import { keyedRng } from './keyedRng';
import { shootoutScore } from './soccerCareerCupMoments';
import { penaltyHint, resolveSpotKick, type PenaltyAim } from './soccerPenaltyDuel';
import type { PokalAppearance } from './soccerCareerPokalPlayer';

export interface PokalKick {
  aim: PenaltyAim;
  other: PenaltyAim;
  mine: number;
  keeper: boolean;
  scored: boolean;
}

type Shootout = { first: 0 | 1; kicks: string };

export function isPokalAim(aim: unknown): aim is PenaltyAim {
  return aim === 'left' || aim === 'centre' || aim === 'right';
}

// The saved order is relative to the player's club. Take the first kick
// for the club, or face the opposition's first as keeper. Never reveal a
// later kick, including the one the player is about to control.
export function pokalPenalty(fixture: string, position: string, player: PokalAppearance, original?: Shootout) {
  if (!original || !player.onAt || player.offAt !== 121) return null;
  const { first, kicks } = original;
  const keeper = position === 'GK';
  const mine = Number(first !== Number(keeper));
  const prefix = kicks.slice(0, mine);
  const before = shootoutScore(first, prefix);
  if (!before || !shootoutScore(first, kicks)?.finished) return null;
  const key = fixture + '|shootout-1';
  const hint = penaltyHint(key);
  const preview = { keeper, hint, before: before.score, first, kicks: prefix };

  function take(aim: PenaltyAim) {
    const { other, scored } = resolveSpotKick(keeper, hint, aim, keyedRng(key + '|spot'));
    const kick: PokalKick = { keeper, aim, other, scored, mine };
    // Use the original attempts until the new decider. A changed kick
    // may require more pairs than the initial simulation had to play.
    const extra = keyedRng(key + '|continuation');
    let log = prefix + Number(scored);
    while (log.length <= 60) {
      const tally = shootoutScore(first, log);
      if (!tally) return null;
      if (tally.finished) return { kick, shootout: { first, kicks: log }, score: tally.score };
      if (log.length === 60) break;
      // Match the simulation's cap at 30 completed pairs.
      log += log.length === 59 ? Number(log[58] === '0') : kicks[log.length] ?? Number(extra() < .76);
    }
    return null;
  }
  return { preview, take };
}

export function pokalKickText(kick: PokalKick) {
  const { keeper, aim, other, scored } = kick;
  const you = keeper ? aim === 'centre' ? 'You stayed in the centre' : 'You dived ' + aim : 'You aimed ' + aim;
  const them = keeper ? 'They aimed ' + other : other === 'centre' ? 'Keeper stayed in the centre' : 'Keeper went ' + other;
  const outcome = scored ? keeper ? 'They scored' : 'Converted'
    : aim !== other ? keeper ? 'They missed' : 'Missed' : keeper ? 'You saved it' : 'Saved';
  return [outcome, you, them].join(' · ');
}
