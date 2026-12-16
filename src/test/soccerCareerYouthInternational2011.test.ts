import { expect, it } from 'vitest';
import { YOUTH_WORLD_CUP_2011 } from '@/data/soccerYouthWorldCup2011';
import type { YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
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
const mexicoTactics = ['defend', 'attack', 'balanced'] as const;
const colombiaTactics = ['balanced', 'balanced', 'balanced'] as const;

function signedMexico(): CareerState {
  const stats = { pace: 63, shooting: 62, passing: 59, dribbling: 61, defending: 38, physical: 55, reflexes: 25 };
  const opening = {
    ...initCareer('Mexico 2011 Youth Run', 'Mexico', 'ST', '2010-14', stats, 61, 2010, FALLBACK_CLUBS),
    playedMatchArchive: { worldId: '000000000000000000000000000000ce', events: [] },
  };
  expect(opening.seasons[0]).toMatchObject({ year: 2010, age: 16 });
  const offer = advanceYouthYear(opening, FALLBACK_CLUBS, true);
  expect(offer).toMatchObject({ phase: 'contract_offer', age: 17 });
  const signed = acceptOffer(offer, offer.pendingOffers[0]);
  expect(signed.phase).toBe('playing');
  expect(signed.seasons.at(-1)?.year).toBe(2011);
  return signed;
}

function finishCup(career: CareerState, editionId: YouthWorldCupId, prior: YouthInternationalRun[],
  tactics: typeof mexicoTactics | typeof colombiaTactics) {
  let runs = prior;
  for (const [index, tactic] of tactics.entries()) {
    runs = playYouthInternationalRound(career, runs, editionId, index + 1, tactic)!;
  }
  for (const stage of stages) runs = playYouthInternationalKnockout(career, runs, editionId, stage, 'balanced')!;
  return runs;
}

it('registers the actual field, 1991 cutoff and all numbered knockout sides', () => {
  expect(YOUTH_WORLD_CUP_2011.groups.map(({ teams }) => teams)).toEqual([
    ['Colombia', 'France', 'Mali', 'South Korea'], ['Portugal', 'Uruguay', 'Cameroon', 'New Zealand'],
    ['Australia', 'Ecuador', 'Costa Rica', 'Spain'], ['Croatia', 'Saudi Arabia', 'Nigeria', 'Guatemala'],
    ['Brazil', 'Egypt', 'Austria', 'Panama'], ['Argentina', 'Mexico', 'England', 'North Korea'],
  ]);
  const entries = (nation: string, birthYear: number) => eligibleYouthWorldCups(2011, nation, birthYear)
    .filter(({ edition }) => edition.id === 'u20-2011');
  expect(entries('Colombia', 1990)).toEqual([]);
  expect(entries('Colombia', 1991)).toHaveLength(1);
  expect(entries('Colombia', 1998)).toHaveLength(1);
  expect(entries('USA', 1994)).toEqual([]);
  expect(youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2011).map(({ id }) => id)).toEqual(
    Array.from({ length: 36 }, (_, index) => 'u20-2011:group:' + (index + 1)),
  );
  expect(entries('Mexico', 1994)[0].fixtures.map(({ id, date, home, away }) => [id, date, home, away])).toEqual([
    ['u20-2011:group:4', '2011-07-29', 'Argentina', 'Mexico'],
    ['u20-2011:group:15', '2011-08-01', 'Mexico', 'North Korea'],
    ['u20-2011:group:26', '2011-08-04', 'Mexico', 'England'],
  ]);
  const draw = drawHistoricalYouthWorldCupKnockout('u20-2011', [
    { group: 'A', teams: ['Colombia', 'France', 'South Korea', 'Mali'] },
    { group: 'B', teams: ['Portugal', 'Cameroon', 'New Zealand', 'Uruguay'] },
    { group: 'C', teams: ['Spain', 'Ecuador', 'Costa Rica', 'Australia'] },
    { group: 'D', teams: ['Nigeria', 'Saudi Arabia', 'Guatemala', 'Croatia'] },
    { group: 'E', teams: ['Brazil', 'Egypt', 'Panama', 'Austria'] },
    { group: 'F', teams: ['Argentina', 'Mexico', 'England', 'North Korea'] },
  ], ['A', 'C', 'D', 'F'], {
    37: 'Mexico', 38: 'Portugal', 39: 'Colombia', 40: 'Argentina', 41: 'Nigeria', 42: 'Spain', 43: 'Brazil', 44: 'France',
    45: 'Mexico', 46: 'Portugal', 47: 'Brazil', 48: 'France', 49: 'Brazil', 50: 'Portugal',
  });
  expect(draw?.map(({ number, date, home, away }) => [number, date, home, away])).toEqual([
    [37, '2011-08-09', 'Cameroon', 'Mexico'],
    [38, '2011-08-09', 'Portugal', 'Guatemala'],
    [39, '2011-08-09', 'Colombia', 'Costa Rica'],
    [40, '2011-08-09', 'Argentina', 'Egypt'],
    [41, '2011-08-10', 'Nigeria', 'England'],
    [42, '2011-08-10', 'Spain', 'South Korea'],
    [43, '2011-08-10', 'Brazil', 'Saudi Arabia'],
    [44, '2011-08-10', 'France', 'Ecuador'],
    [45, '2011-08-13', 'Mexico', 'Colombia'],
    [46, '2011-08-13', 'Portugal', 'Argentina'],
    [47, '2011-08-14', 'Brazil', 'Spain'],
    [48, '2011-08-14', 'France', 'Nigeria'],
    [49, '2011-08-17', 'Brazil', 'Mexico'],
    [50, '2011-08-17', 'France', 'Portugal'],
    [51, '2011-08-20', 'Mexico', 'France'],
    [52, '2011-08-20', 'Brazil', 'Portugal'],
  ]);
  expect(draw?.find(({ number }) => number === 51)?.tie).toBe('straight-to-penalties');
  expect(draw?.filter(({ tie }) => tie === 'extra-time-then-penalties')).toHaveLength(15);
});

