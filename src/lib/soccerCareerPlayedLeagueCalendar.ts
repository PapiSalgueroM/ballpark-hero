import { PREMIER_FIXTURES_2026 } from '@/data/clubManagerPremierFixtures2026';
import { clubKeyOf } from '@/data/clubRivalries';
import { isoDate } from '@/lib/calDate';
import { roundRobinCalendar } from '@/lib/leagueCore';
import { premierLeagueRoundDates } from '@/lib/premierLeagueCalendar';

const publishedAliases: ReadonlyMap<string, string> = new Map([
  ['afc bournemouth', 'bournemouth'],
  ['brighton & hove albion', 'brighton'],
  ['brighton and hove albion', 'brighton'],
  ['newcastle united', 'newcastle'],
  ['tottenham hotspur', 'tottenham'],
]);

function fixtureClubKey(club: string): string {
  const name = club.trim();
  if (Object.prototype.hasOwnProperty.call(Object.prototype, name)) return '';
  const key = clubKeyOf(name);
  return publishedAliases.get(key) ?? key;
}

interface PlayedPremierCalendar {
  schedule: 'published-2026-27-pairs-v1' | 'premier-simulated-rounds-v1';
  dates: readonly string[];
  pairs: readonly [number, number][];
}

/** Dates are simulated league round slots. Published pairings use the saved member indexes. */
export function playedPremierCalendar(members: readonly { club: string }[], year: number): PlayedPremierCalendar | null {
  const published = PREMIER_FIXTURES_2026;
  const count = published.clubs.length;
  if (!Number.isInteger(year) || year < published.seasonStartYear || year > 2200 || members.length !== count) return null;
  const slots = new Map(members.map(({ club }, index) => [fixtureClubKey(club), index]));
  if (slots.size !== count || slots.has('')) return null;

  const dates = premierLeagueRoundDates(year).map(isoDate);
  if (year === published.seasonStartYear && published.clubs.every(club => slots.has(fixtureClubKey(club)))) {
    const pairs = published.rounds.flatMap(round => round.map(([home, away]): [number, number] => [
      slots.get(fixtureClubKey(home))!, slots.get(fixtureClubKey(away))!,
    ]));
    return { schedule: 'published-2026-27-pairs-v1', dates, pairs };
  }
  return { schedule: 'premier-simulated-rounds-v1', dates, pairs: roundRobinCalendar(count) };
}
