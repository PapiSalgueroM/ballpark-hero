import type { Position } from '@/types/game';
import { GERMAN_OPENING_ROSTERS, type BroadRole } from '@/data/clubManagerGermanOpening';
import { germanOpeningTeam } from './clubManagerGermanDivision';
import { bakedValueForRating, eraBakeRating, levelForShown, projectGermanSide, type ProjectedPlayer } from './clubManagerEras';

// Where the source gives only a group, use a central slot internally. Keep
// the broad label when showing those real players to a manager.
const central: Record<BroadRole, Position> = { GK: 'GK', DEF: 'CB', MID: 'CM', ATT: 'ST' };

export function germanDivisionSquad(year: number, seed: number, club: string, years: number): ProjectedPlayer[] {
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff
    || !Number.isInteger(years) || years < 0 || years > 100) return [];
  const field = GERMAN_OPENING_ROSTERS[year];
  const source = field?.find(team => team.club === club);
  if (!field || !source) return [];
  const era = 'era' + year;
  const opening = germanOpeningTeam(source, year, seed).players.map((player, index): ProjectedPlayer => {
    const { name, age, rating, role } = player;
    const [, , , dollars, position] = source.players[index];
    const p = position ?? central[role];
    const level = levelForShown(era, rating, age);
    const price = dollars ? dollars * 0.75 / 1e6 : bakedValueForRating(eraBakeRating(era, level));
    const value = Math.max(0.2, Math.round(price * 10) / 10);
    // The age column in an era bake refers to the start of the calendar year.
    // Keys follow the same convention as the five existing divisions.
    return { n: name, p, a: age, r: rating, v: value, since: 0, anchor: level,
      ...(level === rating ? {} : { lv: level }),
      worldRosterKey: JSON.stringify([era, club, name, p, year - age, 0]) };
  });
  const reserved = new Set(field.flatMap(team => team.players.map(([name]) => name)));
  return projectGermanSide(era, field.map(t => t.club), club, opening, years, seed, reserved);
}
