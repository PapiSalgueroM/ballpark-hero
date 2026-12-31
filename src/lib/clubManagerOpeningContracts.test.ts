import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  acceptBid, buildMarket, doorRefusal, engineRegistrations, exerciseLoanOption, expiringDeals, expiringPlayers,
  freeAgentBlock, loadCareer, loanOutPlayer, playNextEntry, releasePlayer, renewContract, renewalTerms, restoreEngineRegistrations,
  saveCareer, setTransferStatus, startCareer, startNextSeason, wageBill, wageFor, worldRosterFor,
  type CareerState, type CustomClubSpec, type StartCareerOptions,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { serializeParkedCareer } from '@/lib/clubManagerParkedSave';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { withSeed } from '@/lib/managerHotSeat';
import { saveFence } from '@/lib/saveFence';

const edition = 'club-contracts-2026-v1';
const legacyRules = { inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true } as const;
const openingRules = { ...legacyRules, openingContractTerms: edition } as const;
const registrations = engineRegistrations();
const araujo = 'Ronald Araujo';
const parent = 'Barcelona';
const borrower = 'Liverpool';
const parentTerm = { status: 'verified', endSummerYear: 2031, exactEnd: '2031-06-30' };
const loanTerm = { endDate: '2027-06-30', reportedPurchaseOptionEuro: 55 };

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

const start = (club: string, rules: StartCareerOptions = openingRules, custom?: CustomClubSpec) => withSeed(116137,
  () => startCareer(club, 'now', custom, undefined, undefined, undefined, rules));
const atClub = (career: CareerState, club: string, name: string) => worldRosterFor(career, club).filter(row => row.n === name);

function squadMember(career: CareerState, name: string) {
  const matches = career.squad.filter(p => p.name === name);
  expect(matches, `${name} is registered once at ${career.clubName}`).toHaveLength(1);
  return matches[0];
}

function join(career: CareerState, club: string, league: string) {
  const joined = withSeed(88844, () => joinClubNow({
    ...career,
    jobHunt: { ...emptyJobHunt(career.season), open: {
      club, league, tier: 2, season: career.season, week: career.week, matchesLeft: 0, roll: 0, status: 'accepted',
    } },
  }));
  expect(joined?.clubName).toBe(club);
  return joined!;
}

it('uses verified opening seasons for decisions while keeping opening wages simulated', () => {
  const liverpool = start(borrower);
  const oldLiverpool = start(borrower, legacyRules);
  const vanDijk = squadMember(liverpool, 'Virgil van Dijk');
  expect(liverpool.openingContractTerms).toBe(edition);
  expect(vanDijk).toMatchObject({ openingContract: { status: 'verified', endSummerYear: 2027 }, contractYears: 1 });
  expect(expiringPlayers(liverpool).map(player => player.id)).toContain(vanDijk.id);
  expect(vanDijk.wage).toBe(wageFor(vanDijk));
  expect(vanDijk.wage).toBe(squadMember(oldLiverpool, vanDijk.name).wage);

  const city = start('Manchester City');
  const haaland = squadMember(city, 'Erling Haaland');
  expect(haaland).toMatchObject({ openingContract: { status: 'verified', endSummerYear: 2034 }, contractYears: 8 });
  expect(expiringDeals(city).some(({ player }) => player.id === haaland.id)).toBe(false);
  expect(haaland.wage).toBe(squadMember(start('Manchester City', legacyRules), haaland.name).wage);
});

it('keeps an undisclosed opening term out of expiry decisions across a summer', () => {
  const arsenal = start('Arsenal');
  const saka = squadMember(arsenal, 'Bukayo Saka');
  expect(saka.openingContract).toEqual({ status: 'undisclosed' });
  const withStaleCount = {
    ...arsenal, squad: arsenal.squad.map(p => p.id === saka.id ? { ...p, contractYears: 1 } : p),
  };
  expect(expiringPlayers(withStaleCount).some(p => p.id === saka.id)).toBe(false);
  expect(expiringDeals(withStaleCount).some(({ player }) => player.id === saka.id)).toBe(false);
  const next = withSeed(4905, () => startNextSeason(withStaleCount));
  expect(next.season).toBe(2);
  expect(squadMember(next, saka.name).openingContract).toEqual({ status: 'undisclosed' });
  expect(next.freeAgents?.some(p => p.name === saka.name)).toBe(false);
});

