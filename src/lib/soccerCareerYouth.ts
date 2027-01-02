import { confederationFor } from './confederationGroups';
import { keyedRng } from './keyedRng';
import { nationsIn } from './soccerInternational';
import type { CareerState } from './soccerCareerEngine';

export function earlyAcademyRating(rating: number) {
  return Math.max(20, rating - 8);
}

type YouthLevel = 'U17' | 'U20';
export interface YouthInternational {
  level: YouthLevel;
  year: number;
  age: number;
  opponent: string;
  goalsFor: number;
  goalsAgainst: number;
  goals: number;
}

export function savedYouthInternationals(career: CareerState): YouthInternational[] {
  if (career.academyStartAge !== 13 || !Array.isArray(career.youthInternationals)) return [];
  return career.youthInternationals.filter(match => match
    && (match.level === 'U17' && match.age === 16 || match.level === 'U20' && (match.age === 18 || match.age === 19))
    && career.seasons.some(row => row.year === match.year && row.age === match.age)
    && typeof match.opponent === 'string' && match.opponent.length > 0
    && [match.goalsFor, match.goalsAgainst, match.goals].every(value => Number.isInteger(value) && value >= 0)
    && match.goals <= match.goalsFor);
}

export function youthInternationalOffer(career: CareerState) {
  if (career.academyStartAge !== 13 || career.retired) return null;
  const level = career.phase === 'youth' && career.age === 16 ? 'U17'
    : career.phase === 'playing' && career.age >= 18 && career.age < 20 ? 'U20' : null;
  if (!level || savedYouthInternationals(career).some(match => match.level === level)) return null;
  const confederation = confederationFor(career.nationality);
  const opponents = confederation ? nationsIn(confederation).filter(nation => nation !== career.nationality) : [];
  if (!opponents.length) return null;
  const season = [...career.seasons].reverse().find(row => row.type === (level === 'U17' ? 'youth' : 'playing'));
  const requiredApps = level === 'U17' ? 12 : 10;
  const recentApps = season?.apps ?? 0;
  return { level, opponents, requiredApps, recentApps } as const;
}

/** A simulated age-group friendly, stored apart from club appearances and senior caps. */
export function playYouthInternational(career: CareerState): CareerState {
  const offer = youthInternationalOffer(career);
  if (!offer || offer.recentApps < offer.requiredApps) return career;
  const year = career.seasons[career.seasons.length - 1].year;
  const random = keyedRng(JSON.stringify([career.playerName, career.nationality, year, offer.level]));
  const opponent = offer.opponents[Math.floor(random() * offer.opponents.length)];
  const goalsFor = Math.floor(random() * 4);
  const goalsAgainst = Math.floor(random() * 4);
  const goalChance = ['ST', 'LW', 'RW', 'CAM'].includes(career.position) ? 0.45 : career.position === 'GK' ? 0 : 0.12;
  const goals = goalsFor > 0 && random() < goalChance ? 1 : 0;
  const moraleGain = goalsFor > goalsAgainst ? 4 : goalsFor === goalsAgainst ? 2 : 1;
  return {
    ...career,
    morale: Math.min(100, career.morale + moraleGain),
    youthInternationals: [...savedYouthInternationals(career), {
      level: offer.level, year, age: career.age, opponent, goalsFor, goalsAgainst, goals,
    }],
  };
}
