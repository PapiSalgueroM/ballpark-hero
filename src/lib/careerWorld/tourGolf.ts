import { stageTactic, type TourStage } from './tourRounds';
import { keyedRng } from '../keyedRng';
import type { Entrant, EventContext, EventResult, SportFormat } from './format';

const courses = [
  { name: 'Driftglass Links Open', terrain: 'exposed links', wind: 1.0, trouble: 0.55, greens: 0.35 },
  { name: 'Elmwick Park Classic', terrain: 'tree-lined parkland', wind: 0.25, trouble: 0.95, greens: 0.4 },
  { name: 'Sunstone Dunes Trophy', terrain: 'firm desert fairways', wind: 0.65, trouble: 0.75, greens: 0.65 },
  { name: 'Mirrorfen Invitational', terrain: 'water and narrow landing areas', wind: 0.4, trouble: 1, greens: 0.6 },
  { name: 'High Slate Championship', terrain: 'elevation changes and exposed greens', wind: 0.8, trouble: 0.5, greens: 0.95 },
  { name: 'Grey Orchard Tour Final', terrain: 'rolling greens and deep bunkers', wind: 0.2, trouble: 0.65, greens: 1 },
];

export const golfPar = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 5, 3, 4, 4, 3, 5, 4, 4];
const roundPar = golfPar.reduce((total, hole) => total + hole, 0);
const tourPoints = [110, 78, 60, 48, 40, 34, 28, 23, 18, 14, 11, 8];
type Course = typeof courses[number];
interface Hole {
  par: number;
  strokes: number;
  penalty: boolean;
  putts: number;
}
interface Card {
  player: Entrant;
  rounds: Hole[][];
  strokes: number;
  cut: boolean;
  place: number;
  points: number;
}

export function holeConditions(holeIndex: number, eventIndex: number) {
  return { exposed: (holeIndex + eventIndex) % 4 < 2, guarded: (holeIndex * 3 + eventIndex) % 7 < 3 };
}

function playHole(player: Entrant, course: Course, holeIndex: number, round: number, ctx: EventContext, rng: () => number): Hole {
  const holePar = golfPar[holeIndex];
  const { exposed, guarded } = holeConditions(holeIndex, ctx.round);
  const gust = exposed ? course.wind : course.wind * 0.35;
  const danger = guarded ? course.trouble : course.trouble * 0.3;
  const [power, approach, putting] = player.skills.map(skill => skill * 0.64 + player.rating * 0.36);
  const longHole = holePar === 5;
  let attack = 0;
  let avoidance = 0;
  let read = 0;
  if (player.id === 0) {
    const roles = ctx.role === 'Power hitter' ? [0.035, -0.015, 0]
      : ctx.role === 'Iron specialist' ? [0.01, 0.027, 0]
      : [0, 0, 0.028];
    attack += roles[0];
    avoidance += roles[1];
    read += roles[2];
  }
  if (player.id === 0 && ctx.job === 'athlete') {
    const plan = [
      { attack: 0.10, avoidance: -0.025 - 0.065 * danger, read: -0.01 },
      { attack: -0.038, avoidance: 0.06 + 0.05 * danger, read: 0.006 },
      { attack: longHole ? 0.075 : -0.01, avoidance: longHole ? -0.025 : 0.022, read: 0 },
    ][stageTactic(ctx, Math.min(round, 3))];
    attack += plan.attack;
    avoidance += plan.avoidance;
    read += plan.read;
  } else if (player.id === 0 && ctx.job === 'manager') {
    const plan = [
      { attack: -0.034, avoidance: 0.024 + 0.048 * danger, read: 0 },
      { attack: -0.02, avoidance: 0, read: 0.026 + 0.036 * course.greens },
      { attack: holePar === 3 ? 0 : 0.027, avoidance: holePar === 3 ? 0 : 0.012 + gust * 0.03, read: 0 },
    ][stageTactic(ctx, Math.min(round, 3))];
    attack += plan.attack;
    avoidance += plan.avoidance;
    read += plan.read;
  } else {
    attack = longHole && power > 79 ? 0.04 : 0;
    avoidance = guarded && approach > 77 ? 0.028 : 0;
  }

  const pressure = round >= 3 && holeIndex >= 14 ? 0.018 : 0;
  const risk = Math.max(0.008, 0.023 + danger * 0.11 + gust * 0.065 - avoidance - (approach - 73) * 0.0022 + pressure);
  const penalty = rng() < risk;
  const reachParFiveInTwo = longHole && !penalty && rng() < Math.max(0.008, 0.025 + (power - 72) * 0.0045 - gust * 0.035 + Math.max(0, attack) * 0.6);
  const close = Math.max(0.045, 0.22 + (approach - 73) * 0.006 + (longHole ? (power - 73) * 0.005 : 0) + attack - gust * 0.075);
  const extra = Math.max(0.015, 0.10 + danger * 0.08 + gust * 0.08 - avoidance - (approach - 73) * 0.002 - attack * 0.2);
  const approachRoll = rng();
  let toGreen = holePar - 2;
  if (reachParFiveInTwo || approachRoll < close) toGreen = Math.max(1, toGreen - 1);
  else if (approachRoll > 1 - extra) toGreen++;
  const threePutts = Math.max(0.015, 0.034 + course.greens * 0.115 - (putting - 73) * 0.0025 - read);
  const onePutt = Math.max(0.04, 0.125 + (putting - 73) * 0.004 + read - course.greens * 0.03);
  const puttRoll = rng();
  const putts = puttRoll < onePutt ? 1 : puttRoll > 1 - threePutts ? 3 : 2;
  // A holed tee shot is possible on the par threes before putting starts.
  if (holePar === 3 && !penalty && rng() < 0.0003 + Math.max(0, approach - 70) * 0.000015) {
    return { par: holePar, strokes: 1, penalty: false, putts: 0 };
  }
  return { par: holePar, strokes: toGreen + putts + Number(penalty), penalty, putts };
}

