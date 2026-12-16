import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_U17_2011 } from '@/data/soccerYouthWorldCupU172011';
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

function mexicoAcademy(startAge: 13 | 16): CareerState {
  const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };
  return {
    ...initCareer('Mexico 2011 Youth Run', 'Mexico', 'ST', '2010-14', stats, 61, 2010, FALLBACK_CLUBS,
      undefined, undefined, undefined, undefined, undefined, startAge),
    playedMatchArchive: { worldId: '0000000000000000000000000000002e', events: [] },
  };
}

it('registers the draw, played fixture date and all published knockout feeders', () => {
  expect(YOUTH_WORLD_CUP_U17_2011.groups.map(({ teams }) => teams)).toEqual([
    ['Mexico', 'North Korea', 'Congo', 'Netherlands'], ['Japan', 'Jamaica', 'France', 'Argentina'],
    ['Uruguay', 'Canada', 'Rwanda', 'England'], ['USA', 'Czech Republic', 'Uzbekistan', 'New Zealand'],
    ['Burkina Faso', 'Panama', 'Germany', 'Ecuador'], ['Australia', 'Ivory Coast', 'Brazil', 'Denmark'],
  ]);
  const entries = (nation: string, birthYear: number) => eligibleYouthWorldCups(2011, nation, birthYear)
    .filter(({ edition }) => edition.id === 'u17-2011');
  expect(entries('Mexico', 1993)).toEqual([]);
  expect(entries('Mexico', 1994).map(({ edition }) => edition.id)).toEqual(['u17-2011']);
  expect(entries('Mexico', 1997)).toHaveLength(1);
  expect(entries('DR Congo', 1994)).toEqual([]);
  expect(entries('Congo', 1994)).toHaveLength(1);
  expect(entries('Mexico', 1994)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u17-2011:group:2', '2011-06-18', 'Mexico', 'North Korea'],
    ['u17-2011:group:14', '2011-06-21', 'Mexico', 'Congo'],
    ['u17-2011:group:26', '2011-06-24', 'Mexico', 'Netherlands'],
  ]);
  const group = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2011);
  expect(group.map(({ id }) => id)).toEqual(Array.from({ length: 36 }, (_, index) => 'u17-2011:group:' + (index + 1)));
  expect(group[34]).toMatchObject({
    id: 'u17-2011:group:35', group: 'F', round: 3, date: '2011-06-27', home: 'Australia', away: 'Denmark',
  });
  expect(group[35]).toMatchObject({ id: 'u17-2011:group:36', date: '2011-06-26', home: 'Ivory Coast', away: 'Brazil' });
  const draw = drawHistoricalYouthWorldCupKnockout('u17-2011', [
    { group: 'A', teams: ['Mexico', 'Congo', 'North Korea', 'Netherlands'] },
    { group: 'B', teams: ['Japan', 'France', 'Argentina', 'Jamaica'] },
    { group: 'C', teams: ['England', 'Uruguay', 'Canada', 'Rwanda'] },
    { group: 'D', teams: ['Uzbekistan', 'USA', 'New Zealand', 'Czech Republic'] },
    { group: 'E', teams: ['Germany', 'Ecuador', 'Panama', 'Burkina Faso'] },
    { group: 'F', teams: ['Brazil', 'Ivory Coast', 'Australia', 'Denmark'] },
  ], ['B', 'D', 'E', 'F'], {
    37: 'Uzbekistan', 38: 'Brazil', 39: 'Uruguay', 40: 'Japan', 41: 'Germany', 42: 'England', 43: 'France', 44: 'Mexico',
    45: 'Uruguay', 46: 'Brazil', 47: 'Germany', 48: 'Mexico', 49: 'Uruguay', 50: 'Mexico',
  });
  expect(draw?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [37, '2011-06-29', 'Uzbekistan', 'Australia'],
    [38, '2011-06-29', 'Brazil', 'Ecuador'],
    [39, '2011-06-29', 'Congo', 'Uruguay'],
    [40, '2011-06-29', 'Japan', 'New Zealand'],
    [41, '2011-06-30', 'Germany', 'USA'],
    [42, '2011-06-30', 'England', 'Argentina'],
    [43, '2011-06-30', 'France', 'Ivory Coast'],
    [44, '2011-06-30', 'Mexico', 'Panama'],
    [45, '2011-07-03', 'Uruguay', 'Uzbekistan'],
    [46, '2011-07-03', 'Japan', 'Brazil'],
    [47, '2011-07-04', 'Germany', 'England'],
    [48, '2011-07-04', 'France', 'Mexico'],
    [49, '2011-07-07', 'Uruguay', 'Brazil'],
    [50, '2011-07-07', 'Germany', 'Mexico'],
    [51, '2011-07-10', 'Brazil', 'Germany'],
    [52, '2011-07-10', 'Uruguay', 'Mexico'],
  ]);
  expect(draw?.every(match => match.tie === 'straight-to-penalties')).toBe(true);
});

