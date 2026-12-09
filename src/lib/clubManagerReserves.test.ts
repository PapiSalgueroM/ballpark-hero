import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  acceptBid, buildMarket, callUpPremierLeagueReserve, doorRefusal, engineRegistrations, fixtureFor, loadCareer, loanOutPlayer, matchFacts,
  OPENING_CONTRACT_EDITION, playNextEntry, PL_OPENING_RESERVES_2026, premierLeagueReserveRows,
  PREMIER_LEAGUE_AVAILABILITY_2026_V1, PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
  PREMIER_LEAGUE_SCORING_2026_V1, recallLoanedPlayer, restoreEngineRegistrations, rivalRosterKey, saveCareer,
  startCareer, startNextSeason, wageBill, wageFor, worldRosterFor,
  type CareerState, type CustomClubSpec, type StartCareerOptions,
} from '@/lib/clubManager';
import { entryDatesOf, joinClubNow } from '@/lib/clubManagerCalendar';
import { emptyJobHunt } from '@/lib/clubManagerJobHunt';
import { serializeParkedCareer } from '@/lib/clubManagerParkedSave';
import { type RivalPlayerAvailability } from '@/lib/clubManagerRivalAvailability';
import { SAVE_KEY } from '@/lib/clubManagerSaveKeys';
import { worldRosterOwner, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { addDays, isoDate } from '@/lib/calDate';
import { withSeed } from '@/lib/managerHotSeat';
import { saveFence } from '@/lib/saveFence';

const edition = 'premier-league-opening-reserves-2026-v1';
const published = '2026-09-03';
const seed = 116137;
const king = 'Tom King';
const graham = 'Braiden Graham';
const austin = 'Brandon Austin';
const everton = 'Everton';
const spurs = 'Tottenham';
const previousRules = {
  inSeasonRatings: true, worldRatingTiming: true, opening2026Loans: true, opening2026Transfers: true,
  openingContractTerms: OPENING_CONTRACT_EDITION,
  premierLeagueScoring: PREMIER_LEAGUE_SCORING_2026_V1,
  premierLeagueAvailability: PREMIER_LEAGUE_AVAILABILITY_2026_V1,
  premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1,
} as const;
const reserveRules = { ...previousRules, premierLeagueReserves: edition } as const;
const registrations = engineRegistrations();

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

const start = (club: string, rules: StartCareerOptions = reserveRules, custom?: CustomClubSpec) => withSeed(seed,
  () => startCareer(club, 'now', custom, undefined, undefined, undefined, rules));

const fromWorld = (career: CareerState, club: string, name: string) => worldRosterFor(career, club).filter(row => row.n === name);
const fromSquad = (career: CareerState, name: string) => career.squad.filter(player => player.name === name);

function reserve(career: CareerState, name: string) {
  const rows = premierLeagueReserveRows(career).filter(row => row.player.name === name);
  expect(rows, `${name} should occur once on ${career.clubName}'s reserve list`).toHaveLength(1);
  return rows[0];
}

function onLeagueDay(career: CareerState, earliest: string, opponent?: string): CareerState {
  const dates = entryDatesOf(career);
  const week = career.calendar.findIndex((entry, index) => entry.type === 'league' && isoDate(dates[index]) >= earliest
    && (!opponent || fixtureFor(career, entry)?.opponent === opponent));
  expect(week).toBeGreaterThanOrEqual(0);
  return { ...career, week };
}

function join(career: CareerState, club: string, league = 'Premier League'): CareerState {
  const joined = withSeed(88844, () => joinClubNow({
    ...career,
    jobHunt: { ...emptyJobHunt(career.season), open: {
      club, league, tier: 2, season: career.season, week: career.week, matchesLeft: 0, roll: 0, status: 'accepted',
    } },
  }));
  expect(joined?.clubName).toBe(club);
  return joined!;
}

function markTottenhamKeepersInjured(career: CareerState, healthyKeeper?: string): CareerState {
  const ledger = career.rivalAvailability!;
  expect(ledger.season).toBe(career.season);
  const date = entryDatesOf(career)[career.week];
  const injuredOn = isoDate(addDays(date, -1));
  const returnDate = isoDate(addDays(date, 14));
  const keepers = worldRosterFor(career, spurs).filter(p => p.p === 'GK' && p.n !== healthyKeeper);
  expect(keepers.length).toBeGreaterThan(0);
  const players = keepers.map((p): RivalPlayerAvailability => {
    const key = rivalRosterKey(career, spurs, p);
    expect(key).toBeTruthy();
    return [key!, injuredOn, 0, { injuredOn, returnDate, days: 14 }];
  });
  return { ...career, rivalAvailability: { ...ledger, players } };
}

it('keeps both verified registration classes dormant in August and available from the September list', () => {
  const opening = start(everton);
  expect(PL_OPENING_RESERVES_2026).toBe(edition);
  expect(opening.premierLeagueReserves).toBe(edition);
  const august = onLeagueDay(opening, '2026-08-22');
  const september = onLeagueDay(opening, published);
  expect(isoDate(entryDatesOf(august)[august.week])).toBe('2026-08-22');
  expect(isoDate(entryDatesOf(september)[september.week])).toBe('2026-09-05');
  for (const [name, kind, position, age] of [[king, 'senior', 'GK', 31], [graham, 'u21', 'ST', 18]] as const) {
    const before = reserve(august, name);
    expect(before).toMatchObject({ player: { name, position }, availableFrom: published, kind, canCallUp: false });
    expect(before.reason).toBeTruthy();
    expect(fromWorld(august, everton, name)).toEqual([]);
    expect(callUpPremierLeagueReserve(august, before.player.id)).toBeNull();

    const after = reserve(september, name);
    expect(after).toMatchObject({ player: { id: before.player.id, name, position, age }, availableFrom: published, kind, canCallUp: true });
    expect(after.player.worldRosterKey).toBeTruthy();
    expect(fromWorld(september, everton, name)).toEqual([
      expect.objectContaining({ p: position, worldRosterKey: after.player.worldRosterKey }),
    ]);
    expect(fromSquad(september, name)).toEqual([]);
  }
});

it('adds one reserve at 29 and blocks another at 30 and any repeated call-up', () => {
  const career = onLeagueDay(start(everton), published);
  const squad = [...career.squad, ...Array.from({ length: 29 - career.squad.length }, (_, index) => ({
    ...career.squad[0], id: `reserve-test-depth-${index}`, name: `Fixture depth ${index}`,
    worldRosterKey: undefined, generated: true,
  }))];
  const at29 = { ...career, squad };
  const row = reserve(at29, graham);
  const other = reserve(at29, king);
  const key = row.player.worldRosterKey;
  const worldPlayer = (state: CareerState) => worldRosterView(state)?.records.find(record => record.key === key)?.player;
  expect(worldPlayer(at29)).toBeDefined();
  expect(worldPlayer(at29)?.wage).toBeUndefined();
  const wage = wageFor(row.player);
  expect(row.player.wage).toBe(wage);
  const before = JSON.stringify(at29);
  const called = callUpPremierLeagueReserve(at29, row.player.id)!;
  expect(JSON.stringify(at29)).toBe(before);
  expect(called.squad).toHaveLength(30);
  expect(fromSquad(called, graham)).toEqual([expect.objectContaining({ id: row.player.id, worldRosterKey: row.player.worldRosterKey })]);
  expect(called.budget).toBe(at29.budget);
  expect(wageBill(called) - wageBill(at29)).toBe(wage);
  expect(worldPlayer(called)?.wage).toBe(wage);
  expect(callUpPremierLeagueReserve(called, other.player.id)).toBeNull();
  expect(callUpPremierLeagueReserve(called, row.player.id)).toBeNull();
  expect(called.squad).toHaveLength(30);
});

it('keeps a 2005-born reserve eligible as under 21 for the whole pinned season', () => {
  const career = onLeagueDay(start('Sunderland'), published);
  const name = 'Timur Tutierov';
  const opened = reserve(career, name);
  expect(opened).toMatchObject({ player: { age: 21, position: 'LW' }, kind: 'u21', canCallUp: true });
  const following = withSeed(4905, () => startNextSeason(career));
  expect(following.season).toBe(2);
  expect(reserve(following, name)).toMatchObject({
    player: { worldRosterKey: opened.player.worldRosterKey, age: 22 }, kind: 'senior',
  });
});

it('preserves a called-up keeper and his world key through both save formats and a return to the club', () => {
  const career = onLeagueDay(start(everton), published);
  const row = reserve(career, king);
  const id = row.player.id;
  const key = row.player.worldRosterKey!;
  const called = callUpPremierLeagueReserve(career, id)!;
  expect(saveCareer(called)).toBe(true);
  const bytes = localStorage.getItem(SAVE_KEY);
  for (const loaded of [loadCareer()!, loadCareer(serializeParkedCareer(called))!]) {
    expect(loaded.premierLeagueReserves).toBe(edition);
    expect(fromSquad(loaded, king)).toEqual([expect.objectContaining({ id, worldRosterKey: key, position: 'GK' })]);
    expect(fromWorld(loaded, everton, king)).toEqual([expect.objectContaining({ worldRosterKey: key })]);
    expect(callUpPremierLeagueReserve(loaded, id)).toBeNull();
  }
  expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);
  const away = join(called, 'Arsenal');
  expect(callUpPremierLeagueReserve(away, id)).toBeNull();
  expect(worldRosterOwner(away, key)).toBe(everton);
  expect(fromSquad(join(away, everton), king)).toEqual([expect.objectContaining({ id, worldRosterKey: key })]);
});

