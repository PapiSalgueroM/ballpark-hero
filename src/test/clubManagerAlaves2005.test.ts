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
import { ALAVES_2005, alaves05, alavesRoles05 } from '@/data/clubManagerAlaves2005';
import { WEST_HAM_2005 } from '@/data/clubManagerWestHam2005';
import { KAISERSLAUTERN_2005 } from '@/data/clubManagerKaiserslautern2005';
import { TREVISO_2005 } from '@/data/clubManagerTreviso2005';
import { NANCY_2005 } from '@/data/clubManagerNancy2005';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import { estimatedDefenders, latestSquads } from '@/data/clubManagerHistoricalSquads';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, heldPositions, loadCareer,
  loanOutPlayer, oppRosterFor, pickTacticsXI, playNextEntry, recordActualRosterTransfer, registerLeagueOverrides,
  releasePlayer, renewContract, signFreeAgent, startCareer, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner, worldRosterView } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const random = Math.random;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { Math.random = keyedRng('Alavés in September 2005'); });
afterEach(() => { registerLeagueOverrides(null); Math.random = random; });

function open(club: string, previous = false) {
  return startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, inSeasonRatings: true, historicalTransferCover: 1,
    ...(previous ? { historicalRoster: NANCY_2005 } : { historicalRoster: ALAVES_2005 }),
  });
}

function read(state: CareerState) {
  const saved = loadCareer(JSON.stringify(trimCareer(state)));
  expect(saved?.historicalRoster).toBe(state.historicalRoster);
  expect(saved?.historicalTransferCover).toBe(1);
  expect(saved?.budget).toBe(state.budget);
  return saved!;
}

const edition = (club: string) => clubEditions(club).find(e => e.id === 'era2005')!;

