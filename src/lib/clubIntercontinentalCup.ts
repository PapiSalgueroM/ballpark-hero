import { keyedRng } from '@/lib/keyedRng';
import { poissonGoals } from '@/lib/soccerInternational';
import type { CalDate } from '@/lib/calDate';
import type { Afc2027Record } from '@/lib/clubManagerAfc2027';
import type { Caf2027Record } from '@/lib/clubManagerCaf2027';
import type { Ofc2027Record } from '@/lib/clubManagerOfc2027';

// 2025 regulations, articles 3, 4 and 11, and the official schedule.
// https://digitalhub.fifa.com/m/41ca9a261eb3f7d8/original/FIC2025_regulations_EN.pdf
// https://digitalhub.fifa.com/m/18d32b5e71e584f0/original/FIFA-Intercontinental-Cup-Qatar-2025-Match-Schedule.pdf
// https://assets1.afa.com.ar/Banners/Boletin-Comite-Ejecutivo-6729-%2817-07-2025%29.pdf
export const INTERCONTINENTAL_CUP_YEAR = 2025;
export const ANNUAL_INTERCONTINENTAL_EDITION = 'intercontinental-cup-2026-v1';
export type IntercontinentalCupYear = 2024 | 2025 | 2026;

// Verified participants, venues and dates. The five results are simulated.
// https://inside.fifa.com/official-documents/annual-report/2024/2024-at-a-glance/fifa-intercontinental-cup-2024
// The independent match archive is linked in docs/audits/CLUB-MANAGER-2024-INTERCONTINENTAL-2026-12-11.md.
const INTERCONTINENTAL_CUP_2024 = [
  { stage: 'African-Asian-Pacific play-off', month: 9, day: 22, venue: 'Al Ain', host: true, home: 'Al Ain', away: 'Auckland City' },
  { stage: 'African-Asian-Pacific Cup', month: 10, day: 29, venue: 'Cairo', host: true, home: 'Al Ahly', away: 0 },
  { stage: 'Derby of the Americas', month: 12, day: 11, venue: 'Doha', host: false, home: 'Botafogo', away: 'Pachuca' },
  { stage: 'Challenger Cup', month: 12, day: 14, venue: 'Doha', host: false, home: 2, away: 1 },
  { stage: 'Final', month: 12, day: 18, venue: 'Lusail', host: false, home: 'Real Madrid', away: 3 },
] as const;

export const INTERCONTINENTAL_CUP_SCHEDULE = [
  { stage: 'African-Asian-Pacific play-off', month: 9, day: 14, venue: 'Cairo', host: true, home: 'Pyramids', away: 'Auckland City' },
  { stage: 'African-Asian-Pacific Cup', month: 9, day: 23, venue: 'Jeddah', host: true, home: 'Al Ahli', away: 0 },
  { stage: 'Derby of the Americas', month: 12, day: 10, venue: 'Al Rayyan', host: false, home: 'Cruz Azul', away: 'Flamengo' },
  { stage: 'Challenger Cup', month: 12, day: 13, venue: 'Al Rayyan', host: false, home: 2, away: 1 },
  { stage: 'Final', month: 12, day: 17, venue: 'Al Rayyan', host: false, home: 'PSG', away: 3 },
] as const;

// The verified field and schedule, with simulated results. FIFA's 2026 tournament schedule and match reports,
// the AFC's 19 September match report, AS (28 November 2026), and Qatar News Agency (22 October 2026).
const INTERCONTINENTAL_CUP_2026 = [
  { stage: 'African-Asian-Pacific play-off', month: 8, day: 26, venue: 'Jeddah', host: true, home: 'Al Ahli', away: 'Auckland FC' },
  { stage: 'African-Asian-Pacific Cup', month: 9, day: 19, venue: 'Pretoria', host: true, home: 'Mamelodi Sundowns', away: 0 },
  { stage: 'Derby of the Americas', month: 12, day: 9, venue: 'Doha', host: false, home: 'Palmeiras', away: 'Toluca' },
  { stage: 'Challenger Cup', month: 12, day: 12, venue: 'Doha', host: false, home: 2, away: 1 },
  { stage: 'Final', month: 12, day: 16, venue: 'Al Rayyan', host: false, home: 'PSG', away: 3 },
] as const;

