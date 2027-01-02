import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { reviewPotential, potentialReport } from '@/lib/clubManagerPotential';
import {
  loadCareer, playerFormImpact, registerLeagueOverrides, SAVE_KEY, saveCareer, startCareer, startNextSeason, type CMPlayer,
} from '@/lib/clubManager';
import { saveFence } from '@/lib/saveFence';

const context = { season: 1, club: 'Everton', firstDay: '2026-08-01', lastDay: '2027-05-31', world: 1 };
const sample = {
  id: 'prospect-7', name: 'Fixture Prospect', age: 20, rating: 77, potential: 84, apps: 24,
  ratingSum: 180, recentGrades: [80, 73, 72, 75, 76],
} as CMPlayer;
const slump = { ...sample, ratingSum: 141.6, recentGrades: [58, 62, 60, 59, 57] };
const rehab: CMPlayer = { ...slump, matchInjury: { injuredOn: '2027-01-01', returnDate: '2027-07-17', days: 196 },
  majorInjury: { kind: 'acl', returnDate: '2027-07-17' } };
function worldFor(player: CMPlayer) {
  for (let world = 0; world < 512; world++) {
    if (reviewPotential(player, { ...context, world }) !== player) return world;
  }
  throw new Error('Player never received a review');
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  registerLeagueOverrides(null);
});

describe('Club Manager summer scouting', () => {
  it('keeps exceptional seasons rare and repeatable across reloads without consuming the match stream', () => {
    const random = vi.spyOn(Math, 'random');
    const before = JSON.stringify(sample);
    const counts = [0, 0, 0];
    for (let world = 0; world < 4096; world++) {
      const key = { ...context, world };
      const next = reviewPotential(sample, key);
      if (next !== sample) {
        counts[0]++;
        expect(next).toEqual(reviewPotential(JSON.parse(before), key));
        expect(reviewPotential(next, key)).toBe(next);
        expect(next.potential).toBe(85);
        expect(next.rating).toBe(77);
        expect(playerFormImpact(next)).toEqual(playerFormImpact(sample));
      }
      if (reviewPotential(slump, key) !== slump) counts[1]++;
      if (reviewPotential(rehab, key) !== rehab) counts[2]++;
    }
    expect(counts[0]).toBeGreaterThan(390);
    expect(counts[0]).toBeLessThan(590);
    expect(counts[1]).toBe(counts[0]);
    expect(counts[2]).toBeGreaterThan(700);
    expect(counts[2]).toBeLessThan(950);
    expect(JSON.stringify(sample)).toBe(before);
    expect(random).not.toHaveBeenCalled();
    console.log('4,096 eligible worlds per case, reviews by outcome', counts);
  });

  it('requires sustained evidence and never cuts earned rating or changes borrowed players', () => {
    const key = { ...context, world: worldFor(sample) };
    for (const change of [{ age: 25 }, { age: 13 }, { apps: 15, ratingSum: 115 }, { potential: 95 }, { potential: 99 },
      { potential: undefined }, { ratingSum: NaN }, { recentGrades: [90, 90, 90] }, { recentGrades: [100, 110, 90, 95, 85] },
      { onLoan: true }, { ratingSum: 158 }, { recentGrades: slump.recentGrades }]) {
      const p = { ...sample, ...change };
      expect(reviewPotential(p, key)).toBe(p);
    }
    expect(reviewPotential(slump, key)).toMatchObject({ potential: 83, potentialReview: { reason: 'plateau' } });
    expect(reviewPotential({ ...slump, potential: 77 }, key).potential).toBe(77);
    expect(reviewPotential(rehab, key)).toMatchObject({ potential: 82, potentialReview: { reason: 'rehab' } });
    expect(reviewPotential({ ...rehab, potential: 78 }, key).potential).toBe(77);
    const short = { ...rehab, apps: 2, ratingSum: 12 };
    expect(reviewPotential({ ...short, majorInjury: undefined }, key).potential).toBe(84);
    expect(reviewPotential({ ...short, matchInjury: { ...rehab.matchInjury!, days: 240 } }, key).potential).toBe(84);
    expect(reviewPotential(short, { ...key, firstDay: '2027-01-02' }).potential).toBe(84);
    expect(reviewPotential(short, { ...key, lastDay: '2027-08-01' }).potential).toBe(84);
    expect(reviewPotential(short, { ...key, lastDay: '2026-12-31' }).potential).toBe(84);
  });

  it('changes the real summer ceiling, persists the staff note, and leaves the current ability and old save intact', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.62);
    const start = startCareer('Everton', 'now', undefined, undefined, undefined, undefined, { inSeasonRatings: true });
    const active = start.squad.find(p => !p.onLoan)!;
    const player = { ...active, ...sample, name: active.name, id: active.id, contractYears: 4 };
    start.squad = start.squad.map(p => p.id === active.id ? player : p);
    start.worldSeed = worldFor(player);
    start.pendingSummary = { season: start.season, club: start.clubName, position: 10 } as NonNullable<typeof start.pendingSummary>;
    const original = JSON.stringify(player);
    const next = startNextSeason(start);
    const changed = next.squad.find(p => p.id === player.id)!;
    expect(JSON.stringify(player)).toBe(original);
    expect(changed).toMatchObject({ rating: 77, potential: 85, apps: 0, potentialReview: { season: 1, reason: 'breakthrough', apps: 24, average: 75 } });
    expect(next.aiHeadlines.some(s => s.includes(player.name) && s.includes('Outlook raised'))).toBe(true);
    expect(saveCareer(next)).toBe(true);
    const resumed = loadCareer()!;
    const loaded = resumed.squad.find(p => p.id === player.id)!;
    expect(loaded.potentialReview).toEqual(changed.potentialReview);
    expect(loaded.potential).toBe(85);
    const view = render(<SquadScreen squad={[loaded]} xiIds={resumed.xiIds} career={resumed} />);
    fireEvent.click(view.container.querySelector('[data-cm-squad-row] button')!);
    const review = view.container.querySelector('[data-potential-review]')!;
    expect(review).toHaveTextContent('Outlook raised');
    expect(review).toHaveTextContent('24 appearances at 7.5');
    expect(review).not.toHaveTextContent('85');
    expect(potentialReport(loaded, resumed.season + 1)).toBeNull();
    expect(potentialReport({ ...loaded, potentialReview: undefined }, resumed.season)).toBeNull();
  });
});
