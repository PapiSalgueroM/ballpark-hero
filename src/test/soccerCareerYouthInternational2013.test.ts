import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2013 } from '@/data/soccerYouthWorldCup2013';
import type { YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { advanceYouthYear, FALLBACK_CLUBS, initCareer } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };

function academy(nation: string, startAge: 13 | 16): ReturnType<typeof initCareer> {
  return {
    ...initCareer('Turkey 2013 Youth Run', nation, 'ST', '2010-14', stats, 61, 2010, FALLBACK_CLUBS,
      undefined, undefined, undefined, undefined, undefined, startAge),
    playedMatchArchive: { worldId: '00000000000000000000000000000647', events: [] },
  };
}

function finishCup(career: ReturnType<typeof initCareer>, edition: YouthWorldCupId, prior: YouthInternationalRun[] = []) {
  let runs = prior;
  for (const round of [1, 2, 3]) runs = playYouthInternationalRound(career, runs, edition, round, 'balanced')!;
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, edition, stage, 'balanced')!;
  return runs;
}

it('admits the verified 24 nations and uses the final numbered fixture order', () => {
  expect(YOUTH_WORLD_CUP_2013.groups.map(({ teams }) => teams)).toEqual([
    ['France', 'Ghana', 'USA', 'Spain'], ['Cuba', 'South Korea', 'Nigeria', 'Portugal'],
    ['Turkey', 'El Salvador', 'Colombia', 'Australia'], ['Mexico', 'Greece', 'Paraguay', 'Mali'],
    ['Chile', 'Egypt', 'England', 'Iraq'], ['New Zealand', 'Uzbekistan', 'Uruguay', 'Croatia'],
  ]);
  const entries = (nation: string, birthYear: number) => eligibleYouthWorldCups(2013, nation, birthYear);
  expect(entries('Turkey', 1992)).toEqual([]);
  expect(entries('Turkey', 1993).map(({ edition }) => edition.id)).toEqual(['u20-2013']);
  expect(entries('Turkey', 2001)).toHaveLength(1);
  expect(entries('Brazil', 1994)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2013).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u20-2013:group:' + (index + 1)),
  );
  expect(entries('Turkey', 1994)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u20-2013:group:7', '2013-06-22', 'Turkey', 'El Salvador'],
    ['u20-2013:group:19', '2013-06-25', 'Turkey', 'Colombia'],
    ['u20-2013:group:31', '2013-06-28', 'Australia', 'Turkey'],
  ]);

  // Replay the published finishes and winners through the bracket without saving real match results.
  const draw = drawHistoricalYouthWorldCupKnockout('u20-2013', [
    { group: 'A', teams: ['Spain', 'France', 'Ghana', 'USA'] },
    { group: 'B', teams: ['Portugal', 'Nigeria', 'South Korea', 'Cuba'] },
    { group: 'C', teams: ['Colombia', 'Turkey', 'El Salvador', 'Australia'] },
    { group: 'D', teams: ['Greece', 'Paraguay', 'Mexico', 'Mali'] },
    { group: 'E', teams: ['Iraq', 'Chile', 'Egypt', 'England'] },
    { group: 'F', teams: ['Croatia', 'Uruguay', 'Uzbekistan', 'New Zealand'] },
  ], ['A', 'B', 'D', 'F'], {
    37: 'Spain', 38: 'Uzbekistan', 39: 'Uruguay', 40: 'France',
    41: 'Ghana', 42: 'Chile', 43: 'South Korea', 44: 'Iraq',
    45: 'France', 46: 'Uruguay', 47: 'Iraq', 48: 'Ghana', 49: 'France', 50: 'Uruguay',
  });
  expect(draw?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [37, '2013-07-02', 'Spain', 'Mexico'],
    [38, '2013-07-02', 'Greece', 'Uzbekistan'],
    [39, '2013-07-02', 'Nigeria', 'Uruguay'],
    [40, '2013-07-02', 'France', 'Turkey'],
    [41, '2013-07-03', 'Portugal', 'Ghana'],
    [42, '2013-07-03', 'Croatia', 'Chile'],
    [43, '2013-07-03', 'Colombia', 'South Korea'],
    [44, '2013-07-03', 'Iraq', 'Paraguay'],
    [45, '2013-07-06', 'France', 'Uzbekistan'],
    [46, '2013-07-06', 'Uruguay', 'Spain'],
    [47, '2013-07-07', 'Iraq', 'South Korea'],
    [48, '2013-07-07', 'Ghana', 'Chile'],
    [49, '2013-07-10', 'France', 'Ghana'],
    [50, '2013-07-10', 'Iraq', 'Uruguay'],
    [51, '2013-07-13', 'Ghana', 'Iraq'],
    [52, '2013-07-13', 'France', 'Uruguay'],
  ]);
});

