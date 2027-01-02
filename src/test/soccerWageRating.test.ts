import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  acceptOffer, applyEventChoice, calcOverall, FALLBACK_CLUBS, getAllEvents,
  initCareer, repairCareer, type CareerState,
} from '@/lib/soccerCareerEngine';

afterEach(() => vi.restoreAllMocks());

describe('answers on a contract card saved under an older rating formula', () => {
  it.each([0, 1, 2])('keeps the stored overall on choice %i, live and after reloading', choice => {
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    const stats = { pace: 75, shooting: 75, passing: 75, dribbling: 75, defending: 75, physical: 75, reflexes: 75 };
    const start = initCareer('Veteran', 'Brazil', 'CM', '2020s', stats, 75, 2026, FALLBACK_CLUBS, null, 99);
    const pro = acceptOffer(start, { club: FALLBACK_CLUBS[0], contractYears: 4, wage: 100000, transferFee: 0 });
    const player: CareerState = { ...pro, ...stats, age: 35, overall: 90, phase: 'random_events',
      seasons: [{ ...pro.seasons[0], age: 34, type: 'playing', apps: 20, rating: 8, year: 2027 }] };
    const cards = getAllEvents(player);
    player.pendingEvents = [16, 2].map(id => cards.find(event => event.id === id)!);
    expect(calcOverall(player, player.position)).not.toBe(player.overall);
    const bytes = JSON.stringify(player);
    const live = applyEventChoice(player, choice, FALLBACK_CLUBS);
    expect(JSON.stringify(player)).toBe(bytes);
    const resumed = applyEventChoice(repairCareer(JSON.parse(bytes)), choice, FALLBACK_CLUBS);
    for (const result of [live, resumed]) {
      expect(result.overall).toBe(90);
      expect(result.pendingEvents[0].id).toBe(2);
      expect(result.phase).toBe('random_events');
      if (choice === 1) expect(result.weeklyWage).toBe(105000);
    }
    expect(resumed.weeklyWage).toBe(live.weeklyWage);
  });
});
