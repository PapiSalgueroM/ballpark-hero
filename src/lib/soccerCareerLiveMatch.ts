import type { TeamCard } from './soccerCareerFrenchDiscipline';
import type { PersonalCard, PersonalDiscipline } from './soccerCareerPersonalDiscipline';
import { keyedRng } from './keyedRng';
import type { CupMoments } from './soccerCareerCupMoments';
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
type Attempt = 'block' | 'save' | 'wide';
export interface LivePlay { minute: number; label: string; points: number; review?: string; attempt?: Attempt; ownShot?: true; corner?: 0 | 1 }

// Only explicit shooting outcomes enter the shot log. A correct
// interception, cross or clearance can end an attack before a shot.
const attempts: Record<Role, Partial<Record<number, Attempt>>[]> = {
  // Per situation, commit/support on success then commit/support on failure.
  keeper: [{ 1: 'save' }, { 1: 'save' }, { 0: 'save', 1: 'save' }],
  back: [{}, { 0: 'block' }, {}],
  midfield: [{ 0: 'save' }, { 2: 'block' }, { 0: 'save', 2: 'block' }],
  forward: [{ 0: 'save', 2: 'wide' }, { 0: 'save', 2: 'wide' }, { 0: 'block' }],
};
type Duel = {
  kind: 'duel'; id: string; minute: number; role: Role; read: string; commit: string; support: string;
};
export type LiveStop = Duel | ({ kind: 'shot' } & PlayedLeagueMoment)
  | ({ kind: 'break' } & PlayedLeagueDefenseMoment);

export interface LiveTimeline {
  personalDiscipline?: PersonalDiscipline;
  position: string;
  stop?: LiveStop | null;
  home: boolean;
  appearance: PlayedLeagueAppearance | null;
  goals: PlayedLeagueGoalEvent[];
  plays: LivePlay[];
}
export type EnglishShots = 'premier-1' | 'championship-1';
export type SpanishShots = 'laliga-1';
export type GermanLeagueModel = 'bundesliga-1';
export type ItalianLeagueModel = 'serie-a-early-v1' | 'serie-a-modern-v1';

// Separate the higher scoring 2020/21 and 2021/22 seasons from the
// four seasons starting with the return of the Serie A playoffs.
export function italianLeagueModel(year: number): ItalianLeagueModel | undefined {
  return year < 2020 ? undefined : year < 2022 ? 'serie-a-early-v1' : 'serie-a-modern-v1';
}

export type FrenchLeagueModel = 'ligue1-20-v1' | 'ligue1-18-v1';

// Ligue 1 changed from 20 clubs to 18 in 2023/24. Earlier seasons
// and careers without the opt-in keep the original simulation.
export function frenchLeagueModel(year: number): FrenchLeagueModel | undefined {
  return year < 2020 ? undefined : year < 2023 ? 'ligue1-20-v1' : 'ligue1-18-v1';
}

// Each profile uses independent shots and crosses streams. Never use these
// rates to draw the score, create player decisions or choose who starts.
const shotProfiles = {
  'premier-1':      { pace: .261, spread: .114, save: .265, cross: .092, crossSpread: .049 },
  'championship-1': { pace: .242, spread: .114, save: .235, cross: .092, crossSpread: .049 },
  'laliga-1':       { pace: .241, spread: .112, save: .247, cross: .081, crossSpread: .047 },
  'bundesliga-1':   { pace: .260, spread: .116, save: .268, cross: .078, crossSpread: .048 },
  'serie-a-early-v1':  { pace: .237, spread: .139, save: .321, cross: .080, crossSpread: .052 },
  'serie-a-modern-v1': { pace: .254, spread: .109, save: .242, cross: .076, crossSpread: .051 },
  'ligue1-20-v1':   { pace: .242, spread: .109, save: .262, cross: .077, crossSpread: .045 },
  'ligue1-18-v1':   { pace: .254, spread: .112, save: .270, cross: .077, crossSpread: .050 },
} satisfies Record<EnglishShots | SpanishShots | GermanLeagueModel | FrenchLeagueModel | ItalianLeagueModel, Record<'pace' | 'spread' | 'save' | 'cross' | 'crossSpread', number>>;

