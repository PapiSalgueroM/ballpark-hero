import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005, bachini05, cozza05, siena05, sienaLoans05 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  acceptBid, generateIncomingBids, playNextEntry, releasePlayer, setTransferStatus, worldRosterFor,
  buildMarket, ensureAllEraRosters, FORMATIONS, heldPositions, januarySpotNotice, loadCareer,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, squadPlacesUsed,
  squadDepartureRefusal, freeAgentsAtCurrentRatings, freeAgentBlock, signFreeAgent, type CareerState,
} from '@/lib/clubManager';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Siena September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = 'Siena', old = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    historicalRoster: old ? MESSINA_2005 : SIENA_2005,
  });
}
function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  expect(copy.budget).toBe(s.budget);
  return copy;
}

it('reserves the new roster for new careers and leaves all earlier registrations intact', () => {
  const before = eraRosters('era2005', MESSINA_2005);
  const snapshot = JSON.stringify(before);
  const after = eraRosters('era2005', SIENA_2005);
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Siena']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Siena']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Siena']).toEqual(eraRosters('era2005', ITALY_2005)['Siena']);
  expect(eraRosters('era2005', ITALY_2005)['Siena']).toEqual(eraRosters('era2005', SIENA_2005)['Siena']);
  expect(Object.keys(after).filter(c => JSON.stringify(after[c]) !== JSON.stringify(before[c]))).toEqual(['Siena']);
  expect(before.Siena).toHaveLength(15);
  expect(after.Siena).toHaveLength(27);
  const old = resume(open('Siena', true));
  expect(old.historicalRoster).toBe(20050915);
  expect(old.squad.filter(p => !p.generated && !p.isYouth)).toHaveLength(15);
  expect(old.squad.some(p => p.openingLoan)).toBe(false);
  expect(old.squad.some(p => p.name === 'Mattia Graffiedi')).toBe(true);
  expect(old.squad.some(p => p.name === 'Douglas Packer')).toBe(false);
  expect(JSON.stringify(before)).toBe(snapshot);
});

it('uses the post-window squad, with no early appearances for Bachini or the January signing', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050916);
  expect(new Set(siena05.map(p => p.shirt)).size).toBe(27);
  expect(new Set(siena05.map(p => p.bdf)).size).toBe(27);
  expect(new Set(s.squad.map(p => p.id)).size).toBe(26);
  expect(s.squad).toHaveLength(26);
  expect(s.squad.some(p => p.generated || p.isYouth || ['Mattia Graffiedi', 'Francesco Cozza', 'Tomás Guzmán', bachini05.name].includes(p.name))).toBe(false);
  for (const row of siena05.filter(p => p.name !== bachini05.name)) {
    const { name, age, position, nation } = row;
    const found = s.squad.filter(p => p.name === name);
    expect(found, name).toMatchObject([{ age, position, nation }]);
    if ('other' in row) expect(heldPositions(found[0])).toEqual(expect.arrayContaining([...row.other]));
  }
  const filled = FORMATIONS.filter(f => {
    const ids = pickTacticsXI(s.squad, f, true);
    expect(new Set(ids).size).toBe(11);
    return ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!).some(pos => f.slots[i].allowed.includes(pos)));
  });
  expect(filled).toHaveLength(3);
});

it('protects all seven loans at Siena and the six Juventus deals on reload', () => {
  const s = resume(open());
  const owner = resume(open('Juventus'));
  expect(s.squad.filter(p => p.openingLoan)).toHaveLength(7);
  expect(sienaLoans05).toHaveLength(7);
  for (const { name, parent, endDate } of sienaLoans05) {
    const player = s.squad.find(p => p.name === name)!;
    expect(player).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate } });
    expect(squadDepartureRefusal(s, player)).toMatch(/on loan to you/);
    const wrong = { ...s, squad: s.squad.map(row => row === player ? { ...row, loanFrom: 'Napoli' } : row) };
    expect(loadCareer(JSON.stringify(trimCareer(wrong)))).toBeNull();
    if (parent === 'Juventus') {
      expect(owner.loanedOut.filter(l => l.player.name === name)).toMatchObject([
        { club: 'Siena', player: { worldRosterKey: player.worldRosterKey } },
      ]);
      const changed = { ...owner, loanedOut: owner.loanedOut.filter(l => l.player.name !== name) };
      expect(loadCareer(JSON.stringify(trimCareer(changed)))).toBeNull();
    }
  }
  expect(s.squad.find(p => p.name === 'Douglas Packer')!.openingLoan?.endDate).toBe('2007-06-30');
  expect(s.squad.find(p => p.name === 'Antonio Mirante')!.openingLoan?.endDate).toBe('2006-06-30');
  expect(s.squad.find(p => p.name === 'Roberto Nanni')!.openingLoan?.endDate).toBe('2006-01-30');
});

