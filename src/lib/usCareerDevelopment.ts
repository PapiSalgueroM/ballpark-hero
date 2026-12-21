import { academyView, clinicBenefits, validClinic, type Academy, type AcademyAction } from './usCareerAcademy';
import { paySponsor, sponsorDesk, type Campaign, type CampaignResult, type SponsorAction } from './usCareerSponsors';
import { changeFilm, filmBonus, filmProgress, scoreFilm, type FilmAction, type FilmFocus, type FilmRecord } from './usCareerFilm';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from './usCareerSport';

type Sport = UsCareerSport['slug'];
type BranchId = FilmFocus;
export type UsDevelopmentLife = 'recovery' | 'film' | 'media';
export type UsDevelopmentAction = AcademyAction | SponsorAction | FilmAction | { type: 'train'; branch: BranchId } | { type: 'life'; plan: UsDevelopmentLife | null };

export interface UsCareerDevelopmentState {
  version: 1;
  sport: Sport;
  pos: string;
  points: number;
  ranks: Record<BranchId, number>;
  film?: FilmRecord;
  academy?: Academy;
  campaign?: Campaign;
  campaigns?: CampaignResult[];
  life?: { year: number; plan: UsDevelopmentLife };
  last?: { year: number; notes: string[] };
}

type Stat = readonly [key: string, cap?: number, precision?: number];
type Skill = readonly [title: string, description: string, trait: string, stats: readonly Stat[]];
type Tree = readonly [Skill, Skill];

const routes: Skill = ['Route separation', 'Raises receiving yards and touchdowns.', 'Separation specialist', [['recYds', 1950], ['recTd', 23]]];
const hands: Skill = ['Catch technique', 'Raises receptions, subject to the workload cap.', 'Reliable hands', [['rec', 145]]];
const contact: Skill = ['Bat control', 'Raises batting average and on-base percentage.', 'Two-strike hitter', [['avg', 0.365, 3]]];
const power: Skill = ['Extra-base power', 'Raises home runs and RBI.', 'Home run threat', [['hr', 58], ['rbi']]];
const steals: Skill = ['Baserunning reads', 'Raises stolen bases.', 'Base-stealing threat', [['sb', 90]]];
const strikeouts: Skill = ['Putaway pitches', 'Raises strikeouts.', 'Strikeout specialist', [['so', 350]]];
const command: Skill = ['Pitch command', 'Reduces earned run average.', 'Command pitcher', [['era', undefined, 2]]];
const wing: Tree = [
  ['Shooting in stride', 'Raises goals.', 'Natural finisher', [['goals', 72]]],
  ['Puck support', 'Raises assists.', 'Playmaking winger', [['assists', 90]]],
];

