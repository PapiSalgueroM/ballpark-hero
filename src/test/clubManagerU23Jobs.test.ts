import { expect, it } from 'vitest';
import { CAREER_RULES } from '@/hooks/useClubManager';
import {
  acceptBid, acceptWildernessJob, aiDealPlayer, aiRecruitmentReason, applyForJob, applyTargets, buildMarket,
  buyerPool, buyPlayer, careerRoundPairs, doorRefusal, enterWilderness, eraClubDefFor, exerciseLoanOption,
  incomingBidRegistrationRefusal, jobApplyRefusal, joinClubInSummer, loanEligible, loanExtensionOffer, loanHostClubs,
  loadCareer, loanHostRefusal, loanIn, loanOutPlayer, loanOutRefusal, managerJobAvailable, marketForScreen, payClause,
  recordActualRosterTransfer, recordAiDeals, respondApproach, signingRefusal, startCareer, startNegotiation,
  summerLoanSale, trimCareer, wildernessWeek, worldLeagueDefs, worldRosterFor, type CareerState, type IncomingBid, type MarketPlayer,
} from '@/lib/clubManager';
import { joinClubNow } from '@/lib/clubManagerCalendar';
import { recordWorldRosterTransfer, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { italianA, italianB } from '@/lib/clubManagerItalianPyramid';
import { italianSecondClubs } from '@/lib/clubManagerItalianSlot';
import { juventusReserve } from '@/lib/clubManagerLegaClubs';
import { italianCheckpoint, italianTestSeason } from './italianCalendarFixture';

italianTestSeason();
const open = italianCheckpoint(() => startCareer('Cesena', 'era2010', undefined, undefined, undefined, undefined, CAREER_RULES));

// Project an existing Italian save into a B membership with a promoted
// reserve. Membership controls are independent of which team won promotion.
function promoted(): CareerState {
  const state = open();
  expect(state.italianLega2018).toBe(1);
  const second = [juventusReserve, ...italianSecondClubs.slice(0, 19)];
  return { ...state, season: 10, leagueOverrides: { ...state.leagueOverrides, [italianA]: state.leagueClubs, [italianB]: second } };
}

it('keeps a promoted reserve as an opponent while only the senior board offers work', () => {
  const s = promoted();
  const clubs = worldLeagueDefs(s).find(l => l.id === italianB)!.clubs;
  expect(clubs).toContain(juventusReserve);
  const schedule = Array.from({ length: 38 }, (_, week) => careerRoundPairs(s, week, clubs, italianB))
    .flat().filter(pair => pair.includes(juventusReserve));
  expect(schedule).toHaveLength(38);
  expect(new Set(schedule.map(([h, a]) => h + '|' + a)).size).toBe(38);
  const roster = worldRosterFor(s, juventusReserve);
  expect(roster).toHaveLength(23);
  expect(roster.some(p => p.p === 'GK')).toBe(true);
  const senior = new Set(worldRosterFor(s, 'Juventus').map(p => p.worldRosterKey));
  expect(roster.some(p => senior.has(p.worldRosterKey))).toBe(false);
  expect(managerJobAvailable(s, juventusReserve)).toBe(false);
  expect(managerJobAvailable(s, 'Juventus')).toBe(true);
  const jobs = applyTargets(s).map(t => t.club);
  expect(jobs).toContain('Juventus');
  expect(jobs).toContain(clubs[1]);
  expect(jobs).not.toContain(juventusReserve);
  expect(jobApplyRefusal(s, juventusReserve)).toContain(juventusReserve);
  expect(applyForJob(s, juventusReserve)).toBeNull();
});

it('rejects a stale immediate, summer, approach or dismissal offer before exchanging rosters', () => {
  const s = promoted();
  const club = juventusReserve;
  const accepted = { club, league: italianB, tier: 4, season: s.season, week: 0, matchesLeft: 0, roll: 0, status: 'accepted' as const };
  const jobHunt = { open: accepted, cooldowns: [], sentSeason: s.season, sent: 1, summerMove: null };
  const ready = { ...s, jobHunt };
  expect(joinClubNow(ready)).toBeNull();
  expect(joinClubInSummer(ready)).toBeNull();
  const approached = { ...s, approach: { club, leagueName: italianB, tierLabel: '4', blurb: '', week: 0, expiresWeek: 5 } };
  expect(respondApproach(approached, true)).toBe(approached);
  const out = enterWilderness({ ...s, sacked: true, jobHunt: { ...jobHunt, open: null, summerMove: { club, blurb: '' } } });
  expect(out.wilderness!.offers).toEqual([]);
  const offer = { club, country: 'Italy', league: 'Serie B', tier: 4 as const, brief: '', reason: '', budget: 4, keenness: 60 };
  const stale = { ...out, wilderness: { ...out.wilderness!, offers: [offer], weeksOut: 7 } };
  expect(acceptWildernessJob(stale, club)).toBeNull();
  // Isolate the vacancy floor from the separate end-of-season relegation projection.
  const calls = wildernessWeek({ ...stale, italianSurvival: undefined }, () => 0.99).wilderness!.offers;
  expect(calls.length).toBeGreaterThan(0);
  expect(calls.every(o => o.club !== club && managerJobAvailable(s, o.club))).toBe(true);
});

it('never lists reserve players and refuses stale market cards and AI deals in either direction', () => {
  const s = promoted();
  const market = buildMarket(s);
  expect(market.some(m => m.club === 'Juventus')).toBe(true);
  expect(market.some(m => m.club === juventusReserve)).toBe(false);
  expect(marketForScreen(s).some(m => m.club === juventusReserve)).toBe(false);
  const player = worldRosterFor(s, juventusReserve)[0];
  const mp: MarketPlayer = { club: juventusReserve, name: player.n, position: player.p, age: player.a,
    rating: player.r, price: 1, value: player.v, worldRosterKey: player.worldRosterKey };
  for (const door of ['buy', 'talk', 'clause', 'loan'] as const) expect(doorRefusal(s, mp, door)).toContain(juventusReserve);
  expect(signingRefusal(s, mp, 1)).toContain(juventusReserve);
  expect(loanEligible(s, mp)).toBe(false);
  expect(buyPlayer(s, mp)).toBeNull();
  expect(payClause(s, mp)).toBeNull();
  expect(startNegotiation(s, mp)).toBeNull();
  expect(loanIn(s, mp)).toBeNull();
  expect(aiDealPlayer(s, mp)).toBeNull();
  const parent = market.find(m => m.club === 'Juventus')!;
  const reserve = eraClubDefFor(juventusReserve, s.eraId, s);
  expect(aiRecruitmentReason(s, parent, reserve, 1)).toBeNull();
  expect(recordAiDeals(s, [{ mp, to: 'Juventus', fee: 1 }, { mp: parent, to: juventusReserve, fee: 1 }])).toBe(s);
  expect(recordActualRosterTransfer(s, s.squad[0], s.clubName, juventusReserve, 'permanent')).toBe(s);
  expect(recordActualRosterTransfer(s, s.squad[0], juventusReserve, s.clubName, 'permanent')).toBe(s);
});

it('blocks bids, loans, extensions and options even without a general buyer squad limit', () => {
  const s = { ...promoted(), buyerSquadLimit: undefined };
  const host = eraClubDefFor(juventusReserve, s.eraId, s);
  const player = s.squad.find(p => !loanOutRefusal(s, p.id))!;
  expect(player).toBeDefined();
  expect(buyerPool(s).some(c => c.name === juventusReserve)).toBe(false);
  expect(loanHostClubs(s).some(c => c.name === juventusReserve)).toBe(false);
  expect(loanHostClubs(s).some(c => c.name === 'Juventus')).toBe(true);
  expect(loanHostRefusal(s, host, player, 1)).toContain(juventusReserve);
  expect(loanOutPlayer(s, player.id, juventusReserve)).toBeNull();
  expect(summerLoanSale(s, player, juventusReserve, 1)).toBeNull();
  for (const loan of [true, false]) {
    const bid: IncomingBid = { playerId: player.id, playerName: player.name, club: juventusReserve, offer: 1, status: 'open', loan };
    expect(incomingBidRegistrationRefusal(s, bid, player)).toContain(juventusReserve);
    expect(acceptBid({ ...s, incomingBids: [bid] }, player.id)).toBeNull();
  }
  const loan = { ...player, onLoan: true, loanFrom: juventusReserve, loanOptionFee: 1, loanBreakFee: 1 };
  const offered = { ...s, squad: s.squad.map(p => p.id === loan.id ? loan : p) };
  expect(exerciseLoanOption(offered, loan.id)).toBeNull();
  expect(loanExtensionOffer(offered, loan)).toBeNull();
});

it('rejects stale jobs and registrations on load and keeps a valid loan playable', () => {
  const s = open();
  const club = juventusReserve;
  const load = (state: CareerState) => loadCareer(JSON.stringify(trimCareer(state)));
  const player = s.squad.find(p => !loanOutRefusal(s, p.id))!;
  const loaned = loanOutPlayer(s, player.id, undefined, undefined, 'straight')!;
  const loan = loaned.loanedOut!.find(l => l.player.id === player.id)!;
  expect(load(loaned)?.loanedOut).toContainEqual(loan);
  const stale = { ...loaned, loanedOut: loaned.loanedOut!.map(l => l === loan ? { ...loan, club } : l) };
  expect(load(stale)).toBeNull();
  const owned = recordWorldRosterTransfer(s, { player, from: s.clubName, to: club, kind: 'permanent' });
  expect(worldRosterView(owned)?.records.some(r => r.owner === club)).toBe(true);
  expect(load(owned)).toBeNull();
  const saved = trimCareer(s);
  for (const edit of [
    { jobHunt: { open: { club } } }, { jobHunt: { summerMove: { club } } }, { approach: { club } },
    { wilderness: { offers: [{ club }] } }, { pendingSummary: { offers: [{ club }] } },
    { loanExtensions: [{ club }] }, { loanExtensions: [{ parent: club }] },
    { squad: s.squad.map(p => p.id === player.id ? { ...p, onLoan: true, loanFrom: club } : p) },
  ]) expect(loadCareer(JSON.stringify({ ...saved, ...edit }))).toBeNull();
  expect(load(s)?.clubName).toBe(s.clubName);
});

it('leaves earlier careers and a custom club using the same name alone', () => {
  const old: CareerState = { ...promoted(), italianLega2018: undefined };
  expect(managerJobAvailable(old, juventusReserve)).toBe(true);
  expect(loanEligible(old, { name: 'Academy Player', position: 'GK', age: 19, rating: 62, club: juventusReserve, price: 1 })).toBe(true);
  expect(summerLoanSale(old, { ...old.squad[0], sellOnOwed: undefined }, juventusReserve, 2)).toEqual({ net: 2 });
  const custom: CareerState = { ...old, clubName: juventusReserve, customClub: {
    name: juventusReserve, leagueId: 'seriea2010', stadium: 'Park', replacedClub: 'Bari', budgetTier: 'mid', identity: 'balanced',
    crest: { shape: 0, pattern: 0, color1: '#123456', color2: '#aaaaaa', initials: 'JU' },
  } };
  expect(managerJobAvailable(custom, juventusReserve)).toBe(true);
});
