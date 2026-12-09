import { CLUB_SQUADS, CLUB_DATA_NAME, CLUB_SQUAD_YEARS } from '@/data/clubSquads';
import { clubKeyOf } from '@/data/clubRivalries';
import { MAN_UNITED_OPENING_2026 } from '@/data/soccerCareerManUnitedOpening2026';
import { CHELSEA_OPENING_2026 } from '@/data/soccerCareerChelseaOpening2026';
import { DEPTH_OPENING_2026 } from '@/data/soccerCareerDepthOpening2026';
import { VERIFIED_FIELD_OPENING_2026 } from '@/data/soccerCareerVerifiedFieldOpening2026';
import { keyedRng } from './keyedRng';
import { SQUAD_SOURCE_RECORD, type OpeningPlayer, type SquadGroup, type SquadMan } from './soccerClubSquadTypes';
import { genClubSquad, squadCentre, type GenQuery } from './soccerClubSquadGen';

const GROUP_OF: Record<string, SquadGroup> = {
  GK: 'GK',
  CB: 'DEF', LB: 'DEF', RB: 'DEF',
  CDM: 'MID', CM: 'MID', CAM: 'MID', LM: 'MID', RM: 'MID',
  LW: 'ATT', RW: 'ATT', ST: 'ATT', CF: 'ATT',
};

export function groupOf(pos: string): SquadGroup {
  return GROUP_OF[pos] ?? 'MID';
}

const cache = new Map<string, SquadMan[] | null>();

/**
 * One baked row, best first, or null when we have no honest answer. Never
 * throws and never invents. `year` is the row's own key, which is the year
 * its season ENDED in (see seasonSquad): callers that hold a season use
 * seasonSquad, and only the checks that walk the baked rows call this.
 */
export function clubSquad(club: string, year: number): SquadMan[] | null {
  if (!club || !Number.isFinite(year)) return null;
  if (year < CLUB_SQUAD_YEARS.first || year > CLUB_SQUAD_YEARS.last) return null;
  const dataName = CLUB_DATA_NAME[club];
  if (!dataName) return null;
  const key = `${dataName}|${year}`;
  if (cache.has(key)) return cache.get(key) ?? null;
  const blob = CLUB_SQUADS[key];
  if (!blob) { cache.set(key, null); return null; }
  const men: SquadMan[] = [];
  for (const [sourceIndex, entry] of blob.split(',').entries()) {
    const [name, pos, ovr] = entry.split(':');
    if (!name || !pos || !ovr) continue;
    const man: SquadMan = { name, pos, ovr: Number(ovr), group: groupOf(pos) };
    Object.defineProperty(man, SQUAD_SOURCE_RECORD, { value: `historical:${key}:${sourceIndex}` });
    men.push(man);
  }
  men.sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name));
  const value = men.length ? men : null;
  cache.set(key, value);
  return value;
}

/**
 * WHICH ROW IS A SEASON. The rows in clubSquads.ts are keyed by the calendar
 * year a season ends in: "Manchester City|2023" is the squad of 2022/23 (the
 * striker who signed in the summer of 2022 is in it and is not in the 2022
 * row), and "Real Madrid|2025" is 2024/25. The game counts a season by the
 * year it STARTS in, so a season reads the row one year on. Until the review
 * of Round 1115 the rows were read with no step, and every real squad was
 * shown under the label of the season after its own.
 */
export const SEASON_TO_KEY = 1;

/** The seasons, by the year they start in, a real squad can exist for. */
export function realSeasons(): { first: number; last: number } {
  return { first: CLUB_SQUAD_YEARS.first - SEASON_TO_KEY, last: CLUB_SQUAD_YEARS.last - SEASON_TO_KEY };
}

/** The real squad a club had in the season that starts in `startYear`, or null. */
export function seasonSquad(club: string, startYear: number): SquadMan[] | null {
  return Number.isFinite(startYear) ? clubSquad(club, startYear + SEASON_TO_KEY) : null;
}

export type SquadSource = 'real' | 'invented' | 'roles';

export interface SquadAt { club: string; country: string; tier: number; year: number }

export interface LivingSquad {
  club: string;
  year: number;
  source: SquadSource;
  openingSnapshot?: '2026-09-03';
  openingCoverage?: { verified: number; unnamed: number };
  /** Best first, the player not in it. */
  men: SquadMan[];
}

