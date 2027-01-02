import { FRANCE_2005, ajaccio05, leMans05, franceLoans05 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { latestSquads, openingNotes05 } from '@/data/clubManagerHistoricalSquads';
import {
  exerciseLoanOption, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, buildMarket,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, worldRosterFor,
  freeAgentsAtCurrentRatings, type CareerState,
} from '@/lib/clubManager';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Ajaccio and Le Mans September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name: string, old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? BUNDESLIGA_2005 : FRANCE_2005, exactTransferCosts: 1,
  });
}
function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  expect(copy.budget).toBe(s.budget);
  return copy;
}

it('keeps all earlier squads and does not retrofit new loans into saved careers', () => {
  const before = eraRosters('era2005', BUNDESLIGA_2005);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', FRANCE_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(Object.keys(after).filter(c => JSON.stringify(after[c]) !== JSON.stringify(before[c])).sort())
    .toEqual(['AC Ajaccio', 'Le Mans']);
  for (const [club, count] of [['AC Ajaccio', 14], ['Le Mans', 11]] as const) {
    const old = resume(open(club, true));
    expect(old.historicalRoster).toBe(20050918);
    expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(count);
    expect(old.squad.some(p => p.openingLoan)).toBe(false);
  }
  expect(JSON.stringify(before)).toBe(snapshot);
});

for (const [club, rows, count, complete] of [
  ['AC Ajaccio', ajaccio05, 28, 15], ['Le Mans', leMans05, 27, 17],
] as const) {
  it('fields the recorded ' + club + ' players in their documented roles', () => {
    const s = resume(open(club));
    expect(s.historicalRoster).toBe(20050919);
    expect(new Set(rows.map(p => p.shirt)).size).toBe(rows.length);
    expect(new Set(s.squad.map(p => p.id)).size).toBe(count);
    expect(s.squad).toHaveLength(count);
    const notes = openingNotes05(club, FRANCE_2005)!;
    const baked = eraRosters('era2005', FRANCE_2005)[club];
    expect(baked.filter(p => notes(p).estimated)).toHaveLength(14);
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

it('keeps number 14 with Ziani, the two Thomases distinct and the January signings out', () => {
  const s = resume(open('AC Ajaccio'));
  expect(ajaccio05.filter(p => p.shirt === 14)).toMatchObject([{ name: 'Stéphane Ziani', age: 33 }]);
  expect(s.squad.find(p => p.name === 'Antônio Carlos')).toMatchObject({ age: 21, position: 'CB' });
  expect(s.squad.find(p => p.name === 'Stéphane Trévisan')?.age).toBe(31);
  const robin = eraRosters('era2005', FRANCE_2005)['AC Ajaccio'].find(p => p.n === 'Martial Robin')!;
  expect(openingNotes05('AC Ajaccio', FRANCE_2005)!(robin).note).toContain('estimate');
  expect(s.squad.some(p => p.name === "Moussa N'Diaye")).toBe(false);
  const mans = worldRosterFor(s, 'Le Mans');
  expect(mans.filter(p => p.n.endsWith(' Thomas')).map(p => p.n).sort()).toEqual(['Frédéric Thomas', 'Olivier Thomas']);
  expect(mans.some(p => ['Cédric Fauré', 'Grafite', 'Sekou Baradji'].includes(p.n))).toBe(false);
});

it('keeps Jabi, Lavecchia and Chiumiento on the pitch at one club and under contract at another', () => {
  expect(franceLoans05).toHaveLength(3);
  for (const name of ['AC Ajaccio', 'Le Mans', 'Lens', 'Juventus']) {
    const s = resume(open(name));
    const listed = [...buildMarket(s), ...freeAgentsAtCurrentRatings(s)];
    for (const loan of franceLoans05) {
      const playing = s.squad.filter(p => p.name === loan.name);
      const away = s.loanedOut.filter(l => l.player.name === loan.name);
      expect(playing).toHaveLength(Number(loan.club === name));
      expect(away).toHaveLength(Number(loan.parent === name));
      expect(listed.some(p => p.name === loan.name)).toBe(false);
      if (playing.length) {
        expect(playing[0]).toMatchObject({ loanFrom: loan.parent, openingLoan: { endDate: '2006-06-30' } });
        expect(exerciseLoanOption(s, playing[0].id)).toBeNull();
      }
      if (away.length) expect(away[0].club).toBe(loan.club);
    }
  }
});

it('refuses edited opening agreements without changing the original loan', () => {
  const s = open('Le Mans');
  const id = s.squad.find(p => p.name === 'Davide Chiumiento')!.id;
  for (const patch of [{ loanFrom: 'Lens' }, { openingLoan: { endDate: '2007-06-30' } },
    { loanOptionFee: 0.1 }, { loanBreakFee: 0.1 }]) {
    const forged = { ...s, squad: s.squad.map(p => p.id === id ? { ...p, ...patch } : p) };
    expect(loadCareer(JSON.stringify(trimCareer(forged)))).toBeNull();
  }
  expect(resume(s).squad.find(p => p.id === id)?.loanFrom).toBe('Juventus');
});