const trees: Record<Sport, Record<string, Tree>> = {
  nfl: {
    QB: [
      ['Downfield throws', 'Raises passing yards and touchdowns.', 'Vertical passer', [['passYds', 5450], ['passTd', 55]]],
      ['Coverage reads', 'Reduces passing interceptions.', 'Quick decision-maker', [['ints']]],
    ],
    RB: [
      ['Gap vision', 'Raises rushing yards and touchdowns.', 'Patient runner', [['rushYds', 2080], ['rushTd', 28]]],
      ['Backfield receiving', 'Raises catches and receiving yards.', 'Receiving back', [['rec', 145], ['recYds', 1950]]],
    ],
    WR: [routes, hands],
    TE: [['Red-zone routes', routes[1], 'Red-zone target', [['recYds', 1400], ['recTd', 23]]], hands],
    LB: [
      ['Run fits', 'Raises tackles.', 'Run stopper', [['tackles', 200]]],
      ['Pressure timing', 'Raises sacks and forced fumbles.', 'Blitz specialist', [['sacks', 23], ['forcedFum']]],
    ],
    CB: [
      ['Cover technique', 'Raises passes defended.', 'Coverage specialist', [['passDef', 34]]],
      ['Ball tracking', 'Raises interceptions.', 'Ball hawk', [['picks', 14]]],
    ],
    EDGE: [
      ['Pass-rush moves', 'Raises sacks.', 'Pass-rush specialist', [['sacks', 23]]],
      ['Edge discipline', 'Raises tackles and forced fumbles.', 'Edge setter', [['tackles', 200], ['forcedFum']]],
    ],
    K: [
      ['Kick placement', 'Converts some missed field goals into makes when attempts are available.', 'Accurate kicker', [['fgMade']]],
      ['Long-range kicking', 'Raises longest field goal when at least one was made.', 'Long-range kicker', [['longFg', 69]]],
    ],
  },
  nba: {
    PG: [
      ['Passing reads', 'Raises assists per game.', 'Floor general', [['apg', 13, 1]]],
      ['Pull-up scoring', 'Raises points per game.', 'Pull-up threat', [['ppg', 38, 1]]],
    ],
    SG: [
      ['Shot creation', 'Raises points per game.', 'Shot creator', [['ppg', 38, 1]]],
      ['Passing-lane reads', 'Raises steals per game.', 'Passing-lane defender', [['spg', 3, 1]]],
    ],
    SF: [
      ['Wing scoring', 'Raises points per game.', 'Scoring wing', [['ppg', 38, 1]]],
      ['Weak-side rebounding', 'Raises rebounds per game.', 'Rebounding wing', [['rpg', 16, 1]]],
    ],
    PF: [
      ['Boxing out', 'Raises rebounds per game.', 'Rebound specialist', [['rpg', 16, 1]]],
      ['Help-side contests', 'Raises blocks per game.', 'Help-side defender', [['bpg', 4, 1]]],
    ],
    C: [
      ['Rim contests', 'Raises blocks per game.', 'Rim protector', [['bpg', 4, 1]]],
      ['Interior rebounding', 'Raises rebounds per game.', 'Interior rebounder', [['rpg', 16, 1]]],
    ],
  },
  nhl: {
    C: [
      ['Play distribution', 'Raises assists.', 'Playmaking centre', [['assists', 90]]],
      ['Slot finishing', 'Raises goals.', 'Slot scorer', [['goals', 72]]],
    ],
    LW: wing,
    RW: wing,
    D: [
      ['Breakout passing', 'Raises assists.', 'Breakout passer', [['assists', 90]]],
      ['Point shots', 'Raises goals.', 'Point-shot threat', [['goals', 72]]],
    ],
    G: [
      ['Save technique', 'Improves save percentage by reducing the share of shots that get through.', 'Technical goaltender', [['svpct', 0.938, 3]]],
      ['Protecting a lead', 'Raises goalie wins within the games played.', 'Late-game goaltender', [['wins']]],
    ],
  },
  mlb: {
    SP: [strikeouts, command],
    RP: [['Short-outing pitch mix', strikeouts[1], 'Strikeout reliever', [['so', 157]]], command],
    C: [['Patient at-bats', contact[1], 'Patient catcher', contact[3]], power],
    '1B': [contact, power],
    '2B': [contact, steals],
    '3B': [contact, power],
    SS: [contact, steals],
    LF: [contact, power],
    CF: [contact, steals],
    RF: [contact, power],
    DH: [contact, ['Cleanup hitting', power[1], 'Cleanup threat', power[3]]],
  },
};

const maxPoints = 5;
const costs = [1, 2, 3] as const;
const branches = ['primary', 'secondary'] as const;
const capped = (value: number, floor: number, cap: number) => Math.min(cap, Math.max(floor, value));
const lifeChoices = [
  { id: 'recovery', title: 'Protect time at home', description: 'Gain up to 8 health before camp. Give up the development point for this season.', health: 8, points: 0 },
  { id: 'film', title: 'Work with a mentor', description: 'Earn 2 development points after playing this season. Lose up to 4 health before camp from the extra sessions.', health: -4, points: 2 },
  { id: 'media', title: 'Take a media booking', description: 'Earn $0.2M and up to 3 fan points after playing this season. Lose up to 6 health before camp.', health: -6, points: 1 },
] as const;

