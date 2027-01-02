import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { ITALY_2005, cagliari05, italyLoans05, livorno05, rodolpho05 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { latestSquads, openingNotes05 } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, playNextEntry,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Livorno and Cagliari September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name: string, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? SIENA_2005 : ITALY_2005,
  });
}
function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  expect(copy.budget).toBe(s.budget);
  return copy;
}

it('keeps the old Italian squads and their own registrations when reloading', () => {
  const before = eraRosters('era2005', SIENA_2005);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', ITALY_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(Object.keys(after).filter(c => JSON.stringify(after[c]) !== JSON.stringify(before[c])).sort())
    .toEqual(['Cagliari', 'Livorno']);
  for (const club of ['Cagliari', 'Livorno']) {
    const old = resume(open(club, true));
    expect(old.historicalRoster).toBe(20050916);
    expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(13);
    expect(old.squad.some(p => p.openingLoan)).toBe(false);
    expect(old.loanedOut.map(l => l.club)).toEqual(club === 'Livorno' ? ['Ascoli'] : []);
    expect(old.squad.some(p => p.name === 'Theofanis Katergiannakis')).toBe(club === 'Cagliari');
  }
  expect(JSON.stringify(before)).toBe(snapshot);
});

for (const [club, rows, count, estimates, complete] of [
  ['Cagliari', cagliari05, 24, 12, 3], ['Livorno', livorno05, 27, 16, 15],
] as const) {
  it('fields the recorded ' + club + ' players in their documented roles', () => {
    const s = resume(open(club));
    expect(s.historicalRoster).toBe(20050917);
    expect(new Set(rows.map(p => p.shirt)).size).toBe(count);
    expect(new Set(s.squad.map(p => p.id)).size).toBe(count);
    expect(s.squad).toHaveLength(count);
    const notes = openingNotes05(club, ITALY_2005)!;
    const baked = eraRosters('era2005', ITALY_2005)[club];
    expect(baked.filter(p => notes(p).estimated)).toHaveLength(estimates);
    expect(s.squad.some(p => p.generated || p.isYouth)).toBe(false);
    for (const row of rows) {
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
    expect(filled).toHaveLength(complete);
  });
}

it('does not put the August departures or winter signings back in their old dressing rooms', () => {
  const s = resume(open('Cagliari'));
  expect(s.squad.find(p => p.name === 'Andrea Capone')).toMatchObject({ age: 23, position: 'CAM' });
  expect(s.squad.some(p => ['Theofanis Katergiannakis', 'Antonio Chimenti', 'Michele Ferri'].includes(p.name))).toBe(false);
  expect(worldRosterFor(s, 'Livorno').some(p => ['Alessandro Lucarelli', 'Stefano Argilli', 'Andrea Giallombardo'].includes(p.n))).toBe(false);
  expect(worldRosterFor(s, 'Reggina').filter(p => p.n === 'Alessandro Lucarelli')).toHaveLength(1);
  expect(worldRosterFor(s, 'Lazio').filter(p => p.n === 'Andrea Giallombardo')).toHaveLength(1);
});

it('validates each owner and blocks sales and duplicate free signings while loans are active', () => {
  expect(italyLoans05).toHaveLength(9);
  const states = new Map(['Cagliari', 'Livorno', 'Reggina', 'Lazio', 'Inter Milan', 'Juventus']
    .map(name => [name, resume(open(name))] as const));
  const visitor = resume(open('Messina'));
  const pool = freeAgentsAtCurrentRatings(visitor);
  const market = buildMarket(visitor);
  for (const { name, club, parent, endDate } of italyLoans05) {
    const s = states.get(club)!;
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate } });
    expect(squadDepartureRefusal(s, player)).toMatch(/on loan to you/);
    const wrong = { ...s, squad: s.squad.map(row => row === player ? { ...row, loanFrom: 'Napoli' } : row) };
    expect(loadCareer(JSON.stringify(trimCareer(wrong)))).toBeNull();
    const owner = states.get(parent);
    if (owner) {
      expect(owner.loanedOut.filter(l => l.player.name === name)).toMatchObject([
        { club, player: { worldRosterKey: player.worldRosterKey } },
      ]);
      const changed = { ...owner, loanedOut: owner.loanedOut.filter(l => l.player.name !== name) };
      expect(loadCareer(JSON.stringify(trimCareer(changed)))).toBeNull();
    }
    expect(market.filter(p => p.name === name)).toEqual([]);
    expect(pool.filter(p => p.name === name)).toEqual([]);
    expect(signFreeAgent(visitor, name)).toBeNull();
  }
});

it('settles the December return once and keeps the other loans active', () => {
  let s = resume(open('Livorno'));
  const player = s.squad.find(p => p.name === rodolpho05.name)!;
  expect(player.openingLoan?.endDate).toBe('2005-12-31');
  expect(loadCareer(JSON.stringify(trimCareer({ ...s, westHamReturns05: 2 })))).toBeNull();
  for (let i = 0; i < 36 && s.westHamReturns05! < 2; i++) {
    expect(s.squad.filter(p => p.name === player.name)).toHaveLength(1);
    const result = playNextEntry(s, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = resume(result.state);
  }
  expect(s.westHamReturns05).toBeGreaterThanOrEqual(2);
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(5);
  expect(s.squad.filter(p => p.name === player.name)).toHaveLength(0);
  expect(s.xiIds).not.toContain(player.id);
  expect(worldRosterFor(s, 'Juventude').filter(p => p.worldRosterKey === player.worldRosterKey)).toHaveLength(1);
  expect(loadCareer(JSON.stringify(trimCareer({ ...s, squad: [...s.squad, player] })))).toBeNull();
});
