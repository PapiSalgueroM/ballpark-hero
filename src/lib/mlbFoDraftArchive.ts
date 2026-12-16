import { FO_HISTORY_CAP } from './foSeasonClose';
import { MLB_PLAYER_POSITIONS, type MlbLeague } from './mlbFrontOffice';

export type MlbDraftSigning = {
  team: string;
  prospectId: string;
  playerId: string;
  name: string;
  position: string;
  rightRound: number;
};

export type MlbDraftEdition = { v: 1; draftYear: number; signings: MlbDraftSigning[] };

function isEdition(edition: MlbDraftEdition, league: MlbLeague): boolean {
  if (!edition || edition.v !== 1 || !Number.isSafeInteger(edition.draftYear)
    || edition.draftYear < 1 || edition.draftYear > league.season + 1
    || !Array.isArray(edition.signings) || !edition.signings.length || edition.signings.length > 70) return false;
  const prospects = new Set<string>();
  for (const pick of edition.signings) {
    if (!pick || typeof pick.team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, pick.team)
      || typeof pick.prospectId !== 'string' || !pick.prospectId.length || pick.prospectId.length > 128
      || pick.playerId !== `mlb-rookie-${pick.prospectId}` || prospects.has(pick.prospectId)
      || typeof pick.name !== 'string' || !pick.name.trim() || !MLB_PLAYER_POSITIONS.includes(pick.position)
      || (pick.rightRound !== 1 && pick.rightRound !== 2)) return false;
    prospects.add(pick.prospectId);
  }
  return true;
}

export function readMlbDraftArchive(league: MlbLeague): MlbDraftEdition[] {
  const archive = league.draftArchive;
  if (!Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  const valid = archive.filter(edition => isEdition(edition, league));
  return valid.filter(edition => valid.filter(other => other.draftYear === edition.draftYear).length === 1)
    .sort((left, right) => left.draftYear - right.draftYear);
}

export function appendMlbDraftArchive(league: MlbLeague, signings: MlbDraftSigning[]): void {
  if (!signings.length) return;
  const draftYear = league.season + 1;
  const archive = readMlbDraftArchive(league);
  const prior = archive.find(edition => edition.draftYear === draftYear);
  const edition: MlbDraftEdition = { v: 1, draftYear, signings: [...(prior?.signings ?? []), ...signings] };
  if (isEdition(edition, league) && signings.every(pick => league.teams[pick.team].players.some(player => player.id === pick.playerId
    && player.name === pick.name && player.pos === pick.position))) {
    league.draftArchive = [...archive.filter(entry => entry.draftYear !== draftYear), edition].slice(-FO_HISTORY_CAP);
  }
}
