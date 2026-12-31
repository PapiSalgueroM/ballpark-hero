import { FRANCE_2005 } from '@/data/clubManagerFrance2005';
import { BUNDESLIGA_2005 } from '@/data/clubManagerBundesliga2005';
import { ITALY_2005 } from '@/data/clubManagerItaly2005';
import { SIENA_2005 } from '@/data/clubManagerSiena2005';
import { MESSINA_2005 } from '@/data/clubManagerMessina2005';
import { BAYER_2005 } from '@/data/clubManagerLeverkusen2005';
import { EMPOLI_2005 } from '@/data/clubManagerEmpoli2005';
import { ASCOLI_2005 } from '@/data/clubManagerAscoli2005';
import { RACING_2005 } from '@/data/clubManagerRacing2005';
import { GETAFE_2005 } from '@/data/clubManagerGetafe2005';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { WEST_HAM_2005 } from '@/data/clubManagerWestHam2005';
import { KAISERSLAUTERN_2005, kaiserslautern05, kaiserslauternRoles05 } from '@/data/clubManagerKaiserslautern2005';
import { TREVISO_2005 } from '@/data/clubManagerTreviso2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders, latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  oppRosterFor, pickTacticsXI, playNextEntry, recordActualRosterTransfer, registerLeagueOverrides,
  signFreeAgent, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const club = 'Kaiserslautern', opponent = 'Schalke 04';
const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Kaiserslautern 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(name = club, before = false) {
  return startCareer(name, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    ...(before ? { historicalRoster: TREVISO_2005 } : { historicalRoster: KAISERSLAUTERN_2005 }),
  });
}

function resume(s: CareerState) {
  const copy = loadCareer(JSON.stringify(trimCareer(s)))!;
  expect(copy.historicalRoster).toBe(s.historicalRoster);
  expect(copy.trevisoKeepers).toBe(s.trevisoKeepers);
  expect(copy.budget).toBe(s.budget);
  expect(copy.squad.map(p => p.id)).toEqual(s.squad.map(p => p.id));
  return copy;
}

it('loads both editions with their own prices, player lists and winter agreement', () => {
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', ITALY_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', ITALY_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', SIENA_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', SIENA_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', MESSINA_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', MESSINA_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', BAYER_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', BAYER_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', EMPOLI_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', EMPOLI_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', ASCOLI_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', ASCOLI_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', RACING_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', RACING_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', GETAFE_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', GETAFE_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', WEST_HAM_2005)['Kaiserslautern']);
  expect(eraRosters('era2005', WEST_HAM_2005)['Kaiserslautern']).toEqual(eraRosters('era2005', KAISERSLAUTERN_2005)['Kaiserslautern']);
  const old = eraRosters('era2005', TREVISO_2005);
  const frozen = JSON.stringify(old);
  const fresh = eraRosters('era2005', KAISERSLAUTERN_2005);
  expect(Object.keys(old).filter(c => JSON.stringify(old[c]) !== JSON.stringify(fresh[c])).sort()).toEqual([club, opponent]);
  const saved = resume(open(club, true));
  expect(saved.historicalRoster).toBe(20050907);
  expect(saved.trevisoKeepers).toBe('scheduled');
  expect(saved.squad.filter(p => !p.isYouth && !p.generated)).toHaveLength(15);
  expect(saved.squad.find(p => p.name === 'Sebastiao')).toBeDefined();
  expect(saved.squad.find(p => p.name === 'Halil Altıntop')?.value).toBe(3.8);
  expect(saved.squad.some(p => p.name === 'Carsten Jancker')).toBe(false);
  expect(JSON.stringify(old)).toBe(frozen);
  for (const before of [true, false]) {
    const s = resume(open('Treviso', before));
    expect(s.squad).toHaveLength(28);
    expect(s.squad.filter(p => p.openingLoan)).toHaveLength(6);
    expect(s.trevisoKeepers).toBe('scheduled');
    expect(loadCareer(JSON.stringify({ ...s, trevisoKeepers: undefined }))).toBeNull();
  }
});

it('matches the registered squad including unused players at the bottom of the list', () => {
  const s = resume(open());
  expect(s.historicalRoster).toBe(20050908);
  expect(s.squad).toHaveLength(27);
  expect(s.squad.filter(p => p.generated || p.isYouth || p.openingLoan)).toHaveLength(0);
  expect(s.squad.filter(p => p.position === 'GK')).toHaveLength(3);
  expect(new Set(kaiserslautern05.map(p => p.shirt)).size).toBe(27);
  for (const row of kaiserslautern05) {
    const { name, age, position, nation } = row;
    const found = s.squad.filter(p => p.name === name);
    expect(found, name).toHaveLength(1);
    expect(found[0]).toMatchObject({ name, age, position, nation });
    if ('other' in row) expect(found[0].verifiedPositions).toEqual(row.other);
  }
  for (const who of ['Matthias Henn', 'Daniel Damm', 'Michael Lehmann', 'Berkant Göktan', 'Carsten Jancker']) {
    expect(s.squad.some(p => p.name === who)).toBe(true);
  }
  for (const who of ['Daniel Halfar', 'Sebastian Reinert', 'Jon Inge Høiland', 'Sebastiao', 'Ioannis Amanatidis']) {
    expect(s.squad.some(p => p.name === who)).toBe(false);
  }
  const away = oppRosterFor(resume(open(opponent)), club);
  expect(away.filter(p => !p.g).map(p => p.n).sort()).toEqual(s.squad.map(p => p.name).sort());
});

