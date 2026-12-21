import { afterEach, describe, expect, it, vi } from 'vitest';
import { acceptOffer, advanceProSeason, FALLBACK_CLUBS, initCareer, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { getEraStars } from '@/lib/careerEras';
import { keyedRng } from '@/lib/keyedRng';

function nightIn(year: number, sample: number | (() => number) = 0.7, player = 'Generation Tester', competitive = false) {
  vi.spyOn(Math, 'random').mockImplementation(typeof sample === 'number' ? () => sample : sample);
  const stats = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
  let state = initCareer(player, 'Brazil', 'ST', '2020s', stats, 90, 2020, FALLBACK_CLUBS, null, 95);
  const club = FALLBACK_CLUBS.find(c => c.name === 'Real Madrid')!;
  state = acceptOffer(state, { club, contractYears: 5, wage: 400000, transferFee: 0 });
  state = { ...state, age: 25, phase: 'playing', rival: null, seasons: [{
    ...state.seasons[state.seasons.length - 1], year: year - 1, age: 25, type: 'playing', club: club.name,
    apps: 35, goals: 25, assists: 10, rating: 8, ballonDor: false, ballonDorRank: null,
  } as SeasonRecord] };
  if (competitive) state.competitiveAwards = true;
  const next = advanceProSeason(state, FALLBACK_CLUBS);
  expect(next.pendingBallonDor, `The engine staged the ${year} ballot`).not.toBeNull();
  expect(next.pendingBallonDor!.year).toBe(year);
  return next.pendingBallonDor!;
}

afterEach(() => vi.restoreAllMocks());

describe('Soccer award generations', () => {
  it.each([[2020, 'Juventus'], [2021, 'Man United']] as const)(
    'allows Cristiano Ronaldo to compete for a place in the %i shortlist at %s', (year, club) => {
      const name = 'Cristiano Ronaldo';
      const nights = Array.from({ length: 12 }, (_, i) => nightIn(year, [0.2, 0.4, 0.7, 0.8][i % 4], 'Contender test ' + i));
      // A fixed roll gives every regular contender the same percentile.
      // Also replay a varied field: 2021 earns the last seat on 35.5 points.
      if (year === 2021) {
        const mixed = nightIn(year, keyedRng('ballot year 1'), 'Contender test 1');
        expect(mixed.nominees.at(-1)).toMatchObject({ name, club, points: 35.5 });
        nights.push(mixed);
      }
      const ballots = nights.filter(night => night.nominees.some(n => n.name === name));
      expect(ballots.length).toBeGreaterThan(0);
      expect(ballots.length).toBeLessThan(nights.length);
      for (const night of ballots) {
        expect(night.nominees.filter(n => n.name === name)).toMatchObject([{ club, nationality: 'Portugal' }]);
        expect(night.nominees.length).toBeLessThanOrEqual(10);
        expect(night.nominees.map(n => n.points)).toEqual(night.nominees.map(n => n.points).sort((a, b) => b - a));
      }
      expect(getEraStars(2019).filter(n => n.name === name)).toHaveLength(1);
      expect(getEraStars(2023).some(n => n.name === name)).toBe(false);
    },
  );

  it('ranks the optional competitive ballot by raw points without player boosts', () => {
    const nights = [2021, 2026, 2030, 2034].flatMap(year => [0.2, 0.4, 0.7, 0.8].map(sample =>
      nightIn(year, sample, 'Open vote', true)));
    expect(nights.some(n => n.playerNominated)).toBe(true);
    for (const night of nights) {
      const points = night.nominees.map(nominee => nominee.points);
      expect(points).toEqual([...points].sort((a, b) => b - a));
      const player = night.nominees.find(n => n.isPlayer);
      if (player) {
        expect(player.points).toBe(night.playerPoints);
        expect(night.playerRank).toBe(night.nominees.indexOf(player) + 1);
      } else {
        expect(night.playerPoints).toBeLessThanOrEqual(Math.min(...points));
      }
    }
  });

  it('puts known names and guarded new names on the same ranked ballot before the future field takes over', () => {
    const real = new Set(getEraStars(2031).map(s => s.name));
    const mixed = nightIn(2031).nominees.filter(n => !n.isPlayer);
    expect(mixed.some(n => real.has(n.name))).toBe(true);
    expect(mixed.some(n => !real.has(n.name))).toBe(true);
    expect(new Set(mixed.map(n => n.name)).size).toBe(mixed.length);
    const future = nightIn(2033).nominees.filter(n => !n.isPlayer);
    expect(future.every(n => !real.has(n.name))).toBe(true);
  });

  it('keeps future contender identities across seasons while preserving ranked, unique ballots', () => {
    const first = nightIn(2033), next = nightIn(2034);
    const names = new Set(first.nominees.filter(n => !n.isPlayer).map(n => n.name));
    const recurring = next.nominees.filter(n => !n.isPlayer && names.has(n.name));
    expect(recurring.length).toBeGreaterThanOrEqual(5);
    for (const night of [first, next]) {
      expect(new Set(night.nominees.map(n => n.name)).size).toBe(night.nominees.length);
      expect(night.nominees.map(n => n.points)).toEqual(night.nominees.map(n => n.points).sort((a, b) => b - a));
      const at = night.nominees.findIndex(n => n.isPlayer);
      if (at >= 0) expect(night.playerRank).toBe(at + 1);
    }
  });
});
