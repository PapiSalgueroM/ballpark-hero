import { afterEach, describe, expect, it, vi } from 'vitest';
import { acceptOffer, advanceProSeason, FALLBACK_CLUBS, initCareer, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { getDatedAwardContender, getEraStars } from '@/lib/careerEras';
import { rngFrom } from '@/lib/careerEngine';

function settleSeason(year: number, seed?: number) {
  vi.spyOn(Math, 'random').mockImplementation(seed === undefined ? () => 0.7 : rngFrom(seed));
  const stats = { pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90, reflexes: 90 };
  let state = initCareer('Generation Tester', 'Brazil', 'ST', '2020s', stats, 90, 2020, FALLBACK_CLUBS, null, 95);
  const club = FALLBACK_CLUBS.find(c => c.name === 'Real Madrid')!;
  state = acceptOffer(state, { club, contractYears: 5, wage: 400000, transferFee: 0 });
  state = { ...state, age: 25, phase: 'playing', rival: null, seasons: [{
    ...state.seasons[state.seasons.length - 1], year: year - 1, age: 25, type: 'playing', club: club.name,
    apps: 35, goals: 25, assists: 10, rating: 8, ballonDor: false, ballonDorRank: null,
  } as SeasonRecord] };
  return advanceProSeason(state, FALLBACK_CLUBS);
}

function nightIn(year: number) {
  const next = settleSeason(year);
  expect(next.pendingBallonDor, `The engine staged the ${year} ballot`).not.toBeNull();
  expect(next.pendingBallonDor!.year).toBe(year);
  return next.pendingBallonDor!;
}

afterEach(() => vi.restoreAllMocks());

describe('Soccer award generations', () => {
  it('lets Ronaldo contend in 2021 without giving him a predetermined place', () => {
    const places = new Set<number>();
    let ballots = 0;
    for (let seed = 1; seed <= 48; seed++) {
      const night = settleSeason(2021, seed * 6517).pendingBallonDor;
      if (!night) continue;
      ballots++;
      expect(night.year).toBe(2021);
      const nominees = night.nominees.filter(nominee => nominee.name === 'Cristiano Ronaldo');
      expect(nominees.length).toBeLessThanOrEqual(1);
      if (nominees[0]) {
        expect(nominees[0]).toMatchObject({ nationality: 'Portugal', club: 'Man United', position: 'ST', isPlayer: false });
        places.add(night.nominees.indexOf(nominees[0]) + 1);
      }
    }
    expect(ballots).toBeGreaterThan(36);
    expect(places.size).toBeGreaterThan(1);
  });

  it('keeps an eligible 2022 contender without forcing a top-ten finish or carrying him into 2023', () => {
    const contender = getDatedAwardContender(2022);
    expect(contender).toMatchObject({ name: 'Cristiano Ronaldo', nationality: 'Portugal', club: 'Man United' });
    expect(contender!.power).toBeLessThan(getDatedAwardContender(2021)!.power);
    expect(nightIn(2022).nominees.some(nominee => nominee.name === 'Cristiano Ronaldo')).toBe(false);
    expect(getDatedAwardContender(2023)).toBeNull();
    expect(nightIn(2023).nominees.some(nominee => nominee.name === 'Cristiano Ronaldo')).toBe(false);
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