it('uses recorded roles to cover all 17 formations and plays through a real league result', () => {
  let s = open();
  expect(FORMATIONS).toHaveLength(17);
  for (const formation of FORMATIONS) {
    for (const fresh of [true, false]) {
      const ids = pickTacticsXI(s.squad, formation, fresh);
      expect(new Set(ids).size).toBe(11);
      expect(ids.every((id, i) => heldPositions(s.squad.find(p => p.id === id)!)
        .some(pos => formation.slots[i].allowed.includes(pos)))).toBe(true);
    }
  }
  for (let i = 0; i < 15 && !s.table.some(r => r.w + r.d + r.l); i++) {
    const result = playNextEntry(s, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = resume(result.state);
  }
  expect(s.table.some(r => r.w + r.d + r.l)).toBe(true);
  expect(s.squad.find(p => p.name === 'Ingo Hertzsch')?.verifiedPositions).toEqual(['RB']);
});

it('shows the four dated quotes, including the lower two to the pound, on the correct teams', () => {
  const snapshot = (name: string, before = false) =>
    openingSnapshot(clubEditions(name).find(e => e.id === 'era2005')!, before ? TREVISO_2005 : KAISERSLAUTERN_2005)!.players;
  const now = snapshot(club);
  expect(now.filter(p => p.details?.estimated)).toHaveLength(12);
  expect(snapshot(club, true).filter(p => p.details?.estimated)).toHaveLength(0);
  for (const [name, who, value] of [
    [club, 'Axel Bellinghausen', .06075], [club, 'Matthias Henn', .0405],
    [club, 'Halil Altıntop', 2.2275], [opponent, 'Hamit Altıntop', 1.782],
  ] as const) {
    expect(snapshot(name).find(p => p.name === who)?.details).toMatchObject({ value, estimated: false });
    expect(resume(open(name)).squad.find(p => p.name === who)?.value).toBe(value);
  }
  const siblings = buildMarket(open('Arsenal')).filter(p => p.name.endsWith(' Altıntop'));
  expect(siblings.map(p => [p.name, p.club]).sort()).toEqual([['Halil Altıntop', club], ['Hamit Altıntop', opponent]]);
});

it('rejects superseded offers and carries positions through a transfer without duplicating the seller', () => {
  const old = open('Arsenal', true);
  const buyer = open('Arsenal');
  const current = buildMarket(buyer);
  const stale = buildMarket(old);
  for (const name of ['Sebastiao', 'Hamit Altıntop', 'Halil Altıntop', 'Axel Bellinghausen']) {
    const row = stale.find(p => p.name === name)!;
    expect(row, name).toBeDefined();
    expect(buyPlayer(buyer, row), name).toBeNull();
  }
  const row = current.find(p => p.name === 'Ingo Hertzsch')!;
  expect(buyPlayer(old, row)).toBeNull();
  const legacy = startCareer('Arsenal', 'era2005');
  expect(buyPlayer(legacy, row)).toBeNull();
  for (const before of [legacy, old]) {
    const own = buildMarket(before).find(p => p.name === 'Halil Altıntop')!;
    expect(buyPlayer(before, own)?.squad.find(p => p.name === own.name)?.value).toBe(3.8);
    expect(buyPlayer(before, current.find(p => p.name === own.name)!)).toBeNull();
  }
  const bought = resume(buyPlayer(buyer, row)!);
  expect(buyPlayer(bought, row)).toBeNull();
  expect(oppRosterFor(bought, club).some(p => p.n === row.name)).toBe(false);
  const player = bought.squad.find(p => p.name === row.name)!;
  expect(player.verifiedPositions).toEqual(['RB']);
  expect(kaiserslauternRoles05('Arsenal', 2, { ...player, age: player.age + 2 })).toEqual(['RB']);
  expect(kaiserslauternRoles05(club, 0, { ...player, generated: true })).toBeUndefined();
  expect(kaiserslauternRoles05('Arsenal', 0, { ...player, worldRosterKey: undefined })).toBeUndefined();
});

it('recovers the right twin and his position cover on a free signing after expiry', () => {
  const p = open().squad.find(row => row.name === 'Halil Altıntop')!;
  const s = recordActualRosterTransfer(open('Arsenal'), {
    ...p, contractYears: 0, verifiedPositions: undefined,
  }, club, null, 'release');
  const rec = worldRosterView(s)!.records.find(r => r.origin.name === p.name)!;
  s.freeAgents = [{
    worldRosterKey: rec.key, name: p.name, position: p.position, age: p.age,
    rating: p.rating, value: p.value, reason: 'expired', since: 1,
  }];
  const signed = resume(signFreeAgent(s, p.name)!);
  expect(signed.squad.find(row => row.name === p.name)).toMatchObject({ worldRosterKey: rec.key, verifiedPositions: ['ST', 'RW'] });
  expect(signFreeAgent(signed, p.name)).toBeNull();
  expect(buildMarket(signed).find(row => row.name === 'Hamit Altıntop')?.club).toBe(opponent);
});

it('reproduces the new unquoted prices from the original 2005 sample', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Kaiserslautern'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const revised = eraRosters('era2005', KAISERSLAUTERN_2005);
  for (const club of ['Kaiserslautern']) {
    const estimates = revised[club].filter(p => estimatedDefenders('era2005', club).split(/, | and /).includes(p.n));
    expect(estimates).toHaveLength(12);
    for (const row of estimates) {
      const ratios = (teams: string[], gap: number) => teams.flatMap(c => raw[c]
        .filter(p => p.p === row.p && Math.abs(p.a - row.a) <= gap).map(p => p.v / mid(c)));
      let peers: number[] = [];
      for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
      if (peers.length < 6) peers = ratios(Object.keys(raw), 3);
      expect(peers.length).toBeGreaterThanOrEqual(6);
      expect(row.v, row.n).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
    }
  }
});
