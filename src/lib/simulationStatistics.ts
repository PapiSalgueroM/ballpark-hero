export const SIMULATION_MINUTES_PLAYED = {
  key: 'minutes-played',
  label: 'Minutes played',
  sports: ['soccer', 'basketball'],
  positions: 'all',
  unit: 'minutes',
  minimum: 0,
  precision: 0,
  performanceDirection: 'neutral',
  visibility: 'user-known',
  version: 1,
  group: 'participation',
  description: 'Time played in completed contests.',
} as const;

export const SIMULATION_STARTS = {
  key: 'starts',
  label: 'Starts',
  sports: ['soccer', 'basketball'],
  positions: 'all',
  unit: 'contests',
  minimum: 0,
  precision: 0,
  performanceDirection: 'neutral',
  visibility: 'user-known',
  version: 1,
  group: 'participation',
  description: 'Completed contests the athlete started.',
} as const;

/** Sum one athlete's saved playing time in one competition edition and stage. */
export function sumContestMinutes(rows: Iterable<{ fixtureId: string; minutes: number }>): number {
  const seen = new Set<string>();
  let total = 0;
  for (const { fixtureId, minutes } of rows) {
    if (seen.has(fixtureId)) throw new Error(`Duplicate participation for fixture ${fixtureId}.`);
    if (!Number.isSafeInteger(minutes) || minutes < SIMULATION_MINUTES_PLAYED.minimum) {
      throw new Error(`Invalid minutes for fixture ${fixtureId}.`);
    }
    seen.add(fixtureId);
    total += minutes;
  }
  return total;
}

/** Count starts from one athlete's appearances in one edition and stage. */
export function countContestStarts(rows: Iterable<{ fixtureId: string; started?: boolean }>): number | null {
  const seen = new Set<string>();
  let total = 0;
  let complete = true;
  for (const { fixtureId, started } of rows) {
    if (seen.has(fixtureId)) throw new Error(`Duplicate participation for fixture ${fixtureId}.`);
    seen.add(fixtureId);
    if (typeof started !== 'boolean') complete = false;
    else if (started) total++;
  }
  return complete ? total : null;
}
