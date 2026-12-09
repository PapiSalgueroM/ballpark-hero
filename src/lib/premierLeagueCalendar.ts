import { addDays, dayOfWeek, type CalDate } from '@/lib/calDate';

// Simulated slots relative to the first January Saturday and final May Sunday.
// The five midweeks and seven short turnarounds follow the published competition cadence.
// https://www.premierleague.com/en/news/4468487/dates-for-202627-premier-league-season-confirmed
const WINTER_OFFSETS = [
  -133, -126, -119, -112, -105, -84, -77, -70, -63, -56, -42, -35, -31, -28, -21,
  -14, -7, -3, 0, 4, 14, 21, 28, 35, 39, 49, 56, 60, 70, 77,
];
const RUN_IN_OFFSETS = [-50, -43, -36, -29, -22, -15, -7, 0];

function firstJanuarySaturday(worldYear: number): CalDate {
  const january = { y: worldYear + 1, m: 1, d: 1 };
  const weekday = dayOfWeek(january.y, january.m, january.d);
  return addDays(january, (6 - weekday + 7) % 7);
}

export function premierLeagueKickoff(worldYear: number): CalDate {
  return addDays(firstJanuarySaturday(worldYear), WINTER_OFFSETS[0]);
}

export function premierLeagueRoundDates(worldYear: number): CalDate[] {
  const january = firstJanuarySaturday(worldYear);
  const mayDay = { y: worldYear + 1, m: 5, d: 31 };
  const finale = addDays(mayDay, -dayOfWeek(mayDay.y, mayDay.m, mayDay.d));
  return [
    ...WINTER_OFFSETS.map(days => addDays(january, days)),
    ...RUN_IN_OFFSETS.map(days => addDays(finale, days)),
  ];
}
