import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BARI_2010 } from '@/data/clubManagerBari2010';
import { BUNDESLIGA_2010, german10, germanLoans10, germanRoles10 } from '@/data/clubManagerBundesliga2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, isPartialClub,
  loanOutPlayer, loadCareer, pickTacticsXI, registerLeagueOverrides, releasePlayer, renewContract,
  startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Bundesliga 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

const resume = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)));
function open(name: string, old = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true, historicalGermanTier: 1,
    historicalGermanPyramid: 1, historicalTransferCover: 1,
    historicalRoster: old ? BARI_2010 : BUNDESLIGA_2010,
  });
  const saved = resume(s)!;
  expect(saved.historicalRoster).toBe(old ? BARI_2010 : BUNDESLIGA_2010);
  expect(saved.squad).toEqual(s.squad);
  expect(saved.budget).toEqual(s.budget);
  return saved;
}

const sizes = { 'Hannover 96': 22, Mainz: 22, Nürnberg: 21, Köln: 21, 'St. Pauli': 21 };
it('keeps the Bari edition intact and limits the update to five clubs', () => {
  const old = eraRosters('era2010', BARI_2010);
  const snapshot = JSON.stringify(old);
  const hannover = open('Hannover 96', true);
  const current = eraRosters('era2010', BUNDESLIGA_2010);
  expect(Object.keys(old).filter(k => JSON.stringify(old[k]) !== JSON.stringify(current[k])).sort())
    .toEqual(Object.keys(sizes).sort());
  expect(current['Hannover 96'].some(p => p.n === 'Benny Hoose')).toBe(false);
  expect(current['Nürnberg'].some(p => p.n === 'Niklas Hörber')).toBe(false);
  expect(current['Köln'].filter(p => p.n.startsWith('Adam Matu'))).toHaveLength(1);
  expect(resume(hannover)?.squad.some(p => p.name === 'Benny Hoose')).toBe(true);
  expect(hannover.squad.some(p => p.openingLoan)).toBe(false);
  expect(heldPositions(hannover.squad.find(p => p.name === 'Moritz Stoppelkamp')!)).toEqual(['LW']);
  expect(JSON.stringify(old)).toBe(snapshot);
});

it.each(Object.entries(sizes))('uses recorded players and prices for all 17 formations at %s', (club, size) => {
  const s = open(club);
  const snapshot = openingSnapshot(clubEditions(club).find(e => e.id === 'era2010')!, BUNDESLIGA_2010)!;
  expect(snapshot.partial).toBe(false);
  expect(isPartialClub(club, 'era2010', s.historicalRoster)).toBe(false);
  expect(snapshot.players).toHaveLength(size);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(size);
  expect(s.squad).toHaveLength(size);
  expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
  expect(s.squad.filter(p => p.position === 'GK')).toHaveLength(2);
  for (const [, , name, position, nation, age, price, others, parent] of german10[club]) {
    const p = s.squad.find(q => q.name === name)!;
    expect(p).toMatchObject({ position, nation, age });
    expect(new Set(heldPositions(p))).toEqual(new Set([position, ...(others ?? [])]));
    const details = snapshot.players.find(r => r.name === name)?.details;
    expect(details?.parent).toBe(parent);
    expect(details?.estimated).toBe(typeof price === 'number');
    expect(details?.value).toBe(p.value);
  }
  expect(FORMATIONS).toHaveLength(17);
  for (const f of FORMATIONS) for (const fresh of [true, false]) {
    const ids = pickTacticsXI(s.squad, f, fresh);
    expect(new Set(ids).size).toBe(11);
    expect(ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos)))).toBe(true);
  }
});

it('keeps the right side with Stoppelkamp, including after a transfer but never on a generated namesake', () => {
  const s = open('Hannover 96');
  const p = s.squad.find(q => q.name === 'Moritz Stoppelkamp')!;
  expect(heldPositions(p)).toEqual(['LW', 'RM', 'RW']);
  const key = JSON.stringify(['era2010', s.clubName, p.name, p.position, 2010 - p.age, 0]);
  const transferred = { ...p, age: p.age + 1, worldRosterKey: key };
  expect(germanRoles10('Köln', 1, transferred)).toEqual(['RM', 'RW']);
  expect(germanRoles10('Köln', 1, { ...transferred, generated: true })).toBeUndefined();
  expect(germanRoles10(s.clubName, 0, { ...p, worldRosterKey: 'bad' })).toBeUndefined();
  expect(open('Köln').squad.find(q => q.name === 'Mato Jajalo')?.verifiedPositions ?? []).toEqual([]);
});

it('reserves both sides of 14 loans and rejects forged ownership, fees and early returns', () => {
  const market = buildMarket(open('Arsenal'));
  expect(germanLoans10).toHaveLength(14);
  expect(germanLoans10.filter(l => l.endDate === '2012-06-30').map(l => l.name)).toEqual(['Jens Hegeler', 'Carlos Zambrano']);
  for (const club of Object.keys(sizes)) {
    const s = open(club);
    for (const l of germanLoans10.filter(r => r.club === club)) {
      const p = s.squad.find(q => q.name === l.name)!;
      expect(p).toMatchObject({ onLoan: true, loanFrom: l.parent, openingLoan: { endDate: l.endDate } });
      expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(l.parent);
      expect(market.some(row => row.name === p.name)).toBe(false);
      expect(exerciseLoanOption(s, p.id)).toBeNull();
      expect(loanOutPlayer(s, p.id)).toBeNull();
      expect(releasePlayer(s, p.id)).toBeNull();
      expect(renewContract(s, p.id)).toBeNull();
    }
    const player = s.squad.find(p => p.openingLoan)!;
    for (const change of [{ loanOptionFee: 0 }, { loanBreakFee: 3 }, { loanFrom: 'Mainz' }, { openingLoan: undefined }]) {
      expect(resume({ ...s, squad: s.squad.map(p => p === player ? { ...p, ...change } : p) })).toBeNull();
    }
    expect(resume({ ...s, historicalRoster: BARI_2010 })).toBeNull();
  }
});
