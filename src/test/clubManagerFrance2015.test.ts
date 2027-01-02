import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { DEFENCES_2015, loans15 } from '@/data/clubManagerBackLines2015';
import { FRANCE_2015, france15, frenchLoans15, frenchRoles15 } from '@/data/clubManagerFrance2015';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, heldPositions, isPartialClub, loadCareer, loanIn,
  pickTacticsXI, registerLeagueOverrides, releasePlayer, signingPositions, startCareer, startNegotiation, trimCareer,
  worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('France in September 2015'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });
const clubs = [['GFC Ajaccio', 6, 21, 2], ['Angers', 7, 23, 0], ['Nantes', 7, 23, 3]] as const;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
function open(club: string, old = false) {
  const s = startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true,
    historicalRoster: old ? DEFENCES_2015 : FRANCE_2015, historicalTransferCover: 1,
  });
  const held = reload(s)!;
  expect(held.historicalRoster).toBe(old ? DEFENCES_2015 : FRANCE_2015);
  expect(held.historicalTransferCover).toBe(1);
  expect(held.budget).toBe(s.budget);
  expect(held.squad).toEqual(s.squad);
  return held;
}

it('preserves the earlier rosters and prices, including after reading a new career', () => {
  const old = eraRosters('era2015', DEFENCES_2015);
  const before = JSON.stringify(old);
  const next = eraRosters('era2015', FRANCE_2015);
  expect(Object.keys(next)).toEqual(Object.keys(old));
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(next[c])).sort())
    .toEqual(['Angers', 'GFC Ajaccio', 'Nantes']);
  for (const [club, previous, count] of clubs) {
    const held = open(club, true);
    expect(held.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(previous);
    expect(held.squad.some(p => p.openingLoan)).toBe(false);
    expect(next[club]).toHaveLength(count);
    for (const { n, p, a } of old[club]) expect(next[club]).toContainEqual(expect.objectContaining({ n, p, a }));
    expect(isPartialClub(club, 'era2015', DEFENCES_2015)).toBe(true);
    expect(isPartialClub(club, 'era2015', FRANCE_2015)).toBe(false);
  }
  for (const [name, earlier, updated] of [['Issiaga Sylla', 2.3, 1.2], ['Clément Maury', .8, .5]] as const) {
    expect(old['GFC Ajaccio'].find(p => p.n === name)?.v).toBe(earlier);
    expect(next['GFC Ajaccio'].find(p => p.n === name)?.v).toBe(updated);
  }
  expect(JSON.stringify(old)).toBe(before);
});

for (const [club, , count, loans] of clubs) {
  it(club + ' fields all 17 lineups with recorded players and no unsupported roles', () => {
    const { squad } = open(club);
    expect(squad).toHaveLength(count);
    expect(squad.some(p => p.generated || p.isYouth)).toBe(false);
    expect(squad.filter(p => p.onLoan)).toHaveLength(loans);
    for (const [, , name, position, nation, age, , , roles] of france15[club]) {
      const p = squad.find(q => q.name === name)!;
      expect(p).toMatchObject({ position, nation, age });
      expect(heldPositions(p)).toEqual([position, ...roles]);
    }
    expect(FORMATIONS).toHaveLength(17);
    for (const f of FORMATIONS) for (const fresh of [true, false]) {
      const ids = pickTacticsXI(squad, f, fresh);
      expect(ids).toHaveLength(11);
      expect(new Set(ids).size).toBe(11);
      expect(ids.every((id, i) => heldPositions(squad.find(p => p.id === id)!)
        .some(pos => f.slots[i].allowed.includes(pos)))).toBe(true);
    }
  });

  it(club + ' separates estimates, loan terms and historical prices in the opening preview', () => {
    const entry = clubEditions(club).find(e => e.id === 'era2015')!;
    const preview = openingSnapshot(entry, FRANCE_2015)!;
    expect(openingSnapshot(entry, DEFENCES_2015)?.partial).toBe(true);
    expect(preview.partial).toBe(false);
    const { squad } = open(club);
    for (const p of squad) {
      const details = preview.players.find(r => r.name === p.name)!.details!;
      expect(details.value).toBe(p.value);
      expect(details.parent).toBe(p.loanFrom);
      const dated = ['Issiar Dia', 'Slimane Sissoko', 'Jean-Pierre Nsame', 'Anthony Walongwa'].includes(p.name);
      expect(details.estimated).toBe(dated || p.name === 'Jules Iloki');
      if (dated) expect(details.note).toMatch(/201[134]/);
      if (p.name === 'Jules Iloki') expect(details.note).toMatch(/similar players/);
      if (p.name === 'Alexandre Coeff') expect(details.note).toMatch(/unknown/);
      else if (p.onLoan) expect(details.note).toMatch(/30 June 2016/);
    }
  });
}

it('keeps eight loan players registered once and rejects changed destinations and fees', () => {
  const buyer = open('Arsenal');
  const market = buildMarket(buyer);
  const all = [...loans15, ...frenchLoans15];
  expect(all).toHaveLength(8);
  for (const l of all) {
    expect(market.some(p => p.name === l.name)).toBe(false);
    expect(worldRosterFor(buyer, l.club).filter(p => p.n === l.name)).toHaveLength(1);
    expect(worldRosterFor(buyer, l.parent).some(p => p.n === l.name)).toBe(false);
  }
  for (const l of frenchLoans15) {
    const s = open(l.club);
    const p = s.squad.find(q => q.name === l.name)!;
    expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(l.parent);
    expect(releasePlayer(s, p.id)).toBeNull();
    for (const change of [{ loanFrom: 'Arsenal' }, { loanBreakFee: .2 }, { loanOptionFee: 1 },
      { openingLoan: { endDate: '2016-01-31' } }, { openingLoan: { ...p.openingLoan!, reportedPurchaseOptionEuro: 1 } }]) {
      expect(reload({ ...s, squad: s.squad.map(q => q === p ? { ...q, ...change } : q) })).toBeNull();
    }
  }
});

it('protects the budget against listings from the wrong edition and retains a signing’s roles', () => {
  const buyer = open('Arsenal');
  const older = open('Arsenal', true);
  const market = buildMarket(buyer);
  const original = JSON.stringify(buyer);
  for (const name of ['Issiaga Sylla', 'Ermir Lenjani']) {
    const card = buildMarket(older).find(p => p.name === name)!;
    expect(card).toBeDefined();
    expect(buyPlayer(buyer, card)).toBeNull();
    expect(loanIn(buyer, card)).toBeNull();
    expect(startNegotiation(buyer, card)).toBeNull();
  }
  expect(JSON.stringify(buyer)).toBe(original);
  for (const name of ['David Ducourtioux', 'Pierrick Capelle', 'Jules Iloki']) {
    const card = market.find(p => p.name === name)!;
    expect(buyPlayer(older, card)).toBeNull();
    expect(buyPlayer(buyer, { ...card, price: .01 })).toBeNull();
    const signed = reload(buyPlayer(buyer, card)!)!;
    const p = signed.squad.find(q => q.name === name)!;
    expect(heldPositions(p)).toEqual(signingPositions(buyer, card));
    expect(frenchRoles15('Arsenal', 0, p)).toEqual(heldPositions(p).slice(1));
    expect(frenchRoles15('Arsenal', 0, { ...p, isYouth: true })).toBeUndefined();
    expect(worldRosterFor(signed, card.club).some(q => q.n === name)).toBe(false);
    expect(buyPlayer(signed, card)).toBeNull();
  }
});
