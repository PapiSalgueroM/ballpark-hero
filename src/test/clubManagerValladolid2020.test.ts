import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, loanIn, loadCareer, oppRosterFor,
  recallLoanedPlayer, registerLeagueOverrides, startCareer, trimCareer,
} from '@/lib/clubManager';
import { EIBAR_2020 } from '@/data/clubManagerLoans2020';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

function open(club: string, previous = false) {
  const career = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1, inSeasonRatings: true,
    ...(previous ? { roster2020: EIBAR_2020 } : { latestRosters: true as const }),
  });
  return loadCareer(JSON.stringify(trimCareer(career)))!;
}

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('valladolid-october')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it('opens with two keepers, five centre-backs and the Benfica loan', () => {
  const home = open('Valladolid');
  const visitors = oppRosterFor(open('Arsenal'), 'Valladolid').filter(p => !p.g);
  expect(visitors).toHaveLength(24);
  expect(home.squad.map(p => p.name).sort()).toEqual(visitors.map(p => p.n).sort());
  expect(home.squad.filter(p => p.position === 'GK')).toHaveLength(2);
  expect(home.squad.filter(p => p.position === 'CB').map(p => p.name).sort()).toEqual([
    'Javi Sánchez', 'Kiko Olivas', 'Bruno González', 'Joaquín Fernández', 'Jawad El Yamiq',
  ].sort());
  const jota = home.squad.find(p => p.name === 'Jota')!;
  expect(jota).toMatchObject({ loanFrom: 'Benfica', openingLoan: { endDate: '2021-06-30' } });
  expect(heldPositions(jota)).toEqual(['LW', 'RW']);
  expect(worldRosterOwner(home, jota.worldRosterKey!)).toBe('Benfica');
});

it('moves the three permanent registrations and rejects four stale offers', () => {
  const club = open('Arsenal'), old = buildMarket(open('Arsenal', true));
  const market = buildMarket(club);
  for (const [name, to] of [['Enes Ünal', 'Getafe'], ['Sandro Ramírez', 'Huesca'],
    ['Matheus Fernandes', 'Barcelona'], ['Pedro Porro']]) {
    const offer = old.find(p => p.name === name)!;
    expect(offer.club).toBe('Valladolid');
    expect(buyPlayer(club, offer)).toBeNull();
    expect(loanIn(club, offer)).toBeNull();
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(to ? [to] : []);
    if (to) expect(open(to).squad.filter(p => p.name === name)).toHaveLength(1);
  }
  expect(market.some(p => p.name === 'Jota')).toBe(false);
});

it('keeps Porro under contract at City through both seasons at Sporting', () => {
  const city = open('Manchester City');
  const loan = city.loanedOut?.find(l => l.player.name === 'Pedro Porro')!;
  expect(loan).toMatchObject({ club: 'Sporting CP', player: { age: 20, openingLoan: { endDate: '2022-06-30' } } });
  expect(loan.player.contractYears).toBeGreaterThanOrEqual(3);
  expect(recallLoanedPlayer(city, loan.player.id)).toBeNull();
  expect(worldRosterOwner(city, loan.player.worldRosterKey!)).toBe('Manchester City');
  expect(city.squad.some(p => p.name === 'Pedro Porro')).toBe(false);
});
