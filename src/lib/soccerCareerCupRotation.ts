import type { CareerState, ClubData, SeasonRecord } from './soccerCareerEngine';
import { cupAssociation, cupFirstStageCount, cupFor, hasCupFirstStageCoverage, readCupRun, type CupRun, type CupRunInput } from './soccerCareerCup';
import { reducedRoleForSeason } from './soccerCareerRole';

const MAX_EXCHANGES = 2;
const FRINGE_LEAGUE_MAX = 22;
const YEAR_OUT = ['BANNED', 'BANNED (PED)', 'PRISON', 'CONVICTED'];

export interface CupFirstRotationPlan {
  version: 1;
  club: string;
  year: number;
  cup: string;
  leagueMin: number;
  leagueMax: number;
}

export interface CupFirstRotationView {
  status: 'available' | 'planned' | 'unavailable';
  club: string;
  year: number;
  cup: string | null;
  leagueMin: number | null;
  leagueMax: number | null;
  maxExchanges: typeof MAX_EXCHANGES;
  canUndo: boolean;
  reason?: string;
}

interface CupFirstFixture {
  stage: 'early' | 'QF' | 'SF';
  opponent: string;
  home: boolean | null;
  goalsFor: number;
  goalsAgainst: number;
}

type CupFirstReason = 'injury' | 'suspension' | 'interrupted' | 'no-league-place' | 'unavailable-cup' | 'selection-conflict';

export interface CupFirstRotationReceipt {
  version: 1;
  club: string;
  year: number;
  cup: string;
  status: 'selected' | 'unavailable';
  leaguePlacesExchanged: 0 | 1 | 2;
  leagueAppsBefore: number | null;
  fixtures: CupFirstFixture[];
  reason?: CupFirstReason;
}

export interface CupFirstReview {
  plan: CupFirstRotationPlan;
  count: 0 | 1 | 2;
  leagueAppsBefore: number;
  input?: CupRunInput;
  reason?: CupFirstReason;
}

type LeagueProjection = (overall: number, tier: number, club: string, tenure: number, context: { league: string; year: number }) => { min: number; max: number };
const yearAfter = (career: CareerState) => (career.seasons[career.seasons.length - 1]?.year ?? 0) + 1;
const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const label = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 60;
const recordedLeagueApps = (row: SeasonRecord) => count(row.leagueApps) && row.leagueApps <= row.apps ? row.leagueApps : null;
const placementPlaces = (places: unknown) => count(places) ? places : 0;

function readPlan(value: unknown): CupFirstRotationPlan | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const plan = value as CupFirstRotationPlan;
  return plan.version === 1 && Object.keys(plan).length === 6 && label(plan.club) && label(plan.cup)
    && count(plan.year) && plan.year >= 2026 && count(plan.leagueMin) && count(plan.leagueMax)
    && plan.leagueMin <= plan.leagueMax && plan.leagueMax <= FRINGE_LEAGUE_MAX ? plan : null;
}

export function cupFirstRotationForSeason(career: CareerState, year = yearAfter(career)): CupFirstRotationPlan | null {
  const plan = readPlan(career.cupFirstRotation);
  return plan?.club === career.currentClub && plan.year === year ? plan : null;
}

export function cupFirstAppearanceChoice(id: string, choice?: string): boolean {
  return id === 'promise' || id === 'bonuses' && choice === 'appearances'
    || id === 'loan' && (choice === 'buy_18' || choice === 'buy_26')
    || id === 'set_pieces' && (choice === 'share_corners' || choice === 'lead_corners');
}

function selectionConflict(career: CareerState, year: number): boolean {
  const programme = career.programme;
  const repair = programme?.coachRepair;
  const plan = programme?.plan;
  return !!reducedRoleForSeason(career, career.currentClub, year)
    || !!(repair?.status === 'agreed' && repair.club === career.currentClub && repair.reviewYear === year)
    || !!(plan?.club === career.currentClub && plan.year === year && plan.choices
      && Object.entries(plan.choices).some(([id, value]) => cupFirstAppearanceChoice(id, value)));
}

function projectedLeagueBand(career: CareerState, year: number, project: LeagueProjection) {
  const { currentClub: club, currentLeague: league } = career;
  if (!label(club) || !Number.isFinite(career.overall) || !count(career.currentClubTier) || career.currentClubTier < 1) return null;
  const tenure = career.seasons.filter(row => row.type === 'playing' && row.club === club).length;
  return project(career.overall, career.currentClubTier, club, tenure, { league, year });
}