it('preserves legacy terms and does not pin opening deals in custom or short careers', () => {
  const old = start('Manchester City', legacyRules);
  expect(old.openingContractTerms).toBeUndefined();
  const oldHaaland = squadMember(old, 'Erling Haaland');
  expect(oldHaaland.openingContract).toBeUndefined();
  expect(oldHaaland.contractYears).toBeLessThanOrEqual(4);
  expect(saveCareer(old)).toBe(true);
  const oldBytes = localStorage.getItem(SAVE_KEY);
  expect(squadMember(loadCareer()!, oldHaaland.name)).toMatchObject({ contractYears: oldHaaland.contractYears, wage: oldHaaland.wage });
  expect(localStorage.getItem(SAVE_KEY)).toBe(oldBytes);

  const custom: CustomClubSpec = {
    name: 'Fixture Athletic', stadium: 'Fixture Park', budgetTier: 'mid', leagueId: 'premier', replacedClub: 'Fulham',
    crest: { shape: 0, pattern: 0, color1: '#2563eb', color2: '#ffffff', initials: 'FA' },
  };
  expect(start(custom.name, openingRules, custom)).toEqual(start(custom.name, legacyRules, custom));
  expect(start(borrower, { ...openingRules, noWorldComps: true })).toEqual(start(borrower, { ...legacyRules, noWorldComps: true }));
});

it('ages a verified term once when the manager spends the summer at another club', () => {
  const city = start('Manchester City');
  const haaland = squadMember(city, 'Erling Haaland');
  const away = join(city, 'Everton', 'Premier League');
  const returned = join(away, city.clubName, 'Premier League');
  const openingContract = { status: 'verified', endSummerYear: 2034 };
  expect(squadMember(returned, haaland.name)).toMatchObject({ openingContract, contractYears: 8 });
  const next = withSeed(4905, () => startNextSeason(away));
  expect(next.season).toBe(2);
  expect(squadMember(join(next, city.clubName, 'Premier League'), haaland.name))
    .toMatchObject({ openingContract, contractYears: 7 });
});

it('replaces an opening term on paid renewal and keeps the signed terms when returning to the club', () => {
  const atLiverpool = start(borrower);
  const vanDijk = squadMember(atLiverpool, 'Virgil van Dijk');
  const offer = renewalTerms(vanDijk);
  const renewed = renewContract(atLiverpool, vanDijk.id)!;
  expect(renewed.budget).toBe(Math.round((atLiverpool.budget - offer.fee) * 10) / 10);
  expect(wageBill(renewed) - wageBill(atLiverpool)).toBe(offer.wage - vanDijk.wage!);
  expect(squadMember(renewed, vanDijk.name).openingContract).toBeUndefined();
  expect(expiringDeals(renewed).some(({ player }) => player.id === vanDijk.id)).toBe(false);

  const left = join(renewed, 'Everton', 'Premier League');
  const back = join(left, borrower, 'Premier League');
  const held = squadMember(back, vanDijk.name);
  expect(held).toMatchObject({ contractYears: offer.years, wage: offer.wage });
  expect(held.openingContract).toBeUndefined();
});

it('keeps the paid transfer receipt in both editions and replaces the opening term after the sale', () => {
  const buyer = 'Newcastle United';
  const name = 'Cody Gakpo';
  const price = 60;
  const original = start(borrower);
  expect(squadMember(original, name).openingContract).toEqual({ status: 'verified', endSummerYear: 2030 });
  for (const career of [original, start(borrower, legacyRules)]) {
    const player = squadMember(career, name);
    const sold = acceptBid({ ...career, incomingBids: [{
      playerId: player.id, playerName: name, club: buyer, offer: price, status: 'open',
    }] }, player.id)!;
    expect(sold.budget - career.budget).toBe(price);
    expect(sold.transferLog).toEqual([
      ...(career.transferLog ?? []), expect.objectContaining({ name, from: borrower, to: buyer, fee: price }),
    ]);
    expect(atClub(sold, borrower, name)).toEqual([]);
    const transferred = atClub(sold, buyer, name);
    expect(transferred).toHaveLength(1);
    const key = transferred[0].worldRosterKey!;
    expect(key).toBeTruthy();
    if (career === original) expect(key).toBe(player.worldRosterKey);
    expect(worldRosterOwner(sold, key)).toBe(buyer);
    const bought = squadMember(join(sold, buyer, 'Premier League'), name);
    expect(bought.worldRosterKey).toBe(key);
    expect(bought.openingContract).toBeUndefined();
    expect(bought.contractYears).toBeGreaterThan(0);
  }
});

