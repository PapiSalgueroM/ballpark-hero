import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { TOULOUSE_2010, benYedder10, toulouse10, toulouseLoans10 } from '@/data/clubManagerToulouse2010';
import { SOCHAUX_2010 } from '@/data/clubManagerSochaux2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import {
  benYedderStatus, buildMarket, buyPlayer, callUpBenYedder10, ensureAllEraRosters, FORMATIONS, heldPositions,
  loadCareer, loanIn, pickTacticsXI, registerLeagueOverrides, squadDepartureRefusal, startCareer,
  startNegotiation, trimCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Toulouse 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
function open(name = 'Toulouse', old = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalTransferCover: 1,
    ...(old ? { historicalRoster: SOCHAUX_2010 } : { historicalRoster: TOULOUSE_2010 }),
  });
  const saved = read(s)!;
  expect(saved.historicalRoster).toBe(old ? SOCHAUX_2010 : TOULOUSE_2010);
  expect(saved.squad).toEqual(s.squad);
  return saved;
}
function onOrAfter(s: CareerState, day: string) {
  const week = entryDatesOf(s).findIndex(d => isoDate(d) >= day);
  expect(week).toBeGreaterThan(0);
  return { ...s, week };
}

it('updates Toulouse alone and retains all 17 earlier players and their opening prices', () => {
  const old = eraRosters('era2010', SOCHAUX_2010);
  const current = eraRosters('era2010', TOULOUSE_2010);
  expect(Object.keys(current)).toEqual(Object.keys(old));
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(current[c]))).toEqual(['Toulouse']);
  expect(old.Toulouse).toHaveLength(17);
  expect(current.Toulouse).toHaveLength(24);
  for (const p of old.Toulouse) expect(current.Toulouse.find(q => q.n === p.n)).toMatchObject(p);
  const saved = open('Toulouse', true);
  expect(saved.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(17);
  expect(saved.squad.filter(p => p.openingLoan)).toHaveLength(0);
  expect(benYedderStatus(saved)).toBeUndefined();
  const edition = clubEditions('Toulouse').find(e => e.id === 'era2010')!;
  const after = openingSnapshot(edition, TOULOUSE_2010)!;
  expect(after.players.filter(p => p.details?.estimated).map(p => p.name).sort()).toEqual(['Adrien Regattin', 'Ali Ahamada']);
  const gunino = after.players.find(p => p.name === 'Adrián Gunino')!.details!;
  expect(gunino.parent).toBeUndefined();
  expect(gunino.note).toMatch(/Boca Juniors.*Danubio.*unclear/);
  expect(after.players.find(p => p.name === benYedder10.name)?.details?.note).toMatch(/21 August.*15 October/);
});

it('can field every formation before the promotion with recorded players and roles', () => {
  const { squad } = open();
  expect(squad).toHaveLength(23);
  expect(squad.filter(p => p.generated || p.isYouth)).toEqual([]);
  for (const [, , name, position, nation, age, , extra] of toulouse10) {
    if (name === benYedder10.name) continue;
    const p = squad.find(q => q.name === name)!;
    expect(p).toMatchObject({ position, nation, age });
    expect(heldPositions(p)).toEqual([position, ...(extra ?? [])]);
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

it('honours the August bench date and locks early call-ups through the October promotion', () => {
  const s = open();
  expect(benYedderStatus(s)).toBe('waiting');
  expect(callUpBenYedder10(s)).toBeNull();
  const eligible = onOrAfter(s, benYedder10.callUp);
  expect(benYedderStatus(eligible)).toBe('available');
  const called = callUpBenYedder10(eligible)!;
  expect(eligible.squad).toHaveLength(23);
  expect(called.budget).toBe(s.budget);
  const resumed = read(called)!;
  expect(resumed.squad).toEqual(called.squad);
  expect(benYedderStatus(resumed)).toBe('selected');
  expect(callUpBenYedder10(resumed)).toBeNull();
  const player = resumed.squad.at(-1)!;
  expect(player).toMatchObject({ name: benYedder10.name, position: 'ST', nation: 'France', age: 19, value: .1215 });
  expect(squadDepartureRefusal(resumed, player)).toMatch(/15 October/);
  expect(read({ ...resumed, week: s.week })).toBeNull();
  // The save repair keeps the original ID and any lineup references to it.
  const repaired = read({ ...resumed, squad: [...resumed.squad, { ...player, id: 'duplicate' }] })!;
  expect(repaired.squad.filter(p => p.name === player.name).map(p => p.id)).toEqual([player.id]);
  expect(squadDepartureRefusal(onOrAfter(resumed, benYedder10.firstSquad), player)).toBeNull();
  expect(callUpBenYedder10(onOrAfter(s, benYedder10.firstSquad))).toBeNull();
  expect(callUpBenYedder10(onOrAfter(open('Toulouse', true), benYedder10.callUp))).toBeNull();
});

it('refreshes availability across the October boundary and rejects stale and premature offers', () => {
  const s = open('Arsenal');
  const market = (state: CareerState) => buildMarket(state).filter(p => p.club === 'Toulouse');
  const before = onOrAfter(s, benYedder10.callUp);
  expect(market(before)).toHaveLength(20);
  const after = onOrAfter(s, benYedder10.firstSquad);
  const ben = market(after).find(p => p.name === benYedder10.name)!;
  expect(ben).toBeDefined();
  expect(market(before).some(p => p.name === ben.name)).toBe(false);
  expect(worldRosterFor(before, 'Toulouse').some(p => p.n === ben.name)).toBe(false);
  expect(worldRosterFor(after, 'Toulouse').filter(p => p.n === ben.name)).toHaveLength(1);
  const old = open('Arsenal', true);
  const player = market(s).find(p => p.name === 'Adrien Regattin')!;
  for (const [club, card] of [[before, ben], [old, player]] as const) {
    const snapshot = JSON.stringify(club);
    expect(buyPlayer(club, card)).toBeNull();
    expect(startNegotiation(club, card)).toBeNull();
    expect(loanIn(club, card)).toBeNull();
    expect(JSON.stringify(club)).toBe(snapshot);
  }
});

it('keeps the three temporary registrations separate from ownership and validates loan terms', () => {
  const s = open();
  const lyon = open('Lyon');
  expect(lyon.squad.some(p => p.name === 'Yannis Tafer')).toBe(false);
  expect(lyon.loanedOut?.filter(l => l.player.name === 'Yannis Tafer')).toHaveLength(1);
  for (const { name, parent } of toulouseLoans10) {
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2011-06-30' } });
    expect(squadDepartureRefusal(s, player)).toMatch(/loan/);
    for (const change of [{ loanFrom: 'PSG' }, { loanOptionFee: 1 }, { loanBreakFee: 1 },
      { openingLoan: { endDate: '2011-02-01' } }, { openingLoan: { ...player.openingLoan!, reportedPurchaseOptionEuro: 1 } }]) {
      expect(read({ ...s, squad: s.squad.map(p => p === player ? { ...p, ...change } : p) })).toBeNull();
    }
  }
});
