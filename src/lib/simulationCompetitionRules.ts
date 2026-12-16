import { US_FULL_SEASON, usSeasonLength } from '@/data/usSeasonLengths';
import { NFL_BRACKET_SEASONS } from '@/data/gmBrackets/nfl';

export const NBA_SHARED_ROUNDS = 41;
export const NBA_SHARED_GAMES_PER_ROUND = 2;
export const NBA_SHARED_GAME_MINIMUM = { regular: 8, postseason: 9 } as const;

const PREMIER_CLUBS = 20;
const CHAMPIONSHIP_CLUBS = 24;
const championshipRounds = (CHAMPIONSHIP_CLUBS - 1) * 2;
const soccerRules = { sport: 'soccer', firstSeason: 2026, lastSeason: 2200, requiresWorld: false, allowsDraw: true } as const;

export const PLAYED_SOCCER_FORMAT = {
  'Premier League': {
    ...soccerRules, competition: 'premier-league', version: 'premier-played-2026-v1',
    clubs: PREMIER_CLUBS, regularRounds: (PREMIER_CLUBS - 1) * 2,
    qualifiedPlaces: 4, relegationPlaces: 3, promotionPlaces: 0, cutoffs: [1, 4, 17],
  },
  Championship: {
    ...soccerRules, competition: 'championship', version: 'championship-played-2026-v1',
    clubs: CHAMPIONSHIP_CLUBS, regularRounds: championshipRounds,
    postseason: { firstRound: championshipRounds + 1, lastRound: championshipRounds + 4, season: 2026 },
    qualifiedPlaces: 0, relegationPlaces: 3, promotionPlaces: 2, cutoffs: [1, 2, 8, 21],
  },
} as const;

export const CLUB_MANAGER_COPA_DEL_REY_RULES = {
  sport: 'soccer', competition: 'club-manager-copa-del-rey', version: 'club-manager-copa-r16-2026-v1',
  firstSeason: 2026, lastSeason: 2026, requiresWorld: true, allowsDraw: false, decidingPenalties: true, regularRounds: 0,
  postseason: { firstRound: 1, lastRound: 1 },
} as const;

export const NBA_SHARED_COMPETITION_RULES = {
  sport: 'basketball', competition: 'nba', version: 'nba-linked-2026-v1', firstSeason: 2026,
  requiresWorld: true, allowsDraw: false, regularRounds: NBA_SHARED_ROUNDS,
  postseason: { firstRound: NBA_SHARED_ROUNDS + 1, lastRound: NBA_SHARED_ROUNDS + 1 },
} as const;

const NFL_CAREER_COMPETITION_RULES = {
  sport: 'american-football', competition: 'nfl-my-career', version: 'nfl-career-replay-v1', firstSeason: 2021,
  requiresWorld: false, allowsDraw: true, regularRounds: US_FULL_SEASON.nfl,
  supportsSeason: (year: number) => usSeasonLength('nfl', year) === US_FULL_SEASON.nfl,
} as const;

const NFL_FRONT_OFFICE_COMPETITION_RULES = {
  sport: 'american-football', competition: 'nfl-front-office', version: 'nfl-front-office-v1',
  firstSeason: 1, requiresWorld: false, allowsDraw: false, regularRounds: 17,
} as const;

export const NFL_FRONT_OFFICE_PLAYOFF_RULES = {
  ...NFL_FRONT_OFFICE_COMPETITION_RULES, competition: 'nfl-front-office-playoff-scores', version: 'nfl-front-office-playoff-scores-v1',
  firstSeason: NFL_BRACKET_SEASONS.from, regularRounds: 0,
  postseason: {
    firstRound: NFL_FRONT_OFFICE_COMPETITION_RULES.regularRounds + 1,
    lastRound: NFL_FRONT_OFFICE_COMPETITION_RULES.regularRounds + 4,
  },
} as const;

const CBB_DYNASTY_REGULAR_ROUNDS = 10;
export const CBB_DYNASTY_COMPETITION_RULES = {
  sport: 'basketball', competition: 'cbb-dynasty', version: 'cbb-dynasty-v1',
  firstSeason: 1, requiresWorld: false, allowsDraw: false, regularRounds: CBB_DYNASTY_REGULAR_ROUNDS,
  postseason: { firstRound: CBB_DYNASTY_REGULAR_ROUNDS + 1, lastRound: CBB_DYNASTY_REGULAR_ROUNDS + 6 },
} as const;

// The v1 archives admit older editions and keep these same modeled round counts.
export const FRONT_OFFICE_COMPETITION_RULES = {
  mlb: {
    sport: 'baseball', competition: 'mlb-front-office', version: 'mlb-front-office-v1',
    firstSeason: 1, requiresWorld: false, allowsDraw: false, regularRounds: 27,
  },
  nhl: {
    sport: 'ice-hockey', competition: 'nhl-front-office', version: 'nhl-front-office-v1',
    firstSeason: 1, requiresWorld: false, allowsDraw: false, regularRounds: 20,
  },
} as const;

export const MLB_FRONT_OFFICE_SCORED_RULES = {
  ...FRONT_OFFICE_COMPETITION_RULES.mlb, competition: 'mlb-front-office-regular-scores', version: 'mlb-front-office-regular-scores-v1',
} as const;

