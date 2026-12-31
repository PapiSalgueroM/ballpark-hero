import { clubKeyOf } from '@/data/clubRivalries';
import { frenchOrder } from '@/data/ligue1Seasons';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { sameLeagueMembers, type Membership } from './clubManagerMembership';
import { frenchMeetingStandings } from './ligue1Meetings';

// Opening members only. The results and administrative decisions in the
// source seasons belong to the regression fixtures, never to a played save.
const second2022 = [
  'Amiens', 'Annecy', 'Bastia', 'Bordeaux', 'Caen', 'Dijon', 'Grenoble', 'Guingamp', 'Laval', 'Le Havre',
  'Metz', 'Niort', 'Nîmes', 'Paris FC', 'Pau FC', 'Quevilly Rouen', 'Rodez', 'Saint-Étienne', 'Sochaux', 'Valenciennes',
];
const entrants2023 = ['Concarneau', 'Dunkerque'];

// Never demote or rename an incumbent just to recreate a later season.
// Fill only the gaps with 2022 Ligue 1 clubs absent from both saved tiers.
export function frenchOpening(top: readonly string[]) {
  const used = new Set(top.map(clubKeyOf));
  if (top.length !== 20 || used.size !== 20) return null;
  const second: string[] = [];
  for (const club of [...second2022, ...[...frenchOrder[2022]].sort()]) {
    if (used.has(clubKeyOf(club))) continue;
    used.add(clubKeyOf(club));
    second.push(club);
    if (second.length === 20) break;
  }
  if (second.length !== 20 || entrants2023.some(c => used.has(clubKeyOf(c)))) return null;
  return { top: [...top], second: second.sort() };
}

// Keep the pool stable across promotions and retirements. An opening
// top-flight club always keeps its archived players, even after relegation.
const pool = new Map<readonly string[], string[]>();
export function modeledFrenchClubs(original: readonly string[]) {
  if (!pool.has(original)) pool.set(original, [...(frenchOpening(original)?.second ?? []), ...entrants2023]);
  return pool.get(original)!;
}

// These entrants get a separate player pool so adding this division never
// changes the name or identity of a player already generated in 2022.
export const entrants2024 = ['Martigues', 'Red Star FC'];
const nationalMembers = ['Aubagne', 'Boulogne', 'Bourg-en-Bresse', 'Châteauroux', 'Le Mans', 'Nancy',
  'Orléans', 'Paris 13 Atlético', 'Rouen', 'Versailles', 'Villefranche'];

const expanded = new WeakMap<readonly string[], string[]>();
export function frenchExpansion(original: readonly string[]) {
  const cached = expanded.get(original);
  if (cached) return cached;
  const used = new Set([...original, ...modeledFrenchClubs(original)].map(clubKeyOf));
  const teams = [...entrants2024, ...nationalMembers.filter(c => !used.has(clubKeyOf(c))).slice(0, 9)];
  expanded.set(original, teams);
  return teams;
}

type Calendar = { historicalFrenchPyramid?: 1; historicalFrenchPlayoffs?: 1; startYear?: number; season?: number };
export function frenchDivision(state: Calendar, id: string) {
  const start = state.startYear;
  if (!start || state.historicalFrenchPyramid !== 1 || start + (state.season ?? 1) - 1 < 2022) return;
  if (state.historicalFrenchPlayoffs === 1 && start + (state.season ?? 1) - 1 >= 2024 && id === 'national' + start) return 3;
  return id === 'ligue1' + start ? 1 : id === 'ligue2' + start ? 2 : undefined;
}

export function frenchDrop(state: Calendar, id: string) {
  const division = frenchDivision(state, id);
  if (!division) return;
  if (state.startYear! + (state.season ?? 1) - 1 === 2022) return 4;
  if (division === 2 && state.historicalFrenchPlayoffs === 1) return state.startYear! + (state.season ?? 1) - 1 === 2023 ? 4 : 2;
  return division === 1 ? 2 : 0;
}

export function frenchMembership(raw: Membership, start: number, year: number, original: string[], linked = false): Membership | null {
  const a = 'ligue1' + start, b = 'ligue2' + start;
  const top = raw[a], second = raw[b], opening = frenchOpening(original);
  if (!opening || !Array.isArray(top) || !Array.isArray(second)) return null;
  if (linked && year >= 2024) {
    const c = 'national' + start, third = raw[c];
    if (top.length !== 18 || second.length !== 18 || !Array.isArray(third) || third.length !== 17) return null;
    const incoming = frenchExpansion(original);
    const field = new Set([...opening.top, ...opening.second, ...entrants2023, ...incoming]);
    if (field.size !== 53 || [...top, ...second, ...third].some(club => !field.delete(club))) return null;
    if (year === 2024 && (entrants2024.some(club => !second.includes(club))
      || incoming.slice(2).some(club => !third.includes(club)))) return null;
    return { [a]: [...top], [b]: [...second], [c]: [...third] };
  }
  if (second.length !== 20) return null;
  if (year === 2022) {
    if (!sameLeagueMembers(top, opening.top) || !sameLeagueMembers(second, opening.second)) return null;
  } else {
    if (year < 2023 || top.length !== 18) return null;
    const pool = new Set([...opening.top, ...opening.second, ...entrants2023]);
    const active = [...top, ...second];
    if (active.some(club => !pool.delete(club)) || [...opening.top, ...entrants2023].some(club => pool.has(club))) return null;
    if (year === 2023 && (entrants2023.some(c => !second.includes(c)) || top.filter(c => original.includes(c)).length !== 16)) return null;
  }
  return { [a]: [...top], [b]: [...second] };
}

export function frenchExchange(year: number, first: LeagueFinish, second: LeagueFinish) {
  const transition = year === 2022;
  if (!Number.isInteger(year) || year < 2022 || !completeLeagueFinish(first, transition ? 20 : 18)
    || !completeLeagueFinish(second, 20)) return null;
  const all = [...first.clubs, ...second.clubs, ...(transition ? entrants2023 : [])];
  if (new Set(all.map(clubKeyOf)).size !== all.length) return null;
  const top = frenchMeetingStandings([...first.table], first.results)?.map(row => row.club);
  const lower = frenchMeetingStandings([...second.table], second.results)?.map(row => row.club);
  if (!top || !lower) return null;
  const down = top.slice(16), up = lower.slice(0, 2);
  // The contraction has four sporting exits from Ligue 2. Never replay
  // Sochaux's financial demotion against a team in the simulated world.
  const out = transition ? lower.slice(16) : [];
  return {
    up, down, out,
    top: [...top.slice(0, 16), ...up].sort(),
    second: [...lower.slice(2, transition ? 16 : 20), ...down, ...(transition ? entrants2023 : [])].sort(),
  };
}