it('settles tied ranking by lots after the field and mini-table criteria', () => {
  const lots = YOUTH_WORLD_CUP_2011.groups.flatMap(({ teams }) => [...teams]);
  const conduct = (nation: string) => lots.length - lots.indexOf(nation);
  const results = youthWorldCupGroupFixtures(YOUTH_WORLD_CUP_2011).map(({ id, home, away }) => ({
    id, homeGoals: 0, awayGoals: 0, homeConduct: conduct(home), awayConduct: conduct(away),
  }));
  expect(settleYouthWorldCupGroups('u20-2011', results)).toBeNull();
  const drawn = settleYouthWorldCupGroups('u20-2011', results, lots);
  expect(drawn?.groupFinishes[0].teams).toEqual(['Colombia', 'France', 'Mali', 'South Korea']);
  expect(drawn?.bestThirdGroups).toEqual(['A', 'B', 'C', 'D']);
});

it('retains both 2011 editions and advances the same signed career into Turkey 2013', () => {
  const signed = signedMexico();
  const [june, july] = youthInternationalOptions(signed);
  expect([june, july].map(({ edition, birthYear }) => [edition.id, birthYear])).toEqual([['u17-2011', 1994], ['u20-2011', 1994]]);
  const started = playYouthInternationalRound(signed, [], 'u17-2011', 1, 'defend')!;
  expect(youthRoundAvailable(july, started)).toBe(false);
  expect(playYouthInternationalRound(signed, started, 'u20-2011', 1, 'balanced')).toBeNull();
  const mexico = finishCup(signed, 'u17-2011', [], mexicoTactics);
  const mexicoBytes = JSON.stringify(mexico[0]);
  expect(youthKnockoutProgress(mexico[0])?.winner).toBe('Mexico');
  expect(youthRoundAvailable(july, mexico)).toBe(true);
  const both = finishCup(signed, 'u20-2011', mexico, colombiaTactics);
  expect(youthRoundAvailable(june, both)).toBe(false);
  expect(JSON.stringify(both[0])).toBe(mexicoBytes);
  const colombiaBytes = JSON.stringify(both[1]);
  const book = youthKnockoutProgress(both[1])!;
  for (const run of both) {
    expect(run.rounds.flatMap(round => round.results)).toHaveLength(36);
    expect(youthKnockoutProgress(run)?.played).toHaveLength(16);
  }
  expect(book.played.find(({ fixture }) => fixture.number === 39)).toMatchObject({
    fixture: { date: '2011-08-09', home: 'France', away: 'Saudi Arabia' },
    result: { homeRegulation: 1, awayRegulation: 1, homeGoals: 2, awayGoals: 1, extraTime: true },
  });
  const bronze = book.played.find(({ fixture }) => fixture.number === 51)!;
  expect(bronze).toMatchObject({
    fixture: { date: '2011-08-20', home: 'France', away: 'Colombia' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 0, homePenalties: 4, awayPenalties: 5 },
  });
  expect(bronze.result.extraTime).toBeUndefined();
  expect(book.played.find(({ fixture }) => fixture.number === 52)).toMatchObject({
    fixture: { date: '2011-08-20', home: 'Egypt', away: 'Nigeria' },
    result: { homeRegulation: 0, awayRegulation: 0, homeGoals: 0, awayGoals: 1, extraTime: true },
  });
  expect(book.winner).toBe('Nigeria');
  const wrongBronze = structuredClone(both);
  wrongBronze[1].knockout![3].results[0].extraTime = true;
  expect(readYouthInternationalRuns(signed, wrongBronze)).toBeNull();
  const wrongFinal = structuredClone(both);
  delete wrongFinal[1].knockout![4].results[0].extraTime;
  expect(readYouthInternationalRuns(signed, wrongFinal)).toBeNull();
  expect(readYouthInternationalRuns(signed, [...both].reverse())).toBeNull();

  const year2012 = advanceProSeason({ ...signed, youthInternationals: both }, FALLBACK_CLUBS, true);
  expect(year2012.seasons.at(-1)).toMatchObject({ year: 2012, age: 18 });
  const year2013 = advanceProSeason({ ...year2012, phase: 'playing' }, FALLBACK_CLUBS, true);
  expect(year2013.seasons.at(-1)).toMatchObject({ year: 2013, age: 19 });
  const hub = { ...year2013, phase: 'playing' as const };
  const all = playYouthInternationalRound(hub, hub.youthInternationals, 'u20-2013', 1, 'balanced')!;
  expect(all.map(({ editionId, birthYear }) => [editionId, birthYear]))
    .toEqual([['u17-2011', 1994], ['u20-2011', 1994], ['u20-2013', 1994]]);
  expect(all.slice(0, 2).map(run => JSON.stringify(run))).toEqual([mexicoBytes, colombiaBytes]);
  expect(all[2].rounds[0].results.find(result => result.playerGoals !== undefined)).toMatchObject({
    id: 'u20-2013:group:6', homeGoals: 0, awayGoals: 1,
  });
  const raw = serializeSoccerCareerSave({ ...hub, youthInternationals: all });
  const reopened = parseSoccerCareerSave(raw);
  expect(isSoccerCareerSave(reopened)).toBe(true);
  expect(serializeSoccerCareerSave(reopened as CareerState)).toBe(raw);
});