function isSignedSenior(career: CareerState): boolean {
  return !career.retired && !career.loan && !career.frozenOut && count(career.contractYearsLeft)
    && career.contractYearsLeft > 0 && label(career.currentClub) && !career.currentClub.endsWith(' Youth');
}

/** Read before the season's own rating growth, using the same band as the choice card. */
export function cupFirstEligibleForReview(career: CareerState, year: number, project: LeagueProjection): boolean {
  const band = projectedLeagueBand(career, year, project);
  return isSignedSenior(career) && !!band && band.max <= FRINGE_LEAGUE_MAX && !selectionConflict(career, year);
}

export function readCupFirstView(career: CareerState, clubs: readonly ClubData[], project: LeagueProjection): CupFirstRotationView {
  const { currentClub: club, currentLeague: league } = career;
  const year = yearAfter(career), plan = cupFirstRotationForSeason(career, year);
  const status = cupFor(cupAssociation(career.currentClubCountry, league, year), year);
  const cup = status.kind === 'NAMED' ? status.name : null;
  const band = projectedLeagueBand(career, year, project);
  const signed = career.phase === 'playing' && isSignedSenior(career);
  const view: Omit<CupFirstRotationView, 'status' | 'reason'> = {
    club, year, cup, leagueMin: band?.min ?? plan?.leagueMin ?? null, leagueMax: band?.max ?? plan?.leagueMax ?? null,
    maxExchanges: MAX_EXCHANGES, canUndo: !career.retired && career.phase === 'playing' && !!readPlan(career.cupFirstRotation),
  };
  const reason = !signed ? 'This choice is for a signed senior player before the next season.'
    : career.cupFirstRotation !== undefined && !plan ? view.canUndo
      ? 'Clear the saved plan to make a choice for this season.' : 'The saved plan format is not supported.'
    : (plan?.cup && plan.cup !== cup) || !hasCupFirstStageCoverage(status, year, club, clubs) ? 'This season has no supported domestic cup draw for the plan.'
    : selectionConflict(career, year) ? 'Another agreement already decides your league appearances.'
    : !band || band.max > FRINGE_LEAGUE_MAX ? 'The coach offers this route to players projected for 22 league appearances or fewer.'
    : undefined;
  return reason ? { ...view, status: 'unavailable', reason } : { ...view, status: plan ? 'planned' : 'available' };
}

export function changeCupFirstRotation(career: CareerState, clubs: readonly ClubData[], enabled: boolean, project: LeagueProjection): CareerState {
  if (career.retired || career.phase !== 'playing' || typeof enabled !== 'boolean') return career;
  if (!enabled) {
    if (!readPlan(career.cupFirstRotation)) return career;
    const next = { ...career };
    delete next.cupFirstRotation;
    return next;
  }
  const view = readCupFirstView(career, clubs, project);
  if (view.status !== 'available') return career;
  return { ...career, cupFirstRotation: { version: 1, club: view.club, year: view.year, cup: view.cup!,
    leagueMin: view.leagueMin!, leagueMax: view.leagueMax! } };
}

export function clearCupFirstRotation(career: CareerState): void {
  if (readPlan(career.cupFirstRotation)) delete career.cupFirstRotation;
}

export function expireStaleCupFirstRotation(career: CareerState): void {
  const plan = readPlan(career.cupFirstRotation);
  if (plan && (plan.club !== career.currentClub || plan.year !== yearAfter(career))) delete career.cupFirstRotation;
}

export function assessCupFirstRotation(
  plan: CupFirstRotationPlan, input: CupRunInput, leagueAppsBefore: number, academyPlaces: number | undefined,
  eligible: boolean, injured: boolean, suspended: boolean,
): CupFirstReview {
  const base = { plan, leagueAppsBefore };
  const availableLeaguePlaces = leagueAppsBefore - placementPlaces(academyPlaces);
  const reason = injured ? 'injury' : suspended ? 'suspension'
    : !eligible ? 'selection-conflict'
    : input.status.kind !== 'NAMED' || input.status.name !== plan.cup ? 'unavailable-cup'
    : availableLeaguePlaces <= 0 ? 'no-league-place' : undefined;
  if (reason) return { ...base, count: 0, reason };
  const depth = cupFirstStageCount(input);
  return depth ? { ...base, count: Math.min(depth, availableLeaguePlaces) as 1 | 2, input }
    : { ...base, count: 0, reason: 'unavailable-cup' };
}

