import { keyedRng } from './keyedRng';
import type { UCLKnockoutMatch, UCLResult } from './soccerCareerEngine';

export const CONTINENTAL_FINAL_DIRECTIONS = ['left', 'centre', 'right'] as const;
export type ContinentalFinalDirection = typeof CONTINENTAL_FINAL_DIRECTIONS[number];
type Score = [number, number];

export interface ContinentalFinalPreview {
  id: string;
  year: number;
  club: string;
  opponent: string;
  competition: string;
  scoreAt90: Score;
  scoreAfterExtraTime: Score;
  penaltiesBefore: Score;
  round: 5;
  keeperLean: 'left' | 'right';
}

export interface ContinentalFinalReceipt extends ContinentalFinalPreview {
  version: 1;
  seed: number;
  choice: ContinentalFinalDirection;
  keeperRead: ContinentalFinalDirection;
  scored: boolean;
  penalties: Score;
  won: boolean;
}

const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const label = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
const isSeed = (value: unknown): value is number => count(value) && value < 0x100000000;
const scoreIs = (value: unknown, expected: Score): boolean =>
  Array.isArray(value) && value.length === 2 && value[0] === expected[0] && value[1] === expected[1];

export function isContinentalFinalDirection(value: unknown): value is ContinentalFinalDirection {
  return value === 'left' || value === 'centre' || value === 'right';
}

function tiedUefaFinal(campaign: UCLResult, club: string): UCLKnockoutMatch | null {
  if (!campaign || !label(club) || campaign.qualified !== true || campaign.cup !== 'ucl' || !label(campaign.competition)
    || !Array.isArray(campaign.matches) || campaign.matches.filter(row => row?.round === 'Final').length !== 1) return null;
  const final = campaign.matches[campaign.matches.length - 1];
  if (!final || final.round !== 'Final' || final.leg !== 1 || final.home !== false || !label(final.opponent)
    || final.opponent === 'Unknown FC' || final.opponent.toLowerCase().trim() === club.toLowerCase().trim()
    || final.decidedBy !== 'penalties' || final.afterExtraTime !== true
    || !count(final.goalsFor) || final.goalsFor !== final.goalsAgainst || final.aggFor !== final.goalsFor || final.aggAgainst !== final.goalsAgainst
    || !count(final.etFor) || final.etFor !== final.etAgainst || final.etFor > final.goalsFor
    || !count(final.pensFor) || !count(final.pensAgainst) || final.pensFor === final.pensAgainst
    || final.won !== (final.pensFor > final.pensAgainst)
    || campaign.result !== (final.won ? 'Winner' : 'Final')) return null;
  return final;
}

export function previewContinentalFinal(campaign: UCLResult, year: number, club: string, seed: number): ContinentalFinalPreview | null {
  const final = tiedUefaFinal(campaign, club);
  if (!final || !count(year) || !isSeed(seed)
    || final.pensFor! < 2 || final.pensAgainst! < 1 || Math.max(final.pensFor!, final.pensAgainst!) > 5
    || Math.abs(final.pensFor! - final.pensAgainst!) !== 1) return null;
  // The opposition took five, our club took four. Our last legal kick either changes the winner or sends it to sudden death.
  const penaltiesBefore: Score = [Math.min(final.pensFor!, final.pensAgainst!), final.pensAgainst!];
  const scoreAt90: Score = [final.goalsFor - final.etFor!, final.goalsAgainst - final.etAgainst!];
  const scoreAfterExtraTime: Score = [final.goalsFor, final.goalsAgainst];
  const key = JSON.stringify([1, seed, year, club, final.opponent, campaign.competition, scoreAt90, scoreAfterExtraTime, penaltiesBefore]);
  const id = 'continent-final-' + Math.floor(keyedRng(key)() * 0x100000000).toString(36);
  return {
    id, year, club, opponent: final.opponent, competition: campaign.competition!, scoreAt90, scoreAfterExtraTime,
    penaltiesBefore, round: 5, keeperLean: keyedRng(id + '|tendency')() < 0.5 ? 'left' : 'right',
  };
}

