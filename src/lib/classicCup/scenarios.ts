import type { Job } from '../careerWorld/format';

export const skills = {
  athlete: ['Finishing', 'Vision', 'Reading play'],
  manager: ['Attacking patterns', 'Ball retention', 'Defensive shape'],
};
export const traits = {
  athlete: ['Clinical', 'Creator', 'Interceptor'],
  manager: ['Overloads', 'Tempo control', 'Compact lines'],
};
export const effects = [
  'Adds 6 points to scoring chances when attacking.',
  'Recovers 5 extra energy after a possession call.',
  'Cuts the chance of conceding by 5 points when defending.',
];
export const roles = {
  athlete: ['Goal threat', 'Playmaker', 'Ball winner'],
  manager: ['Front foot', 'Control', 'Low block'],
};
export type Skill = 0 | 1 | 2;
export const indexes: Skill[] = [0, 1, 2];
type Calls = [string, string, string];
interface Scene {
  prompt: string;
  athlete: Calls;
  manager: Calls;
  lane: [number, number];
  best: Skill;
  danger: number;
}

export const scenes: Scene[] = [
  {
    prompt: 'Their fullback has stepped inside. The touchline is open and the centre-back is turning.',
    athlete: ['Sprint beyond the line', 'Play a diagonal pass', 'Cover the counter'],
    manager: ['Send two runners wide', 'Circulate across the back', 'Drop a midfielder into cover'],
    lane: [63, 18], best: 0, danger: -3,
  },
  {
    prompt: 'Two shirts converge on the ball. A teammate is free on the far side.',
    athlete: ['Dribble through both', 'Switch the play', 'Shield the ball'],
    manager: ['Attack the central gap', 'Move through the spare man', 'Retreat into two banks'],
    lane: [48, 72], best: 1, danger: 2,
  },
  {
    prompt: 'A loose pass leaves their fastest runner breaking into space. Your defensive line is split.',
    athlete: ['Stay high for the outlet', 'Show for the short pass', 'Track the runner'],
    manager: ['Press the passer', 'Keep an outlet wide', 'Narrow the back line'],
    lane: [26, 36], best: 2, danger: 13,
  },
  {
    prompt: 'The keeper punches a corner straight back into traffic. The far post is unguarded.',
    athlete: ['Attack the second ball', 'Lay it back to the edge', 'Watch the halfway line'],
    manager: ['Flood the far post', 'Recycle for another cross', 'Pull defenders out'],
    lane: [85, 45], best: 0, danger: -6,
  },
  {
    prompt: 'A packed defence blocks the first cross. Their midfield is slow getting back out.',
    athlete: ['Force a shot through traffic', 'Cut back to the late runner', 'Wait for a clearance'],
    manager: ['Keep firing crosses', 'Set up a third-man run', 'Hold the halfway line'],
    lane: [75, 81], best: 1, danger: -2,
  },
  {
    prompt: 'Their captain stands over a free kick. Two runners peel away behind the wall.',
    athlete: ['Stay up for a break', 'Guard the short option', 'Follow the second runner'],
    manager: ['Leave two up front', 'Push the wall forward', 'Assign a spare marker'],
    lane: [18, 63], best: 2, danger: 16,
  },
  {
    prompt: 'The opposing centre-half is tiring. A heavy touch rolls towards your side.',
    athlete: ['Pounce on the mistake', 'Take a measured touch', 'Drop and hold position'],
    manager: ['Trigger the high press', 'Pass through midfield', 'Let them come forward'],
    lane: [68, 46], best: 0, danger: 0,
  },
  {
    prompt: 'Your team is stretched after a long spell without the ball. An easy triangle opens near halfway.',
    athlete: ['Try a direct run', 'Use the one-two', 'Stay behind the ball'],
    manager: ['Go straight at goal', 'Slow it down with short passes', 'Sit deep and clear long'],
    lane: [53, 36], best: 1, danger: 5,
  },
  {
    prompt: 'The winger slips past the first challenge. A low delivery is coming across your six-yard box.',
    athlete: ['Break away early', 'Make yourself an outlet', 'Block the cutback'],
    manager: ['Keep the forwards high', 'Prepare to pass out', 'Cover the near-post channel'],
    lane: [12, 22], best: 2, danger: 18,
  },
];

export function response(job: Job, choice: Skill, good: boolean) {
  return good ? (job === 'athlete' ? ['You beat your marker.', 'You find the free player.', 'You read the danger.']
    : ['Your runners break through.', 'Your side controls the tempo.', 'Your cover cuts off the danger.'])[choice]
    : ['The direct route draws extra pressure.', 'The passing move takes time.', 'Your side gives up territory.'][choice];
}
