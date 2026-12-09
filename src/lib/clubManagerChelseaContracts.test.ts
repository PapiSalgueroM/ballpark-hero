import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  OPENING_CONTRACT_EDITION, OPENING_CONTRACT_EDITION_V2, PL_OPENING_RESERVES_2026,
  buildMarket, callUpPremierLeagueReserve, engineRegistrations, expiringPlayers, loadCareer, premierLeagueReserveRows,
  renewContract, restoreEngineRegistrations, saveCareer, startCareer, startNextSeason, wageFor,
  type CareerState, type StartCareerOptions,
} from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { withSeed } from '@/lib/managerHotSeat';
import { saveFence } from '@/lib/saveFence';

const registrations = engineRegistrations();
const setup = {
  opening2026Transfers: true, opening2026Loans: true, inSeasonRatings: true,
  worldRatingTiming: true, premierLeagueReserves: PL_OPENING_RESERVES_2026,
} as const;
const start = (club = 'Chelsea', openingContractTerms: StartCareerOptions['openingContractTerms'] = OPENING_CONTRACT_EDITION_V2) =>
  withSeed(116137, () => startCareer(club, 'now', undefined, undefined, undefined, undefined,
    { ...setup, openingContractTerms }));

function player(career: CareerState, name: string) {
  const matches = career.squad.filter(row => row.name === name);
  expect(matches, `${name} registered once at ${career.clubName}`).toHaveLength(1);
  return matches[0];
}

function joinChelsea(career: CareerState) {
  return withSeed(88844, () => joinClubNow({ ...career,
    jobHunt: { ...emptyJobHunt(career.season), open: {
      club: 'Chelsea', league: 'Premier League', tier: 2, season: career.season, week: career.week,
      matchesLeft: 0, roll: 0, status: 'accepted',
    } },
  }))!;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-10T12:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
  restoreEngineRegistrations(registrations);
  localStorage.clear();
  saveFence.release(SAVE_KEY);
});

it('pins the September deal for Chelsea and holds reported options apart from the guaranteed base', () => {
  const career = start();
  expect(career.openingContractTerms).toBe(OPENING_CONTRACT_EDITION_V2);
  expect(player(career, 'Cole Palmer')).toMatchObject({
    openingContract: { status: 'verified', endSummerYear: 2033 }, contractYears: 7,
  });
  expect(player(career, 'Pedro Neto')).toMatchObject({
    openingContract: { status: 'verified', endSummerYear: 2031 }, contractYears: 5,
  });
  expect(player(career, 'João Pedro')).toMatchObject({
    openingContract: { status: 'verified', endSummerYear: 2032, reportedOptionYears: 2 }, contractYears: 6,
  });
  expect(player(career, 'Levi Colwill').openingContract).toMatchObject({
    status: 'verified', reportedOptionYears: 1, reportedOptionHolder: 'club',
  });
  const palmer = player(career, 'Cole Palmer');
  expect(palmer.wage).toBe(wageFor(palmer));
  expect(player(start('Chelsea', OPENING_CONTRACT_EDITION), 'Cole Palmer').openingContract).toEqual({ status: 'undisclosed' });
});

it('adds the verified term to Penders on his existing Chelsea transfer identity', () => {
  const career = start();
  const penders = player(career, 'Mike Penders');
  const legacy = player(start('Chelsea', OPENING_CONTRACT_EDITION), 'Mike Penders');
  expect(penders.worldRosterKey).toBe(legacy.worldRosterKey);
  expect(worldRosterOwner(career, penders.worldRosterKey!)).toBe('Chelsea');
  expect(penders).toMatchObject({
    openingContract: { status: 'verified', endSummerYear: 2032, exactEnd: '2032-06-30' }, contractYears: 6,
  });
  expect(buildMarket(career).some(target => target.name === 'Mike Penders' && target.club === 'Strasbourg')).toBe(false);
  expect(saveCareer(career)).toBe(true);
  const raw = localStorage.getItem(SAVE_KEY);
  expect(player(loadCareer()!, 'Mike Penders')).toEqual(penders);
  expect(localStorage.getItem(SAVE_KEY)).toBe(raw);
});

it('carries the verified deal through a summer at another club', () => {
  const career = start();
  const palmer = player(career, 'Cole Palmer');
  const away = withSeed(4905, () => startNextSeason(career, 'Everton'));
  expect(away.clubName).toBe('Everton');
  expect(away.openingContractTerms).toBe(OPENING_CONTRACT_EDITION_V2);
  const returned = joinChelsea(away);
  expect(returned.clubName).toBe('Chelsea');
  expect(player(returned, 'Cole Palmer')).toMatchObject({
    worldRosterKey: palmer.worldRosterKey, openingContract: palmer.openingContract, contractYears: 6,
  });
});

it('opens Sharman-Lowe’s verified reserve deal at registration and renews it after call-up', () => {
  const career = start();
  const name = 'Teddy Sharman-Lowe';
  const reserve = (state: CareerState) => premierLeagueReserveRows(state).find(row => row.player.name === name)!;
  const august = reserve(career);
  expect(august.canCallUp).toBe(false);
  expect(august.player.openingContract).toMatchObject({ status: 'verified', exactEnd: '2028-06-30' });
  const dates = entryDatesOf(career);
  const week = career.calendar.findIndex((entry, index) => entry.type === 'league' && isoDate(dates[index]) >= '2026-09-03');
  expect(week).toBeGreaterThan(0);
  const september = { ...career, week };
  expect(reserve(september).canCallUp).toBe(true);
  const added = callUpPremierLeagueReserve(september, august.player.id)!;
  expect(player(added, name).worldRosterKey).toBe(august.player.worldRosterKey);
  const next = withSeed(4905, () => startNextSeason(added));
  expect(player(next, name)).toMatchObject({ contractYears: 1, openingContract: august.player.openingContract });
  expect(expiringPlayers(next).some(row => row.id === august.player.id)).toBe(true);
  const renewed = renewContract(next, august.player.id)!;
  expect(player(renewed, name).openingContract).toBeUndefined();
  expect(player(renewed, name).worldRosterKey).toBe(august.player.worldRosterKey);
});

it('releases the unrenewed reserve once when the manager stays or takes another job', () => {
  const career = start();
  const name = 'Teddy Sharman-Lowe';
  const known = premierLeagueReserveRows(career).find(row => row.player.name === name)!.player;
  const next = withSeed(4905, () => startNextSeason(career));
  expect(premierLeagueReserveRows(next).find(row => row.player.name === name)?.player.contractYears).toBe(1);
  for (const destination of [undefined, 'Everton']) {
    const summer = withSeed(4906, () => startNextSeason(next, destination));
    expect(worldRosterOwner(summer, known.worldRosterKey!)).toBeNull();
    expect(summer.freeAgents?.filter(row => row.name === name)).toEqual([
      expect.objectContaining({ worldRosterKey: known.worldRosterKey, reason: 'expired', since: 3 }),
    ]);
  }
});
