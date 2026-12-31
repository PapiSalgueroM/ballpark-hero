import { stageTactic, type TourStage } from './tourRounds';
import { keyedRng } from '../keyedRng';
import type { Entrant, EventContext, EventResult, SportFormat } from './format';

const events = [
  { name: 'Harbour Hardcourt Open', surface: 'medium hard court', speed: 0.3, heat: 1.0 },
  { name: 'Redbank Clay Championship', surface: 'slow outdoor clay', speed: -1, heat: 1.2 },
  { name: 'Meadowgrass Cup', surface: 'fast grass', speed: 1, heat: 0.85 },
  { name: 'Flint Ridge Open', surface: 'fast outdoor hard court', speed: 0.7, heat: 1.4 },
  { name: 'Copper Basin Clay Cup', surface: 'heavy clay', speed: -0.7, heat: 1.3 },
  { name: 'Evermere Indoor Finals', surface: 'fast indoor hard court', speed: 0.8, heat: 0.7 },
];

const bracket = [0, 7, 3, 4, 2, 5, 1, 6];
const circuitPoints = [20, 45, 80, 120];

type Court = typeof events[number];
interface MatchPlayer {
  serve: number;
  receive: number;
  rally: number;
  energy: number;
  error: number;
}
interface MatchResult {
  sets: [number, number][];
  winner: 0 | 1;
  aces: [number, number];
  breaks: [number, number];
  tiebreaks: number;
  chances: Pair;
  faults: Pair;
  serves: Pair;
  serviceWins: Pair;
}
type Pair = [number, number];
const other = (side: 0 | 1): 0 | 1 => side === 0 ? 1 : 0;
const ahead = (score: Pair, target: number) => Math.max(...score) >= target && Math.abs(score[0] - score[1]) >= 2;

function profile(player: Entrant, court: Court, ctx: EventContext): MatchPlayer {
  const [serve, receive, rally] = player.skills.map(skill => 0.65 * skill + 0.35 * player.rating);
  const style = ctx.role === 'Big server' ? [4, -1, -1] : ctx.role === 'Baseliner' ? [-2, 0, 4] : [-1, 3, 1];
  if (player.id === 0 && ctx.job === 'athlete') {
    const plan = [
      { serve: 7 + 3 * court.speed, receive: -3, rally: -2, energy: 0.8, error: 0.025 },
      { serve: -2, receive: 1, rally: 7 - 3 * court.speed, energy: 1.55, error: -0.008 },
      { serve: -3, receive: 8 + court.speed, rally: 0, energy: 1.05, error: 0.008 },
    ][ctx.tactic];
    return { ...plan, serve: serve + style[0] + plan.serve, receive: receive + style[1] + plan.receive, rally: rally + style[2] + plan.rally };
  }
  if (player.id === 0 && ctx.job === 'manager') {
    const plan = [
      { serve: 1, receive: 7, rally: 0, energy: 1.07, error: -0.006 },
      { serve: 8 + 2 * court.speed, receive: 0, rally: 1, energy: 1.36, error: -0.005 },
      { serve: -1, receive: -1, rally: 2, energy: 0.5, error: -0.012 },
    ][ctx.tactic];
    return { ...plan, serve: serve + style[0] + plan.serve, receive: receive + style[1] + plan.receive, rally: rally + style[2] + plan.rally };
  }
  return { serve, receive, rally, energy: player.id % 2 === 0 ? 0.9 : 1.1, error: 0 };
}

