import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2013 } from '@/data/soccerYouthWorldCupU172013';
import { acceptOffer, advanceProSeason, advanceYouthYear, FALLBACK_CLUBS, initCareer, type CareerState } from '@/lib/soccerCareerEngine';
import {
  playYouthInternationalKnockout, playYouthInternationalRound, readYouthInternationalRuns,
  youthInternationalOptions, youthKnockoutProgress, youthRoundAvailable, type YouthInternationalRun,
} from '@/lib/soccerCareerYouthInternational';
import { isSoccerCareerSave, parseSoccerCareerSave, serializeSoccerCareerSave } from '@/lib/soccerCareerSave';
import { eligibleYouthWorldCups, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';
import { drawHistoricalYouthWorldCupKnockout } from '@/lib/soccerYouthWorldCupKnockout';
import { settleYouthWorldCupGroups } from '@/lib/soccerYouthWorldCupStandings';

const stages = ['round-of-16', 'quarterfinal', 'semifinal', 'third-place', 'final'] as const;
const tactics = ['defend', 'attack', 'balanced'] as const;

function mexicoAcademy(): CareerState {
  const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };
  return {
    ...initCareer('Mexico UAE Youth Run', 'Mexico', 'ST', '2010-14', stats, 61, 2010, FALLBACK_CLUBS,
      undefined, undefined, undefined, undefined, undefined, 13),
    playedMatchArchive: { worldId: '00000000000000000000000000000077', events: [] },
  };
}

function reach2013() {
  return [2011, 2012, 2013].reduce(career => advanceYouthYear(career, FALLBACK_CLUBS, true), mexicoAcademy());
}

it('opens the verified field and resolves all published numbered knockout feeders', () => {
  expect(YOUTH_WORLD_CUP_U17_2013.groups.map(({ teams }) => teams)).toEqual([
    ['United Arab Emirates', 'Honduras', 'Brazil', 'Slovakia'], ['Uruguay', 'New Zealand', 'Ivory Coast', 'Italy'],
    ['Croatia', 'Morocco', 'Panama', 'Uzbekistan'], ['Tunisia', 'Venezuela', 'Russia', 'Japan'],
    ['Canada', 'Austria', 'Iran', 'Argentina'], ['Mexico', 'Nigeria', 'Iraq', 'Sweden'],
  ]);
  const entries = (nation: string, birthYear: number) => eligibleYouthWorldCups(2013, nation, birthYear)
    .filter(({ edition }) => edition.id === 'u17-2013');
  expect(entries('Mexico', 1995)).toEqual([]);
  expect(entries('Mexico', 1996)).toHaveLength(1);
  expect(entries('Ivory Coast', 1999)).toHaveLength(1);
  expect(entries('Mexico', 2000)).toHaveLength(1);
  expect(entries('USA', 1997)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2013).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u17-2013:group:' + (index + 1)),
  );
  expect(entries('Mexico', 1997)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2013:group:10', '2013-10-19', 'Mexico', 'Nigeria'],
    ['u17-2013:group:22', '2013-10-22', 'Mexico', 'Iraq'],
    ['u17-2013:group:34', '2013-10-25', 'Sweden', 'Mexico'],
  ]);
  const drawn = drawHistoricalYouthWorldCupKnockout('u17-2013', [
    { group: 'A', teams: ['Brazil', 'Honduras', 'Slovakia', 'United Arab Emirates'] },
    { group: 'B', teams: ['Uruguay', 'Italy', 'Ivory Coast', 'New Zealand'] },
    { group: 'C', teams: ['Morocco', 'Uzbekistan', 'Croatia', 'Panama'] },
    { group: 'D', teams: ['Japan', 'Tunisia', 'Russia', 'Venezuela'] },
    { group: 'E', teams: ['Argentina', 'Iran', 'Canada', 'Austria'] },
    { group: 'F', teams: ['Nigeria', 'Mexico', 'Sweden', 'Iraq'] },
  ], ['A', 'B', 'D', 'F'], {
    37: 'Mexico', 38: 'Sweden', 39: 'Brazil', 40: 'Honduras', 41: 'Uruguay', 42: 'Ivory Coast', 43: 'Argentina', 44: 'Nigeria',
    45: 'Mexico', 46: 'Sweden', 47: 'Nigeria', 48: 'Argentina', 49: 'Nigeria', 50: 'Mexico',
  });
  expect(drawn?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [37, '2013-10-28', 'Italy', 'Mexico'],
    [38, '2013-10-28', 'Japan', 'Sweden'],
    [39, '2013-10-28', 'Brazil', 'Russia'],
    [40, '2013-10-28', 'Honduras', 'Uzbekistan'],
    [41, '2013-10-29', 'Uruguay', 'Slovakia'],
    [42, '2013-10-29', 'Morocco', 'Ivory Coast'],
    [43, '2013-10-29', 'Argentina', 'Tunisia'],
    [44, '2013-10-29', 'Nigeria', 'Iran'],
    [45, '2013-11-01', 'Brazil', 'Mexico'],
    [46, '2013-11-01', 'Honduras', 'Sweden'],
    [47, '2013-11-02', 'Uruguay', 'Nigeria'],
    [48, '2013-11-02', 'Argentina', 'Ivory Coast'],
    [49, '2013-11-05', 'Sweden', 'Nigeria'],
    [50, '2013-11-05', 'Argentina', 'Mexico'],
    [51, '2013-11-08', 'Sweden', 'Argentina'],
    [52, '2013-11-08', 'Nigeria', 'Mexico'],
  ]);
  expect(drawn?.every(match => match.tie === 'straight-to-penalties')).toBe(true);
});

