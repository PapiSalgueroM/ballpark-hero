import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DEFENCES_2010, backLines10, loans10, estimatedPlayers10 } from '@/data/clubManagerBackLines2010';
import { SEPT_2010 } from '@/data/clubManagerHistoricalSquads';
import { ERA2010_ROSTERS as raw } from '@/data/clubManagerEra2010';
import {
  autoPickXI, buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, loadCareer, oppRosterFor,
  playNextEntry, registerLeagueOverrides, startCareer, startNextSeason, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const open = (club: string, old = false) => startCareer(club, 'era2010', undefined, undefined, undefined, undefined, {
  historicalMatchdayCover: 1, inSeasonRatings: true,
  ...(old ? { historicalRoster: SEPT_2010 } : { historicalRoster: DEFENCES_2010, historicalTransferCover: 1 as const }),
});

function read(s: CareerState) {
  const saved = loadCareer(JSON.stringify(trimCareer(s)));
  expect(saved?.historicalRoster).toBe(s.historicalRoster);
  return saved!;
}

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('2010 registrations')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each(Object.entries(backLines10))('carries the opening %s registrations through a league match', (club, rows) => {
  const entry = clubEditions(club).find(e => e.id === 'era2010')!;
  const preview = openingSnapshot(entry, DEFENCES_2010)!;
  let s = read(open(club));
  expect(s.historicalRoster).toBe(DEFENCES_2010);
  expect(s.historicalTransferCover).toBe(1);
  for (const [, name, position, nation, age, , starts, roles] of rows) {
    expect(starts).toBeGreaterThan(0);
    expect(preview.players.filter(p => p.name === name && p.position === position)).toHaveLength(1);
    const list = s.squad.filter(p => p.name === name);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ position, age, nation });
    expect(list[0].generated).toBeFalsy();
    if (roles) expect(list[0].verifiedPositions).toEqual(expect.arrayContaining([...roles]));
  }
  for (let i = 0; i < 10 && !s.table.some(t => t.w + t.d + t.l); i++) {
    const xiIds = autoPickXI(withUpcomingMatchAvailability(s).squad, FORMATIONS[s.formationIndex], true);
    const result = playNextEntry({ ...s, xiIds }, { skipHalftime: true });
    expect(result.blocked).toBeFalsy();
    s = result.state;
  }
  expect(s.table.some(t => t.w + t.d + t.l)).toBe(true);
  const saved = read(s);
  for (const [, name] of rows) expect(saved.squad.filter(p => p.name === name)).toHaveLength(1);
});

it('reproduces each disclosed estimate from same-season peers', () => {
  const revised = eraRosters('era2010', DEFENCES_2010);
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  for (const [club, rows] of Object.entries(backLines10)) {
    const league = ERA_LEAGUES.era2010.find(l => l.clubs.includes(club))!;
    const lower = [...league.clubs].sort((a, b) => total(a) - total(b)).slice(0, league.clubs.length / 2);
    for (const [, name, position, , age, quote] of rows) {
      if (typeof quote !== 'number') {
        expect(quote[1] <= '09-01').toBe(true);
        continue;
      }
      const ratios = (clubs: string[], gap: number) => clubs.flatMap(c => raw[c]
        .filter(p => p.p === position && Math.abs(p.a - age) <= gap).map(p => p.v / mid(c)));
      let peers: number[] = [];
      for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
      if (peers.length < 6) {
        // No Serie A keeper in this sample was close to Antonioli's age.
        expect(name).toBe('Francesco Antonioli');
        peers = ratios(Object.keys(raw), 3);
      }
      expect(peers.length).toBeGreaterThanOrEqual(6);
      expect(quote).toBe(Math.round(mid(club) * median(peers) * 10) / 10);
      expect(revised[club].find(p => p.n === name)?.v).toBe(quote);
      expect(estimatedPlayers10(club)).toContain(name);
    }
  }
});

it.each(loans10)('keeps $name with the borrower and off the market', loan => {
  const s = read(open(loan.club));
  const p = s.squad.find(p => p.name === loan.name)!;
  expect(p).toMatchObject({ onLoan: true, loanFrom: loan.parent, openingLoan: { endDate: loan.endDate } });
  expect(worldRosterOwner(s, p.worldRosterKey!)).toBe(loan.parent);
  const buyer = read(open('Arsenal'));
  expect(buildMarket(buyer).some(p => p.name === loan.name)).toBe(false);
  expect(oppRosterFor(buyer, loan.club).filter(p => p.n === loan.name)).toHaveLength(1);
  delete s.worldRoster;
  expect(loadCareer(JSON.stringify(s))).toBeNull();
});

it('keeps Torres on loan at Levante through the first summer only', () => {
  const start = read(open('Levante'));
  const second = read(startNextSeason(start));
  const players = second.squad.filter(p => p.name === 'Xavi Torres');
  expect(players).toHaveLength(1);
  expect(players[0]).toMatchObject({ age: 24, onLoan: true, loanFrom: 'Málaga', openingLoan: { endDate: '2012-06-30' } });
  expect(worldRosterOwner(second, players[0].worldRosterKey!)).toBe('Málaga');
  expect(buildMarket(second).some(p => p.name === 'Xavi Torres')).toBe(false);
  const third = read(startNextSeason(second));
  expect(third.squad.some(p => p.name === 'Xavi Torres')).toBe(false);
  expect(buildMarket(third).filter(p => p.name === 'Xavi Torres').map(p => p.club)).toEqual(['Málaga']);
});

it('keeps older registrations and rejects stale bids across opening editions', () => {
  const old = read(open('Arsenal', true));
  const fresh = read(open('Arsenal'));
  expect(old.historicalRoster).toBe(201009);
  expect(old.historicalTransferCover).toBeUndefined();
  expect(loadCareer(JSON.stringify({ ...old, historicalTransferCover: 1 }))).toBeNull();
  const previous = buildMarket(old);
  const market = buildMarket(fresh);
  for (const [name, from, to] of [
    ['Diego Cavalieri', 'Liverpool', 'Cesena'], ['Gustavo Munúa', 'Málaga', 'Levante'],
    ['Hamer Bouazza', 'Blackpool', 'Arles-Avignon'], ['Pau Cendrós', 'Levante', 'Mallorca'],
    ['Valdo', 'Málaga', 'Levante'], ['Lolo', 'Sevilla', 'Osasuna'],
    ['Roberto', 'Zaragoza', ''], ['Juan Pablo Carrizo', 'Zaragoza', ''], ['Xavi Torres', 'Málaga', ''],
  ]) {
    const card = previous.find(p => p.name === name && p.club === from)!;
    expect(card).toBeTruthy();
    expect(buyPlayer(fresh, card)).toBeNull();
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(to ? [to] : []);
  }
  const card = market.find(p => p.name === 'Nicola Belmonte')!;
  const next = read(buyPlayer(fresh, card)!);
  expect(next.squad.find(p => p.name === card.name)?.verifiedPositions).toEqual(expect.arrayContaining(['LB', 'RB']));
  expect(oppRosterFor(next, 'Bari').some(p => p.n === card.name)).toBe(false);
  expect(buyPlayer(next, card)).toBeNull();
});
