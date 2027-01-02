import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { BRESCIA_2010, brescia10, estimatesBrescia10 } from '@/data/clubManagerBrescia2010';
import { DEFENCES_2010 } from '@/data/clubManagerBackLines2010';
import { FRANCE_2010 } from '@/data/clubManagerFrance2010';
import { TOULOUSE_2010 } from '@/data/clubManagerToulouse2010';
import { SOCHAUX_2010 } from '@/data/clubManagerSochaux2010';
import { BUNDESLIGA_2010 } from '@/data/clubManagerBundesliga2010';
import { BARI_2010 } from '@/data/clubManagerBari2010';
import { TRANSFERS_2010 } from '@/data/clubManagerTransfers2010';
import { UDINESE_2010 } from '@/data/clubManagerUdinese2010';
import { SPAIN_2010 } from '@/data/clubManagerSpain2010';
import { SUNDERLAND_2010 } from '@/data/clubManagerSunderland2010';
import { BLACKPOOL_2010 } from '@/data/clubManagerBlackpool2010';
import { latestSquads, revisionFor } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, heldPositions, loadCareer, oppRosterFor,
  pickTacticsXI, registerLeagueOverrides, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Brescia 2010'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(club: string, old = false) {
  return startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, marketFit: true,
    ...(old ? { historicalRoster: DEFENCES_2010, historicalTransferCover: 1 as const } : { historicalRoster: BRESCIA_2010, historicalTransferCover: 1 as const }),
  });
}

function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy?.historicalRoster).toBe(s.historicalRoster);
  expect(copy.budget).toBe(s.budget);
  expect(copy.squad.map(p => [p.id, p.worldRosterKey])).toEqual(s.squad.map(p => [p.id, p.worldRosterKey]));
  return copy;
}

it('keeps all earlier registrations and restricts the new squad to Brescia in 2010', () => {
  const old = eraRosters('era2010', DEFENCES_2010);
  const snapshot = JSON.stringify(old);
  const prior = open('Brescia', true);
  const current = eraRosters('era2010', BRESCIA_2010);
  expect(revisionFor('era2010', BLACKPOOL_2010)).toBe(BLACKPOOL_2010);
  expect(revisionFor('era2010', SUNDERLAND_2010)).toBe(SUNDERLAND_2010);
  expect(revisionFor('era2010', SPAIN_2010)).toBe(SPAIN_2010);
  expect(revisionFor('era2010', UDINESE_2010)).toBe(UDINESE_2010);
  expect(revisionFor('era2010', TRANSFERS_2010)).toBe(TRANSFERS_2010);
  expect(revisionFor('era2010', BARI_2010)).toBe(BARI_2010);
  expect(revisionFor('era2010', BUNDESLIGA_2010)).toBe(BUNDESLIGA_2010);
  expect(revisionFor('era2010', SOCHAUX_2010)).toBe(SOCHAUX_2010);
  expect(revisionFor('era2010', TOULOUSE_2010)).toBe(TOULOUSE_2010);
  expect(latestSquads('era2010')).toBe(FRANCE_2010);
  expect(revisionFor('era2010', BRESCIA_2010)).toBe(BRESCIA_2010);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(current[c]))).toEqual(['Brescia']);
  const saved = resume(prior);
  expect(saved.historicalRoster).toBe(DEFENCES_2010);
  expect(saved.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(10);
  expect(saved.squad.some(p => p.name === 'Nicola Leali')).toBe(false);
  expect(JSON.stringify(old)).toBe(snapshot);
});

it('matches the September preview, including both opening keepers and Leali', () => {
  const entry = clubEditions('Brescia').find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, BRESCIA_2010)!;
  const s = resume(open('Brescia'));
  expect(s.historicalRoster).toBe(BRESCIA_2010);
  expect(s.squad).toHaveLength(27);
  expect(preview.players).toHaveLength(27);
  expect(new Set(brescia10.map(r => r.shirt)).size).toBe(27);
  expect(new Set(brescia10.map(r => r.bdf)).size).toBe(27);
  expect(estimatesBrescia10.size).toBe(11);
  expect(s.squad.filter(p => p.generated || p.isYouth || p.openingLoan)).toHaveLength(0);
  for (const { name, position, nation, age } of brescia10) {
    expect(s.squad.filter(p => p.name === name)).toMatchObject([{ name, position, nation, age }]);
    expect(preview.players.filter(p => p.name === name)).toMatchObject([{
      name, position, age, details: { estimated: estimatesBrescia10.has(name) },
    }]);
  }
  expect(s.squad.filter(p => p.position === 'GK').map(p => p.name).sort())
    .toEqual(['Matteo Sereni', 'Michele Arcari', 'Nicola Leali']);
  for (const winter of ['Cristiano Zanetti', 'Davide Lanzafame', 'Jonathas', 'Pietro Accardi', 'Juan Antonio']) {
    expect(s.squad.some(p => p.name === winter)).toBe(false);
  }
});

it('finds eleven different players in their recorded positions', () => {
  const s = resume(open('Brescia'));
  for (const row of brescia10) {
    const player = s.squad.find(p => p.name === row.name)!;
    if ('other' in row) expect(heldPositions(player)).toEqual(expect.arrayContaining([...row.other]));
  }
  const complete = FORMATIONS.filter(formation => {
    const ids = pickTacticsXI(s.squad, formation, true);
    expect(new Set(ids).size).toBe(11);
    return ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!)
      .some(pos => formation.slots[i].allowed.includes(pos)));
  });
  expect(complete).toHaveLength(17);
});

it('carries both fullback roles and both midfield flanks through a transfer and reload', () => {
  const s = resume(open('Arsenal'));
  const card = buildMarket(s).find(p => p.name === 'Gaetano Berardi' && p.club === 'Brescia')!;
  expect(card).toBeTruthy();
  const next = resume(buyPlayer(s, card)!);
  const signed = next.squad.find(p => p.name === card.name)!;
  expect(heldPositions(signed)).toEqual(expect.arrayContaining(['RB', 'LB', 'LM', 'RM', 'CM']));
  expect(oppRosterFor(next, 'Brescia').some(p => p.n === card.name)).toBe(false);
  expect(buyPlayer(next, card)).toBeNull();
});
