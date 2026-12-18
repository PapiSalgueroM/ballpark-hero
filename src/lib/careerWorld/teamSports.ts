import { keyedRng } from '../keyedRng';
import type { Discipline, EventResult, SportFormat, Strategy } from './format';
import { footballUnits, playCollegeFootball } from './collegeFootballMatch';
import { basketballUnits, playCollegeBasketball } from './collegeBasketballMatch';
import { aussieRulesUnits, playAussieRules } from './aussieRulesMatch';
import { playRugbyLeague, rugbyLeagueUnits } from './rugbyLeagueMatch';
import { balanced, matchSide, opponentPlan, type MatchEngine, type TeamPlans } from './teamMatch';

type Fixture = [home: number, away: number];
const managerUnits: Partial<Record<Discipline, Record<string, Strategy>>> = {
  cfb: footballUnits, cbb: basketballUnits, afl: aussieRulesUnits, nrl: rugbyLeagueUnits,
};

export function teamManagerRole(sport: Discipline, role: string): Strategy | undefined {
  const units = managerUnits[sport];
  if (!units || !Object.prototype.hasOwnProperty.call(units, role)) return undefined;
  const { name, description } = units[role];
  return { name, description };
}

interface TeamFormat extends Omit<SportFormat, 'preview' | 'play' | 'compare' | 'calendar' | 'field' | 'plans' | 'pointsLabel'> {
  teams: [name: string, rating: number][];
  doubleRound: boolean;
  ladder: [win: number, draw: number];
  percentage?: true;
  plans: TeamPlans;
  match: MatchEngine;
}

/** Circle schedule with balanced venues. Rematches swap venue in the return leg. */
function roundRobin(size: number, doubleRound: boolean): Fixture[][] {
  const ring = Array.from({ length: size - 1 }, (_, id) => id);
  const fixed = size - 1;
  const rounds = ring.map((_, round) => {
    const opponent = ring[round];
    const fixtures: Fixture[] = [round % 2 === 0 ? [fixed, opponent] : [opponent, fixed]];
    for (let offset = 1; offset < size / 2; offset++) {
      const a = ring[(round + offset) % ring.length];
      const b = ring[(round - offset + ring.length) % ring.length];
      const distance = (b - a + ring.length) % ring.length;
      fixtures.push(distance < size / 2 ? [a, b] : [b, a]);
    }
    return fixtures;
  });
  return doubleRound ? [...rounds, ...rounds.map(row => row.map(([home, away]): Fixture => [away, home]))] : rounds;
}

