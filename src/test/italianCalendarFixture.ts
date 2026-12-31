import { afterEach, beforeAll, beforeEach } from 'vitest';
import { engineRegistrations, ensureAllEraRosters, loadCareer, restoreEngineRegistrations, trimCareer,
  type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';

// Keep one real save per club. Each test resumes its own copy, including the
// exact position of the season's random stream. Recording every roll in a
// spy is expensive during a full season and no assertion needs the call log.
const seed = '2010 Italy';
function clock() {
  let draws = 0;
  const now = Date.now, random = Math.random;
  const rng = keyedRng(seed);
  Date.now = () => Date.UTC(2026, 7, 1);
  Math.random = () => { draws++; return rng(); };
  return () => {
    Date.now = now;
    Math.random = random;
    return draws;
  };
}

export function italianTestSeason() {
  const engine = engineRegistrations();
  let restore: () => number;
  beforeAll(async () => { await ensureAllEraRosters(); });
  beforeEach(() => { restore = clock(); });
  afterEach(() => {
    restore();
    restoreEngineRegistrations(engine);
  });
}

export function italianCheckpoint(create: () => CareerState) {
  let snapshot: string, rolls: number;
  beforeAll(() => {
    const engine = engineRegistrations();
    const restore = clock();
    try {
      snapshot = JSON.stringify(trimCareer(create()));
    } finally {
      rolls = restore();
      restoreEngineRegistrations(engine);
    }
  });
  return () => {
    const s = loadCareer(snapshot);
    if (!s) throw new Error('Could not reopen the saved Italian season');
    const rng = keyedRng(seed);
    for (let i = 0; i < rolls; i++) rng();
    Math.random = rng;
    return s;
  };
}
