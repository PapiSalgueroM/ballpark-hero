import archive from '@/data/spanishCareerCalendar.json';
import { fixtureClock } from './soccerCareerFixtureClock';

const calendars = new Map<string, ReturnType<typeof fixtureClock>>();

export function hasSpanishCalendar(year: number): boolean {
  return Number.isInteger(year) && Object.prototype.hasOwnProperty.call(archive, year);
}

// A calendar is fixed at career creation. In particular, a 2019 save
// opened before July fixtures were supported keeps its generated draw.
export function usesSpanishCalendar(career: { spanishCalendarV1?: 1; spanishCalendarEdition?: 2 }, year: number) {
  return hasSpanishCalendar(year) && (career.spanishCalendarEdition === 2
    || (career.spanishCalendarV1 === 1 && [2010, 2015, 2020, 2021].includes(year)));
}

export function spanishCalendar(year: number, club: string) {
  if (!hasSpanishCalendar(year)) return null;
  const { clubs, rounds } = archive[year];
  const mine = clubs.indexOf(club);
  if (mine < 0) return null;
  const key = year + '/' + mine;
  const saved = calendars.get(key);
  if (saved) return saved;

  const matches = fixtureClock(year, rounds, mine);
  calendars.set(key, matches);
  return matches;
}

export function matchesSpanishArchive(year: number, members: readonly { club: string }[]) {
  return hasSpanishCalendar(year) && archive[year].clubs.every((name, i) => members[i]?.club === name);
}