function teamFormat({ teams, doubleRound, ladder, percentage, match, ...format }: TeamFormat): SportFormat {
  const schedule = roundRobin(teams.length, doubleRound);
  const field = teams.map(([team, rating]) => ({ team, name: team, rating }));
  const calendar = schedule.map((_, index) => `${format.id === 'cfb' ? 'Week' : 'Round'} ${index + 1}`);
  const roundAt = (round: number, season: number) => (schedule[round] ?? []).map(([home, away]): Fixture =>
    season % 2 === 0 ? [away, home] : [home, away]);
  return {
    ...format, field, calendar, fixtures: (round, season) => roundAt(round, season).map(([h, a]) => [h, a]), pointsLabel: ladder[0] === 1 ? 'Wins' : 'Ladder points',
    preview: ({ field, round, season, job, role }) => {
      const fixture = roundAt(round, season).find(([home, away]) => home === 0 || away === 0);
      if (!fixture) return 'The regular season is complete.';
      const [home, away] = fixture;
      const opponent = field.find(team => team.id === (home === 0 ? away : home));
      if (!opponent) return 'This round has no recorded opponent.';
      const location = home === 0 ? 'Home against' : 'Away at';
      const unit = job === 'manager' ? teamManagerRole(format.id, role) : undefined;
      return `${location} ${opponent.team} (${opponent.rating} team rating). ${opponent.wins} wins from ${opponent.starts} played. Their usual plan is ${opponentPlan(opponent, format.plans).name.toLowerCase()}.${unit ? ` Your starting unit is ${unit.name.toLowerCase()}.` : ''}`;
    },
    play: ctx => {
      const results: EventResult['results'] = [];
      let user: Omit<EventResult, 'results'> = { headline: 'No fixture this round', detail: '', stats: [], highlights: [], performance: 50 };
      const fieldById = new Map(ctx.field.map(entrant => [entrant.id, entrant]));
      for (const [homeId, awayId] of roundAt(ctx.round, ctx.season)) {
        const home = fieldById.get(homeId), away = fieldById.get(awayId);
        const seed = Math.floor(ctx.rng() * 0x100000000);
        if (!home || !away) continue;
        const fixtureRng = keyedRng(`${format.id}|${ctx.season}|${ctx.round}|${homeId}|${awayId}|${seed}`);
        const first = matchSide(home, ctx, format.plans, true), second = matchSide(away, ctx, format.plans, false);
        const call = ctx.restart;
        const closing = call && (homeId === 0 || awayId === 0)
          ? matchSide({ ...(homeId === 0 ? home : away), rating: call.rating },
            { ...ctx, tactic: call.tactic, role: call.role }, format.plans, homeId === 0)
          : undefined;
        const game = match(first, second, fixtureRng, closing
          ? { home: homeId === 0 ? closing : first, away: awayId === 0 ? closing : second } : undefined);
        for (const [team, rival, own, other] of [[home, away, game.home, game.away], [away, home, game.away, game.home]] as const) {
          const win = own.score > other.score, draw = own.score === other.score;
          const mark = `${win ? 'W' : draw ? 'D' : 'L'} ${own.score}-${other.score}`;
          results.push({ id: team.id, points: win ? ladder[0] : draw ? ladder[1] : 0, win, mark,
            log: [(team.log[0] ?? 0) + own.score, (team.log[1] ?? 0) + other.score, (team.log[2] ?? 0) + Number(draw)] });
          if (team.id === 0) {
            const score = `${team.team} ${own.mark ?? own.score}, ${rival.team} ${other.mark ?? other.score}`;
            const unit = ctx.job === 'manager' ? teamManagerRole(format.id, ctx.role) : undefined;
            user = {
              ...(game.interval && call && { halves: { interval: game.interval, opening: ctx.tactic, restart: call } }),
              headline: `${mark} ${team === home ? 'vs' : 'at'} ${rival.team}`,
              detail: `${score}. ${game.finish ? `${game.finish}. ` : ''}${own.note}${unit ? ` Starting emphasis: ${unit.name.toLowerCase()}.` : ''}`,
              stats: own.stats, highlights: [own.note, other.note], performance: own.performance,
            };
          }
        }
      }
      const resultsById = new Map(results.map(line => [line.id, line]));
      return { ...user, results: ctx.field.map(team => resultsById.get(team.id) ?? { id: team.id, points: 0, win: false, mark: 'Bye', bye: true }) };
    },
    compare: (a, b) => {
      const [aFor = 0, aAgainst = 0] = a.log;
      const [bFor = 0, bAgainst = 0] = b.log;
      const spread = percentage ? bFor / Math.max(1, bAgainst) - aFor / Math.max(1, aAgainst)
        : (bFor - bAgainst) - (aFor - aAgainst);
      return b.points - a.points || spread || bFor - aFor || a.id - b.id;
    },
  };
}