it('releases a verified expiring deal once and preserves the player when the manager pays to renew', () => {
  const liverpool = start(borrower);
  const vanDijk = squadMember(liverpool, 'Virgil van Dijk');
  const key = vanDijk.worldRosterKey!;
  expect(key).toBeTruthy();
  const terms = renewalTerms(vanDijk);
  const renewed = renewContract(liverpool, vanDijk.id)!;
  const unrenewedNext = withSeed(4905, () => startNextSeason(liverpool));
  const renewedNext = withSeed(4905, () => startNextSeason(renewed));
  expect(unrenewedNext.season).toBe(2);
  expect(unrenewedNext.squad.some(player => player.id === vanDijk.id)).toBe(false);
  expect(atClub(unrenewedNext, borrower, vanDijk.name)).toEqual([]);
  expect(worldRosterOwner(unrenewedNext, key)).toBeNull();
  const released = unrenewedNext.freeAgents?.filter(player => player.name === vanDijk.name) ?? [];
  expect(released).toEqual([expect.objectContaining({ reason: 'expired', since: 2, worldRosterKey: key })]);
  expect(freeAgentBlock(unrenewedNext, released[0])).not.toBe('justLeft');
  expect(loadCareer(serializeParkedCareer(unrenewedNext))?.freeAgents?.filter(player => player.name === vanDijk.name))
    .toEqual(released);

  const held = squadMember(renewedNext, vanDijk.name);
  expect(held).toMatchObject({ worldRosterKey: key, contractYears: terms.years - 1, wage: terms.wage });
  expect(held.openingContract).toBeUndefined();
  expect(worldRosterOwner(renewedNext, key)).toBe(borrower);
  expect(renewedNext.freeAgents?.some(player => player.name === vanDijk.name)).toBe(false);
});

it('honors expiry and paid renewal at the old club when the manager takes a summer job', () => {
  const liverpool = start(borrower);
  const player = squadMember(liverpool, 'Virgil van Dijk');
  const key = player.worldRosterKey!;
  expect(key).toBeTruthy();
  const terms = renewalTerms(player);
  const renewed = renewContract(liverpool, player.id)!;
  const destination = 'Everton';
  const released = withSeed(4905, () => startNextSeason(liverpool, destination));
  const held = withSeed(4905, () => startNextSeason(renewed, destination));
  for (const moved of [released, held]) {
    expect(moved.clubName).toBe(destination);
    expect(moved.season).toBe(2);
    expect(moved.squad.some(p => p.name === player.name)).toBe(false);
  }
  expect(atClub(released, borrower, player.name)).toEqual([]);
  expect(worldRosterOwner(released, key)).toBeNull();
  expect(released.freeAgents?.filter(p => p.name === player.name)).toEqual([
    expect.objectContaining({ reason: 'expired', since: 2, worldRosterKey: key }),
  ]);

  expect(held.freeAgents?.some(p => p.name === player.name)).toBe(false);
  expect(worldRosterOwner(held, key)).toBe(borrower);
  const returnToLiverpool = join(held, borrower, 'Premier League');
  const rejoined = squadMember(returnToLiverpool, player.name);
  expect(rejoined).toMatchObject({ worldRosterKey: key, contractYears: terms.years - 1, wage: terms.wage });
  expect(rejoined.openingContract).toBeUndefined();
});

