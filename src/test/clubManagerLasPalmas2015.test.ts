import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { DARMSTADT_2015 } from '@/data/clubManagerDarmstadt2015';
import { LAS_PALMAS_2015, lasPalmasLoans15, lasPalmasRows15 } from '@/data/clubManagerLasPalmas2015';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { ENGLAND_2015 } from '@/data/clubManagerEngland2015';
import { agreeLoanPlan, loanPlanHosts, loanPlanLoans, loanPlanPreview, loanPlanUnavailableReason, recallPlannedLoanee } from '@/lib/clubManagerLoanPlan';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import {
  FORMATIONS, buyerPool, buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, isPartialClub, loanIn, loadCareer,
  pickTacticsXI, registerLeagueOverrides, releasePlayer, signingPositions, startCareer,
  startNegotiation, trimCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Las Palmas September'); });
afterEach(() => { Math.random = random; registerLeagueOverrides(null); });

const team = 'Las Palmas';
const moved = [
  ['Javier Garrido', 'Norwich City', ['CB', 'LB']],
  ['Nabil El Zhar', 'Levante', ['LW', 'RW']],
] as const;
function reload(state: CareerState) {
  return loadCareer(JSON.stringify(trimCareer(state)));
}
function start(club = team, previous = false) {
  const s = startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true,
    ...(previous ? { historicalRoster: DARMSTADT_2015, historicalTransferCover: 1 } : { latestRosters: true }),
  });
  expect(s.historicalRoster).toBe(previous ? DARMSTADT_2015 : LAS_PALMAS_2015);
  const saved = reload(s)!;
  expect(saved.squad).toEqual(s.squad);
  expect(saved.budget).toBe(s.budget);
  expect(saved.xiIds).toEqual(s.xiIds);
  return saved;
}

it('keeps all nine earlier registrations and leaves other clubs and older careers intact', () => {
  const old = eraRosters('era2015', DARMSTADT_2015);
  const bytes = JSON.stringify(old);
  const legacy = start(team, true);
  const records = legacy.squad.filter(p => !p.isYouth && !p.generated);
  expect(records).toHaveLength(9);
  const next = eraRosters('era2015', LAS_PALMAS_2015);
  const state = start();
  expect(Object.keys(next).filter(c => JSON.stringify(next[c]) !== JSON.stringify(old[c])).sort())
    .toEqual(['Las Palmas', 'Levante', 'Norwich City']);
  expect(state.squad).toHaveLength(25);
  for (const original of records) {
    expect(state.squad.filter(p => p.name === original.name && p.age === original.age && p.position === original.position)).toHaveLength(1);
  }
  expect(state.squad.some(p => ['Mauricio Lemos', 'Ángel Montoro'].includes(p.name))).toBe(false);
  expect(JSON.stringify(old)).toBe(bytes);
  expect(reload(legacy)!.squad).toEqual(legacy.squad);
  expect(reload({ ...legacy, historicalRoster: LAS_PALMAS_2015 })).toBeNull();
  expect(reload({ ...state, historicalRoster: DARMSTADT_2015 })).toBeNull();
});

it('picks a genuine eleven for all 17 formations and uses the registered shirt, age and positions', () => {
  const s = start();
  expect(new Set(s.squad.map(p => p.shirtNumber)).size).toBe(25);
  for (const [, shirt, name, position, nation, age, , , other] of lasPalmasRows15) {
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ shirtNumber: shirt, name, position, age, nation });
    expect(player.generated || player.isYouth).toBeFalsy();
    expect(heldPositions(player).sort()).toEqual([position, ...other].sort());
  }
  expect(FORMATIONS).toHaveLength(17);
  for (const formation of FORMATIONS) {
    const xi = pickTacticsXI(s.squad, formation);
    expect(new Set(xi).size).toBe(11);
    expect(xi.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!)
      .some(role => formation.slots[i].allowed.includes(role))), formation.name).toBe(true);
  }
});

it.each(moved)('transfers %s exactly once from %s and refuses the former owner’s offer', (name, previous, roles) => {
  const earlier = start(previous, true);
  expect(earlier.squad.filter(p => p.name === name)).toHaveLength(1);
  const formerClub = start(previous);
  expect(formerClub.squad.filter(p => p.name === name)).toHaveLength(0);
  const old = start('Manchester City', true);
  const oldCard = buildMarket(old).find(p => p.name === name)!;
  expect(oldCard.club).toBe(previous);
  const buyer = start('Manchester City');
  const cards = buildMarket(buyer).filter(p => p.name === name);
  expect(cards.map(p => p.club)).toEqual([team]);
  expect(buyPlayer(buyer, oldCard)).toBeNull();
  expect(loanIn(buyer, oldCard)).toBeNull();
  expect(startNegotiation(buyer, oldCard)).toBeNull();
  expect(buyPlayer(old, cards[0])).toBeNull();
  expect([...signingPositions(buyer, cards[0])].sort()).toEqual(roles);
  const bought = reload(buyPlayer(buyer, cards[0])!)!;
  const player = bought.squad.find(p => p.name === name)!;
  expect(heldPositions(player).sort()).toEqual(roles);
  expect(worldRosterOwner(bought, player.worldRosterKey!)).toBe(buyer.clubName);
  expect(buyPlayer(bought, cards[0])).toBeNull();
  for (const club of [previous, team]) expect(worldRosterFor(bought, club).some(p => p.n === name)).toBe(false);
  expect(reload(earlier)!.squad).toEqual(earlier.squad);
});

