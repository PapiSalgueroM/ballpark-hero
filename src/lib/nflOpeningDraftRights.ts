import { NFL_2027_FIXED_TRANSFERS, NFL_2027_LINKED_PICKS, NFL_2027_PENDING_PICKS } from '@/data/nfl2027PickOwnership';
import { pickKey, pickKind, type GmPick, type GmPickLedger } from './gmPicks';

/** The first simulated season closes immediately before the 2027 draft. */
export const NFL_OPENING_DRAFT_SEASON = 2026;

const originKey = (round: number, club: string) => `${round}:${club}`;

function openingRight(pick: GmPick) {
  return pick.year === NFL_OPENING_DRAFT_SEASON && pickKind(pick) === 'std' && !pick.origUnknown;
}

function linkedGroup(pick: GmPick) {
  if (!openingRight(pick)) return;
  return NFL_2027_LINKED_PICKS.find(group =>
    group.round === pick.round && group.originalTeams.some(club => club === pick.orig));
}

export function isNflLinkedOpeningPick(pick: GmPick): boolean {
  return !!linkedGroup(pick);
}

export function nflOpeningPickNote(pick: GmPick, linkedUndecided = false): string | undefined {
  if (!openingRight(pick)) return;
  const group = linkedUndecided ? linkedGroup(pick) : undefined;
  if (group) return `Earlier of ${group.originalTeams.join(' or ')} goes to ${group.earlierOwner}. ${group.laterOwner} keeps the later pick.`;
  return NFL_2027_PENDING_PICKS.find(([round, club]) => round === pick.round && club === pick.orig)?.[2];
}

export function seedNflOpeningDraftRights(ledger: GmPickLedger): GmPickLedger {
  const owners = new Map<string, string>();
  for (const [round, club, owner] of NFL_2027_FIXED_TRANSFERS) owners.set(originKey(round, club), owner);
  for (const [round, club, , owner] of NFL_2027_PENDING_PICKS) if (owner) owners.set(originKey(round, club), owner);
  for (const group of NFL_2027_LINKED_PICKS) {
    owners.set(originKey(group.round, group.originalTeams[0]), group.earlierOwner);
    owners.set(originKey(group.round, group.originalTeams[1]), group.laterOwner);
  }
  return { ...ledger, picks: ledger.picks.map(pick => {
    const owner = openingRight(pick) ? owners.get(originKey(pick.round, pick.orig)) : undefined;
    return owner ? { ...pick, holder: owner } : pick;
  }) };
}

export function resolveNflOpeningPicks(ledger: GmPickLedger, season: number, orders: readonly (readonly string[])[]): GmPickLedger {
  if (season !== NFL_OPENING_DRAFT_SEASON) return ledger;
  const owners = new Map<string, string>();
  for (const group of NFL_2027_LINKED_PICKS) {
    const pair = orders[group.round - 1]?.filter(club => group.originalTeams.some(origin => origin === club));
    if (pair?.length !== 2 || pair[0] === pair[1]) continue;
    owners.set(originKey(group.round, pair[0]), group.earlierOwner);
    owners.set(originKey(group.round, pair[1]), group.laterOwner);
  }
  return { ...ledger, picks: ledger.picks.map(pick => {
    const owner = openingRight(pick) ? owners.get(originKey(pick.round, pick.orig)) : undefined;
    return owner ? { ...pick, holder: owner } : pick;
  }) };
}

export function isNflLinkedOpeningPickKey(key: string): boolean {
  return NFL_2027_LINKED_PICKS.some(({ round, originalTeams }) => originalTeams.some(orig =>
    key === pickKey({ year: NFL_OPENING_DRAFT_SEASON, round, orig })));
}
