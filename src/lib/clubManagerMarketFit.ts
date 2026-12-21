import type { CareerState, ClubDef, MarketPlayer, TransferNews } from './clubManager';

/** New manager worlds use the additional sporting checks. No upgrade on
 * load, so a negotiated price, a pending reply or a seeded daily is safe. */
export function usesMarketFit(state: Pick<CareerState, 'marketFit'>) {
  return state.marketFit === true;
}

export function recruitmentScheduled(state: CareerState): boolean {
  return !usesMarketFit(state) && state.marketFitNext === state.season + 1;
}

/** Apply at the next full rollover only, never to an open window. */
export function scheduleRecruitment(state: CareerState, enabled: boolean): CareerState | null {
  if (usesMarketFit(state) || state.sacked || !Number.isSafeInteger(state.season)
    || state.season < 1 || recruitmentScheduled(state) === enabled) return null;
  const next = { ...state };
  if (enabled) next.marketFitNext = state.season + 1;
  else delete next.marketFitNext;
  return next;
}

type Target = Pick<MarketPlayer, 'rating' | 'position' | 'age'>;

/** A first-team player in his prime will not drop down the club tiers.
 * A veteran can move for minutes. A fringe player can step down one level. */
export function acceptsDestination(player: Target, tier: ClubDef['tier'], buyer: ClubDef, rival: boolean): boolean {
  if (rival) return false;
  const drop = buyer.tier - tier;
  if (drop <= 0) return true;
  if (player.age >= 32) return drop <= 2;
  return player.rating < 79 && drop === 1;
}

/** Read only verified, completed permanent moves. The caller checks that
 * the actual player belongs to the club, avoiding a name-only restriction. */
export function recentPermanentMove(log: readonly TransferNews[], season: number, target: Pick<MarketPlayer, 'name' | 'club'>) {
  return log.some(t => t.name === target.name && t.to === target.club && t.from !== target.club && !t.loan
    && (t.season === season || t.season === season - 1));
}

export type RecruitmentReason = 'starter' | 'rotation' | 'prospect' | 'vacancy';

export const recruitmentLabels: Record<RecruitmentReason, string> = {
  starter: 'Upgrade to the starting lineup',
  rotation: 'Competition for a first-team place',
  prospect: 'Developing a young understudy',
  vacancy: 'Cover for an understaffed position',
};

/** Compare a target with the incumbents in his position at the time of the
 * move. Never infer a vacancy from a missing or partial projected team. */
export function recruitmentReason(player: Target, peers: readonly number[], squadSize: number): RecruitmentReason | null {
  const regulars = player.position === 'CB' || player.position === 'CM' ? 2 : 1;
  const ratings = peers.filter(Number.isFinite).sort((a, b) => b - a);
  if (squadSize < 11) return null;
  if (ratings.length < regulars) return 'vacancy';
  const gap = player.rating - ratings[regulars - 1];
  if (gap >= 2) return 'starter';
  if (gap >= -3 && ratings.filter(r => r >= player.rating).length < regulars + 1) return 'rotation';
  if (player.age <= 22 && gap >= -8 && ratings.length < regulars + 2) return 'prospect';
  return null;
}