it('separates the verified Liverpool loan from Barcelona ownership through active and parked saves', () => {
  const liverpool = start(borrower);
  const borrowed = squadMember(liverpool, araujo);
  expect(borrowed).toMatchObject({ onLoan: true, loanFrom: parent, openingContract: parentTerm, openingLoan: loanTerm });
  const key = borrowed.worldRosterKey;
  expect(key).toBeTruthy();
  expect(worldRosterOwner(liverpool, key!)).toBe(parent);
  expect(saveCareer(liverpool)).toBe(true);
  const bytes = localStorage.getItem(SAVE_KEY);
  for (const loaded of [loadCareer()!, loadCareer(serializeParkedCareer(liverpool))!]) {
    expect(loaded.openingContractTerms).toBe(edition);
    expect(squadMember(loaded, araujo)).toEqual(borrowed);
    expect(worldRosterOwner(loaded, key!)).toBe(parent);
    expect(atClub(loaded, borrower, araujo)).toEqual([expect.objectContaining({ worldRosterKey: key })]);
    expect(atClub(loaded, parent, araujo)).toEqual([]);
  }
  expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);

  expect(liverpool.transferWindow).toBe('summer');
  expect(setTransferStatus(liverpool, borrowed.id, 'listed')).toBe(liverpool);
  expect(acceptBid({ ...liverpool, incomingBids: [{
    playerId: borrowed.id, playerName: borrowed.name, club: 'Everton', offer: 60, status: 'open',
  }] }, borrowed.id)).toBeNull();
  expect(renewContract(liverpool, borrowed.id)).toBeNull();
  expect(releasePlayer(liverpool, borrowed.id)).toBeNull();
  expect(loanOutPlayer(liverpool, borrowed.id)).toBeNull();
  expect(exerciseLoanOption(liverpool, borrowed.id)).toBeNull();
  const legacy = start('Arsenal', legacyRules);
  const stale = buildMarket(legacy).find(player => player.name === araujo);
  expect(stale).toMatchObject({ club: borrower });
  expect(atClub(legacy, borrower, araujo)).toHaveLength(1);
  expect(atClub(legacy, parent, araujo)).toHaveLength(0);
  expect(squadMember(start(borrower, legacyRules), araujo).onLoan).toBeFalsy();
  const rival = join(liverpool, 'Everton', 'Premier League');
  expect(buildMarket(rival).some(player => player.name === araujo)).toBe(false);
  expect(doorRefusal(rival, stale!, 'loan')).toContain('on loan at Liverpool');
});

it('credits a Champions League goal at Liverpool to the player Barcelona owns', () => {
  const seed = 116137;
  const opening = start(borrower);
  // Supply a test draw during the opening loan, when the normal Liverpool start has no playable UEFA fixture.
  let career = withSeed(seed, () => startCareer(borrower, 'now', undefined, undefined, {
    yearsOn: 0, keepLeagueOverrides: false, rosterCareer: opening,
    uclField: [borrower, 'Real Madrid', 'Feyenoord', 'Porto', 'Inter', 'PSG', 'Bayern Munich', 'Juventus'],
  }));
  const play = (from: CareerState, matchSeed: number) => {
    const untilWeek = from.week + 1;
    const advance = (state: CareerState) => playNextEntry(state, { skipHalftime: true, untilWeek });
    const first = withSeed(matchSeed, () => advance(from));
    return first.kind === 'window' && first.state.week === from.week
      ? withSeed(matchSeed + 0x1000000, () => advance(first.state)) : first;
  };
  while (career.week < 3) {
    const next = play(career, seed + career.week + 1).state;
    expect(next.week).toBeGreaterThan(career.week);
    career = next;
  }
  const player = squadMember(career, araujo);
  const key = player.worldRosterKey!;
  expect(player).toMatchObject({ onLoan: true, loanFrom: parent });
  expect(key).toBe(squadMember(opening, araujo).worldRosterKey);
  expect(worldRosterOwner(career, key)).toBe(parent);
  const centreBack = career.xiIds.findIndex(id => career.squad.some(p => p.id === id && p.position === 'CB'));
  expect(centreBack).toBeGreaterThanOrEqual(0);
  const xiIds = career.xiIds.map((id, slot) => slot === centreBack ? player.id : id);
  const played = play({ ...career, xiIds }, 116196);
  expect(played.report).toMatchObject({
    competition: 'uclGroup', home: borrower, away: 'PSG', homeGoals: 3, awayGoals: 1,
    myScorers: expect.arrayContaining([expect.objectContaining({ name: araujo, minute: 36 })]),
  });
  expect(played.state.uclScorers?.players.filter(([, name]) => name === araujo)).toEqual([[key, araujo, borrower, 1]]);
  expect(worldRosterOwner(played.state, key)).toBe(parent);
});

