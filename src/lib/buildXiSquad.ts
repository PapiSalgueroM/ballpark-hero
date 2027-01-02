import { nationSearchTerm, nationSquadTerm } from '@/data/lineupTeams';
import { buildXiNamesake } from '@/lib/buildXiPlayers';
import { normalizeName, type PlayerEntity } from '@/lib/playerSearch';
import { SLOT_ALLOWED_BY_ROLE } from '@/lib/positionFit';
import { normalizePosition } from '@/lib/squadShape';
import type { PickMeta, PositionRole, TeamAssignment } from '@/types/lineupBuilder';

type SquadRow = {
  player_name: string;
  nationality: string;
  date_of_birth: string;
  world_cup_year: number;
  caps: number;
};

export type WorldCupSquad = { team: string; births: Map<string, string> };

// World Cup squads include Italy's earlier tournaments. Use the same
// calendar and market age check as Player Bingo. The scraped club and
// position columns on older squads are unreliable, so never read them.
export function worldCupSquad(team: string, rows: SquadRow[]): WorldCupSquad {
  const births = new Map<string, string>();
  const capped = new Set<string>();
  const ambiguous = new Set<string>();
  for (const row of rows) {
    if (row.nationality !== nationSquadTerm(team) || ![2010, 2014, 2018, 2022, 2026].includes(row.world_cup_year)
      || typeof row.player_name !== 'string') continue;
    const name = normalizeName(row.player_name.replace(/\([^)]*\)/g, ' '));
    const dob = row.date_of_birth;
    if (!name || ambiguous.has(name)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || !Number.isFinite(Date.parse(dob))
      || new Date(dob).toISOString().slice(0, 10) !== dob || (births.has(name) && births.get(name) !== dob)) {
      births.delete(name);
      ambiguous.add(name);
      continue;
    }
    births.set(name, dob);
    if (Number.isInteger(row.caps) && row.caps > 0) capped.add(name);
  }
  for (const name of births.keys()) if (!capped.has(name)) births.delete(name);
  return { team, births };
}

export function squadPickVerifies(team: TeamAssignment, role: PositionRole, name: string, pick?: PickMeta, squad?: WorldCupSquad) {
  if (!team.isNation || squad?.team !== team.name || !pick?.rawName || !pick.rawPosition
    || pick.nationality !== nationSearchTerm(team.name) || normalizeName(pick.rawName) !== normalizeName(name)
    || !pick.recordId || !Number.isSafeInteger(pick.recordId) || pick.recordId <= 0 || buildXiNamesake(name, pick)) return false;
  const position = normalizePosition(pick.rawPosition.trim());
  const birth = squad.births.get(normalizeName(pick.rawName));
  const { year, age } = pick;
  if (!birth || !position || !SLOT_ALLOWED_BY_ROLE[role].includes(position)
    || !year || !age || age <= 0 || !Number.isInteger(year) || !Number.isInteger(age)) return false;
  const birthYear = Number(birth.slice(0, 4));
  return year - age === birthYear || year - age - 1 === birthYear;
}

export function selectedPick(entity: PlayerEntity): PickMeta {
  const { position, recordId, club, nationality, value, age, year } = entity.meta;
  const raw = typeof position === 'string' ? position : undefined;
  return {
    rawName: entity.rawName, rawPosition: raw,
    position: (raw ? normalizePosition(raw.trim()) : null) ?? undefined,
    club, nationality,
    value: typeof value === 'number' ? value : undefined,
    age: typeof age === 'number' ? age : undefined,
    year: typeof year === 'number' ? year : undefined,
    recordId: typeof recordId === 'number' && Number.isSafeInteger(recordId) && recordId > 0 ? recordId : undefined,
  };
}