it('uses lots after the on-field criteria in groups and across third-place teams', () => {
  const lots = YOUTH_WORLD_CUP_U17_2011.groups.flatMap(({ teams }) => [...teams]);
  const conduct = (nation: string) => lots.length - lots.indexOf(nation);
  const results = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_U17_2011).map(({ id, home, away }) => ({
    id, homeGoals: 0, awayGoals: 0, homeConduct: conduct(home), awayConduct: conduct(away),
  }));
  expect(settleYouthWorldCupGroups('u17-2011', results)).toBeNull();
  const standings = settleYouthWorldCupGroups('u17-2011', results, lots);
  expect(standings?.groupFinishes[0].teams).toEqual(['Mexico', 'North Korea', 'Congo', 'Netherlands']);
  expect(standings?.bestThirdGroups).toEqual(['A', 'B', 'C', 'D']);
});

it('opens after the normal first contract, then keeps all 2011 results when Turkey 2013 begins', () => {
  const opening = mexicoAcademy(16);
  expect(youthInternationalOptions(opening)).toEqual([]);
  const offer = advanceYouthYear(opening, FALLBACK_CLUBS, true);
  expect(offer).toMatchObject({ phase: 'contract_offer', age: 17 });
  expect(offer.seasons.at(-1)?.year).toBe(2011);
  expect(youthInternationalOptions(offer)).toEqual([]);
  const signed = acceptOffer(offer, offer.pendingOffers[0]);
  expect(signed.phase).toBe('playing');
  expect(youthInternationalOptions(signed).map(({ edition, birthYear }) => [edition.id, birthYear]))
    .toEqual([['u17-2011', 1994], ['u20-2011', 1994]]);
  let mexico: YouthInternationalRun[] = [];
  for (const [index, tactic] of tactics.entries()) {
    mexico = playYouthInternationalRound(signed, mexico, 'u17-2011', index + 1, tactic)!;
  }
  for (const stage of stages) mexico = playYouthInternationalKnockout(signed, mexico, 'u17-2011', stage, 'balanced')!;
  const run = mexico[0];
  expect(run.rounds.flatMap(round => round.results)).toHaveLength(36);
  const progress = youthKnockoutProgress(run)!;
  expect(progress.played).toHaveLength(16);
  expect(progress.winner).toBe('Mexico');
  const final = progress.played.at(-1)!;
  expect(final).toMatchObject({
    fixture: { number: 52, date: '2011-07-10', home: 'Brazil', away: 'Mexico' },
    result: { homeRegulation: 2, awayRegulation: 2, homeGoals: 2, awayGoals: 2, homePenalties: 4, awayPenalties: 5 },
  });
  expect(final.result.extraTime).toBeUndefined();
  const wrongTie = structuredClone(mexico);
  wrongTie[0].knockout![4].results[0].extraTime = true;
  expect(readYouthInternationalRuns(signed, wrongTie)).toBeNull();

  const year2012 = advanceProSeason({ ...signed, youthInternationals: mexico }, FALLBACK_CLUBS, true);
  expect(year2012.seasons.at(-1)).toMatchObject({ year: 2012, age: 18 });
  const year2013 = advanceProSeason({ ...year2012, phase: 'playing' }, FALLBACK_CLUBS, true);
  expect(year2013.seasons.at(-1)).toMatchObject({ year: 2013, age: 19 });
  const hub = { ...year2013, phase: 'playing' as const };
  expect(youthInternationalOptions(hub).map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u20-2013', 1994]]);
  const both = playYouthInternationalRound(hub, hub.youthInternationals, 'u20-2013', 1, 'balanced')!;
  expect(both.map(({ editionId }) => editionId)).toEqual(['u17-2011', 'u20-2013']);
  expect(JSON.stringify(both[0])).toBe(JSON.stringify(run));
  expect(both[1].rounds[0].results.find(result => result.playerGoals !== undefined)).toMatchObject({
    id: 'u20-2013:group:6', homeGoals: 1, awayGoals: 0,
  });
  const raw = serializeSoccerCareerSave({ ...hub, youthInternationals: both });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(serializeSoccerCareerSave(reopened as CareerState)).toBe(raw);
});

it('honors earlier finals selection for the younger 2013 U-17 cohort', () => {
  const year2011 = advanceYouthYear(mexicoAcademy(13), FALLBACK_CLUBS, true);
  const first = playYouthInternationalRound(year2011, [], 'u17-2011', 1, 'balanced')!;
  const year2012 = advanceYouthYear({ ...year2011, youthInternationals: first }, FALLBACK_CLUBS, true);
  const year2013 = advanceYouthYear(year2012, FALLBACK_CLUBS, true);
  const [turkey, uae] = youthInternationalOptions(year2013);
  expect([turkey, uae].map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u20-2013', 1997], ['u17-2013', 1997]]);
  expect(youthRoundAvailable(uae, [])).toBe(true);
  expect(youthRoundAvailable(uae, first)).toBe(false);
  expect(playYouthInternationalRound(year2013, first, 'u17-2013', 1, 'balanced')).toBeNull();
  expect(playYouthInternationalRound(year2013, first, 'u20-2013', 1, 'balanced')?.[0]).toEqual(first[0]);
  const standalone = playYouthInternationalRound(year2013, [], 'u17-2013', 1, 'balanced')!;
  expect(readYouthInternationalRuns(year2013, [...first, ...standalone])).toBeNull();
  expect(readYouthInternationalRuns(year2013, first)).toEqual(first);
});
