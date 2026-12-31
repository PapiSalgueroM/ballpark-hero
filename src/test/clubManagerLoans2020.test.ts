import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, exerciseLoanOption, isAvailable, loadCareer, loanIn, loanOutPlayer,
  oppRosterFor, recallLoanedPlayer, registerLeagueOverrides, releasePlayer, renewContract,
  shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { keyedRng } from '@/lib/keyedRng';
import { OCT_2020 } from '@/data/clubManagerDefenders2020';

const deals = [
  ['Ethan Ampadu', 'Chelsea', 'Sheffield United', '2021-05-31', 'Wales'],
  ['Jeison Murillo', 'Sampdoria', 'Celta Vigo', '2021-06-30', 'Colombia'],
  ['Jesús Vallejo', 'Real Madrid', 'Granada', '2021-06-30', 'Spain'],
  ['Nehuén Pérez', 'Atlético Madrid', 'Granada', '2021-06-30', 'Argentina'],
] as const;

const open = (club: string, previous = false) => startCareer(club, 'era2020',
  undefined, undefined, undefined, undefined, { historicalMatchdayCover: 1, inSeasonRatings: true,
    ...(previous ? { roster2020: OCT_2020 } : { latestRosters: true as const }) });
const reload = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('2020-loans')); });
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it.each(deals)('keeps %s at his borrowing club without surrendering his contract', (name, parent, club, endDate, country) => {
  const outside = reload(open('Arsenal'));
  expect(oppRosterFor(outside, club).filter(p => p.n === name)).toHaveLength(1);
  expect(oppRosterFor(outside, parent).some(p => p.n === name)).toBe(false);
  expect(buildMarket(outside).some(p => p.name === name)).toBe(false);
  const borrower = reload(open(club));
  const owner = reload(open(parent));
  const p = borrower.squad.filter(p => p.name === name);
  expect(p).toHaveLength(1);
  expect(p[0]).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate } });
  expect(isAvailable(p[0])).toBe(true);
  expect(shownNation(borrower.eraId, p[0])).toBe(country);
  expect(renewContract(borrower, p[0].id)).toBeNull();
  expect(releasePlayer(borrower, p[0].id)).toBeNull();
  expect(loanOutPlayer(borrower, p[0].id)).toBeNull();
  expect(exerciseLoanOption(borrower, p[0].id)).toBeNull();
  expect(owner.squad.some(p => p.name === name)).toBe(false);
  const away = owner.loanedOut!.filter(l => l.player.name === name);
  expect(away).toHaveLength(1);
  expect(away[0].club).toBe(club);
  expect(away[0].player.worldRosterKey).toBeTruthy();
  expect(away[0].player.worldRosterKey).toBe(p[0].worldRosterKey);
  away[0].player.rating += 1;
  expect(oppRosterFor(owner, club).find(p => p.n === name)?.r).toBe(away[0].player.rating);
  expect(recallLoanedPlayer(owner, away[0].player.id)).toBeNull();
});

it('does not silently convert a loan into a sale when its ownership records disappear', () => {
  const current = open('Granada');
  delete current.worldRoster;
  expect(reload(current)).toBeNull();
  expect(reload(open('Granada', true))).toBeTruthy();
});

it('rejects a stale Sheffield listing only on the loan-aware edition', () => {
  const old = reload(open('Arsenal', true));
  const card = buildMarket(old).find(p => p.name === 'Ethan Ampadu')!;
  expect(card.club).toBe('Sheffield United');
  expect(buyPlayer(old, card)).not.toBeNull();
  const current = reload(open('Arsenal'));
  expect(buyPlayer(current, card)).toBeNull();
  expect(loanIn(current, card)).toBeNull();
  expect(buildMarket(reload(old))).toContainEqual(card);
});