it('keeps Cozza at Reggina, where he was registered when the transfer window closed', () => {
  const s = resume(open());
  const borrower = resume(open('Reggina'));
  const away = s.loanedOut.filter(l => l.player.name === cozza05.name);
  expect(away).toHaveLength(1);
  expect(away[0].club).toBe('Reggina');
  expect(borrower.squad.filter(p => p.name === cozza05.name)).toMatchObject([{
    loanFrom: 'Siena', worldRosterKey: away[0].player.worldRosterKey, openingLoan: { endDate: '2006-06-30' },
  }]);
  const unavailable = new Set<string>([cozza05.name, ...sienaLoans05.map(l => l.name), bachini05.name]);
  expect(buildMarket(resume(open('Messina'))).filter(p => unavailable.has(p.name))).toEqual([]);
});

it('lets three free agents sign and holds the last space for October without losing a signing', () => {
  let s = resume(open());
  expect(januarySpotNotice(s)).toMatch(/Bachini.+15 Oct/);
  expect(squadPlacesUsed(s)).toBe(27);
  for (const count of [27, 28, 29]) {
    const free = freeAgentsAtCurrentRatings(s).find(p => !freeAgentBlock(s, p))!;
    expect(free).toBeDefined();
    s = resume(signFreeAgent(s, free.name)!);
    expect(s.squad).toHaveLength(count);
    expect(squadPlacesUsed(s)).toBe(count + 1);
    expect(signFreeAgent(s, free.name)).toBeNull();
  }
  const remaining = freeAgentsAtCurrentRatings(s);
  expect(remaining.some(p => freeAgentBlock(s, p) === 'squadFull')).toBe(true);
  for (const p of remaining) {
    expect(freeAgentBlock(s, p)).toBeTruthy();
    expect(signFreeAgent(s, p.name)).toBeNull();
  }
});

it('registers Bachini just once even after release or sale and reload', () => {
  function play(s: CareerState) {
    const result = playNextEntry(s, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    return resume(result.state);
  }
  let s = open();
  for (let n = 0; n < 16 && !s.squad.some(p => p.name === bachini05.name); n++) s = play(s);
  const left = s.squad.find(p => p.name === bachini05.name)!;
  expect(left.contractYears).toBe(2);
  expect(left.wage).toBeGreaterThan(0);
  const released = play(resume(releasePlayer(s, left.id)!));
  expect(released.squad.some(p => p.name === left.name)).toBe(false);
  const free = freeAgentsAtCurrentRatings(released).filter(p => p.name === left.name);
  expect(free).toHaveLength(1);
  expect(freeAgentBlock(released, free[0])).toBe('releasedByYou');
  expect(signFreeAgent(released, left.name)).toBeNull();
  for (let n = 0; n < 32 && s.transferWindow !== 'january'; n++) s = play(s);
  expect(s.transferWindow).toBe('january');
  const listed = setTransferStatus(s, left.id, 'listed');
  for (let n = 0; n < 100; n++) {
    const state = structuredClone(listed);
    generateIncomingBids(state, true);
    const offer = state.incomingBids.find(b => b.playerId === left.id && !b.loan);
    if (!offer) continue;
    const sold = acceptBid(state, left.id);
    if (!sold) continue;
    const next = play(resume(sold));
    expect(next.squad.some(p => p.name === left.name)).toBe(false);
    expect(worldRosterFor(next, offer.club).filter(p => p.n === left.name)).toHaveLength(1);
    return;
  }
  throw new Error('No permanent offer received for Bachini');
});
