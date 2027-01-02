import { keyedRng } from './keyedRng';
import type { PokalKick, pokalPenalty } from './soccerCareerPokalShootout';
import type { PenaltyAim } from './soccerPenaltyDuel';
import type { CupMoments } from './soccerCareerCupMoments';
import type { PlayedLeague } from './soccerCareerPlayedLeague';
import type { PokalOpening } from './soccerCareerPokalCalendar';
import type { PokalAppearance } from './soccerCareerPokalPlayer';

type Moments = CupMoments['ties'][number];
type Shot = Moments['shots'][number];
type Pick = 'shoot' | 'pass' | 'rush' | 'hold' | 'press' | 'cover';
export const POKAL_ROUNDS = ['First round', 'Second round', 'Round of 16', 'Quarter-final', 'Semi-final', 'Final'];

interface ExtraTimeChoice {
  minute: number;
  pick: Pick;
  wasGoal: boolean;
}

export interface PokalCall {
  openingDate?: string;
  /** Bind this decision to the scheduled league checkpoint, including round zero. */
  afterLeague?: number;
  fixture: string;
  minute: number;
  pick: Pick | 'sim';
  wasGoal: boolean;
  /** Played with extra time enabled. Older ties only offered regulation or penalties. */
  playThrough?: 1;
  extra?: ExtraTimeChoice;
  kick?: PokalKick;
}
export interface PokalProgress {
  opening?: PokalOpening;
  v: 1 | 2 | 3;
  step: 'ready' | 'chance' | 'extra' | 'kick' | 'result';
  calls: PokalCall[];
}
export type PokalAction = { kind: 'pokal'; fixture: string; step: Pick | PenaltyAim | 'play' | 'sim' | 'confirm'; extraMinute?: number };

interface Situation {
  minute: number;
  cue: string;
  options: [Pick, Pick];
}

export const pokalOptions: Record<Pick, string> = {
  shoot: 'Take the shot', pass: 'Square it', rush: 'Close the angle',
  hold: 'Stay on your line', press: 'Step up', cover: 'Track the runner',
};

export interface PokalView {
  window?: string;
  leagueToPlay?: true;
  opening?: PokalOpening;
  step: PokalProgress['step'];
  fixture: string;
  club: string;
  opponent: string;
  round: string;
  venue: 'Home' | 'Away' | 'Berlin';
  role: PokalAppearance['role'];
  position: string;
  minute: number;
  score: [number, number];
  events: { minute: number; label: string }[];
  chance?: Situation;
  previousChoice?: string;
  kick?: NonNullable<ReturnType<typeof pokalPenalty>>['preview'];
  result?: {
    appearance: PokalAppearance;
    penalties?: [number, number];
    shootout?: { first: 0 | 1; kicks: string; player?: PokalKick };
    won: boolean;
    nextOpponent?: string;
    nextCup?: true;
    choice?: string;
    extraChoice?: string;
  };
}

export function pokalFixture(league: PlayedLeague, game: Moments) {
  return [league.edition, game.stage, game.opponent].join('|');
}

export function pokalChance(league: PlayedLeague, game: Moments, tie: PokalAppearance, extra = false) {
  if (!tie.onAt || (extra && !game.extra)) return null;
  const position = league.player.position;
  const keeper = position === 'GK';
  const defending = keeper || ['CB', 'LB', 'RB'].includes(position);
  // Target the closing stretch in regulation and the change of ends in extra time.
  // Selection never depends on whether the original attempt went in.
  const target = Math.min(tie.offAt - 1, extra ? 106 : 75);
  const shot = game.shots.filter(([m, side]) => m >= tie.onAt && m < tie.offAt && (m > 90) === extra && side === Number(defending))
    .sort(([m], [n]) => Math.abs(m - target) - Math.abs(n - target))[0];
  if (!shot) return null;
  const [minute, side, original] = shot;
  const fixture = pokalFixture(league, game);
  const draw = keyedRng(fixture + '|' + minute + '|pokal-chance-1');
  const first = draw() < .5;
  const options: [Pick, Pick] = keeper ? ['rush', 'hold'] : defending ? ['press', 'cover'] : ['shoot', 'pass'];
  const cue = keeper ? first ? 'The striker takes a heavy touch. You can get there first.' : 'The striker looks up for a chip. A defender is closing in.'
    : defending ? first ? 'Their forward has a loose touch. Your teammate has the runner.' : 'A winger darts behind you. The striker looks ready to pass.'
      : first ? 'You have a clear sight of the far corner. Your teammate has a marker.' : 'The keeper charges out. Your teammate is free at the far post.';
  const situation: Situation = { minute, options, cue };
  // A goal and a miss represent samples below and above the ordinary
  // conversion rate. Use the same difficulty for either decision.
  const wasGoal = original === 'goal';
  const roll = wasGoal ? draw() * .2 : .2 + draw() * .8;
  const ability = Math.min(.06, Math.max(0, (league.player.goalShare + league.player.assistShare) * .12));
  const attempt = (pick: Pick): Shot => {
    const readsPlay = pick === options[first ? 0 : 1];
    const conversion = defending ? (readsPlay ? .1 : .31)
      : (readsPlay ? .3 : .09) + (pick === 'shoot' ? ability : league.player.assistShare * .1);
    return [minute, side, roll < conversion ? 'goal' : pick === 'cover' || pick === 'press' ? 'block' : 'save'];
  };
  return { situation, attempt, wasGoal };
}

export function cupClock(game: Moments, tie: PokalAppearance, club: string, until: number, beforeShot: boolean) {
  const events: PokalView['events'] = [];
  const score: [number, number] = [0, 0];
  if (tie.role === 'sub' && tie.onAt <= until) events.push({ minute: tie.onAt, label: 'You come on' });
  if (tie.role === 'starter' && tie.offAt <= until) events.push({ minute: tie.offAt, label: 'You come off' });
  for (const [minute, side, kind] of game.shots) {
    if (minute > until || (beforeShot && minute === until) || kind !== 'goal') continue;
    score[side]++;
    const credit = tie.goals.includes(minute) ? 'You scored' : tie.assists.includes(minute) ? 'Your assist' : 'Goal';
    events.push({ minute, label: credit + ' · ' + (side ? game.opponent : club) });
  }
  return { score, events: events.sort((a, b) => a.minute - b.minute) };
}

export function pokalDecisionText(pick: Pick, result: Shot[2]) {
  const attacking = pick === 'shoot' || pick === 'pass';
  const outcome = result === 'goal' ? attacking ? 'Goal' : 'They score' : result === 'block' ? 'Shot blocked' : 'Saved';
  return pokalOptions[pick] + ' · ' + outcome;
}