/** Advantage games, six-game sets and a seven-point tiebreak at 6-6 in every set. */
export function playSingles(players: [MatchPlayer, MatchPlayer], court: Court, rng: () => number, priorMatches: number): MatchResult {
  const sets: MatchResult['sets'] = [];
  const won: Pair = [0, 0];
  const aces: Pair = [0, 0];
  const breaks: Pair = [0, 0];
  const chances: Pair = [0, 0], faults: Pair = [0, 0], serves: Pair = [0, 0], serviceWins: Pair = [0, 0];
  let server: 0 | 1 = rng() < 0.5 ? 0 : 1;
  let played = priorMatches * 22;
  let tiebreaks = 0;

  const point = (serving: 0 | 1) => {
    const returning = other(serving);
    const s = players[serving];
    const r = players[returning];
    const acesChance = Math.max(0.015, 0.065 + (s.serve - r.receive) * 0.0016 + court.speed * 0.026);
    const faultChance = Math.max(0.01, 0.038 + s.error + played * s.energy * 0.000045);
    const serveChance = Math.max(0.25, Math.min(0.82,
      0.61 + court.speed * 0.031 + (s.serve - r.receive) * 0.005
      + (s.rally - r.rally) * (0.003 - court.speed * 0.001)
      + played * (r.energy - s.energy) * court.heat * 0.00024,
    ));
    played++;
    const roll = rng();
    serves[serving]++;
    if (roll < faultChance) {
      faults[serving]++;
      return returning;
    }
    if (roll >= serveChance) return returning;
    serviceWins[serving]++;
    if (roll < faultChance + acesChance) aces[serving]++;
    return serving;
  };

  while (Math.max(...won) < 2) {
    const games: Pair = [0, 0];
    while (!ahead(games, 6)) {
      if (games[0] === 6 && games[1] === 6) {
        const score: Pair = [0, 0];
        let points = 0;
        while (!ahead(score, 7)) {
          const serving = Math.ceil(points / 2) % 2 === 0 ? server : other(server);
          score[point(serving)]++;
          points++;
        }
        games[score[0] > score[1] ? 0 : 1]++;
        tiebreaks++;
        server = other(server);
        break;
      }
      const score: Pair = [0, 0];
      while (!ahead(score, 4)) {
        const receiver = other(server);
        if (score[receiver] >= 3 && score[receiver] > score[server]) chances[receiver]++;
        score[point(server)]++;
      }
      const gameWinner = score[0] > score[1] ? 0 : 1;
      games[gameWinner]++;
      if (gameWinner !== server) breaks[gameWinner]++;
      server = other(server);
    }
    sets.push(games);
    won[games[0] > games[1] ? 0 : 1]++;
  }

  return { sets, winner: won[0] === 2 ? 0 : 1, aces, breaks, tiebreaks, chances, faults, serves, serviceWins };
}

function setScores(match: MatchResult, side: 0 | 1): string {
  return match.sets.map(set => set[side] + '-' + set[other(side)]).join(' ');
}

function compare(a: Entrant, b: Entrant) {
  return b.points - a.points || b.wins - a.wins || (b.log[0] ?? 0) - (a.log[0] ?? 0)
    || (b.log[1] ?? 0) - (a.log[1] ?? 0) || a.id - b.id;
}

export function singlesDraw(field: readonly Entrant[]) {
  const seeded = [...field].sort(compareForSeed);
  return bracket.map(index => ({ player: seeded[index], seed: index + 1 }));
}

function play(ctx: EventContext): EventResult {
  const court = events[ctx.round];
  const rngSeed = ctx.rng();
  let players = singlesDraw(ctx.field).map(slot => slot.player);
  const tallies = new Map(ctx.field.map(player => [player.id, { round: 0, matches: 0, sets: 0, aces: 0, breaks: 0, tiebreaks: 0, mark: '', opponent: '' }]));
  const highlights: string[] = [];
  const stages: TourStage[] = [];
  const stage = ['Quarterfinal', 'Semifinal', 'Final'];

  for (let round = 0; players.length > 1; round++) {
    const advancing: Entrant[] = [];
    const tactic = stageTactic(ctx, round);
    const field: string[] = [];
    const strategy = { ...ctx, tactic };
    for (let i = 0; i < players.length; i += 2) {
      const pair: [Entrant, Entrant] = [players[i], players[i + 1]];
      const rng = keyedRng('singles/' + rngSeed + '/' + round + '/' + pair.map(p => p.id).join('/'));
      const match = playSingles([profile(pair[0], court, strategy), profile(pair[1], court, strategy)], court, rng, round);
      field.push(pair[match.winner].name + ' beat ' + pair[other(match.winner)].name + ' · ' + setScores(match, match.winner));
      for (const side of [0, 1] as const) {
        const result = tallies.get(pair[side].id)!;
        const won = side === match.winner;
        const opponent = pair[other(side)].name;
        result.round = round + Number(won);
        result.matches += Number(won);
        result.sets += match.sets.filter(set => set[side] > set[other(side)]).length * 2 - match.sets.length;
        result.aces += match.aces[side];
        result.breaks += match.breaks[side];
        result.tiebreaks += match.tiebreaks;
        result.mark = (won ? 'W ' : 'L ') + setScores(match, side);
        result.opponent = opponent;
        if (pair[side].id === 0) {
          const summary = result.mark + ' vs ' + opponent;
          highlights.push(stage[round] + ' · ' + summary);
          stages.push({ title: stage[round], summary, tactic, field, stats: [
            { label: 'Aces', value: String(match.aces[side]) },
            { label: 'Double faults', value: String(match.faults[side]) },
            { label: 'Service points won', value: match.serviceWins[side] + '/' + match.serves[side] },
            { label: 'Break points won', value: match.breaks[side] + '/' + match.chances[side] },
            { label: 'Break points saved', value: (match.chances[other(side)] - match.breaks[other(side)]) + '/' + match.chances[other(side)] },
            { label: 'Tiebreaks', value: String(match.tiebreaks) },
          ] });
        }
      }
      advancing.push(pair[match.winner]);
    }
    const slot = advancing.findIndex(p => p.id === 0);
    if (slot >= 0 && advancing.length > 1) {
      const rival = advancing[slot ^ 1];
      stages[round].next = stage[round + 1] + ' vs ' + rival.name + ' · ' + rival.rating + ' OVR. '
        + tennis.skills.map((name, i) => name + ' ' + rival.skills[i]).join(' · ');
    }
    players = advancing;
  }

  const user = tallies.get(0)!;
  const champion = players[0];
  if (champion.id !== 0) highlights.push(champion.name + ' won the title.');
  const plan = tennis.plans[ctx.job][ctx.tactic];
  return {
    stages,
    results: ctx.field.map(player => {
      const total = tallies.get(player.id)!;
      return {
        id: player.id, points: circuitPoints[total.round], win: player.id === champion.id, mark: total.mark,
        log: [(player.log[0] ?? 0) + total.matches, (player.log[1] ?? 0) + total.sets],
      };
    }),
    headline: champion.id === 0 ? court.name + ' champion' : stage[user.round] + ' exit',
    detail: plan.name + ' on ' + court.surface + '. Last match against ' + user.opponent + ' finished ' + user.mark.slice(2) + '.',
    stats: [
      { label: 'Matches won', value: String(user.matches) }, { label: 'Last match', value: user.mark },
      { label: 'Aces', value: String(user.aces) }, { label: 'Breaks of serve', value: String(user.breaks) },
      { label: 'Tiebreaks played', value: String(user.tiebreaks) },
    ],
    highlights,
    performance: Math.min(100, 40 + user.matches * 17 + user.sets * 3),
  };
}