it('ends the Liverpool registration once and leaves four seasons on the Barcelona deal', () => {
  const liverpool = start(borrower);
  const borrowed = squadMember(liverpool, araujo);
  const key = borrowed.worldRosterKey!;
  const barcelona = join(liverpool, parent, 'La Liga');
  expect(barcelona.squad.some(p => p.name === araujo)).toBe(false);
  expect(barcelona.loanedOut?.filter(loan => loan.player.name === araujo)).toEqual([expect.objectContaining({
    club: borrower, player: expect.objectContaining({ worldRosterKey: key, openingContract: parentTerm, contractYears: 5 }),
  })]);
  expect(loadCareer(serializeParkedCareer(barcelona))?.loanedOut).toEqual(barcelona.loanedOut);

  const next = withSeed(4905, () => startNextSeason(liverpool));
  expect(next.season).toBe(2);
  expect(next.squad.some(p => p.name === araujo)).toBe(false);
  expect(atClub(next, borrower, araujo)).toEqual([]);
  expect(atClub(next, parent, araujo)).toEqual([expect.objectContaining({ worldRosterKey: key })]);
  expect(worldRosterOwner(next, key)).toBe(parent);
  const returning = squadMember(join(next, parent, 'La Liga'), araujo);
  expect(returning).toMatchObject({ worldRosterKey: key, openingContract: parentTerm, contractYears: 4 });
  expect(returning.onLoan).toBeFalsy();
  expect(returning.openingLoan).toBeUndefined();

  const parentStays = withSeed(4905, () => startNextSeason(barcelona));
  expect(parentStays.clubName).toBe(parent);
  expect(parentStays.season).toBe(2);
  const held = squadMember(parentStays, araujo);
  expect(held).toMatchObject({ worldRosterKey: key, openingContract: parentTerm, contractYears: 4 });
  expect(held.onLoan).toBeFalsy();
  expect(held.openingLoan).toBeUndefined();
  expect(parentStays.loanedOut?.some(loan => loan.player.id === held.id)).toBeFalsy();
  expect(worldRosterOwner(parentStays, key)).toBe(parent);
  expect(atClub(parentStays, borrower, araujo)).toEqual([]);
});

it('honours a booked summer move after a midseason job switch without rewriting expiring terms', () => {
  const arrived = join(start('Arsenal'), borrower, 'Premier League');
  const player = squadMember(arrived, 'Virgil van Dijk');
  const key = player.worldRosterKey!;
  expect(expiringDeals(arrived).some(deal => deal.player.id === player.id)).toBe(true);
  const terms = renewalTerms(player);
  const booked = (current: CareerState) => {
    const saved = loadCareer(JSON.stringify({ ...current, jobHunt: {
      ...emptyJobHunt(current.season), summerMove: { club: 'Everton', blurb: 'Join next summer' },
    } }))!;
    expect(saved.jobHunt?.summerMove?.club).toBe('Everton');
    return withSeed(4905, () => startNextSeason(saved));
  };
  const expired = booked(arrived);
  const renewed = booked(renewContract(arrived, player.id)!);
  for (const team of [expired, renewed]) {
    expect(team.clubName).toBe('Everton');
    expect(team.jobHunt?.summerMove).toBeNull();
    expect(team.squad.some(p => p.name === player.name)).toBe(false);
  }
  expect(worldRosterOwner(expired, key)).toBeNull();
  expect(expired.freeAgents?.filter(p => p.worldRosterKey === key)).toHaveLength(1);
  expect(worldRosterOwner(renewed, key)).toBe(borrower);
  expect(renewed.freeAgents?.some(p => p.worldRosterKey === key)).toBe(false);
  const rejoined = join(renewed, borrower, 'Premier League');
  expect(squadMember(rejoined, player.name)).toMatchObject({
    worldRosterKey: key, contractYears: terms.years - 1, wage: terms.wage,
  });
});