const scoreOf = (holes: Hole[]) => holes.reduce((score, hole) => score + hole.strokes, 0);
function scoreLabel(diff: number): string {
  return diff === 0 ? 'E' : diff > 0 ? '+' + diff : String(diff);
}

function compare(a: Entrant, b: Entrant) {
  return b.points - a.points || b.wins - a.wins || (b.log[0] ?? 0) - (a.log[0] ?? 0)
    || (b.log[1] ?? 0) - (a.log[1] ?? 0) || a.id - b.id;
}

function play(ctx: EventContext): EventResult {
  const course = courses[ctx.round];
  const seed = ctx.rng();
  const cards: Card[] = ctx.field.map(player => ({ player, rounds: [], strokes: 0, cut: false, place: 0, points: 0 }));
  const byStrokes = (a: Card, b: Card) => a.strokes - b.strokes || a.player.id - b.player.id;
  const addRound = (card: Card, round: number) => {
    const holes = golfPar.map((_, hole) => playHole(card.player, course, hole, round, ctx, keyedRng('golf/' + seed + '/' + card.player.id + '/' + round + '/' + hole)));
    card.rounds.push(holes);
    card.strokes += scoreOf(holes);
  };
  for (const card of cards) {
    addRound(card, 0);
    addRound(card, 1);
  }
  const halfway = [...cards].sort(byStrokes);
  const cutStrokes = halfway[6].strokes;
  for (const card of cards) {
    card.cut = card.strokes > cutStrokes;
    if (!card.cut) {
      addRound(card, 2);
      addRound(card, 3);
    }
  }
  const finished = cards.filter(card => !card.cut).sort(byStrokes);
  const lead = finished.filter(card => card.strokes === finished[0].strokes);
  let playoffHoles = 0;
  while (lead.length > 1) {
    const hole = [17, 16, 15][playoffHoles % 3];
    const scores = lead.map(card => playHole(card.player, course, hole, 4, ctx, keyedRng('golf playoff/' + seed + '/' + card.player.id + '/' + playoffHoles)).strokes);
    const low = Math.min(...scores);
    for (let i = scores.length - 1; i >= 0; i--) if (scores[i] > low) lead.splice(i, 1);
    playoffHoles++;
  }

  const champion = lead[0];
  champion.place = 1;
  champion.points = tourPoints[0];
  const runners = finished.filter(card => card !== champion);
  for (let i = 0; i < runners.length;) {
    let end = i + 1;
    while (end < runners.length && runners[end].strokes === runners[i].strokes) end++;
    const shared = Math.floor(tourPoints.slice(i + 1, end + 1).reduce((points, place) => points + place, 0) / (end - i));
    for (const card of runners.slice(i, end)) {
      card.place = i + 2;
      card.points = shared;
    }
    i = end;
  }

  const user = cards.find(card => card.player.id === 0)!;
  // Use only the holes already completed by each player. A Sunday result
  // cannot change the projected cut or ranking shown on Thursday.
  const stages = user.rounds.map((holes, round): TourStage => {
    const board = cards.filter(card => card.rounds.length > round).map(card => ({
      player: card.player,
      score: scoreOf(card.rounds.slice(0, round + 1).flat()) - (round + 1) * roundPar,
    })).sort((a, b) => a.score - b.score || a.player.id - b.player.id);
    const total = board.find(r => r.player.id === 0)!.score;
    const place = 1 + board.filter(r => r.score < total).length;
    const toLead = total - board[0].score;
    const next = round === 0 ? 'Projected cut ' + scoreLabel(board[6].score) + '. Top seven and ties after round 2 advance.'
      : round + 1 < user.rounds.length ? (round === 1 ? 'Made the cut at ' + scoreLabel(board[6].score) + '. ' : '')
        + (toLead ? toLead + (toLead === 1 ? ' stroke' : ' strokes') + ' behind ' + board[0].player.name + '.' : 'At the top of the leaderboard.')
        + (round === 2 ? ' Pressure rises over the last four holes.' : '') : undefined;
    return {
      title: 'Round ' + (round + 1), tactic: stageTactic(ctx, round), holes: holes.map(h => h.strokes), next,
      summary: scoreOf(holes) + ' strokes · ' + scoreLabel(total) + ' overall · ' +
        (round === 3 ? 'P' + user.place : round === 1 && user.cut ? 'Missed cut' : 'P' + place),
      stats: [
        { label: 'Front nine', value: String(scoreOf(holes.slice(0, 9))) },
        { label: 'Back nine', value: String(scoreOf(holes.slice(9))) },
        { label: 'Putts', value: String(holes.reduce((sum, h) => sum + h.putts, 0)) },
        { label: 'Under par holes', value: String(holes.filter(h => h.strokes < h.par).length) },
        { label: 'Over par holes', value: String(holes.filter(h => h.strokes > h.par).length) },
        { label: 'Penalties', value: String(holes.filter(h => h.penalty).length) },
      ],
      field: board.map(row => row.player.name + ' · ' + scoreLabel(row.score)),
    };
  });
  const score = scoreLabel(user.strokes - user.rounds.length * roundPar);
  const holes = user.rounds.flat();
  const birdies = holes.filter(hole => hole.strokes === hole.par - 1).length;
  const eagles = holes.filter(hole => hole.strokes <= hole.par - 2).length;
  const penalties = holes.filter(hole => hole.penalty).length;
  const putts = holes.reduce((total, hole) => total + hole.putts, 0);
  return {
    stages,
    results: cards.map(card => ({
      id: card.player.id, points: card.points, win: card === champion,
      mark: (card.cut ? 'CUT' : 'P' + card.place) + ' ' + scoreLabel(card.strokes - card.rounds.length * roundPar),
      log: [(card.player.log[0] ?? 0) + Number(!card.cut), (card.player.log[1] ?? 0) + (card.cut ? 0 : 4 * roundPar - card.strokes)],
    })),
    headline: user === champion ? course.name + ' champion' : user.cut ? 'Missed the cut at ' + score : 'Place ' + user.place + ' at ' + score,
    detail: golf.plans[ctx.job][ctx.tactic].name + ' on ' + course.terrain + '. ' + user.strokes + ' strokes across ' + holes.length + ' holes.',
    stats: [
      { label: 'Total strokes', value: String(user.strokes) }, { label: 'Score to par', value: score },
      { label: 'Birdies', value: String(birdies) }, { label: 'Eagles or better', value: String(eagles) },
      { label: 'Penalty strokes', value: String(penalties) }, { label: 'Putts', value: String(putts) },
    ],
    highlights: [
      ...user.rounds.map((holes, index) => 'Round ' + (index + 1) + ' · ' + scoreOf(holes) + ' (' + scoreLabel(scoreOf(holes) - roundPar) + ')'),
      '36-hole cut · ' + scoreLabel(cutStrokes - 2 * roundPar),
      ...(playoffHoles ? [champion.player.name + ' won a ' + playoffHoles + '-hole playoff.'] : []),
    ],
    performance: user.cut ? Math.max(0, 41 + Math.min(0, cutStrokes - user.strokes)) : Math.max(42, 100 - user.place * 6 + Number(user === champion) * 6),
  };
}