type DevelopmentAthlete = Pick<UsCareerCore, 'pos' | 'ovr' | 'development'>;

function stateOf(c: DevelopmentAthlete, sport: Sport): UsCareerDevelopmentState | null {
  const state = c.development;
  if (!state || state.version !== 1 || state.sport !== sport || state.pos !== c.pos
    || !Number.isInteger(state.points) || state.points < 0 || state.points > maxPoints
    || !state.ranks || !branches.every(id => Number.isInteger(state.ranks[id]) && state.ranks[id] >= 0 && state.ranks[id] <= costs.length)
    || branches.every(id => state.ranks[id] === costs.length)) return null;
  return state;
}

function lifeOf(state: UsCareerDevelopmentState, year: number) {
  return state.life?.year === year ? lifeChoices.find(choice => choice.id === state.life?.plan) : undefined;
}

const ratingOf = (ovr: number, rank: number) => Math.min(99, ovr + rank * 3);
const rateOf = (ovr: number, rank: number) => (ratingOf(ovr, rank) - Math.min(99, ovr)) * 0.012 + (rank === costs.length ? 0.03 : 0);

export function usCareerCampRating(c: DevelopmentAthlete, sport: Sport): number {
  if ((sport === 'nfl' && c.pos === 'K') || (sport === 'mlb' && c.pos === 'RP')) return c.ovr;
  const state = stateOf(c, sport);
  return state && branches.some(id => state.ranks[id] === costs.length) ? Math.min(100, c.ovr + 2) : c.ovr;
}

export function usCareerDevelopmentView(c: UsCareerCore, sport: Sport) {
  const tree = trees[sport][c.pos];
  if (!tree) return null;
  const state = stateOf(c, sport);
  const points = state?.points ?? 1;
  const film = filmProgress(state?.film, sport, c.pos);
  const academy = academyView(state?.academy, sport, c.year);
  return {
    academy, film, points, maxPoints, campBonus: usCareerCampRating(c, sport) - c.ovr, lifeChoices, life: state ? lifeOf(state, c.year)?.id ?? null : null,
    last: state?.last && Number.isInteger(state.last.year) && Array.isArray(state.last.notes)
      && state.last.notes.every(note => typeof note === 'string') ? state.last : null,
    branches: branches.map((id, index) => {
      const [title, description, trait] = tree[index];
      const rank = state?.ranks[id] ?? 0;
      const nextCost = costs[rank] ?? null;
      const other = branches[1 - index];
      const disabledReason = c.retired || (c.suspendedSeasons ?? 0) > 0 ? 'Available before an active season.'
        : nextCost === null ? 'Fully trained.'
          : rank === 2 && state?.ranks[other] === costs.length ? 'Your other specialization already has its trait.'
            : points < nextCost ? `Needs ${nextCost} development points.` : null;
      return { id, title, description, rating: ratingOf(c.ovr, rank), rank, maxRank: costs.length, nextCost, disabledReason, trait,
        traitUnlocked: rank === costs.length, boost: Math.round((rateOf(c.ovr, rank) + (film.focus === id ? filmBonus : 0) + academy.bonus(id) / 100) * 1000) / 10 };
    }),
  };
}

