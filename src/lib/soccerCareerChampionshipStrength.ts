import { clubKeyOf } from '../data/clubRivalries';
import { championshipForm } from '../data/soccerCareerChampionshipForm';
import { keyedRng } from './keyedRng';
import { LAW } from './leagueScoreLaw';

export const CHAMPIONSHIP_SCORING_V1 = 'championship-scoring-2026-v1';

type Division = 'E0' | 'E1' | 'E2';
type Result = { club: string; played: number; goalDifference: number };
const archive = new Map(championshipForm.map(([club, division, gd]) => [clubKeyOf(club), { division, gd }]));
// Per-match goal difference, conditional on the previous division.
// See scripts/qa/soccerCareerChampionshipRates.py for samples and regressions.
const transitions = {
  E0: { prior: -1.068, next: 0.523, slope: 0.577 },
  E1: { prior: -0.041, next: -0.055, slope: 0.628 },
  E2: { prior:  0.810, next: -0.191, slope: 0.582 },
};

function projection(level: Division, gd: number) {
  const { prior, next, slope } = transitions[level];
  return next + slope * (gd / (level === 'E0' ? 38 : 46) - prior);
}

// Capture once at season opening. A completed in-save season takes priority
// over the launch data. Old snapshots fade as a career moves into the future.
export function championshipRatings(
  members: readonly string[], year: number, seed: number, relegated: readonly string[], table: readonly Result[],
) {
  const down = new Set(relegated.map(clubKeyOf));
  const previous = new Map(table.map(row => [clubKeyOf(row.club), row]));
  return members.map(club => {
    const key = clubKeyOf(club);
    const last = previous.get(key);
    const opening = archive.get(key);
    let prior = 0;
    if (last?.played === 46) prior = projection('E1', last.goalDifference);
    else if (last?.played === 38) prior = projection('E0', last.goalDifference);
    else if (down.has(key)) prior = transitions.E0.next;
    else if (opening) prior = projection(opening.division, opening.gd) * 0.85 ** Math.max(0, year - 2028);

    const rng = keyedRng([CHAMPIONSHIP_SCORING_V1, year, seed, key].join('|'));
    const form = 0.307 * Math.sqrt(-2 * Math.log(Math.max(Number.EPSILON, rng()))) * Math.cos(2 * Math.PI * rng());
    // One strength point shifts scoring for both sides. Limit the gap so
    // even the weakest visiting side has a positive scoring rate.
    const offset = Math.round((prior + form) / (2 * LAW.perPoint));
    return { club, strength: 51 + Math.min(9, Math.max(-9, offset)) };
  });
}

export function championshipRates(edge: number, neutral: boolean): [number, number] {
  // 3,312 regular-season games from 2020-21 through 2025-26.
  const shift = LAW.perPoint * edge;
  return [(neutral ? 1.249 : 1.385) + shift, (neutral ? 1.249 : 1.113) - shift];
}
