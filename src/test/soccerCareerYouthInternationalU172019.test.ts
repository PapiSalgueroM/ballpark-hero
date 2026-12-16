import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2019 } from '@/data/soccerYouthWorldCupU172019';
import { FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const editions = (year: number, nation: string, birthYear: number) =>
  eligibleYouthWorldCups(year, nation, birthYear).map(({ edition }) => edition.id);

it('offers the final 2019 field and dated fixtures for the eligible cohort', () => {
  expect(editions(2019, 'Japan', 2001)).toEqual(['u20-2019']);
  expect(editions(2019, 'Japan', 2002)).toEqual(['u20-2019', 'u17-2019']);
  expect(editions(2019, 'Japan', 2003)).toEqual(['u20-2019', 'u17-2019']);
  expect(editions(2019, 'Japan', 2004)).toEqual(['u17-2019']);
  expect(editions(2019, 'Japan', 2005)).toEqual([]);
  expect(editions(2019, 'Brazil', 2002)).toEqual(['u17-2019']);
  expect(editions(2019, 'Solomon Islands', 2002)).toEqual(['u17-2019']);
  expect(editions(2019, 'Senegal', 2002)).toEqual(['u20-2019', 'u17-2019']);
  expect(editions(2019, 'Guinea', 2002)).toEqual([]);
  expect(editions(2019, 'Peru', 2002)).toEqual([]);
  for (const nation of ['Brazil', 'Japan']) {
    expect(editions(2023, nation, 2002)).toEqual([]);
    expect(editions(2023, nation, 2003)).toEqual(['u20-2023']);
    expect(editions(2023, nation, 2004)).toEqual(['u20-2023']);
  }
  const fixtures = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2019);
  expect(new Set(YOUTH_WORLD_CUP_U17_2019.groups.flatMap(group => group.teams)).size).toBe(24);
  expect(fixtures.map(({ id }) => id)).toEqual(Array.from({ length: 36 }, (_, index) => 'u17-2019:group:' + (index + 1)));
  expect(fixtures.filter(({ home, away }) => home === 'Japan' || away === 'Japan')
    .map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2019:group:8', '2019-10-27', 'Japan', 'Netherlands'],
    ['u17-2019:group:19', '2019-10-30', 'USA', 'Japan'],
    ['u17-2019:group:32', '2019-11-02', 'Senegal', 'Japan'],
  ]);
});

it('keeps the two same-year campaigns in date order and settles U-17 ties at 90 minutes', () => {
  const opening = initCareer('Japan Brazil Youth Archive', 'Japan', 'ST', '2015-19', {
    pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25,
  }, 61, 2015, FALLBACK_CLUBS, undefined, undefined, undefined, undefined, undefined, 13);
  const career = {
    ...opening, age: 17,
    seasons: [...opening.seasons, { ...opening.seasons[0], year: 2019, age: 17 }],
    playedMatchArchive: { worldId: '00000000000000000000000000000015', events: [] },
  };
  const inMay = playYouthInternationalRound(career, [], 'u20-2019', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, inMay, 'u17-2019', 1, 'balanced')).toBeNull();
  const octoberOnly = playYouthInternationalRound(career, [], 'u17-2019', 1, 'balanced')!;
  expect(playYouthInternationalRound(career, octoberOnly, 'u20-2019', 1, 'balanced')).toBeNull();

  let campaigns: YouthInternationalRun[] = [];
  for (const edition of ['u20-2019', 'u17-2019'] as const) {
    for (const round of [1, 2, 3]) campaigns = playYouthInternationalRound(career, campaigns, edition, round, 'balanced')!;
    for (const stage of stages) campaigns = playYouthInternationalKnockout(career, campaigns, edition, stage, 'balanced')!;
  }
  expect(campaigns.map(({ editionId, birthYear }) => [editionId, birthYear]))
    .toEqual([['u20-2019', 2002], ['u17-2019', 2002]]);
  expect(readYouthInternationalRuns(career, JSON.parse(JSON.stringify(campaigns)))).toEqual(campaigns);
  expect(readYouthInternationalRuns(career, [campaigns[1], campaigns[0]])).toBeNull();
  expect(readYouthInternationalRuns(career, [inMay[0], campaigns[1]])).toBeNull();

  const poland = youthKnockoutProgress(campaigns[0])!;
  const brazil = youthKnockoutProgress(campaigns[1])!;
  expect(poland.played.find(game => game.fixture.number === 51)?.fixture)
    .toMatchObject({ date: '2019-06-14', tie: 'extra-time-then-penalties' });
  expect(brazil.played).toHaveLength(16);
  expect(brazil.played.slice(-2).map(game => [game.fixture.number, game.fixture.date]))
    .toEqual([[51, '2019-11-17'], [52, '2019-11-17']]);
  const tied = brazil.played.filter(({ result }) => result.homeRegulation === result.awayRegulation);
  expect(tied.length).toBeGreaterThan(0);
  expect(tied.every(({ result }) => result.extraTime === undefined && result.homePenalties !== result.awayPenalties)).toBe(true);
  const invalid = structuredClone(campaigns);
  const changed = invalid[1].knockout!.flatMap(round => round.results).find(result => result.id === tied[0].result.id)!;
  changed.extraTime = true;
  expect(readYouthInternationalRuns(career, invalid)).toBeNull();
});
