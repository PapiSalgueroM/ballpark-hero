import { ledgerLeague, LIST_SEASON, namedInLeague } from './soccerCareerLeague';

// This only narrows the existing era contenders. Never use a modern
// roster to add a club to a past competition or to a transfer list.
export function eraTitleEligible(club: string, league: string, year: number): boolean {
  if (year >= LIST_SEASON) return true;
  if (league === 'MLS') return mlsContenderAvailable(club, year);
  const field = ledgerLeague(league, year);
  if (!field || namedInLeague(club, league, year)) return true;
  // Two original era contenders have seasons recorded only as aliases.
  // Sampdoria's modern Serie B profile is deliberately blocked for an
  // old player job. The historical club still played in Serie A.
  const alias = club === 'Sampdoria' ? 'sampdoria' : club === 'Bordeaux' ? 'girondins de bordeaux' : null;
  return alias !== null && field.others.some(ids => ids.split('|').includes(alias));
}

// Only clubs in the half-decade pools which cross their first season.
// Do not backdate a franchise into an earlier club in the same city.
export function mlsContenderAvailable(club: string, year: number): boolean {
  if (year < 1996) return false;
  if (club === 'Chicago Fire') return year >= 1998;
  if (club === 'Houston Dynamo') return year >= 2006;
  if (club === 'Atlanta United') return year >= 2017;
  return true;
}

/** Preserve valid results as well as the number of RNG calls. If the
 * original draw hit an ineligible club, its fractional part is uniform
 * within that bin and can pick from the remaining clubs without a redraw. */
export function eraTitleWinner(clubs: string[], league: string, year: number, roll: number): string | undefined {
  const cell = roll * clubs.length;
  const original = clubs[Math.floor(cell)];
  if (original && eraTitleEligible(original, league, year)) return original;
  const eligible = clubs.filter(club => eraTitleEligible(club, league, year));
  return eligible[Math.floor((cell - Math.floor(cell)) * eligible.length)];
}
