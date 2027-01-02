import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, loanIn, loadCareer, oppRosterFor,
  recallLoanedPlayer, registerLeagueOverrides, startCareer, trimCareer,
} from '@/lib/clubManager';
import { GETAFE_2020, VALLADOLID_2020 } from '@/data/clubManagerLoans2020';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

function open(club: string, previous = false) {
  const s = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1,
    historicalGermanPyramid: 1, historicalGermanTier: 1, inSeasonRatings: true,
    roster2020: previous ? VALLADOLID_2020 : GETAFE_2020,
  });
  return loadCareer(JSON.stringify(trimCareer(s)))!;
}

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('getafe-2020')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each([
  { club: 'Getafe', size: 20, keepers: 3, names: ['Dakonam Djené', 'Erick Cabaco', 'Chema Rodríguez', 'Xabi Etxeita'] },
  { club: 'Levante', size: 24, keepers: 2, names: ['Rúben Vezo', 'Óscar Duarte', 'Sergio Postigo', 'Róber Pier'] },
])('$club has the same senior list in the picker, squad and visiting side', ({ club, size, keepers, names }) => {
  const side = open(club);
  const old = open(club, true);
  expect(old.roster2020).toBe(VALLADOLID_2020);
  const oldCentreBacks = old.squad.filter(p => !p.generated && !p.isYouth && p.position === 'CB');
  expect(oldCentreBacks).toHaveLength(1);
  expect(oldCentreBacks[0].name).toBe(club === 'Levante' ? 'Erick Cabaco' : 'Dakonam Djené');
  const preview = openingSnapshot(clubEditions(club).find(e => e.id === 'era2020')!, GETAFE_2020)!;
  const rows = oppRosterFor(open('Arsenal'), club).filter(p => !p.g);
  expect(rows).toHaveLength(size);
  const roster = side.squad.filter(p => !p.generated && !p.isYouth);
  expect(roster.filter(p => p.position === 'GK')).toHaveLength(keepers);
  expect(roster.filter(p => p.position === 'CB').map(p => p.name).sort()).toEqual(names.sort());
  const all = roster.map(p => p.name).sort();
  expect(all).toEqual(rows.map(p => p.n).sort());
  expect(all).toEqual(preview.players.map(p => p.name).sort());
  expect(all).not.toContain('Soufiane Chakla');
  expect(all).not.toContain('Dani Cárdenas');
  const roles = (player: string) => heldPositions(roster.find(p => p.name === player)!);
  if (club === 'Getafe') {
    expect(roles('David Timor')).toContain('CB');
    expect(roles('Marc Cucurella')).toContain('LM');
    expect(roles('Cucho Hernández')).toEqual(['ST', 'RW']);
  } else {
    expect(roles('Róber Pier')).toContain('CDM');
    expect(roles('Jorge Miramón')).toContain('RB');
  }
});

it('rejects offers from clubs that no longer hold the registration', () => {
  const prior = buildMarket(open('Arsenal', true));
  const s = open('Arsenal'), market = buildMarket(s);
  for (const [name, owner] of [['Erick Cabaco', 'Getafe'], ['Jason Remeseiro', 'Valencia'],
    ['Peter Etebo'], ['Kenedy'], ['Fayçal Fajr'], ['Deyverson'], ['Antunes'], ['Amath Ndiaye'], ['Hernâni']]) {
    const old = prior.find(p => p.name === name)!;
    expect(old.club).toBe(['Erick Cabaco', 'Hernâni'].includes(name) ? 'Levante' : 'Getafe');
    expect(buyPlayer(s, old)).toBeNull();
    expect(loanIn(s, old)).toBeNull();
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(owner ? [owner] : []);
  }
  expect(open('Valencia').squad.filter(p => p.name === 'Jason Remeseiro')).toHaveLength(1);
});

it.each([
  ['Cucho Hernández', 'Watford', 'Getafe'], ['Darío Poveda', 'Atlético Madrid B', 'Getafe'],
  ['Deyverson', 'Palmeiras', 'Alavés'], ['Kenedy', 'Chelsea', 'Granada'],
  ['Amath Ndiaye', 'Getafe', 'Mallorca'], ['Hernâni', 'Levante', 'Al-Wehda'],
])('%s has one owner, one playing registration and no premature offer', (name, owner, club) => {
  const external = ['Mallorca', 'Al-Wehda'].includes(club);
  const s = open(external ? owner : club);
  expect(s.clubName).toBe(external ? owner : club);
  const row = external ? s.loanedOut?.find(l => l.player.name === name)?.player : s.squad.find(p => p.name === name);
  expect(row?.openingLoan?.endDate).toBe(name === 'Deyverson' ? '2021-05-31' : '2021-06-30');
  expect(worldRosterOwner(s, row!.worldRosterKey!)).toBe(owner);
  if (!external) expect(row?.loanFrom).toBe(owner);
  expect(buildMarket(open('Arsenal')).some(p => p.name === name)).toBe(false);
  if (!['Palmeiras', 'Atlético Madrid B'].includes(owner)) {
    const parent = open(owner);
    expect(parent.clubName).toBe(owner);
    const deals = parent.loanedOut?.filter(l => l.player.name === name);
    expect(deals?.map(l => l.club)).toEqual([club]);
    expect(parent.squad.some(p => p.name === name)).toBe(false);
    expect(recallLoanedPlayer(parent, deals![0].player.id)).toBeNull();
  }
});
