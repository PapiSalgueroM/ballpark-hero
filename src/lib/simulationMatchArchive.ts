import { parseIsoDate } from './calDate';
import { readSimulationCompetitionRules, validSimulationRound, type SimulationCompetitionEdition } from './simulationCompetitionRules';

interface MatchRow {
  id: string;
  stage: 'regular' | 'postseason';
  round: number;
  /** The simulated calendar day supplied by the original fixture, when available. */
  date?: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
}

/** Read view of an outcome already settled by its original sport engine. */
export interface MatchCompletedV1 extends MatchRow {
  kind: 'MatchCompleted';
  version: 1;
  edition: SimulationCompetitionEdition;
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

function isScore(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

function validFixtureDate(date: unknown): boolean {
  if (date === undefined) return true;
  if (typeof date !== 'string') return false;
  try { parseIsoDate(date); return true; } catch { return false; }
}

/** Fixture IDs are scoped to the edition and save supplying these rows. */
export function indexCompletedMatches(edition: SimulationCompetitionEdition, rows: readonly MatchRow[]): ReadonlyMap<string, MatchCompletedV1> {
  const rules = readSimulationCompetitionRules(edition);
  if (!rules) throw new Error('Invalid competition edition.');
  const seen = new Set<string>();
  const completed = new Map<string, MatchCompletedV1>();
  for (const row of rows) {
    if (seen.has(row.id)) throw new Error(`Duplicate fixture ${row.id}.`);
    if (!validSimulationRound(rules, edition.startYear, row.stage, row.round)
      || typeof row.id !== 'string' || !row.id.trim() || typeof row.home !== 'string' || !row.home.trim()
      || typeof row.away !== 'string' || !row.away.trim() || row.home.trim() === row.away.trim() || !validFixtureDate(row.date)) {
      throw new Error(`Invalid fixture coordinates for ${row.id}.`);
    }
    seen.add(row.id);
    const { homeScore, awayScore } = row;
    if (homeScore === null && awayScore === null) continue;
    if (!isScore(homeScore) || !isScore(awayScore) || (!rules.allowsDraw && homeScore === awayScore)) {
      throw new Error(`Incomplete or invalid score for ${row.id}.`);
    }
    completed.set(row.id, { ...row, kind: 'MatchCompleted', version: 1, edition, homeScore, awayScore });
  }
  return completed;
}
