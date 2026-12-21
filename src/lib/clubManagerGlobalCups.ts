import { clubKeyOf } from '../data/clubRivalries';
import { simIntercontinentalCupMatch, type IntercontinentalCupMatch } from './clubIntercontinentalCup';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';
import { CLUB_WORLD_CUP_2025_GROUPS, simulateClubWorldCup, type ClubWorldCupDraw } from './soccerClubWorldCup';

// Simulated qualifying pools, not future entrants. The 2025 tournaments supply
// the core field. Extra clubs come from Club Manager league memberships and
// Wellington Olympic AFC from the site's club pool (alphabetSprintPool.json).
const pools = {
  CONMEBOL: ['Palmeiras', 'Flamengo', 'River Plate', 'Fluminense', 'Boca Juniors', 'Botafogo', 'Atlético Mineiro', 'São Paulo', 'Grêmio', 'Internacional'],
  CAF: ['Al Ahly', 'Mamelodi Sundowns', 'Pyramids', 'Wydad Casablanca', 'Esperance'],
  AFC: ['Al-Hilal', 'Al-Ahli', 'Urawa Red Diamonds', 'Ulsan HD', 'Al Ain', 'Al-Ittihad', 'Kashima Antlers', 'Al-Nassr'],
  CONCACAF: ['Monterrey', 'Cruz Azul', 'América', 'Pachuca', 'LAFC', 'Seattle Sounders', 'Inter Miami', 'Tigres UANL', 'Columbus Crew'],
  OFC: ['Auckland City', 'Wellington Olympic AFC'],
};
type Region = keyof typeof pools;
const places: Record<Region, number> = { CONMEBOL: 6, CAF: 4, AFC: 4, CONCACAF: 4, OFC: 1 };

// A few short names vary between historical and modern tables and are
// absent from the shared Soccer Career spelling map.
const aliases = new Map([
  ['paris saint-germain', 'psg'], ['paris saint germain', 'psg'], ['inter', 'inter milan'],
  ['internazionale', 'inter milan'], ['newcastle', 'newcastle united'], ['man utd', 'manchester united'],
  ['tottenham hotspur', 'tottenham'], ['spurs', 'tottenham'], ['bayern', 'bayern munich'],
]);

export function globalClubKey(name: string) {
  const spelling = clubKeyOf(name.trim());
  return aliases.get(spelling) ?? spelling;
}

// Give the leading clubs an edge. Keep these rolls independent of both the
// career's random stream and the manager's tactical choices at the finals.
function qualifier(region: Region, year: number, seed: string) {
  const random = keyedRng(`global-qualifier|${region}|${year}|${seed}`);
  const clubs = pools[region];
  return clubs[Math.floor(random() ** 1.5 * clubs.length)];
}

function worldDraw(year: number, seed: string, europe: string[]): ClubWorldCupDraw {
  const random = keyedRng(`club-world-draw|${year}|${seed}`);
  const groups = Object.keys(CLUB_WORLD_CUP_2025_GROUPS).map(() => [] as string[]);
  // Place the first eight European seeds separately. Each subsequent pot
  // fills the shortest groups once each, so no other continent can double up.
  function place(clubs: string[]) {
    const order = shuffled(groups, random).sort((a, b) => a.length - b.length);
    shuffled(clubs, random).forEach((club, i) => order[i].push(club));
  }
  place(europe.slice(0, 8));
  place(europe.slice(8, 12));
  const hosts: Region[] = ['CONMEBOL', 'AFC', 'CONCACAF'];
  const host = hosts[Math.floor(random() * hosts.length)];
  for (const region of Object.keys(places) as Region[]) {
    const winners = [0, 1, 2, 3].map(offset => qualifier(region, year - offset, seed));
    // Duplicate titles free up places for the next ranked clubs in the pool.
    const ranked = [...new Set([...winners, ...pools[region]])];
    const entrants = ranked.slice(0, places[region]);
    if (region === host) entrants.push(shuffled(ranked.slice(places[region]), random)[0]);
    place(entrants);
  }
  const group = (i: number): ClubWorldCupDraw['A'] => {
    const [a, b, c, d] = groups[i];
    return [a, b, c, d];
  };
  return { A: group(0), B: group(1), C: group(2), D: group(3), E: group(4), F: group(5), G: group(6), H: group(7) };
}

/** The supplied order starts with the current European champion, then past
 * champions and ranking places. Retain the first spelling used by this save. */
export function globalCups(
  year: number, seed: string, europe: string[], tierOf: (club: string) => number, worldTierOf = tierOf,
): { annual: IntercontinentalCupMatch[]; world?: ReturnType<typeof simulateClubWorldCup> } {
  const annual: IntercontinentalCupMatch[] = [];
  if (!Number.isInteger(year) || year < 2026 || !europe[0]?.trim()) return { annual };
  const winner = (region: Region) => qualifier(region, year, seed);
  const [opening, second] = year % 2 === 0 ? [winner('AFC'), winner('CAF')] : [winner('CAF'), winner('AFC')];
  const schedule = [
    { home: opening, away: winner('OFC'), host: true },
    { home: second, away: 0, host: true },
    { home: winner('CONCACAF'), away: winner('CONMEBOL'), host: false },
    { home: 2, away: 1, host: false },
    { home: europe[0], away: 3, host: false },
  ];
  for (const _match of schedule) annual.push(simIntercontinentalCupMatch(annual, seed, tierOf, { year, schedule }));
  if (year < 2029 || (year - 2029) % 4 !== 0) return { annual };
  const qualifiers = new Map<string, string>();
  for (const club of europe) {
    const key = globalClubKey(club);
    if (key && !qualifiers.has(key)) qualifiers.set(key, club);
    if (qualifiers.size === 12) break;
  }
  if (qualifiers.size < 12) return { annual };
  const groups = worldDraw(year, seed, [...qualifiers.values()]);
  return { annual, world: simulateClubWorldCup(year, groups, seed, worldTierOf) };
}
