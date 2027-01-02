import archive from '@/data/spanishCareerCalendar.json';
import { keyedRng } from './keyedRng';
import { hasSpanishCalendar } from './soccerCareerSpanishCalendar';
import type { CupRun, CupStage } from './soccerCareerCup';

type Pair = [number, number];
export type Legs = {
  stage: CupStage; homeFirst: boolean; first: Pair; second: Pair;
  at90?: Pair; awayGoals?: true; shootout?: { first: 0 | 1; kicks: string };
};
export type CopaRoute = { v: 1; year: number; legs: Legs[] } | import('./soccerCareerCopaField').CopaDraw;

export const copaClub = (year: number, club: string) => hasSpanishCalendar(year) && archive[year].clubs.includes(club);

export function copaFinalDate(year: number) {
  if (!hasSpanishCalendar(year)) return '';
  const [y, m, d] = archive[year].final.split('-').map(Number);
  return [d, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1], y].join(' ');
}

export function twoCopaLegs(year: number, stage: CupStage) {
  return stage === 'SF' || (year < 2019 && (stage === 'QF' || stage === 'early'));
}

// The season draw already decides who goes through. Model a decisive
// aggregate, preserving that result. Do not invent an away-goal or penalty
// decision when no such tiebreak was simulated.
export function drawCopaLegs(run: CupRun, year: number, key: string): CopaRoute {
  const legs: Legs[] = [];
  for (const tie of run.stages) {
    if (!twoCopaLegs(year, tie.stage)) continue;
    const score = tie.stage === 'early' ? run.opening! : tie;
    const rng = keyedRng(key + '|copa-legs|' + tie.stage);
    const homeFirst = score.home ?? rng() < 0.5;
    const first: Pair = [0, 0], second: Pair = [0, 0];
    for (const side of [0, 1] as const) {
      const goals = side === 0 ? score.for! : score.against!;
      for (let i = 0; i < goals; i++) {
        const leg = rng() < (homeFirst === (side === 0) ? 0.55 : 0.45) ? first : second;
        leg[side]++;
      }
    }
    legs.push({ stage: tie.stage, homeFirst, first, second });
  }
  return { v: 1, year, legs };
}

function validPair(pair: Pair) {
  return Array.isArray(pair) && pair.length === 2 && [pair[0], pair[1]].every(n => Number.isInteger(n) && n >= 0 && n <= 30);
}

export function validCopaRoute(route: CopaRoute, run: CupRun, year: number, club: string) {
  if (!route || route.v !== 1 || route.year !== year || !copaClub(year, club) || run.cup !== 'Copa del Rey'
    || !Array.isArray(route.legs) || !run.opening || run.opening.country !== 'Spain'
    || (run.stages.at(-1)?.stage === 'F' ? run.final?.legs !== 1 : !!run.final)) return false;
  const seen = new Set([club]);
  let n = 0;
  for (const [i, tie] of run.stages.entries()) {
    const score = tie.stage === 'early' ? run.opening : tie;
    if (tie.stage !== ['early', 'QF', 'SF', 'F'][i] || !score.opp || seen.has(score.opp) || !copaClub(year, score.opp)) return false;
    seen.add(score.opp);
    if (!twoCopaLegs(year, tie.stage)) continue;
    const leg = route.legs[n++];
    if (leg?.stage !== tie.stage || typeof leg.homeFirst !== 'boolean' || (score.home !== undefined && score.home !== leg.homeFirst)
      || !validPair(leg.first) || !validPair(leg.second)
      || leg.first[0] + leg.second[0] !== score.for || leg.first[1] + leg.second[1] !== score.against) return false;
  }
  return n === route.legs.length;
}