it('uses the new employer and never reseeds the September row after a permanent transfer', () => {
  const career = onLeagueDay(start(everton), published);
  const row = reserve(career, graham);
  const playerId = row.player.id;
  const key = row.player.worldRosterKey!;
  const buyer = 'Brentford';
  const called = callUpPremierLeagueReserve(career, playerId)!;
  const sold = acceptBid({
    ...called, transferWindow: 'summer', incomingBids: [{ playerId, playerName: graham, club: buyer, offer: 2, status: 'open' }],
  }, playerId)!;
  const restored = loadCareer(serializeParkedCareer(sold))!;
  expect(fromSquad(restored, graham)).toEqual([]);
  expect(fromWorld(restored, everton, graham)).toEqual([]);
  expect(worldRosterOwner(restored, key)).toBe(buyer);
  expect(fromWorld(restored, buyer, graham)).toEqual([expect.objectContaining({ worldRosterKey: key })]);
  expect(callUpPremierLeagueReserve(restored, playerId)).toBeNull();
  expect(fromSquad(join(restored, buyer), graham)).toEqual([expect.objectContaining({ worldRosterKey: key })]);
});

it('holds one reserve loan through save and both appointments, recall and natural expiry', () => {
  const career = onLeagueDay(start(everton), published);
  const row = reserve(career, graham);
  const borrower = 'Brentford';
  const id = row.player.id;
  const key = row.player.worldRosterKey!;
  const stale = buildMarket(onLeagueDay(start('Arsenal'), published)).find(player => player.worldRosterKey === key)!;
  expect(stale).toMatchObject({ club: everton, name: graham });
  const called = callUpPremierLeagueReserve(career, id)!;
  const loaned = loanOutPlayer({ ...called, transferWindow: 'summer' }, id, borrower, 0.6, 'straight')!;
  expect(loaned.budget).toBe(Math.round((called.budget + 0.6) * 10) / 10);
  const awayLoan = expect.objectContaining({ club: borrower, fee: 0.6, recallFee: 0.3, player: expect.objectContaining({ id, worldRosterKey: key }) });
  const registered = expect.objectContaining({ worldRosterKey: key });
  expect(saveCareer(loaned)).toBe(true);
  for (const saved of [loadCareer()!, loadCareer(serializeParkedCareer(loaned))!]) {
    expect(saved.loanedOut).toEqual([awayLoan]);
    expect(fromSquad(saved, graham)).toEqual([]);
    expect(fromWorld(saved, everton, graham)).toEqual([]);
    expect(fromWorld(saved, borrower, graham)).toEqual([registered]);
    expect(worldRosterOwner(saved, key)).toBe(everton);
  }

  const observer = join(loadCareer()!, 'Arsenal');
  expect(buildMarket(observer).some(player => player.worldRosterKey === key)).toBe(false);
  expect(doorRefusal(observer, stale, 'talk')).toContain(`on loan at ${borrower}`);
  expect(doorRefusal(observer, stale, 'loan')).toContain(`on loan at ${borrower}`);
  const managingBorrower = join(observer, borrower);
  expect(fromSquad(managingBorrower, graham)).toEqual([expect.objectContaining({ id, worldRosterKey: key, onLoan: true, loanFrom: everton })]);
  expect(acceptBid({ ...managingBorrower, transferWindow: 'summer', incomingBids: [{
    playerId: id, playerName: graham, club: 'Arsenal', offer: 2, status: 'open',
  }] }, id)).toBeNull();
  expect(loanOutPlayer({ ...managingBorrower, transferWindow: 'summer' }, id, 'Arsenal')).toBeNull();
  const back = join(managingBorrower, everton);
  expect(fromSquad(back, graham)).toEqual([]);
  expect(back.loanedOut).toEqual([awayLoan]);
  const recall = recallLoanedPlayer({ ...onLeagueDay(back, '2027-01-02'), transferWindow: 'january' }, id)!;
  expect(recall.budget).toBe(Math.round((back.budget - 0.3) * 10) / 10);
  expect(recall.loanedOut).toEqual([]);
  expect(fromSquad(recall, graham)).toEqual([expect.objectContaining({ id, worldRosterKey: key })]);
  expect(fromWorld(recall, everton, graham)).toEqual([registered]);
  expect(fromWorld(recall, borrower, graham)).toEqual([]);

  const expired = withSeed(4905, () => startNextSeason(managingBorrower));
  expect(expired.season).toBe(2);
  expect(fromSquad(expired, graham)).toEqual([]);
  expect(fromWorld(expired, borrower, graham)).toEqual([]);
  expect(fromWorld(expired, everton, graham)).toEqual([registered]);
  expect(worldRosterOwner(expired, key)).toBe(everton);
  expect(fromSquad(join(expired, everton), graham)).toEqual([expect.objectContaining({ id, worldRosterKey: key })]);
});

