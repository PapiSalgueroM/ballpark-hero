import { describe, expect, it, vi } from 'vitest';
import { playedChampionshipPromotion, readPromotionReceipt, type PlayedChampionshipDecision } from '@/lib/soccerCareerChampionshipPromotion';
import { promotionWinner } from '@/lib/clubManagerChampionshipPlayoffs';

const order = Array.from({ length: 24 }, (_, index) => `Club ${index + 1}`);
const input = {
  order, year: 2026, seed: 1459, club: 'Club 8', position: 'ST',
  recentAppearances: [{ onAt: 1, offAt: 91 }], goalShare: 0.38, assistShare: 0.15,
};

describe('played Championship promotion matches', () => {
  it('waits for the eighth-place club at the eliminator, then reconciles every receipt with the bracket', () => {
    const first = playedChampionshipPromotion(input, [])!;
    expect(first.nextOwn).toMatchObject({ stage: 'eliminator', home: 'Club 5', away: 'Club 8', minutes: 90 });
    expect(first.playerParticipation).toBeNull();
    const decisions: PlayedChampionshipDecision[] = [];
    const rng = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('unkeyed draw'); });
    let played = first;
    try {
      while (played.nextOwn && decisions.length < 4) {
        decisions.push({ id: played.nextOwn.id, choice: 'positive' });
        played = playedChampionshipPromotion(input, decisions)!;
      }
    } finally { rng.mockRestore(); }
    expect(played.nextOwn).toBeNull();
    expect(played.fixtures).toHaveLength(7);
    expect(played.playerTotals.apps).toBe(decisions.length);
    expect(played.playerTotals.goals).toBe(played.fixtures.reduce((total, fixture) => total + (fixture.player?.goals ?? 0), 0));
    expect(played.winner).toBe(promotionWinner(readPromotionReceipt(played.receipt, 2026)?.playoffs));
    expect(playedChampionshipPromotion(input, JSON.parse(JSON.stringify(decisions)))).toEqual(played);
    expect(playedChampionshipPromotion(input, [...decisions, decisions[0]])).toBeNull();
  });

  it('automatically settles a bracket when the player is outside its places', () => {
    const outsider = playedChampionshipPromotion({ ...input, club: 'Club 9' }, [])!;
    expect(outsider.fixtures).toHaveLength(7);
    expect(outsider.nextOwn).toBeNull();
    expect(outsider.playerTotals.apps).toBe(0);
    expect(outsider.playerParticipation).toBeNull();
    expect(outsider.receipt?.automatic).toEqual(['Club 1', 'Club 2']);
    expect(outsider.receipt?.seeds).toEqual(order.slice(2, 8));
  });

  it('rejects stale choices, malformed orders and unsupported instructions', () => {
    const fixture = playedChampionshipPromotion(input, [])!.nextOwn!;
    expect(playedChampionshipPromotion(input, [{ id: fixture.id + '-old', choice: 'balanced' }])).toBeNull();
    expect(playedChampionshipPromotion(input, [{ id: fixture.id, choice: 'invalid' } as unknown as PlayedChampionshipDecision])).toBeNull();
    expect(playedChampionshipPromotion({ ...input, order: [...order.slice(0, 23), order[0]] }, [])).toBeNull();
  });

  it('changes at least one active team score on paired draws and never grants a stat to a player sitting out', () => {
    let changed = 0;
    for (let seed = 0; seed < 48; seed++) {
      const setup = { ...input, seed };
      const next = playedChampionshipPromotion(setup, [])!.nextOwn!;
      const shape = playedChampionshipPromotion(setup, [{ id: next.id, choice: 'balanced' }])!;
      const press = playedChampionshipPromotion(setup, [{ id: next.id, choice: 'positive' }])!;
      const own = (view: typeof press) => view.fixtures.find(fixture => fixture.home === next.home && fixture.away === next.away)!;
      if (own(shape).regulation.join() !== own(press).regulation.join()) changed++;
    }
    expect(changed).toBeGreaterThan(0);
    const setup = { ...input, recentAppearances: [null] };
    const next = playedChampionshipPromotion(setup, [])!.nextOwn!;
    const shape = playedChampionshipPromotion(setup, [{ id: next.id, choice: 'balanced' }]);
    const press = playedChampionshipPromotion(setup, [{ id: next.id, choice: 'positive' }]);
    expect(next.minutes).toBe(0);
    expect(press).toBeNull();
    expect(shape?.playerTotals).toEqual({ apps: 0, goals: 0, assists: 0, cleanSheets: 0 });
    expect(shape?.playerParticipation).toEqual({ starts: 0, minutes: 0 });
  });

  it('counts a settled substitute appearance without adding a start', () => {
    const setup = { ...input, recentAppearances: [{ onAt: 71, offAt: 90 }] };
    const next = playedChampionshipPromotion(setup, [])!.nextOwn!;
    const settled = playedChampionshipPromotion(setup, [{ id: next.id, choice: 'balanced' }]);
    expect(settled?.playerTotals.apps).toBe(1);
    expect(settled?.playerParticipation).toEqual({ starts: 0, minutes: 19 });
  });
});