function cupFirstFixtures(run: CupRun | null): CupFirstFixture[] {
  const opening = run?.opening;
  if (!opening) return [];
  const fixtures: CupFirstFixture[] = [{ stage: 'early', opponent: opening.opp,
    home: opening.home, goalsFor: opening.for, goalsAgainst: opening.against }];
  const later = run.stages.find(tie => (tie.stage === 'QF' || tie.stage === 'SF') && tie.opp
    && count(tie.for) && count(tie.against));
  if (later && (later.stage === 'QF' || later.stage === 'SF')) {
    fixtures.push({ stage: later.stage, opponent: later.opp!, home: later.home ?? null,
      goalsFor: later.for!, goalsAgainst: later.against! });
  }
  return fixtures;
}

export function settleCupFirstRotation(career: CareerState, row: SeasonRecord, review?: CupFirstReview): void {
  const plan = cupFirstRotationForSeason(career, row.year);
  if (!plan || row.cupFirstRotation) return;
  const base = { version: 1 as const, club: plan.club, year: plan.year, cup: plan.cup };
  clearCupFirstRotation(career);
  if (row.club !== plan.club && !YEAR_OUT.includes(row.club)) return;
  const run = readCupRun(row);
  const fixtures = review?.count && run?.cup === plan.cup ? cupFirstFixtures(run).slice(0, review.count) : [];
  if (review?.count && fixtures.length === review.count) {
    row.cupFirstRotation = { ...base, status: 'selected', leaguePlacesExchanged: review.count,
      leagueAppsBefore: review.leagueAppsBefore, fixtures };
    return;
  }
  // A rejected cup record never claims a player appearance or retains the provisional exchange.
  if (review?.count) row.leagueApps = review.leagueAppsBefore;
  row.cupFirstRotation = { ...base, status: 'unavailable', leaguePlacesExchanged: 0,
    leagueAppsBefore: recordedLeagueApps(row), fixtures: [],
    reason: review?.reason ?? (review ? 'unavailable-cup' : 'interrupted') };
}

export function readCupFirstRotation(row: SeasonRecord): CupFirstRotationReceipt | null {
  const receipt = row?.cupFirstRotation;
  if (!receipt || receipt.version !== 1 || row.type !== 'playing' || row.year !== receipt.year || row.year < 2026
    || !label(receipt.club) || !label(receipt.cup) || !Array.isArray(receipt.fixtures) || !count(row.apps)) return null;
  const leagueApps = recordedLeagueApps(row);
  if (receipt.status === 'unavailable') {
    if (receipt.leaguePlacesExchanged !== 0 || receipt.fixtures.length || receipt.leagueAppsBefore !== leagueApps
      || (row.club !== receipt.club && !YEAR_OUT.includes(row.club))) return null;
    const valid = receipt.reason === 'injury' ? !!row.injury || !!row.injurySevere
      : receipt.reason === 'suspension' ? count(row.suspensionMatches) && row.suspensionMatches > 0
      : receipt.reason === 'interrupted' ? row.apps === 0 && (row.club === receipt.club || YEAR_OUT.includes(row.club))
      : receipt.reason === 'no-league-place' ? leagueApps !== null && leagueApps <= placementPlaces(row.academySelectionPlaces)
      : receipt.reason === 'unavailable-cup' || receipt.reason === 'selection-conflict';
    return valid ? receipt : null;
  }
  const exchanged = receipt.leaguePlacesExchanged;
  if (receipt.status !== 'selected' || receipt.reason !== undefined || row.club !== receipt.club || row.injury || row.injurySevere
    || (row.suspensionMatches ?? 0) !== 0 || leagueApps === null || (exchanged !== 1 && exchanged !== 2)
    || receipt.leagueAppsBefore !== leagueApps + exchanged || receipt.leagueAppsBefore > row.apps
    || leagueApps < placementPlaces(row.academySelectionPlaces)
    || exchanged !== receipt.fixtures.length) return null;
  const run = readCupRun(row);
  const expected = run?.cup === receipt.cup ? cupFirstFixtures(run).slice(0, exchanged) : [];
  return expected.length === exchanged && expected.every((tie, i) => {
    const held = receipt.fixtures[i];
    return held?.stage === tie.stage && held.opponent === tie.opponent && held.home === tie.home
      && held.goalsFor === tie.goalsFor && held.goalsAgainst === tie.goalsAgainst;
  }) ? receipt : null;
}
