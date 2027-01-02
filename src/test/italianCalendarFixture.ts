import { afterEach, beforeAll, beforeEach } from 'vitest';
import { engineRegistrations, ensureAllEraRosters, loadCareer, restoreEngineRegistrations, trimCareer,
  type CareerState } from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';

// Keep one real save per club. Each test resumes its own copy, including the
// exact position of the season's random stream. Recording every roll in a
// spy is expensive during a full season and no assertion needs the call log.
const seed = '2010 Italy';
// A checkpoint can start at another checkpoint (e.g. a midseason job).
// Count from the restored position even when that replaces the first RNG.
const positions = new WeakMap<() => number, () => number>();
function stream(offset = 0) {
  const rng = keyedRng(seed);
  for (let i = 0; i < offset; i++) rng();
  let draws = offset;
  const next = () => { draws++; return rng(); };
  positions.set(next, () => draws);
  return next;
}
function clock() {
  const now = Date.now, random = Math.random;
  Date.now = () => Date.UTC(2026, 7, 1);
  Math.random = stream();
  return () => {
    const position = positions.get(Math.random);
    Date.now = now;
    Math.random = random;
    if (!position) throw new Error('The saved match stream was replaced');
    return position();
  };
}

export function italianTestSeason() {
  const engine = engineRegistrations();
  let restore: () => number;
  beforeAll(async () => { await ensureAllEraRosters(); });
  beforeEach(() => { restore = clock(); });
  afterEach(() => {
    try { restore(); }
    finally { restoreEngineRegistrations(engine); }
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
      try { rolls = restore(); }
      finally { restoreEngineRegistrations(engine); }
    }
  });
  return () => {
    const s = loadCareer(snapshot);
    if (!s) throw new Error('Could not reopen the saved Italian season');
    Math.random = stream(rolls);
    return s;
  };
}