it('uses 26 different opening players and keeps shirt changes separate from player identity', () => {
  expect(latestSquads('era2005')).toBe(FRANCE_2005);
  expect(eraRosters('era2005', FRANCE_2005)['Alavés']).toEqual(eraRosters('era2005', BUNDESLIGA_2005)['Alavés']);
  expect(eraRosters('era2005', BUNDESLIGA_2005)['Alavés']).toEqual(eraRosters('era2005', ITALY_2005)['Alavés']);
  expect(eraRosters('era2005', ITALY_2005)['Alavés']).toEqual(eraRosters('era2005', SIENA_2005)['Alavés']);
  expect(eraRosters('era2005', SIENA_2005)['Alavés']).toEqual(eraRosters('era2005', MESSINA_2005)['Alavés']);
  expect(eraRosters('era2005', MESSINA_2005)['Alavés']).toEqual(eraRosters('era2005', BAYER_2005)['Alavés']);
  expect(eraRosters('era2005', BAYER_2005)['Alavés']).toEqual(eraRosters('era2005', EMPOLI_2005)['Alavés']);
  expect(eraRosters('era2005', EMPOLI_2005)['Alavés']).toEqual(eraRosters('era2005', ASCOLI_2005)['Alavés']);
  expect(eraRosters('era2005', ASCOLI_2005)['Alavés']).toEqual(eraRosters('era2005', RACING_2005)['Alavés']);
  expect(eraRosters('era2005', RACING_2005)['Alavés']).toEqual(eraRosters('era2005', GETAFE_2005)['Alavés']);
  expect(eraRosters('era2005', GETAFE_2005)['Alavés']).toEqual(eraRosters('era2005', WEST_HAM_2005)['Alavés']);
  expect(eraRosters('era2005', WEST_HAM_2005)['Alavés']).toEqual(eraRosters('era2005', KAISERSLAUTERN_2005)['Alavés']);
  expect(eraRosters('era2005', KAISERSLAUTERN_2005)['Alavés']).toEqual(eraRosters('era2005', TREVISO_2005)['Alavés']);
  expect(eraRosters('era2005', TREVISO_2005)['Alavés']).toEqual(eraRosters('era2005', ALAVES_2005)['Alavés']);
  const preview = openingSnapshot(edition('Alavés'), ALAVES_2005)!;
  let s = read(open('Alavés'));
  expect(s.historicalRoster).toBe(20050906);
  const players = s.squad.filter(p => !p.isYouth && !p.generated);
  expect(preview.players).toHaveLength(26);
  expect(players).toHaveLength(26);
  for (const field of ['id', 'bdf', 'name', 'shirt'] as const) {
    expect(new Set(alaves05.map(p => p[field])).size).toBe(26);
  }
  for (const row of alaves05) {
    const { name, position, age, nation } = row;
    expect(players.filter(p => p.name === name)).toEqual([expect.objectContaining({ position, age, nation })]);
    const p = players.find(player => player.name === name)!;
    if ('other' in row) expect(p.verifiedPositions).toEqual(row.other);
    expect(preview.players.filter(p => p.name === name)).toEqual([expect.objectContaining({ position, age })]);
  }
  expect(players.filter(p => p.position === 'GK')).toHaveLength(3);
  const formations = FORMATIONS.filter(f => {
    const ids = pickTacticsXI(players, f);
    return new Set(ids).size === 11 && ids.every((id, i) =>
      heldPositions(players.find(p => p.id === id)!).some(pos => f.slots[i].allowed.includes(pos)));
  });
  expect(formations).toHaveLength(15);
  const formationIndex = FORMATIONS.indexOf(formations[0]);
  for (let i = 0; i < 10 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const pool = withUpcomingMatchAvailability(s).squad.filter(p => !p.isYouth && !p.generated);
    const result = playNextEntry({ ...s, formationIndex, xiIds: pickTacticsXI(pool, formations[0]) }, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = result.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  expect(read(s).squad.find(p => p.name === 'Juanito Gutiérrez')?.verifiedPositions).toEqual(['CB']);
});

it('leaves old squads intact and moves only the matched identities with their existing prices', () => {
  const before = eraRosters('era2005', NANCY_2005);
  const current = eraRosters('era2005', ALAVES_2005);
  const old = read(open('Alavés', true));
  expect(old.historicalRoster).toBe(20050905);
  expect(before['Alavés']).toHaveLength(9);
  expect(old.squad.some(p => p.name === 'Pape Sarr')).toBe(true);
  expect(old.squad.some(p => p.name === 'Pape Thiaw')).toBe(true);
  expect(current['Alavés'].some(p => p.n === 'Pape Sarr')).toBe(false);
  for (const club of Object.keys(before)) {
    if (!['Alavés', 'Celta Vigo', 'Osasuna', 'Barcelona', 'Mallorca'].includes(club)) expect(current[club]).toEqual(before[club]);
  }
  expect(current['Real Betis']).toContainEqual(expect.objectContaining({ n: 'Juanito', p: 'CB', a: 28, v: 4.5 }));
  expect(current['Málaga'].some(p => p.n === 'Juanito Gutiérrez')).toBe(false);
  for (const [name, from, to] of [
    ['Poli', 'Mallorca', 'Alavés'], ['Jandro Castro', 'Celta Vigo', 'Alavés'], ['John Aloisi', 'Osasuna', 'Alavés'],
    ['Bernardo Romeo', 'Mallorca', 'Osasuna'], ['Fernando Navarro', 'Barcelona', 'Mallorca'],
  ]) {
    const source = before[from].find(p => p.n === name)!;
    expect(source).toBeDefined();
    expect(current[to]).toContainEqual(expect.objectContaining({ n: name, v: source.v, r: source.r, p: source.p, a: source.a }));
    expect(Object.values(current).flat().filter(p => p.n === name)).toHaveLength(1);
  }
  expect(read(old).squad).toEqual(old.squad);
  expect(read(open('Nancy')).squad.find(p => p.name === 'Monsef Zerka')?.verifiedPositions).toEqual(['RB', 'ST']);
  expect(read(open('Cádiz')).squad.filter(p => p.openingLoan)).toHaveLength(2);
});

it('shows the correct seller, refuses stale cards and preserves extra roles after a purchase', () => {
  const buyer = read(open('Arsenal'));
  const old = read(open('Arsenal', true));
  const market = buildMarket(buyer);
  const prior = buildMarket(old);
  for (const name of ['Pape Sarr', 'Poli', 'John Aloisi', 'Jandro Castro', 'Bernardo Romeo', 'Fernando Navarro', 'Andrija Delibasic']) {
    const card = prior.find(p => p.name === name)!;
    expect(card, name).toBeTruthy();
    expect(buyPlayer(buyer, card), name).toBeNull();
  }
  for (const [name, club] of [['Poli', 'Alavés'], ['John Aloisi', 'Alavés'], ['Jandro Castro', 'Alavés'],
    ['Bernardo Romeo', 'Osasuna'], ['Juanito', 'Real Betis'], ['Juanito Gutiérrez', 'Alavés']]) {
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  }
  const card = market.find(p => p.name === 'Lluís Carreras')!;
  expect(buyPlayer(old, card)).toBeNull();
  const bought = read(buyPlayer(buyer, card)!);
  expect(buyPlayer(bought, card)).toBeNull();
  expect(oppRosterFor(bought, 'Alavés').some(p => p.n === card.name)).toBe(false);
  const p = bought.squad.find(p => p.name === card.name)!;
  expect(p.verifiedPositions).toEqual(['CB', 'CDM']);
  expect(alavesRoles05('Arsenal', 3, { ...p, age: p.age + 3 })).toEqual(['CB', 'CDM']);
  expect(alavesRoles05('Alavés', 0, { ...p, generated: true })).toBeUndefined();
  expect(alavesRoles05('Arsenal', 0, { ...p, worldRosterKey: undefined })).toBeUndefined();
});

it('restores cover from the player identity after a release and a free signing', () => {
  const p = open('Alavés').squad.find(row => row.name === 'Edu Alonso')!;
  const s = recordActualRosterTransfer(open('Arsenal'), {
    ...p, contractYears: 0, verifiedPositions: undefined,
  }, 'Alavés', null, 'release');
  const rec = worldRosterView(s)!.records.find(r => r.origin.name === p.name)!;
  s.freeAgents = [{
    worldRosterKey: rec.key, name: p.name, position: p.position, age: p.age,
    rating: p.rating, value: p.value, reason: 'expired', since: 1,
  }];
  const signed = read(signFreeAgent(s, p.name)!);
  expect(signed.squad.find(row => row.name === p.name)).toMatchObject({ worldRosterKey: rec.key, verifiedPositions: ['RB'] });
  expect(signFreeAgent(signed, p.name)).toBeNull();
});

it('handles Mallorca as both borrower and owner through reload without putting either loan on sale', () => {
  const s = read(open('Mallorca'));
  const p = s.squad.find(row => row.name === 'Fernando Navarro')!;
  expect(p).toMatchObject({ onLoan: true, loanFrom: 'Barcelona', openingLoan: { endDate: '2006-06-30' } });
  expect(worldRosterOwner(s, p.worldRosterKey!)).toBe('Barcelona');
  expect(releasePlayer(s, p.id)).toBeNull();
  expect(loanOutPlayer(s, p.id)).toBeNull();
  expect(renewContract(s, p.id)).toBeNull();
  const away = s.loanedOut!.find(l => l.player.name === 'Andrija Delibasic')!;
  expect(away.club).toBe('Braga');
  expect(worldRosterOwner(s, away.player.worldRosterKey!)).toBe('Mallorca');
  expect(s.squad.some(row => row.name === away.player.name)).toBe(false);
  const market = buildMarket(read(open('Arsenal')));
  expect(market.filter(row => [p.name, away.player.name].includes(row.name))).toEqual([]);
  for (const key of [p.worldRosterKey, away.player.worldRosterKey]) {
    const missing = { ...s, worldRoster: { ...s.worldRoster!, records: s.worldRoster!.records.filter(r => r.key !== key) } };
    expect(loadCareer(JSON.stringify(missing))).toBeNull();
  }
});

it('labels estimates and loans on the comparison for this edition only', () => {
  const players = (club: string) => openingSnapshot(edition(club), ALAVES_2005)!.players;
  expect(openingSnapshot(edition('Mallorca'), NANCY_2005)!.players.every(p => !p.details)).toBe(true);
  const value = (club: string, name: string) => players(club).find(p => p.name === name)!.details;
  expect(value('Alavés', 'Juanito Gutiérrez')).toMatchObject({ value: .243, estimated: false });
  expect(value('Alavés', 'Rodolfo Bodipo')).toMatchObject({ value: .324, estimated: false });
  expect(value('Osasuna', 'Pierre Webó')).toMatchObject({ value: .324, estimated: false });
  expect(value('Mallorca', 'Fernando Navarro')).toMatchObject({ value: 2.3, parent: 'Barcelona', estimated: false });
  expect(value('Cádiz', 'Benjamín')?.parent).toBe('Real Betis');
  expect(value('Nancy', 'Michaël Chrétien')).toMatchObject({ value: .0405, estimated: false });
  for (const [club, count] of [['Alavés', 15], ['Mallorca', 1], ['Nancy', 16], ['Cádiz', 16], ['Osasuna', 2]] as const) {
    const estimates = players(club).filter(p => p.details?.estimated).map(p => p.name);
    expect(estimates).toHaveLength(count);
    // The older edition did not yet include Yordi at Mallorca.
    const current = openingSnapshot(edition(club), GETAFE_2005)!.players.filter(p => p.details?.estimated).map(p => p.name);
    expect(current.sort()).toEqual((club === 'Mallorca' ? [...estimates, 'Yordi'] : estimates).sort());
    expect(current.sort()).toEqual(estimatedDefenders('era2005', club).split(/, | and /).sort());
    if (club === 'Mallorca') expect(estimates).toEqual(['Víctor Casadesús']);
  }
});

it('reproduces the new unquoted prices from the original 2005 sample', () => {
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  const clubs = ERA_LEAGUES.era2005.find(l => l.clubs.includes('Alavés'))!.clubs;
  const lower = [...clubs].sort((a, b) => total(a) - total(b)).slice(0, clubs.length / 2);
  const revised = eraRosters('era2005', ALAVES_2005);
  for (const club of ['Alavés', 'Mallorca']) {
    const estimates = revised[club].filter(p => estimatedDefenders('era2005', club).split(/, | and /).includes(p.n));
    expect(estimates).toHaveLength(club === 'Mallorca' ? 1 : 15);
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
