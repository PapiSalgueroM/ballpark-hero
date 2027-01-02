import { shortSeasonFor } from './ligue1ShortSeason';

// Rules for the simulated world from 2026 onward. Movement is the game's
// two-tier exchange, not a claim about actual future access lists or playoffs.
type Ranking = 'english' | 'spanish' | 'italian' | 'german' | 'french';
function division(clubs: number, qualifiedPlaces: number, relegationPlaces: number, promotionPlaces: number, ranking: Ranking) {
  const cutoffs = [1];
  if (qualifiedPlaces) cutoffs.push(qualifiedPlaces);
  if (relegationPlaces) cutoffs.push(clubs - relegationPlaces);
  if (promotionPlaces) cutoffs.push(promotionPlaces);
  return { clubs, qualifiedPlaces, relegationPlaces, promotionPlaces, ranking, cutoffs };
}

export const playedFormats = {
  'Premier League': division(20, 4, 3, 0, 'english'),
  // Two automatic places, semifinal byes for 3rd and 4th, then two home seeds.
  Championship: { ...division(24, 0, 0, 2, 'english'), cutoffs: [1, 2, 4, 6, 8] },
  Bundesliga: division(18, 4, 2, 0, 'german'),
  '2. Bundesliga': division(18, 0, 0, 2, 'german'),
  'Ligue 1': division(18, 3, 2, 0, 'french'),
  'Ligue 2': division(18, 0, 0, 2, 'french'),
  'Serie A': division(20, 4, 3, 0, 'italian'),
  'Serie B': division(20, 0, 0, 3, 'italian'),
  'La Liga': division(20, 4, 3, 0, 'spanish'),
  // Only the 20 first teams held in CAREER_LOWER_CLUBS. Reserve sides
  // cannot move independently through the two-tier career world.
  'Segunda Division': division(20, 0, 0, 3, 'spanish'),
};

export type PlayedLeagueName = keyof typeof playedFormats;

export function isPlayedLeagueName(name: unknown): name is PlayedLeagueName {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(playedFormats, name);
}

export function italianDirectPlaces(year: number) {
  return year < 2008 || (year >= 2011 && year < 2017) ? 2 : year < 2011 ? 3 : year === 2023 ? 5 : 4;
}

/** A place in qualifying is also a European place. A German playoff
 * position must be settled independently of the two automatic places. */
export function formatForSeason(name: PlayedLeagueName, year: number) {
  if (name === 'Serie A' && year >= 2005 && year <= 2025) {
    const places = year === 2023 ? 5 : year >= 2011 && year < 2017 ? 3 : 4;
    const format = division(20, places, 3, 0, 'italian');
    if (year < 2017) format.cutoffs.push(italianDirectPlaces(year));
    return format;
  }
  if (name === 'Ligue 1' && year >= 2003 && year <= 2025) {
    const down = year === 2022 ? 4 : year < 2016 ? 3 : 2;
    return division(year < 2023 ? 20 : 18, year < 2023 ? 3 : 4, down, 0, 'french');
  }
  if (name === 'La Liga' && year >= 2005 && year <= 2025) {
    const format = division(20, year >= 2024 ? 5 : 4, 3, 0, 'spanish');
    // Third and fourth took different draw slots until the 2009 reform.
    if (year < 2008) format.cutoffs.push(2);
    if (year < 2017) format.cutoffs.push(3);
    return format;
  }
  if (name !== 'Bundesliga' || year < 2005 || year > 2025) return playedFormats[name];
  const places = year < 2011 ? 3 : year === 2023 ? 5 : 4;
  const format = division(18, places, year < 2008 ? 3 : 2, 0, 'german');
  if (year >= 2008) format.cutoffs.push(15);
  return format;
}

export function playedMatchdays(name: PlayedLeagueName, year = 2026, club = ''): number {
  if (name === 'Ligue 1' && year === 2019) return shortSeasonFor(club)?.length ?? 0;
  return 2 * (formatForSeason(name, year).clubs - 1);
}