it('keeps the reserve world readable when a Premier League manager takes a Championship job', () => {
  const opening = onLeagueDay(start(everton), published);
  const keeper = reserve(opening, king).player;
  const away = join(opening, 'West Ham', 'EFL Championship');
  expect(away.calendar.filter(entry => entry.type === 'league')).toHaveLength(46);
  expect(away.premierLeagueReserves).toBe(edition);
  expect(worldRosterOwner(away, keeper.worldRosterKey!)).toBe(everton);
  const returned = join(away, everton);
  expect(reserve(returned, king).player.worldRosterKey).toBe(keeper.worldRosterKey);
});

it('uses a verified Spurs keeper in both the match forecast and the played league fixture', () => {
  const career = onLeagueDay(start('Arsenal'), published, spurs);
  const active = markTottenhamKeepersInjured(career, austin);
  const emergency = markTottenhamKeepersInjured(career);
  const keeper = fromWorld(active, spurs, austin);
  expect(keeper).toEqual([expect.objectContaining({ p: 'GK', worldRosterKey: expect.any(String) })]);
  const key = keeper[0].worldRosterKey!;
  const preview = matchFacts(active);
  expect(preview).toMatchObject({ competition: 'league', opponent: spurs });
  expect(preview!.oppStrength).toBeGreaterThan(matchFacts(emergency)!.oppStrength);
  const played = withSeed(seed + career.week, () => playNextEntry(active, { skipHalftime: true, untilWeek: career.week + 1 }));
  expect(played.report?.competition).toBe('league');
  const opponent = played.report?.rivalTeams?.find(team => team.club === spurs);
  expect(opponent?.starters.filter(player => player.p === 'GK')).toEqual([expect.objectContaining({ n: austin, key })]);
  expect(opponent?.appearances).toContainEqual(expect.objectContaining({ key, minutes: 90 }));
});