export function changeUsCareerDevelopment<T extends UsCareerCore>(c: T, sport: Sport, action: UsDevelopmentAction): T {
  if (c.retired || (c.suspendedSeasons ?? 0) > 0) return c;
  const view = usCareerDevelopmentView(c, sport);
  if (!view) return c;
  const state: UsCareerDevelopmentState = stateOf(c, sport)
    ?? { version: 1, sport, pos: c.pos, points: 1, ranks: { primary: 0, secondary: 0 } };
  if (action.type === 'academy') {
    const { seasons } = view.academy;
    if (action.year !== c.year || (seasons.at(-1)?.year ?? -1) >= c.year) return c;
    if (action.plan !== null && !validClinic(action.plan, c.year)) return c;
    if (action.plan?.funding === 'grant' && !sponsorDesk(c, sport)?.active) return c;
    if (action.plan?.funding === 'coach' && view.life === 'recovery') return c;
    return { ...c, development: { ...state, academy: { seasons, plan: action.plan ?? undefined } } };
  }
  if (action.type === 'sponsor') {
    const desk = sponsorDesk(c, sport);
    if (!desk || action.year !== c.year || (desk.active?.sponsor ?? null) === action.sponsor) return c;
    const offer = desk.offers.find(o => o.terms.sponsor === action.sponsor && !o.locked);
    if (action.sponsor !== null && !offer) return c;
    return { ...c, development: { ...state, campaign: offer?.terms } };
  }
  if (action.type === 'read' || action.type === 'focus') {
    const result = changeFilm(state.film, sport, c.pos, c.year, action, state.points < maxPoints);
    if (!result) return c;
    return { ...c, development: { ...state, film: result.film, points: state.points + Number(result.earned) } };
  }
  if (action.type === 'train') {
    const branch = view.branches.find(option => option.id === action.branch);
    if (!branch || branch.disabledReason || branch.nextCost === null) return c;
    return { ...c, development: { ...state, points: state.points - branch.nextCost, ranks: { ...state.ranks, [branch.id]: branch.rank + 1 } } };
  }
  if (view.life === action.plan || (action.plan !== null && !lifeChoices.some(choice => choice.id === action.plan))) return c;
  return { ...c, development: { ...state, life: action.plan ? { year: c.year, plan: action.plan } : undefined } };
}

/** Apply development before the sport calculates awards. No random draw or change to the overall rating. */
export function applyUsCareerDevelopmentStats(c: DevelopmentAthlete, sport: Sport, stats: object, games: number): void {
  const state = stateOf(c, sport);
  const tree = trees[sport][c.pos];
  if (!state || !tree || games <= 0) return;
  const line = stats as Record<string, number | undefined>;
  const focus = state.film?.focus ? filmProgress(state.film, sport, c.pos).focus : null;
  const academy = academyView(state.academy, sport);
  for (const [index, id] of branches.entries()) {
    const rate = rateOf(c.ovr, state.ranks[id]) + (focus === id ? filmBonus : 0) + academy.bonus(id) / 100;
    if (rate <= 0) continue;
    for (const [key, cap, precision = 0] of tree[index][3]) {
      const old = line[key];
      if (typeof old !== 'number' || !Number.isFinite(old) || old < 0) continue;
      const factor = 10 ** precision;
      let adjusted = old * (1 + rate);
      if (key === 'ints' || key === 'era') adjusted = old * (1 - rate);
      if (key === 'svpct') adjusted = old + (1 - old) * rate;
      if (key === 'fgMade') {
        const misses = Math.max(0, (line.fgAtt ?? 0) - old);
        adjusted = old + Math.min(misses, Math.max(1, Math.round(misses * rate)));
      }
      if (key === 'longFg' && !line.fgMade) continue;
      const limit = key === 'wins' ? games : key === 'sacks' ? Math.min(cap ?? 23, line.tackles ?? 0) : cap ?? Infinity;
      const floor = key === 'era' ? (c.pos === 'SP' ? 1.85 : 1.05) : 0;
      // Do not reduce an established positive stat if its source is already beyond the development cap.
      const limited = capped(adjusted, Math.min(old, floor), Math.max(old, limit));
      const next = key === 'sacks' ? Math.round(limited * 2) / 2 : Math.round(limited * factor) / factor;
      line[key] = next;
      if (key === 'avg' && line.obp !== undefined) line.obp = Math.round((line.obp + next - old) * factor) / factor;
    }
  }
  if (line.goals !== undefined && line.assists !== undefined && line.points !== undefined) line.points = line.goals + line.assists;
}