it('uses lots for equal group and best-third ranks without conduct points', () => {
  const lots = YOUTH_WORLD_CUP_U17_2013.groups.flatMap(({ teams }) => [...teams]);
  const conduct = (nation: string) => lots.length - lots.indexOf(nation);
  const results = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2013).map(({ id, home, away }) => ({
    id, homeGoals: 0, awayGoals: 0, homeConduct: conduct(home), awayConduct: conduct(away),
  }));
  expect(settleYouthWorldCupGroups('u17-2013', results)).toBeNull();
  const drawn = settleYouthWorldCupGroups('u17-2013', results, lots);
  expect(drawn?.groupFinishes[0].teams).toEqual(['United Arab Emirates', 'Honduras', 'Brazil', 'Slovakia']);
  expect(drawn?.bestThirdGroups).toEqual(['A', 'B', 'C', 'D']);
});

it('plays October after ordinary academy years and retains it through the 2015 U-20 opening', () => {
  const career = reach2013();
  expect(career.phase).toBe('youth');
  expect(career.seasons.map(({ year, age }) => [year, age])).toEqual([[2010, 13], [2011, 14], [2012, 15], [2013, 16]]);
  const [turkey, uae] = youthInternationalOptions(career);
  expect([turkey, uae].map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u20-2013', 1997], ['u17-2013', 1997]]);
  let october: YouthInternationalRun[] = [];
  for (const [index, tactic] of tactics.entries()) {
    october = playYouthInternationalRound(career, october, 'u17-2013', index + 1, tactic)!;
  }
  for (const stage of stages) october = playYouthInternationalKnockout(career, october, 'u17-2013', stage, 'balanced')!;
  expect(youthRoundAvailable(turkey, october)).toBe(false);
  expect(playYouthInternationalRound(career, october, 'u20-2013', 1, 'balanced')).toBeNull();
  expect(october[0].rounds.flatMap(round => round.results)).toHaveLength(36);
  const progress = youthKnockoutProgress(october[0])!;
  expect(progress.played).toHaveLength(16);
  expect(progress.winner).toBe('Tunisia');
  expect(progress.played.find(({ fixture }) => fixture.number === 39)).toMatchObject({
    fixture: { date: '2013-10-28', home: 'Brazil', away: 'Venezuela' },
    result: { homeRegulation: 2, awayRegulation: 2, homeGoals: 2, awayGoals: 2, homePenalties: 4, awayPenalties: 5 },
  });
  const final = progress.played.find(({ fixture }) => fixture.number === 52)!;
  expect(final).toMatchObject({
    fixture: { date: '2013-11-08', home: 'Mexico', away: 'Tunisia' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 0, homePenalties: 4, awayPenalties: 5 },
  });
  expect(final.result.extraTime).toBeUndefined();
  const wrongTie = structuredClone(october);
  wrongTie[0].knockout![4].results[0].extraTime = true;
  expect(readYouthInternationalRuns(career, wrongTie)).toBeNull();

  const next = advanceYouthYear({ ...career, youthInternationals: october }, FALLBACK_CLUBS, true);
  expect(next).toMatchObject({ phase: 'contract_offer', age: 17, youthInternationals: october });
  expect(next.seasons.at(-1)?.year).toBe(2014);
  const signed = acceptOffer(next, next.pendingOffers[0]);
  expect(signed.phase).toBe('playing');
  expect(youthInternationalOptions(signed)).toEqual([]);
  const proYear = advanceProSeason(signed, FALLBACK_CLUBS, true);
  expect(proYear.seasons.at(-1)).toMatchObject({ year: 2015, age: 18 });
  const hub = { ...proYear, phase: 'playing' as const };
  const both = playYouthInternationalRound(hub, hub.youthInternationals, 'u20-2015', 1, 'balanced')!;
  expect(both.map(run => run.editionId)).toEqual(['u17-2013', 'u20-2015']);
  expect(JSON.stringify(both[0])).toBe(JSON.stringify(october[0]));
  expect(both[1].rounds[0].results.find(result => result.playerGoals !== undefined)).toMatchObject({
    id: 'u20-2015:group:7', homeGoals: 3, awayGoals: 3,
  });
  const raw = serializeSoccerCareerSave({ ...hub, youthInternationals: both });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(serializeSoccerCareerSave(reopened as CareerState)).toBe(raw);
  expect(youthRoundAvailable(uae, [])).toBe(true);
});

it('blocks October after accepted Turkey selection and preserves that save exactly', () => {
  const career = reach2013();
  const june = playYouthInternationalRound(career, [], 'u20-2013', 1, 'balanced')!;
  const october = playYouthInternationalRound(career, [], 'u17-2013', 1, 'balanced')!;
  const saved = { ...career, youthInternationals: june };
  const before = serializeSoccerCareerSave(saved);
  expect(playYouthInternationalRound(career, june, 'u17-2013', 1, 'balanced')).toBeNull();
  expect(readYouthInternationalRuns(career, [...june, ...october])).toBeNull();
  expect(readYouthInternationalRuns(career, [...october, ...june])).toBeNull();
  expect(serializeSoccerCareerSave(saved)).toBe(before);
  const reopened = parseSoccerCareerSave(before) as CareerState;
  expect(readYouthInternationalRuns(reopened, reopened.youthInternationals)).toEqual(june);
  expect(serializeSoccerCareerSave(reopened)).toBe(before);
});