it('shows the two parent clubs, blocks duplicate deals and rejects damaged loans', () => {
  const s = start();
  const other = start('Barcelona');
  const market = buildMarket(other);
  const card = clubEditions(team).find(e => e.id === 'era2015')!;
  const line = openingSnapshot(card, LAS_PALMAS_2015)!.players;
  expect(line).toHaveLength(25);
  expect(lasPalmasLoans15.map(p => p.name)).toEqual(['Willian José', 'Mubarak Wakaso']);
  for (const { name, parent } of lasPalmasLoans15) {
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ loanFrom: parent, onLoan: true, openingLoan: { endDate: '2016-06-30' } });
    expect(line.find(p => p.name === name)!.details).toMatchObject({ parent, note: 'Loan ends on 30 June 2016.' });
    expect(worldRosterOwner(s, player.worldRosterKey!)).toBe(parent);
    expect(worldRosterFor(other, parent).some(p => p.n === name)).toBe(false);
    expect(worldRosterFor(other, team).filter(p => p.n === name)).toHaveLength(1);
    expect(market.filter(p => p.name === name)).toHaveLength(0);
    expect(releasePlayer(s, player.id)).toBeNull();
    expect(reload({ ...s, squad: s.squad.filter(p => p.id !== player.id) })).toBeNull();
    for (const change of [{ loanFrom: 'Levante' }, { openingLoan: { endDate: '2017-06-30' } }, { loanOptionFee: 1 },
      { loanBreakFee: 1 }, { openingLoan: { ...player.openingLoan!, reportedPurchaseOptionEuro: 1 } }]) {
      expect(reload({ ...s, squad: s.squad.map(p => p.id === player.id ? { ...p, ...change } : p) })).toBeNull();
    }
  }
});

it('uses the saved host squad for loan estimates and the opening card', () => {
  for (const [name, edition, partial] of [
    ['Las Palmas', DARMSTADT_2015, true], ['Las Palmas', LAS_PALMAS_2015, false],
    ['Darmstadt', ENGLAND_2015, true], ['Darmstadt', DARMSTADT_2015, false],
    ['Darmstadt', LAS_PALMAS_2015, false], ['Frosinone', LAS_PALMAS_2015, true],
  ] as const) {
    const card = clubEditions(name).find(e => e.id === 'era2015')!;
    expect(openingSnapshot(card, edition)?.partial).toBe(partial);
    expect(isPartialClub(name, 'era2015', edition)).toBe(partial);
  }
  const old = start('Barcelona', true);
  expect(loanPlanHosts(old)).toContain(team);
  expect(old.squad.every(p => !loanPlanPreview(old, p.id, team, 'standard'))).toBe(true);
  expect(old.squad.some(p => loanPlanUnavailableReason(old, p.id, team).includes('coverage'))).toBe(true);
});

it.each(['standard', 'straight'] as const)('places a %s loan outside the automatic bid pool and rechecks host funds before signing', source => {
  const c = start('Barcelona');
  const hosts = loanPlanHosts(c);
  expect(hosts).toContain(team);
  expect(hosts).not.toContain(c.clubName);
  expect(hosts).not.toContain('Brentford');
  expect(buyerPool(c).some(club => club.name === team)).toBe(false);
  const preview = c.squad.map(p => loanPlanPreview(c, p.id, team, source)).find(Boolean)!;
  expect(preview).toBeTruthy();
  expect(preview.quote.opportunity.partial).toBe(false);
  const star = c.squad.find(p => p.name === 'Lionel Messi')!;
  expect(star.rating).toBeGreaterThan(84);
  expect(loanPlanPreview(c, star.id, team, source)).toBeNull();
  expect(loanPlanUnavailableReason(c, star.id, team, source)).toContain('84 or lower');
  const id = preview.playerId;
  expect(loanPlanPreview(c, id, team, 'bid')).toBeNull();
  expect(loanPlanPreview(c, id, c.clubName, source)).toBeNull();
  const raise = { ...c, squad: c.squad.map(p => p.id === id ? { ...p, wage: 500 } : p) };
  expect(loanPlanUnavailableReason(raise, id, team, source)).toContain('wage room');
  expect(loanPlanPreview(raise, id, team, source)).toBeNull();
  expect(agreeLoanPlan(raise, preview)).toBeNull();
  const spent = { ...c, transferLog: [...c.transferLog, {
    from: 'Levante', to: team, name: 'Another player', season: c.season, week: c.week, fee: 500,
  }] };
  const before = JSON.stringify(spent);
  expect(loanPlanPreview(spent, id, team, source)).toBeNull();
  expect(loanPlanUnavailableReason(spent, id, team, source)).toContain("can't cover");
  expect(agreeLoanPlan(spent, preview)).toBeNull();
  expect(JSON.stringify(spent)).toBe(before);
  const placed = reload(agreeLoanPlan(c, preview)!)!;
  const loan = loanPlanLoans(placed).find(l => l.player.id === id)!;
  expect(loan.club).toBe(team);
  expect(loan.development?.hostClub).toBe(team);
  expect(placed.budget).toBeCloseTo(c.budget + preview.quote.offer.fee);
  expect(agreeLoanPlan(placed, preview)).toBeNull();
  const returned = reload(recallPlannedLoanee(placed, id, loan.development!.id)!)!;
  const player = returned.squad.find(p => p.name === loan.player.name)!;
  expect(returned.budget).toBeCloseTo(placed.budget - loan.recallFee!);
  expect(loanPlanPreview(returned, player.id, team, source)).toBeNull();
});
