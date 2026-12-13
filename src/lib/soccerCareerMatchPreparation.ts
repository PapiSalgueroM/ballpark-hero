import type { PlayedLeagueAppearance } from './soccerCareerPlayedLeague';
import { PLAYED_SOCCER_FORMAT } from './simulationCompetitionRules';

export const PLAYED_LEAGUE_PREPARATION = 'premier-league-player-preparation-v1';
export const PLAYED_LEAGUE_PREPARATION_V2 = 'premier-league-player-preparation-v2';
export const PLAYED_LEAGUE_PREPARATION_V3 = 'premier-league-player-preparation-v3';
export const PLAYER_PREPARATION_ROUNDS = 3;
export const PLAYER_PREPARATION_TRUST_LIMIT = 2;

export type PlayerPreparationPolicy =
  | typeof PLAYED_LEAGUE_PREPARATION | typeof PLAYED_LEAGUE_PREPARATION_V2 | typeof PLAYED_LEAGUE_PREPARATION_V3;

export function isPlayerPreparationPolicy(policy: unknown): policy is PlayerPreparationPolicy {
  return policy === PLAYED_LEAGUE_PREPARATION || policy === PLAYED_LEAGUE_PREPARATION_V2 || policy === PLAYED_LEAGUE_PREPARATION_V3;
}

export function playerPreparationRounds(policy: PlayerPreparationPolicy): number {
  if (policy === PLAYED_LEAGUE_PREPARATION_V3) return PLAYED_SOCCER_FORMAT['Premier League'].regularRounds;
  return policy === PLAYED_LEAGUE_PREPARATION_V2 ? 6 : PLAYER_PREPARATION_ROUNDS;
}

export function canSkipPlayerPreparation(policy: PlayerPreparationPolicy, round: number): boolean {
  return policy === PLAYED_LEAGUE_PREPARATION_V3 && round > playerPreparationRounds(PLAYED_LEAGUE_PREPARATION_V2);
}

export type PlayerPreparationChoice = 'train' | 'recover';
export type PlayerPreparationStatus = 'starter' | 'bench' | 'out';
export type PlayerPreparationReason =
  | 'unavailable' | 'outside-chapter' | 'invalid-input'
  | 'role-training' | 'recovery' | 'coach-trust' | 'heavy-load' | 'usual-role' | 'competition';

export interface PlayerPreparationInput {
  round: number;
  available: boolean;
  position: string;
  baseline: PlayerPreparationStatus;
  trust: number;
  previousMinutes: number;
  choice: PlayerPreparationChoice;
  /** Supplied unit draws in [0, 1). Lower draws favor selection and entry. */
  selectionDraw: number;
  cameoDraw: number;
}

export interface PlayerPreparationResult {
  status: PlayerPreparationStatus;
  appearance: PlayedLeagueAppearance | null;
  reason: PlayerPreparationReason;
}

// Modeled chances. The baseline already reflects the season's ability and role plan.
const START_CHANCE = { starter: 0.68, bench: 0.16, out: 0.03 } as const;
const SQUAD_CHANCE = { starter: 0.92, bench: 0.67, out: 0.22 } as const;

function isUnitDraw(draw: number): boolean {
  return Number.isFinite(draw) && draw >= 0 && draw < 1;
}

function selectStatus(baseline: PlayerPreparationStatus, adjustment: number, draw: number): PlayerPreparationStatus {
  if (draw < START_CHANCE[baseline] + adjustment) return 'starter';
  return draw < SQUAD_CHANCE[baseline] + adjustment ? 'bench' : 'out';
}

function preparationEffect(choice: PlayerPreparationChoice, load: number): number {
  return choice === 'train' ? 0.12 - 0.14 * load : 0.02 + 0.08 * load;
}

function selectionReason(input: PlayerPreparationInput, status: PlayerPreparationStatus, load: number, trustEffect: number): PlayerPreparationReason {
  const { baseline, choice, selectionDraw } = input;
  const loadPenalty = 0.12 * load;
  const preparation = preparationEffect(choice, load);
  if (selectStatus(baseline, trustEffect - loadPenalty, selectionDraw) !== status) {
    if (preparation < 0) return 'heavy-load';
    return choice === 'train' ? 'role-training' : 'recovery';
  }
  if (selectStatus(baseline, preparation - loadPenalty, selectionDraw) !== status) return 'coach-trust';
  if (selectStatus(baseline, preparationEffect(choice, 0) + trustEffect, selectionDraw) !== status) return 'heavy-load';
  return status === 'out' ? 'competition' : 'usual-role';
}

export function choosePreparedAppearance(input: Readonly<PlayerPreparationInput>,
  policy: PlayerPreparationPolicy = PLAYED_LEAGUE_PREPARATION): PlayerPreparationResult {
  if (!Number.isInteger(input.round) || input.round < 1 || input.round > playerPreparationRounds(policy)) {
    return { status: 'out', appearance: null, reason: 'outside-chapter' };
  }
  if (!input.available) return { status: 'out', appearance: null, reason: 'unavailable' };
  if (!isUnitDraw(input.selectionDraw) || !isUnitDraw(input.cameoDraw)
    || !Number.isFinite(input.trust) || !Number.isFinite(input.previousMinutes)) {
    return { status: 'out', appearance: null, reason: 'invalid-input' };
  }

  const load = Math.max(0, Math.min(90, input.previousMinutes)) / 90;
  const trust = Math.max(-PLAYER_PREPARATION_TRUST_LIMIT, Math.min(PLAYER_PREPARATION_TRUST_LIMIT, input.trust));
  const trustEffect = 0.08 * trust;
  const adjustment = trustEffect + preparationEffect(input.choice, load) - 0.12 * load;
  const status = selectStatus(input.baseline, adjustment, input.selectionDraw);
  const reason = selectionReason(input, status, load, trustEffect);
  if (status === 'starter') return { status, appearance: { onAt: 1, offAt: 91 }, reason };
  if (status === 'out' || input.position === 'GK') return { status, appearance: null, reason };

  const preparation = input.choice === 'recover' ? 0.08 * load : 0.05 * (1 - load);
  const cameoChance = Math.max(0.25, Math.min(0.90, 0.64 + trustEffect + preparation - 0.22 * load));
  if (input.cameoDraw >= cameoChance) return { status, appearance: null, reason };

  // Within an earned cameo, spread entry minutes across 66 to 80 with the same draw.
  const onAt = 66 + Math.min(14, Math.floor(15 * input.cameoDraw / cameoChance));
  return { status, appearance: { onAt, offAt: 91 }, reason };
}
