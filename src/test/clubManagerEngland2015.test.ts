import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ENGLAND_2015, englishRows15, gnabry15, sarandi15 } from '@/data/clubManagerEngland2015';
import { FRANCE_2015 } from '@/data/clubManagerFrance2015';
import { eraRosters } from '@/lib/clubManagerEras';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, heldPositions, januarySpotNotice, loadCareer,
  loanIn, pickTacticsXI, registerLeagueOverrides, releasePlayer, signingPositions, squadDepartureRefusal,
  squadPlacesUsed, startCareer, startNegotiation, trimCareer, upcomingLoanReturns, worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('England in September 2015'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function reload(s: CareerState) {
  return loadCareer(JSON.stringify(trimCareer(s)));
}
function open(club: string, old = false) {
  const start = startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true,
    historicalRoster: old ? FRANCE_2015 : ENGLAND_2015, historicalTransferCover: 1,
  });
  const saved = reload(start)!;
  expect(saved.historicalRoster).toBe(old ? FRANCE_2015 : ENGLAND_2015);
  expect(saved.squad).toEqual(start.squad);
  expect(saved.budget).toBe(start.budget);
  return saved;
}

it('keeps old careers intact and changes only the seven affected clubs', () => {
  const prior = eraRosters('era2015', FRANCE_2015);
  const snapshot = JSON.stringify(prior);
  const old = open('Arsenal', true);
  // The old manager start selects 26 from 30 recorded players.
  expect(prior.Arsenal).toHaveLength(30);
  expect(old.squad).toHaveLength(26);
  expect(old.squad.some(p => p.name === 'Ramiro Carrera')).toBe(true);
  const next = eraRosters('era2015', ENGLAND_2015);
  expect(Object.keys(next)).toEqual(Object.keys(prior));
  expect(Object.keys(prior).filter(c => JSON.stringify(prior[c]) !== JSON.stringify(next[c])).sort())
    .toEqual(['Arsenal', 'Aston Villa', 'Liverpool', 'Manchester United', 'Norwich City', 'Villarreal', 'West Brom']);
  const clubsOf = (name: string) => Object.keys(next).filter(c => next[c].some(p => p.n === name));
  for (const name of sarandi15) {
    expect(prior.Arsenal.some(p => p.n === name)).toBe(true);
    expect(clubsOf(name)).toEqual([]);
  }
  for (const [club, names] of Object.entries({
    Arsenal: ['Gabriel Paulista', 'Joel Campbell', 'Alexis Sánchez', 'David Ospina'],
    'West Brom': ['Rickie Lambert', 'Jonny Evans', 'James McClean', 'Serge Gnabry', 'Salomón Rondón'],
    'Norwich City': ['Youssouf Mulumbu', 'Graham Dorrans'], 'Aston Villa': ['Joleon Lescott'],
  })) for (const name of names) expect(clubsOf(name)).toEqual([club]);
  for (const name of ['Brown Ideye', 'Georgios Samaras', 'Sebastián Blanco']) expect(clubsOf(name)).toEqual([]);
  expect(next.Arsenal.find(p => p.n === 'Jack Wilshere')?.a).toBe(23);
  expect(open('Arsenal').squad.some(p => p.name === gnabry15.name)).toBe(false);
  expect(reload(old)!.squad).toEqual(old.squad);
  expect(JSON.stringify(prior)).toBe(snapshot);
  expect(old.squad.find(p => p.name === gnabry15.name)).toMatchObject({ position: 'CF' });
  expect(old.februaryReturns15).toBeUndefined();
  expect(reload({ ...old, februaryReturns15: 0 })).toBeNull();
});

