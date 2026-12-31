// The November scorer assertions require the original world and team selection
// rules. Regenerate only the unplayed starts with clubManagerScorerSeeds.mjs --cups.
import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { loadCareer, withLegacyKeeperSelection, type CareerState } from '@/lib/clubManager';

const openings = JSON.parse(readFileSync('src/test/fixtures/clubManagerCupOpenings.json', 'utf8')) as {
  club: string; seed: number; revision: string; value: CareerState;
}[];

export function originalCupSeason(club: string, seed: number, play: (start: CareerState) => void) {
  const rows = openings.filter(r => r.club === club && r.seed === seed);
  expect(rows).toHaveLength(1);
  expect(rows[0].revision).toBe('7260aa3c01da6b7f44a728542ef813e783618ff7');
  const start = loadCareer(JSON.stringify(rows[0].value));
  expect(start).toMatchObject({ season: 1, week: 0, clubName: club, history: [] });
  expect(start!.cupBracket?.some(tie => tie.winner) ?? false).toBe(false);
  expect(start!.resultLog?.length ?? 0).toBe(0);
  withLegacyKeeperSelection(() => play(start!));
}

// The summer market rebuilds opponents from the roster of the installed
// edition. The November sale needs those opponents as well as Betis's XI.
export function originalBetisSummer(seed: number) {
  const rows = JSON.parse(readFileSync('src/test/fixtures/clubManagerBetisSummer.json', 'utf8'));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ club: 'Real Betis', seed, revision: '7260aa3c01da6b7f44a728542ef813e783618ff7' });
  const start = loadCareer(JSON.stringify(rows[0].value));
  expect(start).toMatchObject({ season: 2, week: 0, clubName: 'Real Betis', resultLog: [],
    worldComps: { uel: { me: 'Real Betis', scorers: { players: [] } } } });
  return start!;
}
