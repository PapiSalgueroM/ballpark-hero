import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buyPlayer, doorRefusal, exerciseLoanOption, loadCareer, loanIn, marketForScreen,
  payClause, registerLeagueOverrides, startCareer, startNegotiation, transferApproach,
  trimCareer, type CareerState,
} from '@/lib/clubManager';
import { ensureAllEraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const rules = { historicalGermanPyramid: 1, historicalGermanTier: 1, marketFit: true } as const;
const reopen = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
const open = (current = true) => reopen(startCareer('Braunschweig', 'era2005', undefined, undefined,
  undefined, undefined, current ? { ...rules, playerDestinations: 1 } : rules));
const find = (s: CareerState, name: string) => marketForScreen(s).find(p => p.name === name)!;

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('first-german|2005|Braunschweig'));
});
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it('a player who turns down a three-tier drop cannot be bought or put into talks, even from a saved brief', () => {
  const s = open();
  const p = find(s, 'Jens Lehmann');
  expect([s.budget, p.price, p.club]).toEqual([3, 2.7, 'Arsenal']);
  const frozen = JSON.stringify(s);
  const reason = transferApproach(s, p).refusal;
  expect(reason).toContain('Jens Lehmann');
  expect(reason).toContain('Braunschweig');
  expect(doorRefusal(s, p, 'buy')).toBe(reason);
  expect(doorRefusal(s, p, 'talk')).toBe(reason);
  expect(doorRefusal(s, p, 'talk', false)).toBe(reason);
  expect(startNegotiation(s, p)).toBeNull();
  expect(startNegotiation(s, p, false)).toBeNull();
  expect(buyPlayer(s, p)).toBeNull();
  expect(JSON.stringify(s)).toBe(frozen);
  const willing = find(s, 'Darren Anderton');
  expect(transferApproach(s, willing).refusal).toBeNull();
  const signed = buyPlayer(s, willing)!;
  const bought = reopen(signed);
  expect(signed.squad.find(x => x.name === willing.name)).toEqual(bought.squad.find(x => x.name === willing.name));
  expect(bought.budget).toBe(0.3);
  expect(bought.squad.filter(x => x.name === willing.name)).toHaveLength(1);
  expect(bought.playerDestinations).toBe(1);
});

it('a clause can bypass the selling club but cannot force the player to move', () => {
  const s = { ...open(), budget: 100 };
  const p = find(s, 'Michael Essien');
  const reason = transferApproach(s, p).refusal;
  expect(reason).toContain('Michael Essien');
  expect(doorRefusal(s, p, 'clause')).toBe(reason);
  expect(payClause(s, p)).toBeNull();
  expect(s.budget).toBe(100);
  const earlier = { ...open(false), budget: 100 };
  expect(doorRefusal(earlier, p, 'clause')).toBeNull();
  expect(payClause(earlier, p)?.squad.some(x => x.name === p.name)).toBe(true);
});

it('keeps a temporary move possible without selling a buy option the player would reject', () => {
  const s = open();
  const p = find(s, 'Cristiano Ronaldo');
  expect(doorRefusal(s, p, 'loan')).toBeNull();
  const live = loanIn(s, p)!;
  const loan = reopen(live);
  expect(live.squad.find(x => x.name === p.name)).toEqual(loan.squad.find(x => x.name === p.name));
  const player = loan.squad.find(x => x.name === p.name)!;
  expect(player.onLoan).toBe(true);
  expect(player.loanBreakFee).toBeGreaterThan(0);
  expect(player.loanOptionFee).toBeUndefined();
  expect(exerciseLoanOption({ ...loan, budget: 100 }, player.id)).toBeNull();
});

it('does not rewrite earlier careers, negotiations or loan options on reload', () => {
  const s = open(false);
  expect(s.marketFit).toBe(true);
  expect(s.playerDestinations).toBeUndefined();
  const p = find(s, 'Jens Lehmann');
  expect(buyPlayer(s, p)?.budget).toBe(0.3);
  expect(reopen(startNegotiation(s, p)!).negotiation?.player.name).toBe(p.name);
  const loan = reopen(loanIn(s, find(s, 'Cristiano Ronaldo'))!);
  const player = loan.squad.find(x => x.name === 'Cristiano Ronaldo')!;
  expect(player.loanOptionFee).toBeGreaterThan(0);
  const purchase = exerciseLoanOption({ ...loan, budget: 100 }, player.id)!;
  expect(purchase.budget).toBe(100 - player.loanOptionFee!);
  expect(purchase.squad.find(x => x.id === player.id)!.onLoan).toBeUndefined();
});