export const golf: SportFormat = {
  id: 'golf', name: 'Golf', athlete: 'Tour golfer', manager: 'Tour caddie',
  competition: 'Fictional Open Fairways Tour',
  rules: 'Twelve golfers play stroke play over four 18-hole, par-72 rounds. The top seven and ties after 36 holes finish the event. Lowest total wins. The points scale is 110, 78, 60, 48, 40, 34, 28, 23, 18, 14, 11 and 8. A first-place tie goes to sudden death. Other tied finishers share the points for the occupied places, rounded down. Missed cuts earn no points. Season ties use wins, cuts made, score against par from completed events, then entry order.',
  roles: ['Power hitter', 'Iron specialist', 'Putting specialist'],
  skills: ['Driving', 'Approach play', 'Putting'],
  traits: ['Long carry', 'Distance control', 'Green touch'],
  plans: {
    athlete: [
      { name: 'Attack the flags', description: 'Play tighter targets for more birdie looks. Trouble and penalties rise around well-guarded greens.' },
      { name: 'Take safe targets', description: 'Aim for the safe side of fairways and greens. Avoid penalties, but give up some scoring chances.' },
      { name: 'Press on par fives', description: 'Use the long holes to attack and play more carefully elsewhere. Taking on hazards is riskier on the par fives.' },
    ],
    manager: [
      { name: 'Map trouble spots', description: 'Chart carries and safe misses before the round. Avoid water and bunkers at the cost of some aggressive lines.' },
      { name: 'Read the green book', description: 'Spend preparation on slopes and pace. Leave a little room between the approach target and the flag.' },
      { name: 'Plot landing areas', description: 'Give club and target advice on longer holes. Better landing angles reduce wind and penalty risks there.' },
    ],
  },
  calendar: courses.map(course => course.name),
  field: [
    { name: 'Mira Sallow', team: 'Ashgrove Golf', rating: 77 },
    { name: 'Tavi Renk', team: 'North Dunes Club', rating: 86 },
    { name: 'Imani Clare', team: 'Greyhill Range', rating: 84 },
    { name: 'Cal Derwent', team: 'Flint Hollow Links', rating: 82 },
    { name: 'Saskia Rowe', team: 'Ridgewood Golf', rating: 81 },
    { name: 'Noel Serra', team: 'Birch Reach Club', rating: 80 },
    { name: 'Ivo Penn', team: 'Lakeside Range', rating: 79 },
    { name: 'Ronan Sorel', team: 'Coldwater Golf', rating: 78 },
    { name: 'Tala Ventor', team: 'Mossbank Club', rating: 77 },
    { name: 'Leonie Fenwick', team: 'Fallow Course', rating: 76 },
    { name: 'Darin Belmonte', team: 'Saltbank Golf', rating: 75 },
    { name: 'Nia Vale', team: 'West Gorse Club', rating: 73 },
  ],
  pointsLabel: 'Tour points',
  preview: ctx => {
    const course = courses[ctx.round];
    return 'Four rounds on ' + course.terrain + '. '
      + (course.wind > 0.7 ? 'Gusts are strongest on the exposed holes.' : course.trouble > 0.8 ? 'Guarded targets make missed shots expensive.' : 'Firm greens reward good pace and careful targets.')
      + ' Make the top seven or ties after 36 holes.';
  },
  play,
  compare,
};
