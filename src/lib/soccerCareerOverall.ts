import type { AllocKey, AllocStats } from './careerEras';

export const keeperWeights = {
  reflexes: 30, defending: 20, physical: 20, pace: 10, passing: 10, dribbling: 5, shooting: 5,
} as const;
const keeperKeys = Object.keys(keeperWeights) as AllocKey[];

/** Keep the original evaluation order, including the rounding of half-points in old saves. */
export function skillOverall(s: AllocStats, position: string) {
  if (position === 'GK') {
    let total = 0;
    for (const key of keeperKeys) total += s[key] * (keeperWeights[key] / 100);
    return Math.round(total);
  }
  return Math.round((s.pace + s.shooting + s.passing + s.dribbling + s.defending + s.physical) / 6);
}

/** Slide a rolled profile as a group to preserve the position's strengths.
 * At the limits, move one point at a time so rounding can never skip the target.
 * Only used for fresh rolls. Never rebalance a custom allocation or a loaded player. */
export function alignOpeningSkills(profile: AllocStats, position: string, target: number): AllocStats {
  const result = { ...profile };
  for (let pass = 0; pass < 74; pass++) {
    const direction = Math.sign(target - skillOverall(result, position));
    if (!direction) break;
    for (const key of keeperKeys) {
      if (position !== 'GK' && key === 'reflexes') continue;
      result[key] = Math.max(25, Math.min(99, result[key] + direction));
      if (skillOverall(result, position) === target) return result;
    }
  }
  return result;
}