function compareForSeed(a: Entrant, b: Entrant) {
  // Match preparation can change effective rating after the draw is previewed.
  return b.points - a.points || b.wins - a.wins || (b.drawRating ?? b.rating) - (a.drawRating ?? a.rating) || a.id - b.id;
}

export const tennis: SportFormat = {
  id: 'tennis', name: 'Tennis', athlete: 'Singles player', manager: 'Academy director',
  competition: 'Fictional Meridian Singles Circuit',
  rules: 'Eight singles players enter a knockout draw seeded by points, titles, base rating and entry order. Win two sets to advance. Games use advantage at deuce. Sets go to six games by two, with a seven-point tiebreak at 6-6. Win tiebreaks by two. The circuit awards 120 points for the title, 80 for a final, 45 for a semifinal and 20 for a quarterfinal. Season ties use titles, matches won, then set difference and entry order.',
  roles: ['Big server', 'Baseliner', 'Counterpuncher'],
  skills: ['Serve', 'Return', 'Rally'],
  traits: ['First-strike serve', 'Early return', 'Baseline patience'],
  plans: {
    athlete: [
      { name: 'Attack first serve', description: 'Press on serve and shorten points. Fast courts help, while double-fault risk rises and returning suffers.' },
      { name: 'Extend rallies', description: 'Win longer exchanges on slow courts. Longer matches take more out of you.' },
      { name: 'Step in on return', description: 'Apply return pressure and create more break chances. Give up some threat in your own service games.' },
    ],
    manager: [
      { name: 'Scout return patterns', description: 'Spend staff time tracking serve placement. Improve the player’s returns and leave the main workload intact.' },
      { name: 'Book a serving block', description: 'Use court time for serve practice. First-strike play improves, but the extra work takes a toll in late rounds.' },
      { name: 'Schedule recovery', description: 'Cut practice load to protect energy on hot days and in deciding sets. The player has less sharpening for the opening round.' },
    ],
  },
  calendar: events.map(event => event.name),
  field: [
    { name: 'Elian Voss', team: 'Northbank Academy', rating: 77 },
    { name: 'Ariella Neri', team: 'Linden Court', rating: 85 },
    { name: 'Milos Arven', team: 'South Wharf Tennis', rating: 83 },
    { name: 'Nola Venn', team: 'Cedar Lane Training', rating: 80 },
    { name: 'Kieran Hadlow', team: 'Rockbridge Tennis', rating: 79 },
    { name: 'Sina Solen', team: 'Marsh Court', rating: 77 },
    { name: 'Luan Valen', team: 'Sandstone Academy', rating: 75 },
    { name: 'Dara Igwe', team: 'Millrace Tennis', rating: 74 },
  ],
  pointsLabel: 'Circuit points',
  preview: ctx => {
    const court = events[ctx.round];
    const seeded = [...ctx.field].sort(compareForSeed);
    const seed = seeded.findIndex(player => player.id === 0);
    const rival = seeded[7 - seed];
    return 'Expect ' + court.surface + ' against ' + rival.name + ' in the quarterfinal. '
      + (court.heat >= 1.25 ? 'Heat makes deep runs more tiring.' : court.speed < 0 ? 'Slow court speed rewards rally tolerance.' : 'Court speed makes serve and return patterns more important.');
  },
  play,
  compare,
};