export function prepareUsCareerDevelopment(c: UsCareerCore, sport: Sport): number {
  const state = stateOf(c, sport);
  const choice = state && lifeOf(state, c.year);
  if (!choice) return 0;
  const before = c.health;
  c.health = capped(before + choice.health, 0, 100);
  return c.health - before;
}

export function settleUsCareerDevelopment(c: UsCareerCore, sport: Sport, line: UsCareerSeason, healthDelta: number): string[] {
  const state = stateOf(c, sport);
  if (!state || (state.last && state.last.year >= line.year) || c.seasons[c.seasons.length - 1] !== line
    || line.games <= 0 || line.teamResult === 'SUSPENDED') return [];
  const choice = lifeOf(state, line.year);
  const academy = academyView(state.academy, sport, line.year);
  const plan = academy.plan;
  const available = choice?.points ?? 1;
  const coaching = plan?.funding === 'coach' && available > 0;
  const points = Math.min(maxPoints, state.points + available - Number(coaching));
  const notes: string[] = [];
  if (choice) {
    notes.push(`${choice.title}: ${healthDelta === 0 ? 'no change to' : healthDelta > 0 ? `gained ${healthDelta}` : `lost ${-healthDelta}`} health before camp.`);
    if (choice.id === 'media') {
      const fans = Math.max(0, Math.min(3, 100 - c.fanbase));
      c.fanbase += fans;
      c.netWorth = Math.round(((c.netWorth ?? c.earnings * 0.45) + 0.2) * 10) / 10;
      notes.push(`Media work added $0.2M to your balance${fans > 0 ? ` and raised your fanbase by ${fans}` : ''}.`);
    }
  }
  const film = filmProgress(state.film, sport, c.pos);
  const session = film.sessions.at(-1);
  if (session?.year === line.year) {
    notes.push(`Film room · ${scoreFilm(session)} of ${session.answers.length} correct.${session.earned ? ' One point credited before camp.' : ''}`);
  }
  if (film.focus) notes.push('Anticipation · ' + trees[sport][c.pos][film.focus === 'primary' ? 0 : 1][0] + ' had a 2% bonus before caps.');
  const earned = points - state.points;
  if (earned > 0) notes.push(`Earned ${earned} development ${earned === 1 ? 'point' : 'points'}.`);
  else if (!coaching) notes.push(state.points === maxPoints ? 'Your development point bank is full.' : 'Time at home used this season’s development time.');
  const deal = paySponsor(c, sport, line, plan?.funding === 'grant');
  if (deal) notes.push(deal.note);
  let nextAcademy = state.academy;
  if (plan) {
    const seasons = [...academy.seasons];
    if (coaching || deal?.grant) {
      const camp = clinicBenefits(academy.level, plan.funding);
      const fans = capped(100 - c.fanbase, 0, camp.fans);
      const morale = capped(100 - c.morale, 0, camp.morale);
      c.fanbase += fans;
      c.morale += morale;
      seasons.push({ ...plan, team: line.team, fans, morale, seats: camp.seats });
      const next = academyView({ seasons }, sport);
      const skill = trees[sport][c.pos][plan.branch === 'primary' ? 0 : 1][0];
      notes.push(academy.title + ' · ' + camp.seats + ' places for ' + skill + '. +' + fans + ' fans, +' + morale + ' morale.'
        + (coaching ? ' Used one development point from this season.' : ''));
      if (next.bonus(plan.branch) > academy.bonus(plan.branch)) notes.push('Teaching bonus · ' + skill + ' now gets +' + next.bonus(plan.branch) + '% before caps.');
      if (next.level > academy.level) notes.push('Expanded to ' + next.title + '.');
    } else notes.push(plan.funding === 'coach' ? 'Recovery left no time to teach this season.' : 'Academy postponed. No sponsorship payout this season.');
    nextAcademy = { seasons };
  }
  c.development = { ...state, ...(nextAcademy && { academy: nextAcademy }), ...(deal && { campaigns: deal.campaigns, campaign: undefined }), life: undefined, points, last: { year: line.year, notes } };
  return notes;
}
