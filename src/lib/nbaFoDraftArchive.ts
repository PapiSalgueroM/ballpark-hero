import { FO_HISTORY_CAP } from './foSeasonClose';
import type { GmDraftNight } from './gmDraftNight';
import type { NbaLeague, NbaPos } from './nbaFrontOffice';

export interface NbaEarnedPickReceipt {
  overall: number;
  round: number;
  slot: number;
  team: string;
  prospectId: string;
  playerId: string;
  name: string;
  position: NbaPos;
}

export interface NbaEarnedDraftEdition {
  v: 1;
  draftYear: number;
  firstSlot: number;
  throughSlot: number;
  totalSlots: number;
  selections: NbaEarnedPickReceipt[];
}

export interface NbaOrdinaryPickReceipt {
  team: string;
  prospectId: string;
  playerId: string;
  name: string;
  position: NbaPos;
  rightRound?: number;
}

export interface NbaOrdinaryDraftEdition {
  v: 1;
  draftYear: number;
  selections: NbaOrdinaryPickReceipt[];
}

const isCount = (value: number) => Number.isSafeInteger(value) && value > 0;
const isName = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && value.length <= 128;

function validEdition(edition: NbaEarnedDraftEdition, league: NbaLeague): boolean {
  if (!edition || edition.v !== 1 || !isCount(edition.draftYear) || edition.draftYear > league.season + 1
    || !isCount(edition.firstSlot) || !isCount(edition.throughSlot) || !isCount(edition.totalSlots)
    || edition.firstSlot > edition.throughSlot || edition.throughSlot > edition.totalSlots || edition.totalSlots > 70
    || !Array.isArray(edition.selections) || edition.selections.length > edition.throughSlot - edition.firstSlot + 1) return false;
  const prospects = new Set<string>();
  let previous = edition.firstSlot - 1;
  for (const pick of edition.selections) {
    if (!pick || !isCount(pick.overall) || pick.overall <= previous || pick.overall > edition.throughSlot
      || ![1, 2].includes(pick.round) || !isCount(pick.slot) || pick.slot > pick.overall
      || typeof pick.team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, pick.team)
      || !isName(pick.prospectId) || pick.playerId !== `nba-rookie-${pick.prospectId}` || prospects.has(pick.prospectId)
      || !isName(pick.name) || !['G', 'F', 'C'].includes(pick.position)) return false;
    previous = pick.overall;
    prospects.add(pick.prospectId);
  }
  return true;
}

export function readNbaEarnedDraftArchive(league: NbaLeague): NbaEarnedDraftEdition[] {
  const archive = league.earnedDraftArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.filter(edition => validEdition(edition, league));
  return valid.filter(edition => valid.filter(other => other.draftYear === edition.draftYear).length === 1)
    .sort((left, right) => left.draftYear - right.draftYear);
}

/** The board calls this on its pending league copy before the earned command is saved. */
export function appendNbaEarnedDraftArchive(league: NbaLeague, previousSlots: number, night: GmDraftNight, selections: NbaEarnedPickReceipt[]): void {
  if (night.made <= previousSlots) return;
  const draftYear = night.order.draftYear;
  const archive = readNbaEarnedDraftArchive(league);
  const prior = archive.find(edition => edition.draftYear === draftYear);
  if (prior && (prior.throughSlot !== previousSlots || prior.totalSlots !== night.slots.length)) return;
  const edition: NbaEarnedDraftEdition = {
    v: 1, draftYear, firstSlot: prior?.firstSlot ?? previousSlots + 1, throughSlot: night.made, totalSlots: night.slots.length,
    selections: [...(prior?.selections ?? []), ...selections],
  };
  if (validEdition(edition, league)) {
    league.earnedDraftArchive = [...archive.filter(entry => entry.draftYear !== draftYear), edition].slice(-FO_HISTORY_CAP);
  }
}

function validOrdinaryEdition(edition: NbaOrdinaryDraftEdition, league: NbaLeague): boolean {
  if (!edition || edition.v !== 1 || !isCount(edition.draftYear) || edition.draftYear > league.season + 1
    || !Array.isArray(edition.selections) || !edition.selections.length || edition.selections.length > 70) return false;
  const prospects = new Set<string>();
  for (const pick of edition.selections) {
    if (!pick || typeof pick.team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, pick.team)
      || !isName(pick.prospectId) || pick.playerId !== `nba-rookie-${pick.prospectId}` || prospects.has(pick.prospectId)
      || !isName(pick.name) || !['G', 'F', 'C'].includes(pick.position)
      || (pick.rightRound !== undefined && ![1, 2].includes(pick.rightRound))) return false;
    prospects.add(pick.prospectId);
  }
  return true;
}

export function readNbaOrdinaryDraftArchive(league: NbaLeague): NbaOrdinaryDraftEdition[] {
  const archive = league.ordinaryDraftArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.filter(edition => validOrdinaryEdition(edition, league));
  return valid.filter(edition => valid.filter(other => other.draftYear === edition.draftYear).length === 1)
    .sort((left, right) => left.draftYear - right.draftYear);
}

export function appendNbaOrdinaryDraftArchive(league: NbaLeague, selections: NbaOrdinaryPickReceipt[]): void {
  if (!selections.length) return;
  const draftYear = league.season + 1;
  if (!selections.every(pick => league.teams[pick.team]?.players.some(player => player.id === pick.playerId
    && player.rookieSeason === draftYear && player.name === pick.name && player.pos === pick.position))) return;
  const archive = readNbaOrdinaryDraftArchive(league);
  const prior = archive.find(edition => edition.draftYear === draftYear);
  const edition: NbaOrdinaryDraftEdition = { v: 1, draftYear, selections: [...(prior?.selections ?? []), ...selections] };
  if (validOrdinaryEdition(edition, league)) {
    league.ordinaryDraftArchive = [...archive.filter(entry => entry.draftYear !== draftYear), edition].slice(-FO_HISTORY_CAP);
  }
}