export function playContinentalFinal(
  campaign: UCLResult, year: number, club: string, seed: number, id: string, choice: ContinentalFinalDirection,
): UCLResult | null {
  const preview = previewContinentalFinal(campaign, year, club, seed);
  if (!preview || preview.id !== id || !isContinentalFinalDirection(choice)) return null;
  const read = keyedRng(id + '|keeper')();
  const keeperRead = read < 0.60 ? preview.keeperLean : read < 0.78 ? 'centre' : preview.keeperLean === 'left' ? 'right' : 'left';
  const scored = keyedRng(id + '|kick')() < (choice === keeperRead ? 0.40 : choice === 'centre' ? 0.65 : 0.85);
  const penalties = shootoutRounds(preview, scored).at(-1)!;
  const won = penalties[0] > penalties[1];
  const finalKick: ContinentalFinalReceipt = { ...preview, version: 1, seed, choice, keeperRead, scored, penalties, won };
  const final = { ...campaign.matches[campaign.matches.length - 1], pensFor: penalties[0], pensAgainst: penalties[1], won };
  return { ...campaign, matches: [...campaign.matches.slice(0, -1), final], result: won ? 'Winner' : 'Final', finalKick };
}

// The first four rounds and the opponent's fifth attempt were saved as a
// single score. Only the player's fifth kick and later pairs can be replayed.
function shootoutRounds(preview: ContinentalFinalPreview, scored: boolean): Score[] {
  const penalties: Score = [preview.penaltiesBefore[0] + Number(scored), preview.penaltiesBefore[1]];
  const rounds: Score[] = [[...penalties]];
  const suddenDeath = keyedRng(preview.id + '|sudden-death');
  for (let pair = 0; penalties[0] === penalties[1] && pair < 24; pair++) {
    penalties[0] += Number(suddenDeath() < 0.75);
    penalties[1] += Number(suddenDeath() < 0.75);
    rounds.push([...penalties]);
  }
  if (penalties[0] === penalties[1]) {
    penalties[suddenDeath() < 0.5 ? 0 : 1]++;
    rounds.push(penalties);
  }
  return rounds;
}

export function continentalShootoutReplay(campaign: UCLResult, year: number, club: string) {
  const kick = verifiedContinentalFinalKick(campaign, year, club);
  return kick ? { kick, rounds: shootoutRounds(kick, kick.scored) } : null;
}

export function verifiedContinentalFinalKick(campaign: UCLResult, year: number, club: string): ContinentalFinalReceipt | null {
  const final = tiedUefaFinal(campaign, club);
  const receipt = campaign?.finalKick;
  if (!final || campaign.seasonYear !== year || campaign.club !== club || !receipt || receipt.version !== 1
    || !isSeed(receipt.seed) || !isContinentalFinalDirection(receipt.choice)
    || !Array.isArray(receipt.penaltiesBefore) || receipt.penaltiesBefore.length !== 2) return null;
  const [beforeFor, beforeAgainst] = receipt.penaltiesBefore;
  if (!count(beforeFor) || !count(beforeAgainst) || beforeAgainst - beforeFor < 0 || beforeAgainst - beforeFor > 1) return null;
  const legacyFor = beforeFor + Number(beforeFor === beforeAgainst);
  const legacyWon = legacyFor > beforeAgainst;
  const legacy: UCLResult = {
    ...campaign,
    matches: [...campaign.matches.slice(0, -1), { ...final, pensFor: legacyFor, pensAgainst: beforeAgainst, won: legacyWon }],
    result: legacyWon ? 'Winner' : 'Final',
  };
  const verified = playContinentalFinal(legacy, year, club, receipt.seed, receipt.id, receipt.choice)?.finalKick;
  return verified && receipt.year === year && receipt.club === club && receipt.opponent === verified.opponent
    && receipt.competition === verified.competition && receipt.round === verified.round && receipt.keeperLean === verified.keeperLean
    && receipt.keeperRead === verified.keeperRead && receipt.scored === verified.scored && receipt.won === verified.won
    && scoreIs(receipt.scoreAt90, verified.scoreAt90) && scoreIs(receipt.scoreAfterExtraTime, verified.scoreAfterExtraTime)
    && scoreIs(receipt.penalties, verified.penalties) && scoreIs([final.pensFor, final.pensAgainst], verified.penalties) ? verified : null;
}
