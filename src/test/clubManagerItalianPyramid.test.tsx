import { expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ItalianPromotionRace } from '@/components/club-manager/ItalianPromotionRace';
import { ERA_LEAGUES, type CareerState, type CustomClubSpec } from '@/lib/clubManager';
import { italianFirstClubs, italianOpeningField, italianSecondClubs, italianEntrants } from '@/lib/clubManagerItalianSlot';
import { italianFirstSummer2011 } from '@/lib/clubManagerItalianIntake';
import { italianOpeningExchange2010 } from '@/lib/clubManagerItalianDivision';
import { italianChanges, italianMembership, italianReturningSide } from '@/lib/clubManagerItalianPyramid';
import { italianSquad2010 } from '@/lib/clubManagerItalianRoster';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';

const clubs = ERA_LEAGUES.era2010.find(l => l.id === 'seriea2010')!.clubs;
const custom = { name: 'Rowan Borough', replacedClub: 'Cesena', leagueId: 'seriea2010', foundingItalianLeague: 1 } as CustomClubSpec;
function ladder(names: string[], season = 1) {
  const n = names.length;
  const results: LeagueFinish['results'] = {};
  const table = names.map((club, i) => {
    names.forEach((other, j) => {
      if (i !== j) results[club + '|' + other] = i < j ? [1, 0] : [0, 1];
    });
    const w = (n - i - 1) * 2, l = 2 * i;
    return { club, w, d: 0, l, gf: w, ga: l, pts: w * 3 };
  });
  return { table, clubs: names, results, season } satisfies LeagueFinish;
}
const first = ladder([...clubs.filter(n => n !== 'Cesena'), custom.name]);
const state = { historicalItalianPyramid: 1, eraId: 'era2010', startYear: 2010, season: 1, worldSeed: 192,
  customClub: custom, squad: [], sandbox: true, clubName: custom.name, leagueClubs: first.clubs, table: first.table,
  pairResults: { seriea2010: first.results } } as unknown as CareerState;

it('requires the original 19 clubs and one authentic replacement in the opening field', () => {
  expect(italianOpeningField(first.clubs, custom)).toBe(true);
  expect(italianOpeningField(first.clubs)).toBe(false);
  expect(italianOpeningField(clubs, custom)).toBe(false);
  expect(italianOpeningField([first.clubs[1], ...first.clubs.slice(1)], custom)).toBe(false);
  for (const name of ['Siena', 'Gubbio', 'Juventus', 'Roma|Lazio', ' Siena ']) expect(italianFirstClubs({ ...custom, name })).toBeNull();
  expect(italianFirstClubs({ ...custom, replacedClub: 'AC Milan' })).toBeNull();
  expect(italianFirstClubs({ ...custom, leagueId: 'premier2010' })).toBeNull();
});

it('moves all three clubs, includes every entrant and keeps the original opening draw intact', () => {
  const before = JSON.stringify([first, state, clubs]);
  const result = italianOpeningExchange2010(first, 192, custom)!;
  const next = italianFirstSummer2011(result.changes, custom)!;
  expect(next.top).toHaveLength(20);
  expect(next.second).toHaveLength(22);
  expect(next.second).toEqual(expect.arrayContaining([...italianEntrants, ...first.clubs.slice(-3)]));
  expect(new Set([...next.top, ...next.second]).size).toBe(42);
  expect([...next.top, ...next.second]).not.toContain('Cesena');
  expect(italianFirstSummer2011(result.changes)).toBeNull();
  expect(italianChanges(state)).toMatchObject(next);
  expect(JSON.stringify([first, state, clubs])).toBe(before);
});

it('rejects bad ledger totals, missing scores and an unmarked career', () => {
  const short = structuredClone(state);
  delete short.pairResults!.seriea2010[Object.keys(first.results)[0]];
  expect(italianChanges(short)).toBeNull();
  const bad = structuredClone(state);
  bad.table[0].pts++;
  expect(italianChanges(bad)).toBeNull();
  expect(italianChanges({ ...state, historicalItalianPyramid: undefined })).toBeNull();
});

it('keeps a founder in its earned division and validates the entire field before the next exchange', () => {
  const lower = [...italianSecondClubs.slice(3, 18), ...italianEntrants, ...first.clubs.slice(-3)];
  const upper = [...first.clubs.slice(0, 17), ...italianSecondClubs.slice(0, 3)];
  const promoted = [custom.name, ...lower.filter(c => c !== custom.name)];
  const second = ladder(promoted, 2), top = ladder(upper, 2);
  const both = { ...state, season: 2, clubStrengths: {}, customClub: { ...custom, leagueId: 'serieb2010' },
    leagueClubs: promoted, table: [...second.table], world: { seriea2010: { table: [...top.table], round: 38 } },
    pairResults: { seriea2010: top.results, serieb2010: second.results },
    leagueOverrides: { seriea2010: upper, serieb2010: lower } } as CareerState;
  const moves = italianChanges(both)!;
  expect(moves.top).toContain(custom.name);
  expect(moves.second).not.toContain(custom.name);
  expect(moves.down).toEqual(upper.slice(-3));
  expect(italianChanges(JSON.parse(JSON.stringify(both)))).toEqual(moves);
  expect(italianMembership({ ...both, customClub: custom })).toBeNull();
  for (const invalid of [upper[0], 'Cesena', 'Villarreal', lower[2]]) {
    expect(italianMembership({ ...both, leagueOverrides: { seriea2010: upper, serieb2010: [invalid, ...lower.slice(1)] } })).toBeNull();
  }
  expect(italianChanges({ ...both, world: {} })).toBeNull();
});

it('never treats the old borrower or a disputed club as the sole owner in returning squads', () => {
  for (const club of italianSecondClubs) {
    const squad = italianReturningSide(192, club, 1)!;
    const known = italianSquad2010(club, 192, 43)!.filter(p => p.registration === 'unlisted');
    expect(new Set(squad.map(p => p.n)).size).toBe(squad.length);
    expect(squad.length).toBeGreaterThanOrEqual(24);
    const keys = new Set(known.map(p => p.worldRosterKey));
    for (const player of squad.filter(p => !p.g)) expect(keys.has(player.worldRosterKey!)).toBe(true);
  }
  for (const club of italianEntrants) expect(italianReturningSide(192, club, 1)!.every(p => p.g)).toBe(true);
  expect(italianReturningSide(192, 'Lecce', 1)).toBeUndefined();
  expect(italianReturningSide(192, 'Torino', 0)).toBeUndefined();
});

it('shows the 22 simulated sides and only announces promotion after all 380 league games', () => {
  const partial = { ...state, table: state.table.map(t => ({ ...t, d: 0, w: 0, l: 0 })) };
  const { rerender } = render(<ItalianPromotionRace career={partial} />);
  const panel = screen.getByText(/Serie B promotion race/).closest('details')!;
  panel.open = true;
  fireEvent(panel, new Event('toggle'));
  expect(screen.getByText(/0\/42/)).toBeTruthy();
  expect(screen.queryByText(/Going up/)).toBeNull();
  rerender(<ItalianPromotionRace career={state} />);
  expect(within(screen.getByRole('table', { name: 'Serie B standings' })).getAllByRole('row')).toHaveLength(23);
  expect(screen.getByText(/42\/42/)).toBeTruthy();
  const promoted = screen.getByText(/Going up/);
  for (const club of italianChanges(state)!.up) expect(promoted.textContent).toContain(club);
});
