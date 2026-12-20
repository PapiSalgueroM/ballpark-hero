/** Simulation weights. The same scoring applies to every player on the ballot. */
export const BALLOT_HONOURS = {
  'World Cup': 22, UCL: 18, Continental: 11, League: 9, ClubCup: 6,
  'Club World Cup': 6, 'Nations League': 4, Cup: 3, Shield: 1, Supercup: 1,
} as const;

export function honourPoints(trophies: readonly string[]): number {
  return Object.entries(BALLOT_HONOURS).reduce((points, [title, weight]) =>
    trophies.includes(title) ? points + weight : points, 0);
}

/** A midfielder's goals and assists already influence their position grade.
 * Take the better performance score once, then count the team's honours. */
export function calcBdorPoints(goals: number, assists: number, trophies: readonly string[], rolePoints = 0): number {
  return Math.max(goals + assists / 2, rolePoints) + honourPoints(trophies);
}