it('uses the vintage lots rule for equal group and best-third ranking', () => {
  const lots = YOUTH_WORLD_CUP_2013.groups.flatMap(({ teams }) => [...teams]);
  const conduct = (nation: string) => lots.length - lots.indexOf(nation);
  const results = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2013).map(({ id, home, away }) => ({
    id, homeGoals: 0, awayGoals: 0, homeConduct: conduct(home), awayConduct: conduct(away),
  }));
  expect(settleYouthWorldCupGroups('u20-2013', results)).toBeNull();
  const drawn = settleYouthWorldCupGroups('u20-2013', results, lots);
  expect(drawn?.groupFinishes[0].teams).toEqual(['France', 'Ghana', 'USA', 'Spain']);
  expect(drawn?.tables[0].rows[0].conduct).toBeGreaterThan(drawn?.tables[0].rows[3].conduct ?? 0);
  expect(drawn?.bestThirdGroups).toEqual(['A', 'B', 'C', 'D']);
});

it('settles 52 fixtures with 2013 medal rules and rejects the wrong tie receipt', () => {
  const opening = academy('Turkey', 16);
  expect(youthInternationalOptions(opening)).toEqual([]);
  const career = {
    ...opening, age: 19, phase: 'playing' as const,
    seasons: Array.from({ length: 4 }, (_, index) => ({ ...opening.seasons[0], year: 2010 + index, age: 16 + index })),
  };
  expect(youthInternationalOptions(career).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([
    ['u20-2013', 1994],
  ]);
  const runs = finishCup(career, 'u20-2013');
  const [run] = runs;
  const progress = youthKnockoutProgress(run)!;
  expect(run.rounds.flatMap(round => round.results)).toHaveLength(36);
  expect(progress.played.map(game => game.fixture.number)).toEqual(Array.from({ length: 16 }, (_, index) => index + 37));
  expect(progress.played.find(game => game.fixture.number === 47)).toMatchObject({
    fixture: { date: '2013-07-07', home: 'Mexico', away: 'Turkey' },
    result: { homeRegulation: 2, awayRegulation: 2, homeGoals: 3, awayGoals: 3, extraTime: true, homePenalties: 4, awayPenalties: 5 },
  });
  const bronze = progress.played.find(game => game.fixture.number === 51)!;
  expect(bronze).toMatchObject({
    fixture: { date: '2013-07-13', home: 'Uruguay', away: 'Turkey', tie: 'straight-to-penalties' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 0, homePenalties: 5, awayPenalties: 4 },
  });
  expect(bronze.result.extraTime).toBeUndefined();
  expect(progress.played.find(game => game.fixture.number === 52)).toMatchObject({
    fixture: { date: '2013-07-13', home: 'New Zealand', away: 'Croatia', tie: 'extra-time-then-penalties' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 1, extraTime: true },
  });
  expect(progress.winner).toBe('Croatia');
  const badBronze = structuredClone(runs);
  badBronze[0].knockout![3].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, badBronze)).toBeNull();
  const badQuarterfinal = structuredClone(runs);
  delete badQuarterfinal[0].knockout![1].results[2].extraTime;
  expect(readYouthInternationalRuns(career, badQuarterfinal)).toBeNull();
});

it('opens through ordinary academy years and keeps the 2013 receipt exact when 2015 opens', () => {
  let usa = academy('USA', 13);
  expect(youthInternationalOptions(usa)).toEqual([]);
  for (const year of [2011, 2012, 2013]) {
    usa = advanceYouthYear(usa, FALLBACK_CLUBS, true);
    expect(usa.seasons.at(-1)?.year).toBe(year);
    if (year < 2013) {
      expect(youthInternationalOptions(usa).map(({ edition }) => edition.id)).toEqual(year === 2011 ? ['u17-2011'] : []);
    }
  }
  expect(usa.phase).toBe('youth');
  expect(youthInternationalOptions(usa).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([
    ['u20-2013', 1997],
  ]);
  const turkey = finishCup(usa, 'u20-2013');
  const original = JSON.stringify(turkey[0]);
  const zealand = {
    ...usa, age: 18, phase: 'playing' as const,
    seasons: [...usa.seasons, { ...usa.seasons.at(-1)!, year: 2014, age: 17 }, { ...usa.seasons.at(-1)!, year: 2015, age: 18 }],
  };
  const both = playYouthInternationalRound(zealand, turkey, 'u20-2015', 1, 'balanced')!;
  expect(both.map(({ editionId, birthYear }) => [editionId, birthYear])).toEqual([['u20-2013', 1997], ['u20-2015', 1997]]);
  expect(JSON.stringify(both[0])).toBe(original);
  expect(playYouthInternationalRound(zealand, both, 'u20-2013', 1, 'balanced')).toBeNull();
  expect(readYouthInternationalRuns(zealand, [...both].reverse())).toBeNull();
  const raw = serializeSoccerCareerSave({ ...zealand, youthInternationals: both });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(reopened).toMatchObject({ youthInternationals: both, intStats: usa.intStats });
  expect(serializeSoccerCareerSave(reopened as typeof zealand)).toBe(raw);
});
