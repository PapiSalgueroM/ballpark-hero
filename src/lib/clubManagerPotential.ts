import type { CMPlayer } from './clubManager';
import { readMatchInjury, readMajorInjury } from './clubManagerInjuries';
import { keyedRng } from './keyedRng';

type Reason = 'breakthrough' | 'plateau' | 'rehab';
export interface PotentialReview {
  season: number;
  reason: Reason;
  apps: number;
  /** Last season's average in tenths. Absent when a major injury was the trigger. */
  average?: number;
}

interface ReviewContext {
  season: number;
  world: string | number;
  club: string;
  firstDay: string;
  lastDay: string;
}

/** Development reevaluation at the end of a completed season. Selection is
 * independent of the fixture stream and of this summer's contracts and sales.
 * A short run of form alone cannot rewrite a long-term projection. */
export function reviewPotential(player: CMPlayer, context: ReviewContext): CMPlayer {
  const { age, potential, rating, apps = 0, ratingSum = 0, recentGrades, majorInjury, matchInjury } = player;
  if (player.onLoan || player.potentialReview?.season === context.season
    || !Number.isInteger(age) || age < 15 || age > 24 || !Number.isInteger(rating) || rating < 40 || rating > 99
    || potential === undefined || !Number.isInteger(potential) || potential < rating || potential > 99
    || !Number.isInteger(apps) || apps < 0) return player;

  let reason: Reason;
  let average: number | undefined;
  if (matchInjury && majorInjury && readMatchInjury(matchInjury) && readMajorInjury(majorInjury)
    && matchInjury.returnDate === majorInjury.returnDate && matchInjury.days >= 196
    && context.firstDay <= matchInjury.injuredOn && matchInjury.injuredOn <= context.lastDay
    && context.lastDay < matchInjury.returnDate) {
    reason = 'rehab';
  } else {
    if (apps < 16 || !Number.isFinite(ratingSum) || ratingSum < 4.5 * apps || ratingSum > 10 * apps
      || !Array.isArray(recentGrades) || recentGrades.length !== 5
      || !recentGrades.every(g => Number.isInteger(g) && g >= 45 && g <= 100)) return player;
    const mean = ratingSum / apps;
    const recent = recentGrades.reduce((total, n) => total + n, 0) / 50;
    if (mean >= 7.1 && recent >= 7.3) reason = 'breakthrough';
    else if (mean <= 6.2 && recent <= 6) reason = 'plateau';
    else return player;
    average = Math.round(mean * 10);
  }

  const chance = reason === 'rehab' ? 0.2 : 0.12;
  const identity = player.worldRosterKey ?? player.id;
  if (keyedRng(['cm-potential-v1', context.world, context.club, context.season, identity].join('|'))() >= chance) return player;
  if (reason === 'breakthrough' && potential >= 95) return player;
  const next = reason === 'breakthrough' ? potential + 1 : Math.max(rating, potential - (reason === 'rehab' ? 2 : 1));
  if (next === potential) return player;
  return {
    ...player, potential: next,
    potentialReview: { season: context.season, reason, apps, ...(average === undefined ? {} : { average }) },
  };
}

/** Show the staff's reasoning for one season without revealing hidden potential. */
export function potentialReport(player: CMPlayer, season: number): string | null {
  const r = player.potentialReview;
  if (!r || r.season !== season - 1 || !Number.isInteger(r.apps) || r.apps < 0) return null;
  if (r.reason === 'rehab') return 'Outlook lowered after a major injury. The medical team expects a long recovery.';
  if (r.reason !== 'breakthrough' && r.reason !== 'plateau') return null;
  if (r.apps < 16 || typeof r.average !== 'number' || !Number.isInteger(r.average) || r.average < 45 || r.average > 100) return null;
  return (r.reason === 'breakthrough' ? 'Outlook raised after a strong finish.' : 'Outlook lowered after a prolonged slump.')
    + ' Last season · ' + r.apps + ' appearances at ' + (r.average / 10).toFixed(1) + ' on average.';
}
