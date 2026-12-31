import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  autoPickXI, buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, freeAgentBlock, loadCareer, loanIn, oppRosterFor,
  playNextEntry, recallLoanedPlayer, registerLeagueOverrides, squadDepartureRefusal, startCareer, trimCareer, withUpcomingMatchAvailability,
  type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import { GETAFE_2020 } from '@/data/clubManagerLoans2020';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { isoDate } from '@/lib/calDate';
import { keyedRng } from '@/lib/keyedRng';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';

const returns = [
  ['Abdoulay Diaby', 'Sporting CP', '2021-01-17'],
  ['Ante Palaversa', 'Manchester City', '2021-01-25'],
  ['Víctor Mollejo', 'Atlético Madrid', '2021-01-31'],
] as const;

function reload(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)));
  expect(copy).not.toBeNull();
  return copy!;
}
function open(club: string, old = false, january = false) {
  const s = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1,
    historicalGermanPyramid: 1, historicalGermanTier: 1, inSeasonRatings: true,
    ...(old ? { roster2020: GETAFE_2020 } : january ? { roster2020: 2020103109 as const } : { latestRosters: true as const }),
  });
  return reload(s);
}
function day(s: CareerState) { return isoDate(entryDatesOf(s)[s.week]); }
function next(s: CareerState) {
  const xiIds = autoPickXI(withUpcomingMatchAvailability(s).squad, FORMATIONS[s.formationIndex], true);
  const result = playNextEntry({ ...s, xiIds }, { skipHalftime: true });
  expect(result.blocked).toBeFalsy();
  expect(result.state.week).toBeGreaterThan(s.week);
  return result.state;
}

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('getafe-january')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it('keeps the previous Getafe edition and its 20 recorded players through a reload', () => {
  const old = open('Getafe', true);
  expect(old.roster2020).toBe(2020103108);
  expect(old.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(20);
  expect(old.squad.filter(p => p.openingLoan).map(p => p.name).sort()).toEqual(['Cucho Hernández', 'Darío Poveda']);
});

it('protects the squad minimum and rejects incomplete or contradictory loan records', () => {
  const s = open('Getafe');
  const borrower = s.squad.find(p => p.name === 'Víctor Mollejo')!;
  const sellers = s.squad.filter(p => !p.openingLoan);
  const small = { ...s, squad: [...s.squad.filter(p => p.openingLoan), ...sellers.slice(0, 12)] };
  expect(small.squad).toHaveLength(17);
  expect(squadDepartureRefusal(small, sellers.find(p => p.position !== 'GK')!)).toMatch(/14/);
  const broken = (changes: Partial<CareerState>) => loadCareer(JSON.stringify(trimCareer({ ...s, ...changes })));
  for (const count of [undefined, -1, 1.5, 1, 4]) expect(broken({ januaryReturns20: count })).toBeNull();
  expect(broken({ squad: s.squad.filter(p => p !== borrower) })).toBeNull();
  // The existing duplicate repair can safely drop a trailing duplicate.
  // A second identity claiming the same ownership record must still fail.
  const duplicate = { ...borrower, id: 'clone', openingLoan: undefined };
  const repaired = broken({ squad: [...s.squad, duplicate] });
  expect(repaired?.squad.filter(p => p.worldRosterKey === borrower.worldRosterKey)).toEqual([borrower]);
  expect(broken({ squad: [...s.squad, { ...duplicate, name: 'Imposter' }] })).toBeNull();
  expect(broken({ squad: s.squad.map(p => p === borrower ? duplicate : p) })).toBeNull();
  const city = open('Manchester City');
  const loanedOut = city.loanedOut!.filter(l => l.player.name !== 'Ante Palaversa');
  expect(loadCareer(JSON.stringify(trimCareer({ ...city, loanedOut })))).toBeNull();
});

it.each([true, false])('removes each player at his own return date and keeps both summer loans (January edition %s)', january => {
  let s = open('Getafe', false, january);
  if (january) expect(s.roster2020).toBe(2020103109);
  else expect(s.roster2020).toBe(2020103110);
  expect(s.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(23);
  const preview = openingSnapshot(clubEditions('Getafe').find(e => e.id === 'era2020')!, latestSquads('era2020'))!;
  const names = s.squad.filter(p => !p.generated && !p.isYouth).map(p => p.name).sort();
  expect(preview.players.map(p => p.name).sort()).toEqual(names);
  expect(oppRosterFor(open('Arsenal'), 'Getafe').filter(p => !p.g).map(p => p.n).sort()).toEqual(names);
  const seen = new Set<string>();
  while (day(s) <= '2021-02-10') {
    if (day(s) >= '2021-01-01') s = reload(s);
    for (const [name, owner, date] of returns) {
      const active = day(s) < date;
      const rows = s.squad.filter(p => p.name === name);
      expect(rows).toHaveLength(Number(active));
      if (active) {
        const p = rows[0];
        expect(p.openingLoan?.endDate).toBe(date);
        expect(p.loanFrom).toBe(owner);
        expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(owner);
      } else seen.add(name);
    }
    s = next(s);
  }
  expect(seen.size).toBe(3);
  expect(reload(s).squad.filter(p => p.openingLoan).map(p => p.name).sort()).toEqual(['Cucho Hernández', 'Darío Poveda']);
});

it.each(returns)('returns %s to %s once and keeps a place free for him', (name, parent, date) => {
  let s = open(parent);
  const out = s.loanedOut!.find(row => row.player.name === name)!;
  expect(out?.club).toBe('Getafe');
  expect(recallLoanedPlayer(s, out.player.id)).toBeNull();
  const fa = { name: 'Test cover', age: 22, position: 'ST', rating: 42, reason: 'unattached', since: 1 } as const;
  const full = { ...s, freeAgents: [fa], squad: Array.from({length: 29}, (_, i) => ({ ...s.squad[0], id: 'test-' + i })) };
  expect(freeAgentBlock(full, fa)).toBe('squadFull');
  while (day(s) < date) {
    expect(s.squad.some(p => p.name === name)).toBe(false);
    s = next(s);
  }
  s = reload(s);
  expect(s.loanedOut!.some(l => l.player.name === name)).toBe(false);
  const back = s.squad.filter(p => p.worldRosterKey === out.player.worldRosterKey);
  expect(back).toHaveLength(1);
  expect(back[0].openingLoan).toBeUndefined();
  expect(back[0].onLoan).toBeFalsy();
  expect(worldRosterOwner(s, back[0].worldRosterKey!)).toBe(parent);
  expect(reload(next(s)).squad.filter(p => p.name === name)).toHaveLength(1);
});

it('keeps the market and both opponent squads in sync without an early purchase', () => {
  let s = open('Arsenal');
  const first = s;
  while (day(s) < '2021-01-14') s = next(s);
  while (day(s) <= '2021-02-10') {
    s = reload(s);
    const market = buildMarket(s);
    for (const [name, owner, date] of returns) {
      const active = day(s) < date;
      expect(oppRosterFor(s, 'Getafe').filter(p => p.n === name)).toHaveLength(Number(active));
      expect(oppRosterFor(s, owner).filter(p => p.n === name)).toHaveLength(Number(!active));
      const listed = market.filter(p => p.name === name);
      if (active) expect(listed).toHaveLength(0);
      else if (owner !== 'Sporting CP') {
        expect(listed.map(p => p.club)).toEqual([owner]);
        expect(buyPlayer(first, listed[0])).toBeNull();
        expect(loanIn(first, listed[0])).toBeNull();
      }
    }
    s = next(s);
  }
});
