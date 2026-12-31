import { ratingOf, type Fighter } from '@/lib/fightCareer';
import { legalMatch } from '@/lib/fightPromoter';

// This is a one-night competition. There is no defending champion next show.
export function titleRestriction(a: Fighter, b: Fighter): string | null {
  if (!legalMatch(a, b)) return 'Both fighters need a licence in the same division.';
  if ([a, b].some(f => f.wins < 3 || f.wins <= f.losses)) {
    return 'Each fighter needs at least three wins and more wins than losses.';
  }
  if (Math.abs(ratingOf(a) - ratingOf(b)) > 12) return 'The ratings gap must be 12 or less.';
  return null;
}
