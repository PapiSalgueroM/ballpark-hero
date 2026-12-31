import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, loadCareer, oppRosterFor, playNextEntry, registerLeagueOverrides,
  shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { ensureAllEraRosters, OCT_2020, projectedRoster } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';
import type { Squads20 } from '@/data/clubManagerDefenders2020';

const clubs = {
  'Celta Vigo': ['Joseph Aidoo', 'Néstor Araújo'],
  Granada: ['Domingos Duarte', 'Germán Sánchez'],
  Parma: ['Botond Balogh', 'Simone Iacoponi', 'Yordan Osorio'],
  Augsburg: ['Felix Uduokhai', 'Jeffrey Gouweleeuw', 'Reece Oxford'],
};
const open = (name: string, roster2020?: Squads20) => startCareer(name, 'era2020',
  undefined, undefined, undefined, undefined, { roster2020, historicalMatchdayCover: 1, inSeasonRatings: true });
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('October')); });
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

it.each(Object.entries(clubs))('matches the %s preview, plays and keeps the registered defenders', (club, names) => {
  const year = clubEditions(club).find(e => e.id === 'era2020')!;
  const preview = openingSnapshot(year, OCT_2020)!;
  expect(preview.players.filter(p => p.position === 'CB').map(p => p.name).sort()).toEqual(names);
  let s = open(club, OCT_2020);
  for (let i = 0; i < 8 && !s.table.some(r => r.w + r.d + r.l); i++) {
    const turn = playNextEntry(s, { skipHalftime: true });
    expect(turn.blocked).toBeFalsy();
    s = turn.state;
  }
  expect(s.table.some(r => r.w + r.d + r.l)).toBe(true);
  const saved = read(s);
  expect(saved.roster2020).toBe(OCT_2020);
  expect(saved.squad.filter(p => p.position === 'CB' && !p.isYouth).map(p => p.name).sort()).toEqual(names);
});

it.each(Object.entries(clubs))('isolates %s across three versions, the market and subsequent seasons', (club, names) => {
  const buyers = [open('Arsenal'), open('Arsenal', 1), open('Arsenal', OCT_2020)];
  for (const buyer of [...buyers, ...buyers.slice().reverse()]) {
    const s = read(buyer);
    const expected = s.roster2020 === OCT_2020 ? names : [];
    const market = buildMarket(s).filter(p => names.includes(p.name));
    expect(market.map(m => m.name).sort()).toEqual(expected);
    expect(oppRosterFor(s, club).filter(p => p.p === 'CB').map(p => p.n).sort()).toEqual(expected);
    const year = projectedRoster(club, 1, 'era2020', 3, s.roster2020);
    const parma = expected.length && club === 'Parma';
    const next = parma ? ['Diogo Ferrari', 'Otto Olsen', 'Yordan Osorio'] : expected;
    const centre = year.filter(p => p.p === 'CB');
    expect(centre.map(p => p.n).sort()).toEqual(next);
    expect(centre.filter(p => p.g).map(p => p.n).sort()).toEqual(parma ? next.slice(0, 2) : []);
  }
  const s = buyers[2];
  expect(buildMarket(s).some(p => ['Jesús Vallejo', 'Nehuén Pérez', 'Jeison Murillo'].includes(p.name)
    && ['Granada', 'Celta Vigo'].includes(p.club))).toBe(false);
  for (const p of buildMarket(s).filter(m => names.includes(m.name))) {
    expect(p.club).toBe(club);
    expect(p.nation).toBeTruthy();
    expect(buyPlayer(s, { ...p, club: 'Bayern Munich' })).toBeNull();
    expect(buyPlayer(s, { ...p, price: p.price + 1 })).toBeNull();
    const bought = read(buyPlayer(s, p)!);
    expect(bought.budget).toBeCloseTo(s.budget - p.price);
    expect(shownNation(s.eraId, bought.squad.find(m => m.name === p.name)!)).toBe(p.nation);
    expect(oppRosterFor(bought, club).some(m => m.n === p.name)).toBe(false);
    expect(buildMarket(bought).some(m => m.name === p.name)).toBe(false);
  }
});
