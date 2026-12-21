import type { FilmFocus } from './usCareerFilm';
import type { UsCareerSport } from './usCareerSport';

type Sport = UsCareerSport['slug'];
export type AcademyPlan = { year: number; branch: FilmFocus; funding: 'coach' | 'grant' };
export type AcademyAction = { type: 'academy'; year: number; plan: AcademyPlan | null };
export type AcademySeason = AcademyPlan & { team: string; fans: number; morale: number; seats: number };
export interface Academy {
  plan?: AcademyPlan;
  seasons: AcademySeason[];
}
const venue: Record<Sport, string[]> = {
  nfl: ['Flag football camp', 'Youth skills combine', 'Regional football academy'],
  nba: ['Neighbourhood court', 'Youth basketball league', 'Regional hoops academy'],
  nhl: ['Local skate school', 'Youth rink programme', 'Regional hockey academy'],
  mlb: ['Sandlot camp', 'Youth diamond league', 'Regional baseball academy'],
};

export function validClinic(plan: AcademyPlan, year: number) {
  return !!plan && plan.year === year && Number.isSafeInteger(year)
    && (plan.branch === 'primary' || plan.branch === 'secondary')
    && (plan.funding === 'coach' || plan.funding === 'grant');
}

export function academyView(data: Academy | undefined, sport: Sport, year?: number) {
  const rows = data?.seasons;
  const seasons = Array.isArray(rows) && rows.length <= 60 && rows.every((r, i) =>
    r && validClinic(r, r.year) && (!i || rows[i - 1].year < r.year) && typeof r.team === 'string'
    && [r.fans, r.morale, r.seats].every(n => Number.isInteger(n) && n >= 0 && n <= 100)) ? rows : [];
  const plan = year !== undefined && data?.plan && validClinic(data.plan, year) ? data.plan : undefined;
  const count = seasons.length;
  const level = count >= 6 ? 2 : count >= 3 ? 1 : 0;
  const sessions = (branch: FilmFocus) => seasons.filter(s => s.branch === branch).length;
  const bonus = (branch: FilmFocus) => Math.min(3, Math.floor(sessions(branch) / 2));
  return { seasons, count, plan, level, title: venue[sport][level], next: venue[sport][level + 1],
    places: seasons.reduce((n,s) => n + s.seats, 0), sessions, bonus };
}

export function clinicBenefits(level: number, funding: AcademyPlan['funding']) {
  return funding === 'coach'
    ? { fans: 2, morale: 5, seats: 12 + 6 * level }
    : { fans: 5, morale: 2, seats: 24 + 12 * level };
}