export const MLB_OCTOBER_SERIES_COUNT = 11;
const MLB_FRONT_OFFICE_REGULAR_ROUNDS = FRONT_OFFICE_COMPETITION_RULES.mlb.regularRounds;
export const MLB_FRONT_OFFICE_OCTOBER_RULES = {
  ...FRONT_OFFICE_COMPETITION_RULES.mlb, competition: 'mlb-front-office-october-scores', version: 'mlb-front-office-october-scores-v1', regularRounds: 0,
  postseason: { firstRound: MLB_FRONT_OFFICE_REGULAR_ROUNDS + 1, lastRound: MLB_FRONT_OFFICE_REGULAR_ROUNDS + MLB_OCTOBER_SERIES_COUNT },
} as const;

export const NHL_FRONT_OFFICE_SCORED_RULES = {
  ...FRONT_OFFICE_COMPETITION_RULES.nhl, competition: 'nhl-front-office-regular-scores', version: 'nhl-front-office-regular-scores-v1',
} as const;

export const NHL_PLAYOFF_SERIES_COUNT = 15;
const NHL_FRONT_OFFICE_REGULAR_ROUNDS = FRONT_OFFICE_COMPETITION_RULES.nhl.regularRounds;
export const NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES = {
  ...FRONT_OFFICE_COMPETITION_RULES.nhl, competition: 'nhl-front-office-playoff-scores', version: 'nhl-front-office-playoff-scores-v1', regularRounds: 0,
  postseason: { firstRound: NHL_FRONT_OFFICE_REGULAR_ROUNDS + 1, lastRound: NHL_FRONT_OFFICE_REGULAR_ROUNDS + NHL_PLAYOFF_SERIES_COUNT },
} as const;

interface SimulationCompetitionRules {
  sport: 'soccer' | 'basketball' | 'american-football' | 'baseball' | 'ice-hockey';
  version: string;
  firstSeason: number;
  lastSeason?: number;
  supportsSeason?: (year: number) => boolean;
  requiresWorld: boolean;
  allowsDraw: boolean;
  decidingPenalties?: true;
  regularRounds: number;
  postseason?: { firstRound: number; lastRound: number; season?: number };
}

const competitions = {
  'premier-league': PLAYED_SOCCER_FORMAT['Premier League'],
  championship: PLAYED_SOCCER_FORMAT.Championship,
  [CLUB_MANAGER_COPA_DEL_REY_RULES.competition]: CLUB_MANAGER_COPA_DEL_REY_RULES,
  nba: NBA_SHARED_COMPETITION_RULES,
  'nfl-my-career': NFL_CAREER_COMPETITION_RULES,
  'nfl-front-office': NFL_FRONT_OFFICE_COMPETITION_RULES,
  [NFL_FRONT_OFFICE_PLAYOFF_RULES.competition]: NFL_FRONT_OFFICE_PLAYOFF_RULES,
  'cbb-dynasty': CBB_DYNASTY_COMPETITION_RULES,
  'mlb-front-office': FRONT_OFFICE_COMPETITION_RULES.mlb,
  [MLB_FRONT_OFFICE_SCORED_RULES.competition]: MLB_FRONT_OFFICE_SCORED_RULES,
  [MLB_FRONT_OFFICE_OCTOBER_RULES.competition]: MLB_FRONT_OFFICE_OCTOBER_RULES,
  'nhl-front-office': FRONT_OFFICE_COMPETITION_RULES.nhl,
  [NHL_FRONT_OFFICE_SCORED_RULES.competition]: NHL_FRONT_OFFICE_SCORED_RULES,
  [NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES.competition]: NHL_FRONT_OFFICE_PLAYOFF_SCORED_RULES,
} satisfies Record<string, SimulationCompetitionRules>;

type Competitions = typeof competitions;
export type SimulationCompetitionEdition = { startYear: number } & {
  [Competition in keyof Competitions]: {
    competition: Competition;
    sport: Competitions[Competition]['sport'];
  } & (Competitions[Competition]['requiresWorld'] extends true ? { worldId: string } : { worldId?: string });
}[keyof Competitions];

export type FrontOfficeCompetitionEdition = Extract<SimulationCompetitionEdition, {
  competition: typeof FRONT_OFFICE_COMPETITION_RULES[keyof typeof FRONT_OFFICE_COMPETITION_RULES]['competition'];
}>;

export function validSimulationSeasonYear(rules: SimulationCompetitionRules, year: unknown): year is number {
  return typeof year === 'number' && Number.isSafeInteger(year) && year >= rules.firstSeason
    && (rules.lastSeason === undefined || year <= rules.lastSeason) && (rules.supportsSeason?.(year) ?? true);
}

/** Resolve the edition's rules without changing the saved edition or deriving a new world date. */
export function readSimulationCompetitionRules(edition: SimulationCompetitionEdition): SimulationCompetitionRules | undefined {
  if (!Object.prototype.hasOwnProperty.call(competitions, edition.competition)) return undefined;
  const rules = competitions[edition.competition];
  if (rules.sport !== edition.sport || !validSimulationSeasonYear(rules, edition.startYear)
    || (rules.requiresWorld && (typeof edition.worldId !== 'string' || !edition.worldId.trim()))) return undefined;
  return rules;
}

export function validSimulationRound(rules: SimulationCompetitionRules, season: number, stage: unknown, round: unknown): round is number {
  if (typeof round !== 'number' || !Number.isSafeInteger(round) || round < 1) return false;
  if (stage === 'regular') return round <= rules.regularRounds;
  const playoff = rules.postseason;
  return stage === 'postseason' && !!playoff && (playoff.season === undefined || playoff.season === season)
    && round >= playoff.firstRound && round <= playoff.lastRound;
}
