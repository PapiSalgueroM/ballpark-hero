import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { ENGLAND_2015 } from '@/data/clubManagerEngland2015';
import { DARMSTADT_2015, darmstadtRows15, caldirola15, platte15, rajkovic15 } from '@/data/clubManagerDarmstadt2015';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import {
  FORMATIONS, buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, januarySpotNotice,
  loadCareer, loanIn, pickTacticsXI, registerLeagueOverrides, releasePlayer, signingPositions, squadDepartureRefusal,
  squadPlacesUsed, startCareer, startNegotiation, trimCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const original = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Darmstadt in September'); });
afterEach(() => { Math.random = original; registerLeagueOverrides(null); });

function reload(state: CareerState) {
  return loadCareer(JSON.stringify(trimCareer(state)));
}

function start(club: string, prior = false) {
  const s = startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, marketFit: true, inSeasonRatings: true,
    historicalRoster: prior ? ENGLAND_2015 : DARMSTADT_2015, historicalTransferCover: 1,
  });
  const saved = reload(s)!;
  expect(saved.historicalRoster).toBe(prior ? ENGLAND_2015 : DARMSTADT_2015);
  expect(saved.squad).toEqual(s.squad);
  expect(saved.budget).toBe(s.budget);
  return saved;
}

it('preserves the eight existing registrations and leaves earlier clubs and careers untouched', () => {
  const before = eraRosters('era2015', ENGLAND_2015);
  const frozen = JSON.stringify(before);
  const old = start('Darmstadt', true);
  const legacy = old.squad.filter(p => !p.generated && !p.isYouth);
  expect(legacy).toHaveLength(8);
  expect(legacy.some(p => p.onLoan)).toBe(false);
  const next = eraRosters('era2015', DARMSTADT_2015);
  expect(Object.keys(next).filter(c => JSON.stringify(next[c]) !== JSON.stringify(before[c])).sort())
    .toEqual(['Darmstadt', 'Schalke 04']);
  const current = start('Darmstadt');
  expect(current.squad).toHaveLength(23);
  for (const p of legacy) {
    expect(current.squad.filter(q => p.name === q.name && p.age === q.age && p.position === q.position)).toHaveLength(1);
  }
  expect(JSON.stringify(before)).toBe(frozen);
  expect(reload(old)!.squad).toEqual(old.squad);
  expect(reload({ ...old, historicalRoster: DARMSTADT_2015 })).toBeNull();
  expect(reload({ ...current, historicalRoster: ENGLAND_2015 })).toBeNull();
});

it('uses all recorded roles, numbers and players with no academy cover in any formation', () => {
  const s = start('Darmstadt');
  for (const [, shirt, name, position, nation, age, , , other] of darmstadtRows15) {
    const p = s.squad.find(row => row.name === name)!;
    expect(p).toMatchObject({ name, age, nation, position, shirtNumber: shirt });
    expect(p.generated || p.isYouth).toBeFalsy();
    expect(heldPositions(p).sort()).toEqual([position, ...other].sort());
  }
  expect(squadPlacesUsed(s)).toBe(25);
  expect(januarySpotNotice(s)).toContain('Two spots');
  expect(FORMATIONS).toHaveLength(17);
  for (const formation of FORMATIONS) {
    const xi = pickTacticsXI(s.squad, formation);
    expect(new Set(xi).size).toBe(11);
    expect(xi.every((id, index) => heldPositions(s.squad.find(p => p.id === id)!)
      .some(role => formation.slots[index].allowed.includes(role))), formation.name).toBe(true);
  }
});

it('shows the September team and parent deals and excludes winter and late players from opening talks', () => {
  const entry = (club: string) => clubEditions(club).find(e => e.id === 'era2015')!;
  const line = openingSnapshot(entry('Darmstadt'), DARMSTADT_2015)!.players;
  expect(line).toHaveLength(23);
  expect(line.find(p => p.name === caldirola15.name)!.details?.parent).toBe('Werder Bremen');
  expect(line.some(p => p.name === rajkovic15.name || p.name === platte15.name)).toBe(false);
  const parent = openingSnapshot(entry('Schalke 04'), DARMSTADT_2015)!.players;
  expect(parent.find(p => p.name === platte15.name)!.details?.note).toContain('30 June 2017');
  const s = start('Manchester City');
  const market = buildMarket(s);
  expect(worldRosterFor(s, 'Darmstadt').some(p => p.n === rajkovic15.name)).toBe(false);
  expect(worldRosterFor(s, 'Schalke 04').filter(p => p.n === platte15.name)).toHaveLength(1);
  expect(worldRosterFor(s, 'Werder Bremen').some(p => p.n === caldirola15.name)).toBe(false);
  const oldCard = buildMarket(start('Manchester City', true)).find(p => p.name === caldirola15.name)!;
  expect(oldCard).toBeDefined();
  for (const { name } of [caldirola15, rajkovic15, platte15]) {
    expect(market.find(p => p.name === name)).toBeUndefined();
    const stale = { ...oldCard, name };
    expect(buyPlayer(s, stale)).toBeNull();
    expect(loanIn(s, stale)).toBeNull();
    expect(startNegotiation(s, stale)).toBeNull();
  }
  const winger = market.find(p => p.club === 'Darmstadt' && p.name === 'Marcel Heller')!;
  expect([...signingPositions(s, winger)].sort()).toEqual(['CAM', 'LM', 'RM', 'RW']);
  const paid = reload(buyPlayer(s, winger)!)!;
  expect(heldPositions(paid.squad.find(p => p.name === winger.name)!).sort()).toEqual(['CAM', 'LM', 'RM', 'RW']);
  expect(worldRosterFor(paid, 'Darmstadt').some(p => p.n === winger.name)).toBe(false);
  expect(buyPlayer(paid, winger)).toBeNull();
});

it('keeps the Schalke striker under contract until departure and validates both sides of the Bremen loan', () => {
  const owner = start('Schalke 04');
  const player = owner.squad.find(p => p.name === platte15.name)!;
  expect(player.shirtNumber).toBe(36);
  expect(worldRosterOwner(owner, player.worldRosterKey!)).toBe(platte15.parent);
  expect(squadDepartureRefusal(owner, player)).toContain('1 February');
  expect(releasePlayer(owner, player.id)).toBeNull();
  expect(reload({ ...owner, squad: owner.squad.filter(p => p !== player) })).toBeNull();
  const thin = { ...owner, squad: owner.squad.slice(0, 15) };
  expect(squadDepartureRefusal(thin, thin.squad[0])).toContain('after the loans end');
  const parent = start('Werder Bremen');
  expect(reload({ ...parent, loanedOut: [] })).toBeNull();
  const s = start('Darmstadt');
  const borrowed = s.squad.find(p => p.name === caldirola15.name)!;
  expect(worldRosterOwner(s, borrowed.worldRosterKey!)).toBe(caldirola15.parent);
  expect(releasePlayer(s, borrowed.id)).toBeNull();
  for (const change of [{ loanBreakFee: 1 }, { loanOptionFee: 1 }, { openingLoan: { endDate: '2017-06-30' } },
    { openingLoan: { ...borrowed.openingLoan!, reportedPurchaseOptionEuro: 1 } }]) {
    expect(reload({ ...s, squad: s.squad.map(p => p === borrowed ? { ...p, ...change } : p) })).toBeNull();
  }
  expect(reload({ ...s, squad: [...s.squad, { ...player, name: rajkovic15.name }] })).toBeNull();
});
