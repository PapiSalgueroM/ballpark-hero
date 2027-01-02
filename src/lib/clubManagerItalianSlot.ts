import { ERA_LEAGUES, validateCustomClubName, type CustomClubSpec } from './clubManager';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { ITALIAN_ENTRANTS_2011 } from '@/data/clubManagerItalianEntrants2011';

export const italianSecondClubs = ITALIAN_OPENING_2010.map(t => t.club);
export const italianEntrants = ITALIAN_ENTRANTS_2011.map(t => t.club);

export const italianLowerClubs = [...italianSecondClubs, ...italianEntrants];

// The 2010 opening board replaces Cesena. Do not let a saved replacement
// name remove any other club or collide with a team that enters next year.
export function italianFirstClubs(custom?: CustomClubSpec) {
  const field = ERA_LEAGUES.era2010.find(league => league.id === 'seriea2010')!.clubs;
  if (custom === undefined) return field;
  if (!custom || custom.leagueId !== 'seriea2010' || custom.replacedClub !== 'Cesena'
    || typeof custom.name !== 'string' || custom.name !== custom.name.trim() || validateCustomClubName(custom.name)
    || italianLowerClubs.some(c => c.toLowerCase() === custom.name.toLowerCase())) return null;
  return field.map(c => c === custom.replacedClub ? custom.name : c);
}

export function italianOpeningField(clubs: readonly string[], custom?: CustomClubSpec) {
  const expected = italianFirstClubs(custom);
  return !!expected && Array.isArray(clubs) && clubs.length === 20 && expected.every(c => clubs.includes(c));
}
