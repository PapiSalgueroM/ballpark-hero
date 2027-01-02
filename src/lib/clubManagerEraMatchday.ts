import { historicalAcademyName, type ProjectedPlayer } from './clubManagerEras';
import { keyedRng } from './keyedRng';
import type { PosGroup } from './clubManager';

// A matchday call-up does not create a transferable player or give a
// historical footballer an invented identity. Only fill the uncovered roles.
const roles: Record<PosGroup, ProjectedPlayer['p'][]> = {
  GK: ['GK', 'GK'], DEF: ['CB', 'LB', 'RB', 'CB', 'CB'],
  MID: ['CM', 'CDM', 'CAM', 'LM', 'RM'], ATT: ['ST', 'RW', 'LW', 'ST'],
};

export function historicalOpponentSquad(
  rows: ProjectedPlayer[], club: string, era: string, season: number, excluded: ReadonlySet<string>,
  groupOf: (position: ProjectedPlayer['p']) => PosGroup, leagues: readonly { clubs: readonly string[] }[],
): ProjectedPlayer[] {
  const used = new Set<string>();
  const counts = { GK: 0, DEF: 0, MID: 0, ATT: 0 };
  for (const player of rows) {
    if (used.has(player.n)) continue;
    used.add(player.n);
    counts[groupOf(player.p)]++;
  }
  // If the opposition already has a playable XI, retain the original list.
  if (counts.GK && used.size - counts.GK >= 10) return rows;
  const clubs = leagues.flatMap(league => league.clubs).sort();
  if (!clubs.includes(club)) return rows;
  const squad = rows.slice();
  let offset = 0;
  for (const group of Object.keys(roles) as PosGroup[]) {
    const positions = roles[group];
    for (let i = counts[group]; i < positions.length; i++) {
      const position = positions[i - counts[group]];
      const key = JSON.stringify(['historical-cover-v1', era, club, season, group, i]);
      const random = keyedRng(key);
      const rating = 55 + Math.floor(14 * random());
      const name = historicalAcademyName(clubs, club, offset + i, key, used, excluded);
      used.add(name);
      squad.push({
        n: name, p: position, a: 17 + Math.floor(3 * random()), r: rating,
        v: 0, g: true, matchdayCover: 1, anchor: rating, since: season - 1,
      });
    }
    offset += positions.length;
  }
  return squad;
}
