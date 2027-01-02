import type { CareerState, PrimeType } from './soccerCareerEngine';
import { preparationForSeason } from './soccerCareerPreparation';

export const DEVELOPMENT_STATS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical', 'reflexes'] as const;

export interface GrowthCurveResult {
  profile: PrimeType;
  apps: number;
  form: number;
  injuryWeeks: number;
  recentInjuries: boolean;
  /** Change relative to the base curve, before the one-skill preparation effect. */
  adjustment: number;
}

/** A serious layoff or repeated interruptions in the last three seasons affect the next camp. */
export function recentInjuries(career: CareerState): boolean {
  const years = career.seasons.slice(-3).filter(row => row.type === 'playing');
  return years.some(row => row.injurySevere) ||
    years.reduce((weeks, row) => weeks + (Number.isFinite(row.injuryWeeks) ? row.injuryWeeks! : 0), 0) >= 16;
}

/** New careers opt in at creation. Loading or inspecting an older player never changes their curve. */
export function enableGrowthCurve(career: CareerState): CareerState {
  if (career.phase !== 'playing' || career.retired || career.growthCurveVersion !== undefined) return career;
  return { ...career, growthCurveVersion: 1 };
}

function trainingGain(profile: PrimeType, age: number) {
  switch (profile) {
    case 'early': return age <= 22 ? 3.2 : 1.3;
    case 'late': return age < 23 ? 0.3 : age < 27 ? 1.45 : 2.65;
    case 'extended': return age < 23 ? 0.9 : 1.35;
    case 'normal': return age < 24 ? 1.35 : 1.85;
  }
}

/**
 * Applies only to the fictional player. Base growth, queued drills and purchases have already landed.
 * Sample each attribute against the same training rate so a keeper's weighted OVR can progress too.
 * The generator belongs to this year's development, never the match or transfer stream.
 */
export function applyGrowthCurve(
  opening: CareerState, player: CareerState, primeEnd: number, potential: number,
  apps: number, form: number, injuryWeeks: number, random: () => number,
  overall: (state: CareerState, position: string) => number,
): GrowthCurveResult {
  const { age, primeType: profile, position } = opening;
  const plan = preparationForSeason(opening)?.id;
  const recent = recentInjuries(opening);
  const before = overall(player, position);
  const wear = recent || injuryWeeks >= 6;
  if (age <= primeEnd) {
    // Minutes matter even when an easy league produces a very high match rating.
    const playingTime = Math.min(1, Math.max(0, apps - 6) / 22);
    const performance = Math.max(0.35, Math.min(1.2, (form - 5.2) / 2));
    const fit = Math.max(0, 1 - injuryWeeks / 12) * (recent && plan !== 'recovery' ? 0.45 : 1);
    const workload = plan === 'push' ? 1.35 : plan === 'recovery' ? 0.6 : 1;
    // Extra progress tapers above 90. Beyond 97 only the base game and individual training apply.
    const room = Math.max(0, Math.min(97, potential) - before);
    const rate = before >= 94 ? 0.45 : before >= 90 ? 0.7 : 1;
    const boost = Math.min(room, trainingGain(profile, age) * playingTime * performance * fit * workload * rate);
    if (boost > 0) {
      for (const key of DEVELOPMENT_STATS) player[key] = Math.min(99, player[key] + Math.floor(boost + random()));
    }
  } else if (apps >= 10) {
    // Recovery can slow a real loss but cannot turn decline into a free attribute increase.
    const longPrime = profile === 'extended' && age <= 37 && !wear;
    const preserve = (longPrime ? 1 : 0) + (plan === 'recovery' && age <= 37 ? 1 : 0);
    for (const key of DEVELOPMENT_STATS) {
      if (opening[key] > player[key]) player[key] = Math.min(opening[key], player[key] + preserve);
    }
  }
  if (apps > 0 && wear && plan === 'push') {
    player.pace = Math.max(20, player.pace - 1);
    player.physical = Math.max(20, player.physical - 1);
  }
  return { profile, apps, form, injuryWeeks, recentInjuries: recent, adjustment: overall(player, position) - before };
}