export function intercontinentalCupSchedule(year: IntercontinentalCupYear) {
  if (year === 2024) return INTERCONTINENTAL_CUP_2024;
  return year === 2026 ? INTERCONTINENTAL_CUP_2026 : INTERCONTINENTAL_CUP_SCHEDULE;
}

export interface AnnualIntercontinentalState {
  edition: typeof ANNUAL_INTERCONTINENTAL_EDITION;
  /** Accepted day carried over when a midseason job changes the club calendar. */
  publicationThrough?: string;
  openingMatches: IntercontinentalCupMatch[];
  uefaQualifiers: { year: number; club: string }[];
  ofc2027?: Ofc2027Record;
  caf2027?: Caf2027Record;
  afc2027?: Afc2027Record;
  stageA2027?: Intercontinental2027StageA;
}

export interface IntercontinentalCupMatch {
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  winner: string;
  decidedBy: 'full time' | 'extra time' | 'penalties';
}

export interface Intercontinental2027StageA {
  version: 1;
  playoff: { date: string; home: string; away: string };
  cup: { date: string; home: string };
  matches: IntercontinentalCupMatch[];
}

export function intercontinental2027StageA(afc: string, caf: string, ofc: string, day: string, seed: string): Intercontinental2027StageA {
  // Modeled Saturdays on either side of the men's international window. See the 2027 opening rounds audit.
  const playoff = { date: '2027-09-18', home: caf, away: ofc };
  const cup = { date: '2027-10-09', home: afc };
  const matches: IntercontinentalCupMatch[] = [];
  if (day >= playoff.date) {
    matches.push(simCupScore(playoff.home, playoff.away, keyedRng(`intercontinental-cup-2027-stage-a-v1|${seed}|playoff|${caf}|${ofc}`), 0.15));
    if (day >= cup.date) {
      const opponent = matches[0].winner;
      matches.push(simCupScore(cup.home, opponent, keyedRng(`intercontinental-cup-2027-stage-a-v1|${seed}|cup|${afc}|${opponent}`), 0.15));
    }
  }
  return { version: 1, playoff, cup, matches };
}

export function intercontinentalCupDate(fixture: { month: number; day: number }, year: IntercontinentalCupYear = 2025): CalDate {
  return { y: year, m: fixture.month, d: fixture.day };
}

export function simIntercontinentalCupMatch(
  played: readonly IntercontinentalCupMatch[], seed: string, tierOf: (club: string) => number, year: IntercontinentalCupYear = 2025,
): IntercontinentalCupMatch {
  const { home: homeSlot, away: awaySlot, host } = intercontinentalCupSchedule(year)[played.length];
  const home = typeof homeSlot === 'string' ? homeSlot : played[homeSlot].winner;
  const away = typeof awaySlot === 'string' ? awaySlot : played[awaySlot].winner;
  const random = keyedRng(`intercontinental-cup|${year}|${seed}|${played.length}|${home}|${away}`);
  const edge = (tierOf(away) - tierOf(home)) * 0.22 + (host ? 0.15 : 0);
  return simCupScore(home, away, random, edge);
}

function simCupScore(home: string, away: string, random: () => number, edge: number): IntercontinentalCupMatch {
  const homeRate = Math.max(0.2, 1.35 + edge);
  const awayRate = Math.max(0.2, 1.35 - edge);
  let homeGoals = poissonGoals(homeRate, random);
  let awayGoals = poissonGoals(awayRate, random);
  let decidedBy: IntercontinentalCupMatch['decidedBy'] = 'full time';
  if (homeGoals === awayGoals) {
    homeGoals += poissonGoals(homeRate / 3, random);
    awayGoals += poissonGoals(awayRate / 3, random);
    decidedBy = homeGoals === awayGoals ? 'penalties' : 'extra time';
  }
  const winner = (homeGoals === awayGoals ? random() < 0.5 : homeGoals > awayGoals) ? home : away;
  return { home, away, homeGoals, awayGoals, winner, decidedBy };
}