export const teamSports: SportFormat[] = [
  teamFormat({
    id: 'cfb', name: 'College Football', athlete: 'Student-athlete', manager: 'Head coach',
    competition: 'Great Divide Conference',
    rules: 'Fictional eight-school conference. Seven conference games, one per opponent. Venues alternate across seasons. One win counts one in the table. Ties in the standings use point differential, points scored, then seed. Tied games get paired short-field possessions, followed by a deciding two-point play if still level.',
    roles: ['Quarterback', 'Running back', 'Wide receiver', 'Linebacker', 'Cornerback'],
    skills: ['Technique', 'Field vision', 'Composure'], traits: ['Clean mechanics', 'Anticipation', 'Big-down poise'],
    teams: [['High Mesa State', 68], ['Copper Basin University', 76], ['Juniper Coast', 64], ['Timber Pass Tech', 80], ['Great Salt College', 69], ['North Canyon State', 73], ['Silver Divide', 62], ['Ponderosa Valley', 71]],
    doubleRound: false, ladder: [1, 0], match: playCollegeFootball,
    plans: {
      athlete: [balanced('Play the call', 'Keep your normal snaps and read the defence.'),
        { name: 'Attack the opening', description: 'Seek more touches or defensive chances and accept a higher turnover risk.', tempo: 0.4, attack: 0.04, defence: -0.018, risk: 0.10, usage: 0.11 },
        { name: 'Protect the football', description: 'Take the safer read and tighten coverage. Give up touches to reduce turnover risk.', tempo: -0.5, attack: -0.033, defence: 0.065, risk: -0.073, usage: -0.07 }],
      manager: [balanced('Multiple looks', 'Use the regular playbook at a balanced tempo.'),
        { name: 'No-huddle spread', description: 'Create more drives and longer gains. A faster pace exposes your defence and raises turnover risk.', tempo: 1.1, attack: 0.07, defence: -0.05, risk: 0.12, usage: 0 },
        { name: 'Field position', description: 'Slow the game down and defend field position. Expect fewer chances to score.', tempo: -0.9, attack: -0.034, defence: 0.072, risk: -0.060, usage: 0 }],
    },
  }),
  teamFormat({
    id: 'cbb', name: 'College Basketball', athlete: 'Student-athlete', manager: 'Head coach',
    competition: 'Cedar Belt Conference',
    rules: 'Fictional eight-school conference. Fourteen league games, home and away against every opponent. Two 20-minute halves, with extra five-minute periods and a deciding basket if still tied after three. One win counts one in the table. Ties use point differential, points scored, then seed.',
    roles: ['Point guard', 'Shooting guard', 'Wing', 'Power forward', 'Center'],
    skills: ['Finishing', 'Court vision', 'Control'], traits: ['Clean release', 'Second-side reads', 'Handle under pressure'],
    teams: [['Cedar Bend College', 69], ['Blueglass State', 77], ['Marsh Point University', 64], ['Grove Hill Tech', 80], ['Baybank College', 70], ['Bramble State', 74], ['Pinebridge University', 63], ['Riverstep College', 71]],
    doubleRound: true, ladder: [1, 0], match: playCollegeBasketball,
    plans: {
      athlete: [balanced('Read and react', 'Use your usual rotation and share the ball.'),
        { name: 'Call for the ball', description: 'Take on more shots and push the break. Tight windows increase your turnover risk.', tempo: 0.55, attack: 0.047, defence: -0.038, risk: 0.11, usage: 0.11 },
        { name: 'Control the glass', description: 'Work for stops and rebounds. Take fewer shots and lower the pace.', tempo: -0.50, attack: -0.04, defence: 0.087, risk: -0.065, usage: -0.065 }],
      manager: [balanced('Half-court balance', 'Keep the rotation and let opportunities set the pace.'),
        { name: 'Push the break', description: 'Run more possessions and look for early threes. Give up defensive control.', tempo: 1.1, attack: 0.06, defence: -0.070, risk: 0.10, usage: 0 },
        { name: 'Pack the lane', description: 'Protect the rim and finish defensive possessions. Expect slower offence.', tempo: -0.8, attack: -0.038, defence: 0.09, risk: -0.055, usage: 0 }],
    },
  }),
  teamFormat({
    id: 'afl', name: 'Aussie Rules', athlete: 'Senior footballer', manager: 'Senior coach',
    competition: 'Southern Inlet League',
    rules: 'Fictional ten-club league. Eighteen rounds with one home and one away match per opponent. A goal scores six and a behind one. A win earns four ladder points, and a draw earns two. Ties use percentage (points for divided by points against), points scored, then seed.',
    roles: ['Midfielder', 'Key forward', 'Key defender', 'Ruck'],
    skills: ['Ball use', 'Contest reading', 'Composure'], traits: ['Clean hands', 'First to the drop', 'Set-shot routine'],
    teams: [['Tallow Coast Kestrels', 67], ['East Shoal Ospreys', 76], ['Iron Cove Black Swans', 72], ['Southern Reef Herons', 80], ['Mallee Ridge Kites', 64], ['Wattle Sound Falcons', 74], ['Sandbank Ibises', 62], ['Redgum Inlet Lapwings', 69], ['Cape Dune Cormorants', 71], ['Blue Estuary Plovers', 65]],
    doubleRound: true, ladder: [4, 2], percentage: true, match: playAussieRules,
    plans: {
      athlete: [balanced('Hold your shape', 'Take the normal share of contests and protect your role.'),
        { name: 'Break the line', description: 'Get involved in more chains and create extra shots. Fast moves can leave space the other way.', tempo: 0.55, attack: 0.063, defence: -0.045, risk: 0.11, usage: 0.055 },
        { name: 'Work the contest', description: 'Close space and win marks or tackles. Give up some forward entries and touches.', tempo: -0.45, attack: -0.04, defence: 0.093, risk: -0.07, usage: -0.02 }],
      manager: [balanced('Balanced corridor', 'Mix clearances and controlled entries.'),
        { name: 'Play through the middle', description: 'Take on the corridor for more shots and scoring chains. Lose cover at the turnover.', tempo: 1.1, attack: 0.074, defence: -0.05, risk: 0.095, usage: 0 },
        { name: 'Guard the arc', description: 'Protect the defensive arc and limit clean entries. Attack at a slower pace.', tempo: -0.7, attack: -0.04, defence: 0.09, risk: -0.055, usage: 0 }],
    },
  }),
  teamFormat({
    id: 'nrl', name: 'Rugby League', athlete: 'First-grade player', manager: 'Head coach',
    competition: 'Eastern Headlands League',
    rules: 'Fictional ten-club league. Eighteen rounds, home and away. Tries score four, conversions and penalty goals two, and golden-point field goals one. If neither side scores on its extra golden-point set, the match is drawn. Wins earn two ladder points and draws one. Ties use point differential, points scored, then seed.',
    roles: ['Fullback', 'Outside back', 'Halfback', 'Hooker', 'Middle forward'],
    skills: ['Technique', 'Game reading', 'Composure'], traits: ['Reliable contact', 'Sixth-tackle vision', 'Pressure kick'],
    teams: [['Northbreak Breakers', 68], ['Whitewater Foxes', 77], ['Clifftop Whalers', 65], ['Iron Headland Stingrays', 80], ['Tidewater Pelicans', 73], ['Greybank Mariners', 70], ['Shale Bay Gannets', 63], ['South Bluff Orcas', 72], ['Flatwater Mudlarks', 66], ['Long Jetty Seals', 75]],
    doubleRound: true, ladder: [2, 1], match: playRugbyLeague,
    plans: {
      athlete: [balanced('Complete the set', 'Take your regular involvement and play for field position.'),
        { name: 'Create a second phase', description: 'Seek an extra involvement and faster chances. Offloads and rushed calls can end more sets early.', tempo: 0.6, attack: 0.061, defence: -0.032, risk: 0.107, usage: 0.09 },
        { name: 'Win the ruck', description: 'Keep the ball secure and tackle cleanly. Fewer attacking touches come your way.', tempo: -0.50, attack: -0.035, defence: 0.083, risk: -0.073, usage: -0.043 }],
      manager: [balanced('Kick for territory', 'Finish sets with the regular balance of yardage and defence.'),
        { name: 'Speed up the ruck', description: 'Create more sets and attacking chances at the cost of set completion and defensive shape.', tempo: 0.95, attack: 0.065, defence: -0.05, risk: 0.11, usage: 0 },
        { name: 'Squeeze the middle', description: 'Reduce mistakes and guard the ruck. Fewer sets turn into try chances.', tempo: -0.75, attack: -0.037, defence: 0.09, risk: -0.064, usage: 0 }],
    },
  }),
];
