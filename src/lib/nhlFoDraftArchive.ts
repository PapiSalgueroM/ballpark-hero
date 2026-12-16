import { NHL_TEAMS } from '@/data/conquestDataNhl';
import { FO_HISTORY_CAP } from './foSeasonClose';
import { isSimulationWorldId } from './simulationWorldId';
import type { NhlGmPlayer, NhlLeague, NhlPos, NhlProspect } from './nhlFrontOffice';

export type NhlDraftSigning = {
  team: string;
  prospectId: string;
  playerId: string;
  name: string;
  position: NhlPos;
  rightRound: 1 | 2;
};

export type NhlDraftEdition = { v: 1; draftYear: number; signings: NhlDraftSigning[] };
type DraftOutcome = { team: string; prospect: NhlProspect; player: NhlGmPlayer };
type DraftRights = ReadonlyMap<string, readonly number[]>;
const positions: NhlPos[] = ['C', 'W', 'D', 'G'];
const maxSignings = NHL_TEAMS.length * 2 + 10;

export function snapshotNhlDraftRights(league: NhlLeague, teams: string[]): DraftRights {
  return new Map(teams.map(team => [team, [...league.teams[team].picks]]));
}

export function recordNhlDraftSignings(league: NhlLeague, outcomes: DraftOutcome[], rights: DraftRights): NhlDraftSigning[] {
  return outcomes.flatMap(({ team, prospect, player }) => {
    const prior = rights.get(team);
    const club = league.teams[team];
    if (!prior || !club || club.picks.length !== prior.length - 1
      || !club.picks.every((round, i) => round === prior[i + 1])) return [];
    const rightRound = prior[0];
    if ((rightRound !== 1 && rightRound !== 2) || prospect.name !== player.name || prospect.pos !== player.pos) return [];
    return [{ team, prospectId: prospect.id, playerId: player.id, name: player.name, position: player.pos, rightRound }];
  });
}

function isEdition(edition: NhlDraftEdition, league: NhlLeague, world: string, through: number) {
  if (!edition || edition.v !== 1 || !Number.isSafeInteger(edition.draftYear) || edition.draftYear < 1 || edition.draftYear > through
    || !Array.isArray(edition.signings) || !edition.signings.length || edition.signings.length > maxSignings) return false;
  const prefix = `nhl-winter-v1-${world}-${edition.draftYear}-class-`;
  const prospects = new Set<string>();
  for (const row of edition.signings) {
    if (!row || typeof row.team !== 'string' || !Object.prototype.hasOwnProperty.call(league.teams, row.team)
      || typeof row.prospectId !== 'string' || row.prospectId.length > 128 || !row.prospectId.startsWith(prefix)
      || !/^(?:opening|replacement-[1-9]\d*-[012])-[1-9]\d*$/.test(row.prospectId.slice(prefix.length))
      || row.playerId !== `nhl-rookie-${row.prospectId}` || prospects.has(row.prospectId)
      || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 160 || !positions.includes(row.position)
      || (row.rightRound !== 1 && row.rightRound !== 2)) return false;
    prospects.add(row.prospectId);
  }
  return true;
}

function readEditions(league: NhlLeague, world: string | undefined, through: number): NhlDraftEdition[] {
  const archive = league.draftArchive;
  if (league.winterRngVersion !== 1 || !isSimulationWorldId(world) || !Array.isArray(archive) || archive.length > FO_HISTORY_CAP) return [];
  return archive.filter(edition => isEdition(edition, league, world, through)
    && archive.filter(other => other?.draftYear === edition.draftYear).length === 1)
    .sort((left, right) => left.draftYear - right.draftYear);
}

export function readNhlDraftArchive(league: NhlLeague, world: string | undefined): NhlDraftEdition[] {
  return readEditions(league, world, league.season);
}

export function appendNhlDraftArchive(league: NhlLeague, world: string | undefined, signings: NhlDraftSigning[]): void {
  if (!signings.length || league.winterRngVersion !== 1 || !isSimulationWorldId(world)) return;
  const draftYear = league.season + 1;
  const archive = readEditions(league, world, draftYear);
  const prior = archive.find(edition => edition.draftYear === draftYear);
  const edition: NhlDraftEdition = { v: 1, draftYear, signings: [...(prior?.signings ?? []), ...signings] };
  if (isEdition(edition, league, world, draftYear) && signings.every(pick => league.teams[pick.team].players.some(player =>
    player.id === pick.playerId && player.name === pick.name && player.pos === pick.position))) {
    league.draftArchive = [...archive.filter(row => row.draftYear !== draftYear), edition].slice(-FO_HISTORY_CAP);
  }
}