for (const club of ['Arsenal', 'West Brom']) {
  it(club + ' fields all 17 formations from recorded players with their verified roles', () => {
    const s = open(club);
    const squad = s.squad.filter(p => !p.isYouth && !p.generated);
    expect(squad).toHaveLength(club === 'Arsenal' ? 23 : 21);
    for (const [, , name, position, nation, age, , , extra] of englishRows15[club]) {
      const player = squad.find(p => p.name === name)!;
      expect(player).toMatchObject({ position, age, nation });
      expect(heldPositions(player)).toEqual([position, ...extra]);
    }
    for (const f of FORMATIONS) for (const fresh of [true, false]) {
      const ids = pickTacticsXI(squad, f, fresh);
      expect(new Set(ids).size).toBe(11);
      expect(ids.every((id, i) => heldPositions(squad.find(p => p.id === id)!)
        .some(pos => f.slots[i].allowed.includes(pos)))).toBe(true);
    }
  });

  it(club + ' protects the loan on both sides and refuses changed return data', () => {
    const s = open(club);
    const parent = club === 'Arsenal';
    const p = parent ? s.loanedOut!.find(l => l.player.name === gnabry15.name)!.player
      : s.squad.find(p => p.name === gnabry15.name)!;
    expect(p.openingLoan?.endDate).toBe('2016-02-01');
    expect(worldRosterOwner(s, p.worldRosterKey!)).toBe('Arsenal');
    expect(upcomingLoanReturns(s)).toEqual([gnabry15]);
    expect(squadPlacesUsed(s)).toBe(s.squad.length + Number(parent));
    if (parent) {
      expect(januarySpotNotice(s)).toContain('1 Feb');
      expect(reload({ ...s, loanedOut: [] })).toBeNull();
    } else {
      expect(releasePlayer(s, p.id)).toBeNull();
      const thin = { ...s, squad: s.squad.slice(0, 15) };
      expect(squadDepartureRefusal(thin, thin.squad[0])).toContain('after the loans end');
      expect(reload({ ...s, squad: s.squad.filter(q => q !== p) })).toBeNull();
    }
    for (const change of [{ loanBreakFee: .2 }, { loanOptionFee: 1 }, { openingLoan: { endDate: '2016-01-31' } },
      { openingLoan: { ...p.openingLoan!, reportedPurchaseOptionEuro: 1 } }]) {
      const player = { ...p, ...change };
      expect(reload(parent ? { ...s, loanedOut: s.loanedOut!.map(l => l.player === p ? { ...l, player } : l) }
        : { ...s, squad: s.squad.map(q => q === p ? player : q) })).toBeNull();
    }
    for (const change of [{ februaryReturns15: undefined }, { februaryReturns15: 1 }, { januaryReturns20: 0 },
      { loanHandover15: '2016-02-01' }]) expect(reload({ ...s, ...change })).toBeNull();
  });
}

it('shows the dated loan in the preview and protects registrations in the market', () => {
  const entry = clubEditions('West Brom').find(e => e.id === 'era2015')!;
  const card = openingSnapshot(entry, ENGLAND_2015)!.players.find(p => p.name === gnabry15.name)!;
  expect(card.details).toMatchObject({ parent: 'Arsenal', note: 'Back to Arsenal on 1 February 2016.' });
  const s = open('Manchester City');
  const old = open('Manchester City', true);
  const market = buildMarket(s);
  expect(market.some(p => p.name === gnabry15.name)).toBe(false);
  for (const [name, owner] of [['Serge Gnabry', 'West Brom'], ['Joel Campbell', 'Arsenal'], ['Jonny Evans', 'West Brom']]) {
    expect(worldRosterFor(s, owner).filter(p => p.n === name)).toHaveLength(1);
    const stale = buildMarket(old).find(p => p.name === name)!;
    expect(stale).toBeDefined();
    const before = JSON.stringify(s);
    expect(buyPlayer(s, stale)).toBeNull();
    expect(loanIn(s, stale)).toBeNull();
    expect(startNegotiation(s, stale)).toBeNull();
    expect(JSON.stringify(s)).toEqual(before);
  }
  const offer = market.find(p => p.name === 'James McClean')!;
  expect(signingPositions(s, offer)).toEqual(['LW', 'LM', 'RW']);
  const bought = reload(buyPlayer(s, offer)!)!;
  expect(heldPositions(bought.squad.find(p => p.name === offer.name)!)).toEqual(['LW', 'LM', 'RW']);
  expect(worldRosterFor(bought, 'West Brom').some(p => p.n === offer.name)).toBe(false);
  expect(buyPlayer(bought, offer)).toBeNull();
});
