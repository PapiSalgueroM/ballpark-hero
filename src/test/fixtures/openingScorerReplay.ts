import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { expect } from 'vitest';
import { loadCareer, withWeeklyGroupRules, type CareerState } from '@/lib/clubManager';
import { withSeed } from '@/lib/managerHotSeat';

// The original AGF and Thun replays had eight groups. A new game now
// has 36 clubs in a single table. Only the unplayed opening is archived.
// Reproduce from e24ad40a5 with scripts/qa/clubManagerOpeningScorers.mjs.
type Opening = { club: string; seed: number; revision: string; state: CareerState };
const { gzipBase64 } = JSON.parse(readFileSync('src/test/fixtures/clubManagerOpeningScorers.json', 'utf8'));
const original = gunzipSync(Buffer.from(gzipBase64, 'base64'));
expect(createHash('sha256').update(original).digest('hex')).toBe('4cd320986feebe6a6bcc72dee53a5eb534694a62c2dc2e130216b0b6e2112bc5');
const draws: Opening[] = JSON.parse(original.toString('utf8'));
// The LASK loan predates the AGF and Thun draws. Regenerate with --opening-loan.
const loans: Opening[] = JSON.parse(readFileSync('src/test/fixtures/clubManagerLaskDraw.json', 'utf8'));

export function openingGroup(club: string, seed: number): CareerState {
  const rows = (club === 'LASK' ? loans : draws).filter(row => row.club === club && row.seed === seed);
  expect(rows).toHaveLength(1);
  expect(rows[0].revision).toBe(club === 'LASK' ? '190a448a343354118484e00b8de3441d3e604fee' : 'e24ad40a57715b5b6dd5d30c61a44db3d79d2ad7');
  const start = loadCareer(JSON.stringify(rows[0].state));
  expect(start).toMatchObject({ season: 1, week: 0, clubName: club, history: [], uclGroup: { matchday: 0 } });
  expect(start?.uclGroup?.opponents).toHaveLength(3);
  expect(Object.keys(start?.pairResults ?? {})).toHaveLength(0);
  return start!;
}

// Scope the archived selection rules to each synchronous step, including
// half-time and replay branches. Current careers keep their normal rules.
export function groupSeed<T>(seed: number, play: () => T) {
  return withSeed(seed, () => withWeeklyGroupRules(play));
}