export interface LiveMatch extends LiveTimeline {
  bookings?: TeamCard[];
  englishShots?: EnglishShots;
  spanishShots?: SpanishShots;
  germanModel?: GermanLeagueModel;
  frenchModel?: FrenchLeagueModel;
  italianModel?: ItalianLeagueModel;
  homeShare?: number;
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
  position: string, fixture: string, calls: LiveCall[], cup?: 'regulation' | 'extra') {
  const extra = cup === 'extra';
  if (!Array.isArray(calls) || calls.length > (extra ? 3 : 2)) return null;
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
  for (const half of extra ? [0, 1, 2] : [0, 1]) {
    if (!row.appearance) break;
    const from = Math.max(row.appearance.onAt, 1 + half * 45);
    const to = Math.min(row.appearance.offAt, 46 + half * 45);
    if (from >= to) continue;
    const id = fixture + '-duel-' + half;
    const situation = (first + half) % situations.length;
    const options = situations[situation];
    const random = keyedRng(id);
    // Some crosses and through balls are real scoring moves. A good read
    // can take that goal off the opponent's line before it is shown.
    const danger = defending && random() < 0.38 ? base.goals.find(g => g.minute >= from && g.minute < to
      && (g.side === 'home') !== own.home) : undefined;
    let minute = danger?.minute ?? from + Math.floor((0.26 + random() * 0.58) * (to - from));
    // A final stores one shot per minute. Preserve a real danger goal
    // but give unrelated duels their own minute in this period.
    if (cup && !danger) {
      for (let i = 0; i < to - from && base.goals.some(goal => goal.minute === minute); i++)
        minute = from + (minute + 1 - from) % (to - from);
    }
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
    // Extra-time goals cannot use a regulation scoring slot. Otherwise
    // a late goal at the cap could disappear after the extra-time draw.
    const belowCap = (side: number) => !extra ? score[side] < LAW.cap
      : row.goals.filter(g => (g.side === 'home') === (side === 0) && (g.minute > 90) === (half === 2)).length < LAW.cap;
    if (won && danger) {
      row.goals.splice(row.goals.indexOf(danger), 1);
      score[them]--;
      points = 6;
    } else if (won && !defending && finish < (role === 'forward' ? 0.13 : 0.10) && belowCap(us)) {
      score[us]++;
      row.goals.push({ minute, side: own.home ? 'home' : 'away', credit: index === 0 ? 'player' : 'assist' });
      label = index === 0 ? 'You beat the keeper.' : 'Your teammate finishes.';
      points = 0; // The goal or assist earns its own credit.
    } else if (!won && !danger && finish < (defending ? 0.08 : 0.045) && belowCap(them)) {
      score[them]++;
      row.goals.push({ minute, side: own.home ? 'away' : 'home' });
      label = 'The opposition score from your mistake.';
      points = -4;
    }
    const verdict = read === index ? 'Good read.' : 'Better option · ' + (read === 0 ? options.commit : options.support) + '.';
    const attempt = !row.goals.some(g => g.minute === minute) ? attempts[role][situation][(won ? 0 : 2) + index] : undefined;
    const behind = role === 'keeper' && (situation === 2 ? index === 0 : index === 1);
    const wonCorner = role === 'midfield' && situation === 1 && index === 0;
    const corner = !cup && won && points > 0 && (behind || wonCorner)
      ? (behind ? them : us) as 0 | 1 : undefined;
    plays.push({ minute, label: action + ' · ' + label, points, review: options.reads[read] + ' ' + verdict,
      ...(attempt && { attempt }), ...(corner !== undefined && { corner }) });
  }
  if (calls.length !== plays.length) return null;
  row.goals.sort((a, b) => a.minute - b.minute);
  return { row, plays, stop };
}

// Project supporting attempts from the fixture's own random stream. Neither
// the scoreboard nor the next decision uses this stream. Older saves reserve one slot
// in each four-minute spell and skip any occupied minute without a reroll.
// This keeps the timeline before a decision fixed across branches and loads.
export function leagueShots(match: Pick<LiveTimeline, 'position' | 'home' | 'goals' | 'plays' | 'stop'> & Pick<LiveMatch, 'fixture' | 'englishShots' | 'spanishShots' | 'germanModel' | 'frenchModel' | 'italianModel' | 'homeShare'>) {
  const shots: CupMoments['ties'][number]['shots'] = [];
  const limit = match.stop?.minute ?? 91;
  const taken = new Set<number>();
  for (const goal of match.goals) {
    if (goal.minute > limit) continue;
    taken.add(goal.minute);
    shots.push([goal.minute, goal.side === 'home' ? 0 : 1, 'goal']);
  }
  const role = roleOf(match.position);
  const defending = role === 'keeper' || role === 'back';
  for (const play of match.plays) {
    if (play.minute >= limit) continue;
    taken.add(play.minute);
    if (play.attempt) {
      // An earned late shot belongs to our club even when a defender takes it.
      const ours = play.ownShot || !defending;
      shots.push([play.minute, ours === match.home ? 0 : 1, play.attempt]);
    }
  }
  const model = match.italianModel ?? match.frenchModel ?? match.germanModel ?? match.spanishShots ?? match.englishShots;
  if (model) {
    // Vary the pace of each game, then offer one chance per minute.
    // Independent draws, even in occupied minutes, keep earlier shots fixed.
    // See the league balance checks in scripts/qa.
    const profile = shotProfiles[model];
    const stream = keyedRng(match.fixture + '|attempts|' + model);
    const pace = profile.pace + (stream() + stream() - 1) * profile.spread;
    const save = profile.save;
    for (let minute = 1; minute < limit && minute <= 90; minute++) {
      const chance = stream(), side = stream(), finish = stream();
      if (taken.has(minute) || chance >= pace) continue;
      shots.push([minute, side < (match.homeShare ?? .53) ? 0 : 1,
        finish < save ? 'save' : finish < save + .27 ? 'block' : 'wide']);
    }
    return shots.sort((a, b) => a[0] - b[0]);
  }
  const rng = keyedRng(match.fixture + '|league-attempts-v1');
  for (let start = 1; start <= 90; start += 4) {
    const minute = start + Math.floor(rng() * Math.min(4, 91 - start));
    const side = rng() < .53 ? 0 : 1;
    const roll = rng();
    if (minute >= limit || taken.has(minute) || roll >= .86) continue;
    shots.push([minute, side, roll < .27 ? 'save' : roll < .54 ? 'block' : 'wide']);
  }
  return shots.sort((a, b) => a[0] - b[0]);
}

