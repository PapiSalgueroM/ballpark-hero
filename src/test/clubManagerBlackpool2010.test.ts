import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BLACKPOOL_2010, blackpool10, estimatesPool10, varney10 } from '@/data/clubManagerBlackpool2010';
import { CESENA_2010 } from '@/data/clubManagerCesena2010';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import {
  buildMarket, ensureAllEraRosters, exerciseLoanOption, FORMATIONS, heldPositions, isPartialClub,
  januarySpotNotice, squadPlacesUsed, loadCareer, pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, upcomingLoanReturns,
} from '@/lib/clubManager';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Blackpool 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Blackpool', old = false) {
  const s = startCareer(name, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true,
    ...(old ? { historicalRoster: CESENA_2010, historicalTransferCover: 1 as const } : { historicalRoster: BLACKPOOL_2010, historicalTransferCover: 1 as const }),
  });
  return loadCareer(JSON.stringify(trimCareer(s)))!;
}

it('updates just Blackpool without rewriting a returning manager’s squad', () => {
  const old = eraRosters('era2010', CESENA_2010);
  const fresh = eraRosters('era2010', BLACKPOOL_2010);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(fresh[c]))).toEqual(['Blackpool']);
  const s = open('Blackpool', true);
  expect(s.historicalRoster).toBe(CESENA_2010);
  expect(isPartialClub('Blackpool', s.eraId, s.historicalRoster)).toBe(true);
  expect(s.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(10);
  expect(upcomingLoanReturns(s)).toEqual([]);
});

it('matches the preview and fills 17 formations without generated cover', () => {
  const s = open();
  expect(s.historicalRoster).toBe(BLACKPOOL_2010);
  const entry = clubEditions('Blackpool').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, s.historicalRoster)!;
  expect(preview.partial).toBe(false);
  expect(estimatesPool10.size).toBe(17);
  expect(new Set(blackpool10.map(r => r[1])).size).toBe(30);
  expect(s.squad).toHaveLength(30);
  for (const [, , name, position, nation, age, , roles] of blackpool10) {
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ position, nation, age });
    expect(heldPositions(player)).toEqual([position, ...roles ?? []]);
    expect(preview.players.find(p => p.name === name)?.details)
      .toMatchObject({ value: player.value, estimated: estimatesPool10.has(name) });
  }
  for (const f of FORMATIONS) {
    const ids = pickTacticsXI(s.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    ids.forEach((id, i) => expect(heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => f.slots[i].allowed.includes(pos))).toBe(true));
  }
});

it('reserves Varney for Derby and rejects an early return on reload', () => {
  const s = open();
  expect(upcomingLoanReturns(s)).toEqual([varney10]);
  const derby = open('Derby County');
  expect(januarySpotNotice(derby)).toBe('Last spot held for Luke Varney until 31 May.');
  expect(squadPlacesUsed(derby)).toBe(derby.squad.length + 1);
  const loan = s.squad.find(p => p.name === varney10.name)!;
  expect(loan.loanFrom).toBe('Derby County');
  expect(loan.openingLoan?.endDate).toBe('2011-05-31');
  expect(exerciseLoanOption(s, loan.id)).toBeNull();
  expect(buildMarket(open('Arsenal')).some(p => p.name === loan.name)).toBe(false);
  expect(loadCareer(JSON.stringify({ ...trimCareer(s), cesenaReturns10: 1 }))).toBeNull();
});
