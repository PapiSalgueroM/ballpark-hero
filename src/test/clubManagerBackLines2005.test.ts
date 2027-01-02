import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DEFENCES_2005, backLines05, loans05, estimatedPlayers05 } from '@/data/clubManagerBackLines2005';
import { SEPT_2005 } from '@/data/clubManagerHistoricalSquads';
import { ERA2005_ROSTERS as raw } from '@/data/clubManagerEra2005';
import {
  autoPickXI, buildMarket, buyPlayer, ensureAllEraRosters, ERA_LEAGUES, FORMATIONS, loadCareer, oppRosterFor,
  playNextEntry, registerLeagueOverrides, startCareer, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { eraRosters } from '@/lib/clubManagerEras';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const open = (club: string, old = false) => startCareer(club, 'era2005', undefined, undefined, undefined, undefined, {
  historicalMatchdayCover: 1, inSeasonRatings: true,
  ...(old ? { historicalRoster: SEPT_2005 } : { historicalRoster: DEFENCES_2005, historicalTransferCover: 1 as const }),
});

function read(s: CareerState) {
  const saved = loadCareer(JSON.stringify(trimCareer(s)));
  expect(saved?.historicalRoster).toBe(s.historicalRoster);
  return saved!;
}

beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('2005 registrations')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each(Object.entries(backLines05))('carries the opening %s registrations through a league match', (club, rows) => {
  const entry = clubEditions(club).find(e => e.id === 'era2005')!;
  const preview = openingSnapshot(entry, DEFENCES_2005)!;
  let s = read(open(club));
  expect(s.historicalRoster).toBe(DEFENCES_2005);
  expect(s.historicalTransferCover).toBe(1);
  for (const [, name, position, nation, age, , starts] of rows) {
    expect(starts).toBeGreaterThan(0);
    expect(preview.players.filter(p => p.name === name && p.position === position)).toHaveLength(1);
    const list = s.squad.filter(p => p.name === name);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ position, age, nation });
    expect(list[0].generated).toBeFalsy();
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
  const revised = eraRosters('era2005', DEFENCES_2005);
  const median = (values: number[]) => {
    values.sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return values.length % 2 ? values[i] : (values[i - 1] + values[i]) / 2;
  };
  const mid = (c: string) => median(raw[c].map(p => p.v));
  const total = (c: string) => raw[c].reduce((sum, p) => sum + p.v, 0);
  for (const [club, rows] of Object.entries(backLines05)) {
    const league = ERA_LEAGUES.era2005.find(l => l.clubs.includes(club))!;
    const lower = [...league.clubs].sort((a, b) => total(a) - total(b)).slice(0, league.clubs.length / 2);
    for (const [, name, position, , age, quote] of rows) {
      if (typeof quote === 'string') {
        const source = raw[quote].find(p => p.n === name)!;
        expect(source).toBeTruthy();
        expect(revised[club].find(p => p.n === name)?.v).toBe(source.v);
        continue;
      }
      if (typeof quote !== 'number') {
        expect(quote[1] <= '09-01').toBe(true);
        continue;
      }
      const ratios = (clubs: string[], gap: number) => clubs.flatMap(c => raw[c]
        .filter(p => p.p === position && Math.abs(p.a - age) <= gap).map(p => p.v / mid(c)));
      let peers: number[] = [];
      for (let gap = 2; gap <= 7 && peers.length < 6; gap++) peers = ratios(lower, gap);
      if (peers.length < 6) peers = ratios(Object.keys(raw), 3);
      expect(peers.length).toBeGreaterThanOrEqual(6);
      // A squad with only one recorded market price cannot anchor its own distribution.
      const anchor = raw[club].length >= 5 ? mid(club) : median(lower.filter(c => raw[c].length >= 5).map(mid));
      expect(quote).toBe(Math.round(anchor * median(peers) * 10) / 10);
      expect(revised[club].find(p => p.n === name)?.v).toBe(quote);
      expect(estimatedPlayers05(club)).toContain(name);
    }
  }
});

it.each(loans05)('keeps $name with the borrower and off the market', loan => {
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

it('keeps old owners and rejects old offers in the revised market', () => {
  const old = read(open('Arsenal', true));
  const fresh = read(open('Arsenal'));
  expect(old.historicalRoster).toBe(200509);
  expect(old.historicalTransferCover).toBeUndefined();
  expect(loadCareer(JSON.stringify({ ...old, historicalTransferCover: 1 }))).toBeNull();
  const previous = buildMarket(old);
  const market = buildMarket(fresh);
  for (const [name, from, to] of [
    ['Mauricio Pellegrino', 'Liverpool', 'Alavés'], ['César Sánchez', 'Real Madrid', 'Zaragoza'],
    ['Esteban', 'Sevilla', 'Celta Vigo'], ['Juan Calatayud', 'Málaga', ''],
    ['Matías Lequi', 'Celta Vigo', ''], ['Cribari', 'Lazio', ''], ['Javier Pinola', 'Nürnberg', ''],
    ['Javier Sánchez Broto', 'Getafe', ''], ['Aleksandr Mostovoy', 'Alavés', ''],
    ['Argel Fuchs', 'Racing Santander', ''],
  ]) {
    const card = previous.find(p => p.name === name && p.club === from)!;
    expect(card, name).toBeTruthy();
    expect(buyPlayer(fresh, card)).toBeNull();
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(to ? [to] : []);
  }
  const card = market.find(p => p.name === 'Mauricio Pellegrino')!;
  const bought = read(buyPlayer(fresh, card)!);
  expect(bought.budget).toBeCloseTo(fresh.budget - card.price);
  expect(bought.squad.filter(p => p.name === card.name)).toHaveLength(1);
  for (const team of ['Alavés', 'Liverpool']) expect(oppRosterFor(bought, team).some(p => p.n === card.name)).toBe(false);
  expect(buyPlayer(bought, card)).toBeNull();
});
