import { keyedRng } from './keyedRng';
import { LAW } from './leagueScoreLaw';
import type {
  PlayedLeagueAppearance, PlayedLeagueDefenseChoice, PlayedLeagueDefenseMoment, PlayedLeagueGoalChoice,
  PlayedLeagueGoalEvent, PlayedLeagueMoment, PlayedLeagueRoundRecord,
} from './soccerCareerPlayedLeague';

export type LiveCall = 'commit' | 'support' | PlayedLeagueGoalChoice | PlayedLeagueDefenseChoice;
export type LiveMatchAction = { kind: 'kickoff'; fixture: string }
  | { kind: 'match-call'; id: string; choice: LiveCall }
  | { kind: 'whistle'; fixture: string };
export interface LiveSession { fixture: string; calls: LiveCall[] }
type Role = 'keeper' | 'back' | 'midfield' | 'forward';
export interface LivePlay { minute: number; label: string; points: number; review?: string }
type Duel = {
  kind: 'duel'; id: string; minute: number; role: Role; read: string; commit: string; support: string;
};
export type LiveStop = Duel | ({ kind: 'shot' } & PlayedLeagueMoment)
  | ({ kind: 'break' } & PlayedLeagueDefenseMoment);

export interface LiveTimeline {
  position: string;
  stop?: LiveStop | null;
  home: boolean;
  appearance: PlayedLeagueAppearance | null;
  goals: PlayedLeagueGoalEvent[];
  plays: LivePlay[];
}
export interface LiveMatch extends LiveTimeline {
  fixture: string;
  round: number;
  opponent: string;
  startMinute: number;
  stop: LiveStop | null;
}

