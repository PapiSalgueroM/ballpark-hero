import type { CareerState } from './soccerCareerEngine';
import { isSimulationWorldId } from './simulationWorldId';

type Terms = { kind: 'extension' | 'loan' } | { kind: 'transfer'; fee: number };

export type SoccerCareerDeal = Terms & {
  id: string;
  season: number;
  from: string;
  club: string;
  years: number;
  weeklyWage: number;
};

export interface SoccerCareerDealHistory {
  version: 1;
  worldId: string;
  deals: readonly SoccerCareerDeal[];
}

const knownName = (name: unknown): name is string => typeof name === 'string' && name.trim().length > 0;
const moneyAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

function validDeal(deal: SoccerCareerDeal | null, worldId: string, index: number, lastSeason: number): boolean {
  return !!deal && deal.id === `${worldId}:deal:${index + 1}`
    && Number.isSafeInteger(deal.season) && deal.season > 0 && deal.season >= lastSeason
    && knownName(deal.from) && knownName(deal.club)
    && Number.isSafeInteger(deal.years) && deal.years > 0
    && moneyAmount(deal.weeklyWage)
    && (deal.kind === 'transfer' ? moneyAmount(deal.fee)
      : deal.kind === 'extension' ? deal.from === deal.club
        : deal.kind === 'loan' && deal.from !== deal.club && deal.years === 1);
}

export function readSoccerCareerDeals(career: Pick<CareerState, 'playedMatchArchive' | 'dealHistory'>): readonly SoccerCareerDeal[] {
  const worldId = career.playedMatchArchive?.worldId;
  const history = career.dealHistory;
  if (!isSimulationWorldId(worldId) || history?.version !== 1 || history.worldId !== worldId || !Array.isArray(history.deals)) return [];
  if (!history.deals.every((deal, index) => validDeal(deal, worldId, index, history.deals[index - 1]?.season ?? 0))) return [];
  return history.deals;
}

/** Append a user-selected deal to the same candidate save as its accepted terms. */
export function recordSoccerCareerDeal(before: CareerState, next: CareerState, season: number, terms: Terms): CareerState {
  const worldId = before.playedMatchArchive?.worldId;
  if (next === before || !isSimulationWorldId(worldId) || next.playedMatchArchive?.worldId !== worldId) return next;
  const deals = readSoccerCareerDeals(before);
  if (before.dealHistory !== undefined && !deals.length) return next;
  const deal: SoccerCareerDeal = {
    ...terms, id: `${worldId}:deal:${deals.length + 1}`, season, from: before.currentClub, club: next.currentClub,
    years: terms.kind === 'loan' ? 1 : next.contractYearsLeft, weeklyWage: next.weeklyWage,
  };
  if (!validDeal(deal, worldId, deals.length, deals.at(-1)?.season ?? 0)) return next;
  return { ...next, dealHistory: { version: 1, worldId, deals: [...deals, deal] } };
}