const OPENING_YEAR = 2026;
const OPENING_SNAPSHOT_DATE = '2026-09-03';
const openingUnitedEstimates: Record<string, number> = { 'Karl Darlow': 73, 'Dermot Mee': 64, 'Shea Lacey': 59 };
const openingChelseaEstimates: Record<string, number> = {
  'Gabriel Slonina': 64, 'Tayo Subuloye': 58, Denner: 58, 'Mahdi Nicoll-Jazuli': 57, 'Reggie Watson': 57,
};
const openingAcademyNames: Record<string, readonly string[]> = {
  'manchester united': ['William Murdock', 'Shea Lacey'],
  chelsea: ['Tayo Subuloye', 'Denner', 'Mahdi Nicoll-Jazuli', 'Reggie Watson'],
};

const openingSquads = new Map<string, SquadMan[]>();
function openingSquad(key: string, depth: boolean, verifiedField: boolean): SquadMan[] | undefined {
  const cacheKey = verifiedField ? `field:${key}` : depth ? `depth:${key}` : key;
  const cached = openingSquads.get(cacheKey);
  if (cached) return cached;
  let rows: readonly (OpeningPlayer & { readonly sourceId?: string; readonly academy?: true })[];
  let estimates: Record<string, number> = {};
  if (key === 'manchester united') {
    rows = MAN_UNITED_OPENING_2026;
    estimates = openingUnitedEstimates;
  } else if (key === 'chelsea') {
    rows = CHELSEA_OPENING_2026;
    estimates = openingChelseaEstimates;
  } else {
    const peer = (verifiedField ? VERIFIED_FIELD_OPENING_2026[key] : undefined)
      ?? (depth ? DEPTH_OPENING_2026[key] : undefined);
    if (!Array.isArray(peer)) return undefined;
    rows = peer;
  }
  const men = rows.map(({ name, pos, birthDate, rating, sourceId, academy }, sourceIndex) => {
    const tagged = depth && (academy || openingAcademyNames[key]?.includes(name));
    const man: SquadMan = {
      name, pos, group: verifiedField && (pos === 'LWB' || pos === 'RWB') ? 'DEF' : groupOf(pos),
      age: OPENING_YEAR - Number(birthDate.slice(0, 4)) - Number(birthDate.slice(5) > '08-01'),
      ovr: rating ?? estimates[name],
      ...(tagged ? { academy: true as const } : {}),
    };
    Object.defineProperty(man, SQUAD_SOURCE_RECORD, { value: `opening:${OPENING_SNAPSHOT_DATE}:${key}:${sourceId ?? sourceIndex}` });
    return man;
  }).sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name));
  openingSquads.set(cacheKey, men);
  return men;
}

const OPENING_ROLE_COVER = { GK: 2, DEF: 4, MID: 3, ATT: 3 };

function openingRoleCoverage(verified: SquadMan[], query: GenQuery): SquadMan[] {
  const roles = Object.keys(OPENING_ROLE_COVER) as SquadGroup[];
  const missing = roles.flatMap(group => {
    const known = verified.filter(player => player.group === group);
    return known.length < OPENING_ROLE_COVER[group]
      ? [{ group, firstRole: known.length, ceiling: (known.at(-1)?.ovr ?? 101) - 1 }] : [];
  });
  if (!missing.length) return verified;
  const pool = genClubSquad({ ...query, named: false });
  const unnamed = missing.flatMap(({ group, firstRole, ceiling }) => pool.filter(player => player.group === group).slice(firstRole, OPENING_ROLE_COVER[group])
    .map(({ id, name, pos, role, ovr }): SquadMan => ({ id, name, pos, group, role, ovr: Math.max(1, Math.min(ovr, ceiling)) })));
  return [...verified, ...unnamed].sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name));
}

const ACADEMY_POSITIONS = ['CB', 'CM', 'ST', 'RB', 'RW', 'CDM', 'LB', 'LW', 'CAM'];
const SENIOR_COVER_POSITIONS = new Set(['CB', 'CM', 'ST']);

