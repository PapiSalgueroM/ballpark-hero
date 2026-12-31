import archive2003 from '@/data/frenchCareerCalendar2003.json';
import archive2004 from '@/data/frenchCareerCalendar2004.json';
import archive2005 from '@/data/frenchCareerCalendar2005.json';
import archive2006 from '@/data/frenchCareerCalendar2006.json';
import archive2007 from '@/data/frenchCareerCalendar2007.json';
import archive2008 from '@/data/frenchCareerCalendar2008.json';
import archive2009 from '@/data/frenchCareerCalendar2009.json';
import archive2010 from '@/data/frenchCareerCalendar2010.json';
import archive2011 from '@/data/frenchCareerCalendar2011.json';
import archive2012 from '@/data/frenchCareerCalendar2012.json';
import archive2013 from '@/data/frenchCareerCalendar2013.json';
import archive2014 from '@/data/frenchCareerCalendar2014.json';
import archive2015 from '@/data/frenchCareerCalendar2015.json';
import archive2016 from '@/data/frenchCareerCalendar2016.json';
import archive2017 from '@/data/frenchCareerCalendar2017.json';
import archive2018 from '@/data/frenchCareerCalendar2018.json';
import archive from '@/data/frenchCareerCalendar.json';
import nextArchive from '@/data/frenchCareerCalendar2021.json';
import winterArchive from '@/data/frenchCareerCalendar2022.json';
import archive2024 from '@/data/frenchCareerCalendar2024.json';
import archive2025 from '@/data/frenchCareerCalendar2025.json';
import smallerArchive from '@/data/frenchCareerCalendar2023.json';
import { clubKeyOf } from '@/data/clubRivalries';
import { fixtureClock } from './soccerCareerFixtureClock';

function edition(season: typeof archive[2020]) {
  return {
    season,
    slots: season.clubs.map(name => clubKeyOf(name)),
    calendars: new Map<number, ReturnType<typeof fixtureClock>>(),
  };
}

const calendars = new Map([
  [2003, edition(archive2003[2003])],
  [2004, edition(archive2004[2004])],
  [2005, edition(archive2005[2005])],
  [2006, edition(archive2006[2006])],
  [2007, edition(archive2007[2007])],
  [2008, edition(archive2008[2008])],
  [2009, edition(archive2009[2009])],
  [2010, edition(archive2010[2010])],
  [2011, edition(archive2011[2011])],
  [2012, edition(archive2012[2012])],
  [2013, edition(archive2013[2013])],
  [2014, edition(archive2014[2014])],
  [2015, edition(archive2015[2015])],
  [2016, edition(archive2016[2016])],
  [2017, edition(archive2017[2017])],
  [2018, edition(archive2018[2018])],
  [2020, edition(archive[2020])],
  [2021, edition(nextArchive[2021])],
  [2022, edition(winterArchive[2022])],
  [2023, edition(smallerArchive[2023])],
  [2024, edition(archive2024[2024])],
  [2025, edition(archive2025[2025])],
]);

// A career without this year's option keeps its generated fixtures, even
// before the opening game. An earlier dated season does not opt it in.
export function usesFrenchCalendar(career: {
  historicalLigue1?: 1; frenchCalendar2003?: 1; frenchCalendar2004?: 1; frenchCalendar2005?: 1; frenchCalendar2006?: 1; frenchCalendar2007?: 1; frenchCalendar2008?: 1; frenchCalendar2009?: 1; frenchCalendar2010?: 1; frenchCalendar2011?: 1; frenchCalendar2012?: 1; frenchCalendar2013?: 1; frenchCalendar2014?: 1; frenchCalendar2015?: 1; frenchCalendar2016?: 1; frenchCalendar2017?: 1; frenchCalendar2018?: 1; frenchCalendar2020?: 1; frenchCalendar2021?: 1; frenchCalendar2022?: 1; frenchCalendar2023?: 1; frenchCalendar2024?: 1; frenchCalendar2025?: 1;
}, year: number) {
  return career.historicalLigue1 === 1 && ((year === 2003 && career.frenchCalendar2003 === 1)
    || (year === 2004 && career.frenchCalendar2004 === 1)
    || (year === 2005 && career.frenchCalendar2005 === 1)
    || (year === 2006 && career.frenchCalendar2006 === 1)
    || (year === 2007 && career.frenchCalendar2007 === 1)
    || (year === 2008 && career.frenchCalendar2008 === 1)
    || (year === 2009 && career.frenchCalendar2009 === 1)
    || (year === 2010 && career.frenchCalendar2010 === 1)
    || (year === 2011 && career.frenchCalendar2011 === 1)
    || (year === 2012 && career.frenchCalendar2012 === 1)
    || (year === 2013 && career.frenchCalendar2013 === 1)
    || (year === 2014 && career.frenchCalendar2014 === 1)
    || (year === 2015 && career.frenchCalendar2015 === 1)
    || (year === 2016 && career.frenchCalendar2016 === 1)
    || (year === 2017 && career.frenchCalendar2017 === 1)
    || (year === 2018 && career.frenchCalendar2018 === 1)
    || (year === 2020 && career.frenchCalendar2020 === 1)
    || (year === 2021 && career.frenchCalendar2021 === 1)
    || (year === 2022 && career.frenchCalendar2022 === 1)
    || (year === 2023 && career.frenchCalendar2023 === 1)
    || (year === 2024 && career.frenchCalendar2024 === 1)
    || (year === 2025 && career.frenchCalendar2025 === 1));
}

export function frenchCalendar(year: number, club: string) {
  const entry = calendars.get(year);
  if (!entry || typeof club !== 'string') return null;
  const mine = entry.slots.indexOf(clubKeyOf(club));
  if (mine < 0) return null;
  const saved = entry.calendars.get(mine);
  if (saved) return saved;
  const matches = fixtureClock(year, entry.season.rounds, mine, false, year >= 2023 ? 18 : 20, year === 2005 ? 7 : 8);
  entry.calendars.set(mine, matches);
  return matches;
}

export function matchesFrenchArchive(members: readonly { club: string }[], year: number) {
  const slots = calendars.get(year)?.slots;
  return !!slots && slots.length === members.length && slots.every((slot, i) => clubKeyOf(members[i].club) === slot);
}

export function postponedFrenchGame(year: number, date: string) {
  return calendars.get(year)?.season.rescheduled.includes(date) ?? false;
}

// Only count the part of each penalty that took effect. Ajaccio's
// ruling carried over from the previous season, before any games.
// Rebuild from the last settled date on every view, including after reload.
const rulings = [
  { year: 2012, club: clubKeyOf('AC Ajaccio'), date: '2012-06-21', points: 2, opening: true },
  { year: 2021, club: clubKeyOf('Nice'), date: '2021-09-08', points: 1 },
  { year: 2021, club: clubKeyOf('Lyon'), date: '2021-12-08', points: 1 },
  { year: 2023, club: clubKeyOf('Montpellier'), date: '2023-10-25', points: 1 },
];

export function frenchDeduction(year: number, club: string, through?: string) {
  const key = clubKeyOf(club);
  return rulings.find(row => row.year === year && row.club === key && (row.opening || (through && row.date <= through)));
}
