import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005, hertha05, lamprecht05, pantelic05, wolfsburg05 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { latestSquads, openingNotes05 } from '@/data/clubManagerHistoricalSquads';
import {
  exerciseLoanOption, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, playNextEntry,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor,
  hasHerthaOption, squadPlacesUsed, type CareerState,
} from '@/lib/clubManager';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Wolfsburg and Hertha September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name: string, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? ITALY_2005 : BUNDESLIGA_2005, exactTransferCosts: 1,
  });
}
function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  expect(copy.budget).toBe(s.budget);
  return copy;
}

it('only replaces the two German clubs and keeps existing careers on the previous version', () => {
  const before = eraRosters('era2005', ITALY_2005);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', BUNDESLIGA_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(Object.keys(after).filter(c => JSON.stringify(after[c]) !== JSON.stringify(before[c])).sort())
    .toEqual(['Hertha BSC', 'Wolfsburg']);
  for (const club of ['Wolfsburg', 'Hertha BSC']) {
    const old = resume(open(club, true));
    expect(old.historicalRoster).toBe(20050917);
    expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(club === 'Wolfsburg' ? 16 : 25);
    expect(old.squad.some(p => p.openingLoan)).toBe(false);
    expect(old.squad.some(p => p.name === lamprecht05.name || p.name === pantelic05.name)).toBe(false);
  }
  expect(JSON.stringify(before)).toBe(snapshot);
});

for (const [club, rows, count, estimates] of [
  ['Wolfsburg', wolfsburg05, 25, 7], ['Hertha BSC', hertha05, 29, 4],
] as const) {
  it('fields the recorded ' + club + ' players in their documented roles', () => {
    const s = resume(open(club));
    expect(s.historicalRoster).toBe(20050918);
    expect(new Set(rows.map(p => p.shirt)).size).toBe(rows.length);
    expect(new Set(s.squad.map(p => p.id)).size).toBe(count);
    expect(s.squad).toHaveLength(count);
    const notes = openingNotes05(club, BUNDESLIGA_2005)!;
    const baked = eraRosters('era2005', BUNDESLIGA_2005)[club];
    expect(baked.filter(p => notes(p).estimated)).toHaveLength(estimates);
    expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
    for (const row of rows) {
      if (row.name === lamprecht05.name) continue;
      const { name, age, position, nation } = row;
      const found = s.squad.filter(p => p.name === name);
      expect(found, name).toMatchObject([{ age, position, nation }]);
      if ('other' in row) expect(heldPositions(found[0])).toEqual(expect.arrayContaining([...row.other]));
      expect(notes(baked.find(p => p.n === name)!).parent).toBe('parent' in row ? row.parent : undefined);
    }
    const filled = FORMATIONS.filter(f => {
      const ids = pickTacticsXI(s.squad, f, true);
      expect(new Set(ids).size).toBe(11);
      return ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!).some(pos => f.slots[i].allowed.includes(pos)));
    });
    expect(filled).toHaveLength(15);
  });
}

it('reserves Lamprecht’s place until October and never offers to buy Neziri', () => {
  let s = resume(open('Wolfsburg'));
  expect(squadPlacesUsed(s)).toBe(26);
  const p = s.squad.find(row => row.name === 'Bojan Neziri')!;
  expect(p).toMatchObject({ loanFrom: 'Metalurh Donetsk', openingLoan: { endDate: '2006-06-30' } });
  expect(exerciseLoanOption(s, p.id)).toBeNull();
  expect(s.squad.some(row => row.name === lamprecht05.name)).toBe(false);
  expect(worldRosterFor(s, 'Wolfsburg').some(row => row.n === lamprecht05.name)).toBe(false);
  for (let n = 0; n < 18 && s.squad.length === 25; n++) s = playNextEntry(s, { skipHalftime: true }).state;
  s = resume(s);
  expect(s.squad.filter(row => row.name === lamprecht05.name)).toMatchObject([{ position: 'RB' }]);
  expect(squadPlacesUsed(s)).toBe(26);
});

it('prices the Hertha option once, guards the budget and rejects altered loan terms', () => {
  const s = { ...open('Hertha BSC'), transferWindow: null };
  const p = s.squad.find(row => row.name === pantelic05.name)!;
  expect(p).toMatchObject({ loanFrom: 'Red Star Belgrade', loanOptionFee: 2.1, openingLoan: { endDate: '2006-06-01' } });
  expect(hasHerthaOption(s, p)).toBe(true);
  expect(exerciseLoanOption({ ...s, budget: 2.09 }, p.id)).toBeNull();
  const altered = { ...s, squad: s.squad.map(row => row === p ? { ...p, loanOptionFee: .1 } : row) };
  expect(exerciseLoanOption(altered, p.id)).toBeNull();
  expect(loadCareer(JSON.stringify(trimCareer(altered)))).toBeNull();
  expect(loadCareer(JSON.stringify(trimCareer({ ...s, pantelicBought05: true })))).toBeNull();
  const before = JSON.stringify(s);
  const next = resume(exerciseLoanOption(s, p.id)!);
  expect(JSON.stringify(s)).toBe(before);
  expect(next.budget).toBeCloseTo(s.budget - 2.1);
  expect(next.pantelicBought05).toBe(true);
  expect(next.careerStats.mostExpensiveBuy).toEqual({ name: p.name, fee: 2.1 });
  expect(next.squad.find(row => row.id === p.id)).toMatchObject({ contractYears: 4, worldRosterKey: p.worldRosterKey });
  expect(next.squad.find(row => row.id === p.id)?.openingLoan).toBeUndefined();
  expect(exerciseLoanOption(next, p.id)).toBeNull();
  expect(worldRosterFor(next, 'Red Star Belgrade').some(row => row.n === p.name)).toBe(false);
});