const reads = {
  keeper: [{
    commit: 'Claim the cross', support: 'Stay on your line',
    reads: ['A looping cross hangs over the six-yard box. Your centre-back is beaten.', 'The cross dips through a crowd. A teammate covers the near post.'],
    win: ['You claim the cross.', 'You push the header wide.'], loss: ['You miss the cross.', 'A loose rebound falls to the striker.'],
  }, {
    commit: 'Sweep up', support: 'Set for the shot',
    reads: ['The through ball skids into your area. Their forward is still three strides away.', 'The forward gets there first and shapes to chip you.'],
    win: ['You clear before the striker arrives.', 'You tip the shot over.'], loss: ['The forward touches it past you.', 'You react late to the shot.'],
  }, {
    commit: 'Dive low', support: 'Stay upright',
    reads: ['The shot is already on its way, skimming the turf through a gap in the wall.', 'The taker feints a low strike and opens the face of their boot.'],
    win: ['You turn the ball around the post.', 'You reach up and palm the ball away.'], loss: ['The ball skips beyond your glove.', 'You are slow to get down.'],
  }],
  back: [{
    commit: 'Step in', support: 'Track the run',
    reads: ['The striker takes a heavy touch. The nearest runner is offside.', 'A winger sprints behind you as the striker shields the ball.'],
    win: ['You win the challenge.', 'You cut out the through ball.'], loss: ['The striker slips past you.', 'The striker finds space to shoot.'],
  }, {
    commit: 'Block the shot', support: 'Cut out the cross',
    reads: ['The winger cuts inside onto their strong foot. Your partner has the striker marked.', 'The winger gets to the byline. The striker pulls away at the back post.'],
    win: ['You block the shot.', 'You head the cross away.'], loss: ['The winger sells you a dummy.', 'The ball goes over your head.'],
  }, {
    commit: 'Attack the header', support: 'Drop for the flick',
    reads: ['The long ball hangs up. You have a clear run to it and cover behind.', 'The target forward has the jump on you. A second striker runs beyond.'],
    win: ['You head the ball clear.', 'You collect the knockdown.'], loss: ['You lose the aerial challenge.', 'The striker brings it down unopposed.'],
  }],
  midfield: [{
    commit: 'Drive into the box', support: 'Slip a pass through',
    reads: ['Both defenders follow the runner. The middle opens up.', 'A teammate breaks beyond a defender stepping out at you.'],
    win: ['You force a save.', 'Your through ball creates a chance.'], loss: ['You lose the ball on the turn.', 'The pass is intercepted.'],
  }, {
    commit: 'Hit it from range', support: 'Release the overlap',
    reads: ['The cutback rolls to the edge of the box. A defender follows your full-back out wide.', 'Two defenders rush to block your shot. Your full-back is flying down the wing.'],
    win: ['Your strike wins a corner.', 'Your full-back shoots from the angle.'], loss: ['Your effort hits a defender.', 'You overhit the pass.'],
  }, {
    commit: 'Turn and shoot', support: 'Lay it off',
    reads: ['You receive with your back to goal. The centre-back backs off to cover a late run.', 'Your marker is tight to you. A teammate arrives facing goal.'],
    win: ['The keeper parries your shot.', 'You tee up a first-time strike.'], loss: ['The defender gets a foot in.', 'Your layoff is cut out.'],
  }],
  forward: [{
    commit: 'Shoot first time', support: 'Square it',
    reads: ['Your marker loses a step. The far post is open.', 'The keeper charges out. Your teammate is free across goal.'],
    win: ['Your shot forces a save.', 'Your pass sets up a shot.'], loss: ['You snatch at the shot.', 'A defender reads the pass.'],
  }, {
    commit: 'Head for goal', support: 'Nod it back',
    reads: ['You rise above your marker at the near post. The keeper is stranded in the middle.', 'The keeper has your angle covered. A teammate waits alone by the penalty spot.'],
    win: ['The keeper claws your header away.', 'Your knockdown sets up a volley.'], loss: ['You glance the header wide.', 'The defence clears your knockdown.'],
  }, {
    commit: 'Round the keeper', support: 'Backheel to the runner',
    reads: ['The keeper dives early at your feet. A defender cuts off the pass behind you.', 'The keeper stays tall and forces you wide. You hear a shout behind you.'],
    win: ['A defender clears your shot off the line.', 'The runner meets your flick in stride.'], loss: ['The keeper takes it off your toes.', 'The ball rolls behind the runner.'],
  }],
} as const;

function roleOf(position: string): Role {
  if (position === 'GK') return 'keeper';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(position)) return 'back';
  return ['CM', 'CDM', 'CAM', 'AM', 'LM', 'RM'].includes(position) ? 'midfield' : 'forward';
}

/** One chance per half on the pitch. Skip leaves the normal simulation untouched.
 * Each half has its own random stream, so a decision cannot reroll the next one. */
