import type { CareerState, CMPlayer } from './clubManager';
import { retireChance } from './clubManagerEras';
import { keyedRng } from './keyedRng';

export type StayBonus = 4 | 12;
export interface VeteranTalk {
  season: number;
  club: string;
  weeks: StayBonus;
  bonus: number;
  accepted: boolean;
}

function committedFounder(player: CMPlayer, career: CareerState) {
  return player.foundingDeal === true && career.season === 1 && career.sandbox === true
    && career.customClub?.name === career.clubName && !player.onLoan;
}

export function veteranCandidate(player: CMPlayer, career: CareerState) {
  if (committedFounder(player, career) && (player.contractYears ?? 0) >= 2) return false;
  return !player.onLoan && Number.isInteger(player.age) && player.age >= 32 && player.age <= 40
    && retireChance(player.age + 1, player.rating, player.position, career.eraId, player.generated || player.isYouth || player.academyGrad ? undefined : player.name) > 0;
}

export function veteranOffer(career: CareerState, player: CMPlayer, weeks: StayBonus) {
  if (!veteranCandidate(player, career) || (weeks !== 4 && weeks !== 12) || player.veteranTalk?.accepted
    || player.veteranTalk?.season === career.season || career.retired || career.live || career.wilderness
    || career.sacked || career.pendingSummary || !Number.isFinite(career.budget) || !Number.isFinite(player.morale)
    || !Number.isInteger(player.contractYears) || (player.contractYears ?? 0) < 2
    || player.wage === undefined || !Number.isSafeInteger(player.wage * 1000) || player.wage <= 0) return null;
  // Wages use thousands per week, budgets use millions.
  const bonus = Math.round(player.wage * 1000 * weeks) / 1_000_000;
  const trusted = (player.apps ?? 0) >= 10;
  const happy = player.morale >= 70;
  const chance = Math.min(90, Math.max(5, 50 - 5 * (player.age - 32)
    + (trusted ? 12 : 0) + (happy ? 8 : player.morale < 45 ? -12 : 0)
    + (weeks === 12 ? 18 : 0) - (player.wantsOut ? 22 : 0)));
  const remaining = Math.round((career.budget - bonus) * 1_000_000) / 1_000_000;
  return { weeks, bonus, chance, trusted, happy, remaining, affordable: remaining >= 0 };
}

export function askVeteranToStay(career: CareerState, playerId: string, weeks: StayBonus): CareerState | null {
  const players = career.squad.filter(p => p.id === playerId);
  if (players.length !== 1) return null;
  const player = players[0];
  const offer = veteranOffer(career, player, weeks);
  if (!offer?.affordable) return null;
  // A player's preference is fixed for this summer. The offer can improve
  // the chance of agreement but cannot grant a second attempt on reload.
  const roll = keyedRng(['cm-veteran-v1', career.worldSeed ?? career.eraId ?? 'now', career.season,
    player.worldRosterKey ?? player.id].join('|'))();
  const accepted = roll * 100 < offer.chance;
  const veteranTalk = { season: career.season, club: career.clubName, weeks, bonus: offer.bonus, accepted };
  return {
    ...career,
    budget: accepted ? offer.remaining : career.budget,
    squad: career.squad.map(p => p === player ? { ...player, veteranTalk } : p),
  };
}

/** Applied once, to the existing retirement check after summer ageing.
 * A transfer, expiry or the age limit still takes precedence. */
export function staysThisSummer(player: CMPlayer, career: CareerState) {
  // Called after ageing and subtracting the season just played. Never
  // extend an expired deal or override the mandatory retirement age.
  if (committedFounder(player, career) && (player.contractYears ?? 0) >= 1 && player.age < 42) return true;
  const talk = player.veteranTalk;
  return !!talk && talk.accepted === true && talk.club === career.clubName && talk.season === career.season
    && (talk.weeks === 4 || talk.weeks === 12) && Number.isFinite(talk.bonus) && talk.bonus > 0
    && !player.onLoan && (player.contractYears ?? 0) >= 1 && player.age >= 33 && player.age <= 41;
}