// Six short spells of possession per minute. Strength sets the starting bias.
// Chasing a goal, keeping the ball and getting a shot away change who has it.
// Keep the same number of draws each minute, independent of the player's call.
type Side = 0 | 1;
type ControlInput = Pick<LiveMatch, 'fixture' | 'plays' | 'homeShare' | 'stop' | 'englishShots' | 'spanishShots' | 'germanModel' | 'frenchModel' | 'italianModel'>;
export function leagueControl(match: ControlInput, shots: ReturnType<typeof leagueShots>) {
  const rng = keyedRng(match.fixture + '|league-control-v1');
  // Some matches see more crosses cut out behind the goal. Sample once
  // from a separate stream so the possession sequence stays unchanged.
  const crosses = keyedRng(match.fixture + '|crosses-1');
  const model = match.italianModel ?? match.frenchModel ?? match.germanModel ?? match.spanishShots ?? match.englishShots;
  const behind = model ? shotProfiles[model].cross + (crosses() + crosses() - 1) * shotProfiles[model].crossSpread : .081;
  const base = (match.homeShare ?? .51) + (rng() + rng() - 1) * .09;
  const through = Math.min(90, (match.stop?.minute ?? 91) - 1);
  const minutes: { possession: [number, number] | null; corners: [number, number] }[] = [
    { possession: null, corners: [0, 0] },
  ];
  const awards: { minute: number; side: Side }[] = [];
  const plays = new Map(match.plays.map(p => [p.minute, p]));
  const corners: [number, number] = [0, 0];
  let home = 0, lead = 0, index = 0;
  let ball: Side = rng() < base ? 0 : 1;
  for (let minute = 1; minute <= through; minute++) {
    const play = plays.get(minute);
    const shot = shots[index]?.[0] === minute ? shots[index] : undefined;
    const pressure = Math.min(.75, Math.max(.25, base - Math.sign(lead) * .04));
    for (let spell = 0; spell < 6; spell++) {
      const roll = rng();
      if (spell === 5 && shot) ball = shot[1];
      else if (roll >= .46) ball = roll < .46 + pressure * .54 ? 0 : 1;
      if (ball === 0) home++;
    }

    // A confirmed corner takes priority. A save or a block can go behind.
    // Without a shot, the defending side can cut a cross out for a corner.
    const roll = rng();
    let awarded = play?.corner;
    if (awarded === undefined && shot) {
      if ((shot[2] === 'save' && roll < .34) || (shot[2] === 'block' && roll < .39)) awarded = shot[1];
    } else if (!play && !shot && roll < behind) awarded = ball;
    if (awarded !== undefined) {
      corners[awarded]++;
      awards.push({ minute, side: awarded });
      ball = awarded;
    }
    // Multiple goals can share a minute. Each restarts with the other side.
    while (shots[index]?.[0] === minute) {
      const [, side, result] = shots[index++];
      if (result === 'goal') {
        lead += side === 0 ? 1 : -1;
        ball = side === 0 ? 1 : 0;
      } else if (awarded === undefined && result !== 'block') ball = side === 0 ? 1 : 0;
    }
    const pct = Math.round(100 * home / (minute * 6));
    minutes.push({ possession: [pct, 100 - pct], corners: [...corners] });
  }
  return { minutes, awards };
}

// Same scale as the annual match replay. A second booking is charged as
// the dismissal alone. The first booking has already counted.
export function cardImpact(kind: PersonalCard['kind']) {
  return kind === 'yellow' ? -3 : -15;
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
  const discipline = timeline.personalDiscipline?.cards.reduce((sum, c) =>
    c.minute >= app.onAt && c.minute <= end ? sum + cardImpact(c.kind) : sum, 0) ?? 0;
  const value = 60 + Math.floor(minutes / 30) + scored * 10 + assists * 7 + decisions + discipline
    + Number(clean) * 7 - Math.min(12, conceded * (defender ? 3 : 1));
  return { value: Math.max(10, Math.min(value, 100)) / 10, minutes, scored, assists, conceded, clean, decisions,
    ...(discipline && { discipline }) };
}