it('opens the same registered keeper to background matches only after the published list', () => {
  const opening = start('Arsenal');
  const august = markTottenhamKeepersInjured(onLeagueDay(opening, '2026-08-22'), austin);
  const september = markTottenhamKeepersInjured(onLeagueDay(opening, published), austin);
  for (const [before, eligible] of [[august, false], [september, true]] as const) {
    expect(fixtureFor(before, before.calendar[before.week])?.opponent).not.toBe(spurs);
    const played = withSeed(seed + before.week, () => playNextEntry(before, { skipHalftime: true, untilWeek: before.week + 1 }));
    const team = played.report?.rivalTeams?.find(row => row.club === spurs);
    expect(team?.starters).toHaveLength(11);
    if (eligible) {
      const key = fromWorld(before, spurs, austin)[0]?.worldRosterKey;
      expect(key).toBeTruthy();
      expect(team?.starters.filter(player => player.p === 'GK')).toEqual([expect.objectContaining({ n: austin, key })]);
      expect(team?.appearances).toContainEqual({ key, minutes: 90 });
    } else {
      expect([...team!.starters, ...team!.bench].some(player => player.n === austin)).toBe(false);
    }
  }
});

it('leaves unmarked, short and custom careers on their existing opening rosters', () => {
  const legacy = onLeagueDay(start(everton, previousRules), published);
  expect(legacy.premierLeagueReserves).toBeUndefined();
  expect(premierLeagueReserveRows(legacy)).toEqual([]);
  expect(fromWorld(legacy, everton, king)).toEqual([]);
  expect(callUpPremierLeagueReserve(legacy, 'p-tom-king')).toBeNull();
  expect(saveCareer(legacy)).toBe(true);
  const bytes = localStorage.getItem(SAVE_KEY);
  expect(loadCareer()?.premierLeagueReserves).toBeUndefined();
  expect(localStorage.getItem(SAVE_KEY)).toBe(bytes);

  const custom: CustomClubSpec = {
    name: 'Fixture Athletic', stadium: 'Fixture Park', budgetTier: 'mid', leagueId: 'premier', replacedClub: 'Fulham',
    crest: { shape: 0, pattern: 0, color1: '#2563eb', color2: '#ffffff', initials: 'FA' },
  };
  expect(start(everton, { ...reserveRules, noWorldComps: true })).toEqual(start(everton, { ...previousRules, noWorldComps: true }));
  expect(start(custom.name, reserveRules, custom)).toEqual(start(custom.name, previousRules, custom));
});