function projectedDepth(men: SquadMan[], query: GenQuery): SquadMan[] {
  const key = `depth-academy-v1|${query.saveKey}`;
  const target = 29 + Math.floor(keyedRng(`${key}|${clubKeyOf(query.club)}|size`)() * 3);
  if (men.length >= target) return men.slice(0, 31);
  // First-team generation keeps its original slots and name stream.
  const candidates = genClubSquad({ ...query, saveKey: key, base: null }).filter(player => player.pos !== 'GK')
    .sort((a, b) => parseInt(a.id!, 10) - parseInt(b.id!, 10));
  const firstByPosition = ACADEMY_POSITIONS.flatMap(position => candidates.find(player => player.pos === position) ?? []);
  const occupied = new Set(men.map(player => player.name));
  const combined = [...men];
  for (const prospect of [...firstByPosition, ...candidates]) {
    if (combined.length === target) break;
    if (occupied.has(prospect.name)) continue;
    occupied.add(prospect.name);
    const senior = SENIOR_COVER_POSITIONS.has(prospect.pos);
    const spread = keyedRng(`${key}|${query.club}|${prospect.id}|age`)();
    const arrivedAt = senior ? 22 + Math.floor(6 * spread) : 17 + Math.floor(3 * spread);
    const age = arrivedAt + Math.max(0, Math.min(5, query.year - prospect.since!));
    const belowFirstTeam = senior ? 7 + Math.floor(2 * spread) : 11 - Math.min(5, age - 17);
    combined.push({
      ...prospect, id: `academy:${prospect.id}`, age,
      ...(age <= 21 ? { academy: true as const } : {}),
      ovr: Math.max(40, squadCentre(query.tier) - belowFirstTeam),
    });
  }
  return combined.sort((a, b) => b.ovr - a.ovr);
}

let squadAliases: Map<string, string> | undefined;
export function squadClubAlias(club: string): string {
  if (!squadAliases) {
    squadAliases = new Map();
    for (const [career, source] of Object.entries(CLUB_DATA_NAME)) {
      squadAliases.set(clubKeyOf(career), career);
      if (!squadAliases.has(clubKeyOf(source))) squadAliases.set(clubKeyOf(source), career);
    }
  }
  return squadAliases.get(clubKeyOf(club)) ?? club;
}

export function livingSquad(
  saveKey: string, at: SquadAt, useOpeningSnapshot: boolean | 'book' | 'depth' | 'verified-field' = false, beforeOpeningSnapshot = false,
): LivingSquad | null {
  if (!at.club || !Number.isFinite(at.year) || !Number.isFinite(at.tier)) return null;
  const verifiedField = useOpeningSnapshot === 'verified-field';
  const depth = useOpeningSnapshot === 'depth' || verifiedField;
  const inBook = useOpeningSnapshot === 'book' || depth;
  const club = inBook ? squadClubAlias(at.club) : at.club;
  const info = { club: at.club, year: at.year };
  const q = { saveKey, club, country: at.country ?? '', tier: at.tier, year: at.year };
  if (useOpeningSnapshot && at.year >= OPENING_YEAR) {
    const key = inBook ? clubKeyOf(club) : CLUB_DATA_NAME[club] === 'Manchester United' ? 'manchester united' : '';
    const opening = openingSquad(key, depth, verifiedField);
    if (opening && (at.year > OPENING_YEAR || !beforeOpeningSnapshot)) {
      const snapshot = { ...info, openingSnapshot: OPENING_SNAPSHOT_DATE } as const;
      if (at.year === OPENING_YEAR) {
        if (!verifiedField) return { ...snapshot, source: 'real', men: opening };
        const men = openingRoleCoverage(opening, q);
        return { ...snapshot, source: 'real', men, openingCoverage: { verified: opening.length, unnamed: men.length - opening.length } };
      }
      const expiredLoans = depth ? DEPTH_OPENING_2026[key]?.filter(row =>
        row.borrowedThrough && row.borrowedThrough < `${at.year}-08-01`) : undefined;
      const seasonOnly = verifiedField ? VERIFIED_FIELD_OPENING_2026[key]?.filter(row => row.endsAfterOpeningSeason) : undefined;
      const expired = [...expiredLoans ?? [], ...seasonOnly ?? []];
      const base = {
        men: expired.length ? opening.filter(man => !expired.some(row =>
          man[SQUAD_SOURCE_RECORD] === `opening:${OPENING_SNAPSHOT_DATE}:${key}:${row.sourceId}`)) : opening,
        year: OPENING_YEAR,
        ...(verifiedField ? { carryDetails: true as const } : {}),
      };
      const men = genClubSquad({ ...q, base });
      return { ...snapshot, source: 'invented', men: depth ? projectedDepth(men, q) : men };
    }
    if (inBook && at.year === OPENING_YEAR) {
      const roles = genClubSquad({ ...q, named: false });
      return { ...info, source: 'roles', men: roles };
    }
  }
  const real = seasonSquad(club, at.year);
  if (real) return { ...info, source: 'real', men: real };
  const lastReal = realSeasons().last;
  if (at.year > lastReal) {
    const last = seasonSquad(club, lastReal);
    const base = last ? { men: last, year: lastReal } : null;
    const men = genClubSquad({ ...q, base });
    return { ...info, source: 'invented', men: depth ? projectedDepth(men, q) : men };
  }
  return { ...info, source: 'roles', men: genClubSquad({ ...q, named: false }) };
}
