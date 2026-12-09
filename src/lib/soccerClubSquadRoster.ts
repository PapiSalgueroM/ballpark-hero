import { CLUB_SQUADS, CLUB_DATA_NAME, CLUB_SQUAD_YEARS } from '@/data/clubSquads';
import { clubKeyOf } from '@/data/clubRivalries';
import { MAN_UNITED_OPENING_2026 } from '@/data/soccerCareerManUnitedOpening2026';
import { CHELSEA_OPENING_2026 } from '@/data/soccerCareerChelseaOpening2026';
import { SQUAD_SOURCE_RECORD, type OpeningPlayer, type SquadGroup, type SquadMan } from './soccerClubSquadTypes';
import { genClubSquad } from './soccerClubSquadGen';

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
  /** Best first, the player not in it. */
  men: SquadMan[];
}

const OPENING_YEAR = 2026;
const OPENING_SNAPSHOT_DATE = '2026-09-03';
const openingUnitedEstimates: Record<string, number> = { 'Karl Darlow': 73, 'Dermot Mee': 64, 'Shea Lacey': 59 };
const openingChelseaEstimates: Record<string, number> = {
  'Gabriel Slonina': 64, 'Tayo Subuloye': 58, Denner: 58, 'Mahdi Nicoll-Jazuli': 57, 'Reggie Watson': 57,
};

const openingSquads = new Map<string, SquadMan[]>();
function openingSquad(key: string): SquadMan[] | undefined {
  const cached = openingSquads.get(key);
  if (cached) return cached;
  let rows: readonly OpeningPlayer[];
  let estimates: Record<string, number>;
  if (key === 'manchester united') {
    rows = MAN_UNITED_OPENING_2026;
    estimates = openingUnitedEstimates;
  } else if (key === 'chelsea') {
    rows = CHELSEA_OPENING_2026;
    estimates = openingChelseaEstimates;
  } else return undefined;
  const men = rows.map(({ name, pos, birthDate, rating }, sourceIndex) => {
    const man: SquadMan = {
      name, pos, group: groupOf(pos),
      age: OPENING_YEAR - Number(birthDate.slice(0, 4)) - Number(birthDate.slice(5) > '08-01'),
      ovr: rating ?? estimates[name],
    };
    Object.defineProperty(man, SQUAD_SOURCE_RECORD, { value: `opening:${OPENING_SNAPSHOT_DATE}:${key}:${sourceIndex}` });
    return man;
  }).sort((a, b) => b.ovr - a.ovr || a.name.localeCompare(b.name));
  openingSquads.set(key, men);
  return men;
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
  saveKey: string, at: SquadAt, useOpeningSnapshot: boolean | 'book' = false, beforeOpeningSnapshot = false,
): LivingSquad | null {
  if (!at.club || !Number.isFinite(at.year) || !Number.isFinite(at.tier)) return null;
  const inBook = useOpeningSnapshot === 'book';
  const club = inBook ? squadClubAlias(at.club) : at.club;
  const info = { club: at.club, year: at.year };
  const q = { saveKey, club, country: at.country ?? '', tier: at.tier, year: at.year };
  if (useOpeningSnapshot && at.year >= OPENING_YEAR) {
    const key = inBook ? clubKeyOf(club) : CLUB_DATA_NAME[club] === 'Manchester United' ? 'manchester united' : '';
    const opening = openingSquad(key);
    if (opening && (at.year > OPENING_YEAR || !beforeOpeningSnapshot)) {
      const snapshot = { ...info, openingSnapshot: OPENING_SNAPSHOT_DATE } as const;
      if (at.year === OPENING_YEAR) return { ...snapshot, source: 'real', men: opening };
      const base = { men: opening, year: OPENING_YEAR };
      return { ...snapshot, source: 'invented', men: genClubSquad({ ...q, base }) };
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
    return { ...info, source: 'invented', men: genClubSquad({ ...q, base }) };
  }
  return { ...info, source: 'roles', men: genClubSquad({ ...q, named: false }) };
}
