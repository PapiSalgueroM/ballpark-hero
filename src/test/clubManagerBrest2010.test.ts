import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { FRANCE_2010, arles10, brest10, promotedLoans10, promotedRoles10 } from '@/data/clubManagerFrance2010';
import { TOULOUSE_2010 } from '@/data/clubManagerToulouse2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, loanIn, pickTacticsXI,
  registerLeagueOverrides, releasePlayer, signingPositions, startCareer, startNegotiation, trimCareer,
  worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Ligue 1 summer 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });
const teams = [['Brest', brest10, 25, 6], ['Arles-Avignon', arles10, 27, 12]] as const;
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
function open(name: string, old = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalTransferCover: 1,
    ...(old ? { historicalRoster: TOULOUSE_2010 } : { historicalRoster: FRANCE_2010 }),
  });
  const held = reload(s)!;
  expect(held.historicalRoster).toBe(old ? TOULOUSE_2010 : FRANCE_2010);
  expect(held.squad).toEqual(s.squad);
  expect(held.budget).toBe(s.budget);
  return held;
}

it('keeps earlier 2010 prices, identities and saves separate from the promoted squads', () => {
  const old = eraRosters('era2010', TOULOUSE_2010);
  const before = JSON.stringify(old);
  const current = eraRosters('era2010', FRANCE_2010);
  expect(Object.keys(current)).toEqual(Object.keys(old));
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(current[c])).sort())
    .toEqual(['Arles-Avignon', 'Brest']);
  for (const [club, , size] of teams) {
    expect(old[club]).toHaveLength(12);
    expect(current[club]).toHaveLength(size);
    for (const p of old[club]) expect(current[club].find(q => q.n === p.n)).toMatchObject(p);
    const prior = open(club, true);
    expect(prior.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(12);
    expect(prior.squad.filter(p => p.openingLoan)).toHaveLength(0);
  }
  expect(JSON.stringify(old)).toBe(before);
});

for (const [club, rows, size, estimates] of teams) {
  it(club + ' can select all 17 lineups using only recorded players and supported roles', () => {
    const { squad } = open(club);
    expect(squad).toHaveLength(size);
    expect(squad.filter(p => p.isYouth || p.generated)).toHaveLength(0);
    expect(new Set(squad.map(p => p.id)).size).toBe(size);
    for (const [, , name, position, nation, age, , other] of rows) {
      const p = squad.find(q => q.name === name)!;
      expect(p).toMatchObject({ position, nation, age });
      expect(heldPositions(p)).toEqual([position, ...(other ?? [])]);
    }
    expect(FORMATIONS).toHaveLength(17);
    for (const formation of FORMATIONS) for (const fresh of [true, false]) {
      const ids = pickTacticsXI(squad, formation, fresh);
      expect(ids).toHaveLength(11);
      expect(new Set(ids).size).toBe(11);
      expect(ids.every((id, i) => heldPositions(squad.find(p => p.id === id)!)
        .some(pos => formation.slots[i].allowed.includes(pos)))).toBe(true);
    }
  });

  it(club + ' shows estimates and distinguishes undated returns from confirmed ones', () => {
    const edition = clubEditions(club).find(e => e.id === 'era2010')!;
    const snapshot = openingSnapshot(edition, FRANCE_2010)!;
    expect(snapshot.players).toHaveLength(size);
    expect(snapshot.players.filter(p => p.details?.estimated)).toHaveLength(estimates);
    const s = open(club);
    for (const p of s.squad) {
      const details = snapshot.players.find(q => q.name === p.name)!.details!;
      expect(details.value).toBe(p.value);
      expect(details.parent).toBe(p.loanFrom);
      if (!p.onLoan) continue;
      if (['Jean-Alain Fanchone', 'Johnathan', 'Loïc Abenzoar'].includes(p.name)) {
        expect(details.note).toMatch(/exact return date is unknown/);
        expect(details.note).not.toMatch(/30 June/);
      } else expect(details.note).toMatch(/30 June/);
      if (p.name === 'Johan Martial') expect(details.note).toMatch(/separate deal/);
    }
  });

  it(club + ' rejects competing sales and edited terms on each loan', () => {
    const s = open(club);
    const loans = promotedLoans10.filter(l => l.club === club);
    expect(loans).toHaveLength(club === 'Brest' ? 2 : 7);
    for (const { name, parent } of loans) {
      const player = s.squad.find(q => q.name === name)!;
      expect(player).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2011-06-30' } });
      expect(releasePlayer(s, player.id)).toBeNull();
      for (const change of [{ loanFrom: 'Arsenal' }, { loanOptionFee: 0.8 }, { loanBreakFee: 0.4 },
        { openingLoan: { endDate: '2011-01-31' } }, { openingLoan: { ...player.openingLoan!, reportedPurchaseOptionEuro: 0.8 } }]) {
        expect(reload({ ...s, squad: s.squad.map(p => p === player ? { ...p, ...change } : p) })).toBeNull();
      }
    }
  });
}

it('prevents winter moves from creating duplicates or placing players at the wrong club', () => {
  const state = open('Arsenal');
  const brest = worldRosterFor(state, 'Brest').map(p => p.n);
  const arles = worldRosterFor(state, 'Arles-Avignon').map(p => p.n);
  expect(brest).toContain('Grégory Lorenzi');
  expect(brest).toContain('Filippos Darlas');
  expect(brest).not.toContain('Jonathan Ayité');
  expect(arles).not.toContain('Grégory Lorenzi');
  expect(arles).not.toContain('Romain Rocchi');
  expect(arles).not.toContain('Bobo Balde');
  expect(arles).toContain('Angelos Basinas');
  for (const l of promotedLoans10) {
    const squad = l.club === 'Brest' ? brest : arles;
    expect(squad.filter(n => n === l.name)).toHaveLength(1);
    expect(worldRosterFor(state, l.parent).some(p => p.n === l.name)).toBe(false);
  }
});

it('blocks old offers on loaned players, protects prices and follows a real signing into a new league', () => {
  const s = open('Arsenal');
  const prior = open('Arsenal', true);
  const market = buildMarket(s);
  for (const l of promotedLoans10) expect(market.filter(p => p.name === l.name)).toHaveLength(0);
  for (const name of ['Kamel Ghilas', 'Jean-Alain Fanchone']) {
    const card = buildMarket(prior).find(p => p.name === name)!;
    expect(card.club).toBe('Arles-Avignon');
    const original = JSON.stringify(s);
    expect(buyPlayer(s, card)).toBeNull();
    expect(loanIn(s, card)).toBeNull();
    expect(startNegotiation(s, card)).toBeNull();
    expect(JSON.stringify(s)).toBe(original);
  }
  for (const name of ['Mario Lička', 'Thomas Ayasse']) {
    const card = market.find(p => p.name === name)!;
    const positions = signingPositions(s, card);
    expect(buyPlayer(prior, card)).toBeNull();
    expect(buyPlayer(s, { ...card, price: .01 })).toBeNull();
    const signed = reload(buyPlayer(s, card)!)!;
    const player = signed.squad.find(p => p.name === name)!;
    expect(heldPositions(player)).toEqual(positions);
    expect(promotedRoles10('Arsenal', 0, player)).toEqual(positions.slice(1));
    expect(promotedRoles10('Arsenal', 0, { ...player, isYouth: true })).toBeUndefined();
    expect(buildMarket(signed).some(p => p.name === name)).toBe(false);
    expect(worldRosterFor(signed, card.club).some(p => p.n === name)).toBe(false);
  }
});
