import { parseIsoDate } from './calDate';
import {
  readSimulationCompetitionRules, validSimulationRound,
  type FrontOfficeCompetitionEdition, type SimulationCompetitionEdition,
} from './simulationCompetitionRules';
import { isSimulationWorldId } from './simulationWorldId';

interface MatchFixture {
  id: string;
  stage: 'regular' | 'postseason';
  round: number;
  /** The simulated calendar day supplied by the original fixture, when available. */
  date?: string;
  home: string;
  away: string;
}

interface MatchRow extends MatchFixture {
  homeScore: number | null;
  awayScore: number | null;
  decision?: { method: 'penalties'; winner: string };
}

type ScoredCompetitionEdition = Exclude<SimulationCompetitionEdition, FrontOfficeCompetitionEdition>;

/** Read view of an outcome already settled by its original sport engine. */
export interface MatchCompletedV1 extends MatchRow {
  kind: 'MatchCompleted';
  version: 1;
  edition: ScoredCompetitionEdition;
  homeScore: number;
  awayScore: number;
}

/** An accepted simulation outcome stored alongside the engine snapshot. */
export interface MatchCompletedEventV1 {
  kind: 'MatchCompleted';
  version: 1;
  id: string;
  worldId: string;
  actor: { kind: 'athlete' | 'front-office'; id: string };
  subject: { kind: 'match'; id: string };
  timestamp: { season: number; round: number; date?: string };
  source: { adapter: string; edition: string; rulesetVersion?: string; commandId: string; action: string };
  references: { homeClub: string; awayClub: string };
  payload: MatchCompletedV1;
}

export interface SimulationMatchHistory {
  worldId: string;
  events: readonly MatchCompletedEventV1[];
}

type MatchOutcomeRow = Omit<MatchFixture, 'date' | 'stage'> & { winner: string; overtime?: boolean };

/** Winner and overtime evidence from an engine that settles matches without scores. */
export interface MatchOutcomeV1 extends MatchOutcomeRow {
  kind: 'MatchOutcome';
  version: 1;
  stage: 'regular';
  edition: FrontOfficeCompetitionEdition;
}

function isScore(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

function validFixtureDate(date: unknown): boolean {
  if (date === undefined) return true;
  if (typeof date !== 'string') return false;
  try { parseIsoDate(date); return true; } catch { return false; }
}

function validFixtureCoordinates(
  rules: NonNullable<ReturnType<typeof readSimulationCompetitionRules>>, season: number, row: MatchFixture,
): boolean {
  return validSimulationRound(rules, season, row.stage, row.round)
    && typeof row.id === 'string' && !!row.id.trim() && typeof row.home === 'string' && !!row.home.trim()
    && typeof row.away === 'string' && !!row.away.trim() && row.home.trim() !== row.away.trim() && validFixtureDate(row.date);
}

function isFrontOfficeEdition(edition: SimulationCompetitionEdition): edition is FrontOfficeCompetitionEdition {
  return edition.competition === 'mlb-front-office' || edition.competition === 'nhl-front-office';
}

/** Fixture IDs are scoped to the edition and save supplying these rows. */
export function indexCompletedMatches(edition: ScoredCompetitionEdition, rows: readonly MatchRow[]): ReadonlyMap<string, MatchCompletedV1> {
  const rules = readSimulationCompetitionRules(edition);
  if (!rules || isFrontOfficeEdition(edition)) throw new Error('Invalid competition edition.');
  const seen = new Set<string>();
  const completed = new Map<string, MatchCompletedV1>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new Error(`Duplicate fixture ${row.id}.`);
    if (!validFixtureCoordinates(rules, edition.startYear, row)) {
      throw new Error(`Invalid fixture coordinates for ${row.id}.`);
    }
    seen.add(row.id);
    const { homeScore, awayScore, decision } = row;
    if (homeScore === null && awayScore === null && decision === undefined) continue;
    const tied = homeScore === awayScore;
    const validDecision = decision === undefined ? rules.allowsDraw || !tied
      : rules.decidingPenalties === true && tied && decision?.method === 'penalties'
        && (decision.winner === row.home || decision.winner === row.away);
    if (!isScore(homeScore) || !isScore(awayScore) || !validDecision) {
      throw new Error(`Incomplete or invalid score for ${row.id}.`);
    }
    completed.set(row.id, { ...row, kind: 'MatchCompleted', version: 1, edition, homeScore, awayScore });
  }
  return completed;
}

/** Optional round details are withheld together if one fixture is inconsistent. */
export function readCompletedMatchOutcomes(
  edition: FrontOfficeCompetitionEdition, rows: readonly MatchOutcomeRow[],
): readonly MatchOutcomeV1[] | undefined {
  const rules = readSimulationCompetitionRules(edition);
  if (!rules || !isFrontOfficeEdition(edition) || (edition.worldId !== undefined && !isSimulationWorldId(edition.worldId))) return undefined;
  const seen = new Set<string>();
  const outcomes: MatchOutcomeV1[] = [];
  for (const { id, round, home, away, winner, overtime } of rows) {
    const fixture = { id, round, home, away, stage: 'regular' } as const;
    if (seen.has(id) || !validFixtureCoordinates(rules, edition.startYear, fixture)
      || (winner !== home && winner !== away)
      || (edition.competition === 'nhl-front-office' ? typeof overtime !== 'boolean' : overtime !== undefined)) return undefined;
    seen.add(id);
    outcomes.push({ ...fixture, kind: 'MatchOutcome', version: 1, edition, winner, ...(overtime === undefined ? {} : { overtime }) });
  }
  return outcomes;
}