export function playLiveDuels(base: PlayedLeagueRoundRecord, own: { home: boolean; index: number },
  position: string, fixture: string, calls: LiveCall[]) {
  if (!Array.isArray(calls) || calls.length > 2) return null;
  const role = roleOf(position);
  const defending = role === 'keeper' || role === 'back';
  const situations = reads[role];
  // Vary the two situations independently of the match and outcome streams.
  const first = Math.floor(keyedRng(fixture + '|situation')() * situations.length);
  const row: PlayedLeagueRoundRecord = { ...base, scores: base.scores.map(([a, b]) => [a, b]), goals: [...base.goals] };
  const score = row.scores[own.index];
  const us = own.home ? 0 : 1, them = 1 - us;
  const plays: LivePlay[] = [];
  let stop: Duel | null = null;
  for (const half of [0, 1]) {
    if (!row.appearance) break;
    const from = Math.max(row.appearance.onAt, 1 + half * 45);
    const to = Math.min(row.appearance.offAt, 46 + half * 45);
    if (from >= to) continue;
    const id = fixture + '-duel-' + half;
    const options = situations[(first + half) % situations.length];
    const random = keyedRng(id);
    // Some crosses and through balls are real scoring moves. A good read
    // can take that goal off the opponent's line before it is shown.
    const danger = defending && random() < 0.38 ? base.goals.find(g => g.minute >= from && g.minute < to
      && (g.side === 'home') !== own.home) : undefined;
    const minute = danger?.minute ?? from + Math.floor((0.26 + random() * 0.58) * (to - from));
    const read = random() < 0.5 ? 0 : 1;
    if (plays.length === calls.length) {
      stop = { id, kind: 'duel', minute, role, read: options.reads[read], commit: options.commit, support: options.support };
      break;
    }
    const choice = calls[plays.length];
    if (choice === 'fast') {
      plays.push({ minute, label: 'You let play continue.', points: 0 });
      continue;
    }
    if (choice !== 'commit' && choice !== 'support') return null;
    const index = choice === 'commit' ? 0 : 1;
    // Tired legs slightly reduce execution after an hour on the pitch.
    const tired = minute - row.appearance.onAt >= 60 && role !== 'keeper';
    const won = random() < (read === index ? 0.79 : 0.35) - (tired ? 0.05 : 0);
    const finish = random();
    const action = index === 0 ? options.commit : options.support;
    let label: string = (won ? options.win : options.loss)[index];
    let points = won ? 2 : -2;
    if (won && danger) {
      row.goals.splice(row.goals.indexOf(danger), 1);
      score[them]--;
      points = 6;
    } else if (won && !defending && finish < (role === 'forward' ? 0.13 : 0.10) && score[us] < LAW.cap) {
      score[us]++;
      row.goals.push({ minute, side: own.home ? 'home' : 'away', credit: index === 0 ? 'player' : 'assist' });
      label = index === 0 ? 'You beat the keeper.' : 'Your teammate finishes.';
      points = 0; // The goal or assist earns its own credit.
    } else if (!won && !danger && finish < (defending ? 0.08 : 0.045) && score[them] < LAW.cap) {
      score[them]++;
      row.goals.push({ minute, side: own.home ? 'away' : 'home' });
      label = 'The opposition score from your mistake.';
      points = -4;
    }
    const verdict = read === index ? 'Good read.' : 'Better option · ' + (read === 0 ? options.commit : options.support) + '.';
    plays.push({ minute, label: action + ' · ' + label, points, review: options.reads[read] + ' ' + verdict });
  }
  if (calls.length !== plays.length) return null;
  row.goals.sort((a, b) => a.minute - b.minute);
  return { row, plays, stop };
}

/** Match marks use only on-pitch events visible by this minute. Points are tenths.
 * Season ratings remain the career engine's aggregate across all competitions. */
export function matchMark(timeline: LiveTimeline, minute: number) {
  const { position, appearance: app, goals, plays, home } = timeline;
  if (!app || minute < app.onAt) return null;
  const end = Math.min(minute, app.offAt - 1);
  const minutes = end - app.onAt + 1;
  const defender = ['GK', 'CB', 'LB', 'RB'].includes(position);
  let scored = 0, assists = 0, conceded = 0;
  for (const goal of goals) {
    if (goal.minute < app.onAt || goal.minute > end) continue;
    if ((goal.side === 'home') !== home) conceded++;
    else if (goal.credit === 'player') scored++;
    else if (goal.credit === 'assist') assists++;
  }
  const awaitingCall = timeline.stop?.minute === end;
  const clean = defender && minutes >= 60 && conceded === 0 && end === app.offAt - 1 && !awaitingCall;
  const decisions = plays.reduce((value, play) => value + (play.minute >= app.onAt && play.minute <= end ? play.points : 0), 0);
  const value = 60 + Math.floor(minutes / 30) + scored * 10 + assists * 7 + decisions
    + Number(clean) * 7 - Math.min(12, conceded * (defender ? 3 : 1));
  return { value: Math.max(10, Math.min(value, 100)) / 10, minutes, scored, assists, conceded, clean, decisions };
}
