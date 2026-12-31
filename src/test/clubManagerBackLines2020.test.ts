import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { backLines20 } from '@/data/clubManagerBackLines2020';
import { DEFENCES_2020, JANUARY_2021 } from '@/data/clubManagerLoans2020';
import {
  autoPickXI, buildMarket, ensureAllEraRosters, FORMATIONS, loadCareer, oppRosterFor, playNextEntry,
  registerLeagueOverrides, startCareer, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const open = (club: string, old = false) => startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
  historicalMatchdayCover: 1, inSeasonRatings: true, historicalGermanPyramid: 1, historicalGermanTier: 1,
  ...(old ? { roster2020: JANUARY_2021 } : { latestRosters: true as const }),
});
function read(s: CareerState) {
  const saved = loadCareer(JSON.stringify(trimCareer(s)));
  expect(saved?.roster2020).toBe(s.roster2020);
  return saved!;
}
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('October team sheets')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each(Object.entries(backLines20))('keeps the recorded starters at %s in the preview, on the pitch and after a reload', (club, rows) => {
  const entry = clubEditions(club).find(e => e.id === 'era2020')!;
  const preview = openingSnapshot(entry, DEFENCES_2020)!;
  const prev = openingSnapshot(entry, JANUARY_2021)!;
  expect(prev.players.filter(p => p.position === 'CB')).toHaveLength(1);
  let s = read(open(club));
  expect(s.roster2020).toBe(DEFENCES_2020);
  for (const [, name, nation, age, , , , roles] of rows) {
    expect(prev.players.some(p => p.name === name)).toBe(false);
    expect(preview.players.filter(p => p.name === name && p.position === 'CB')).toHaveLength(1);
    const list = s.squad.filter(p => p.name === name);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ position: 'CB', age, nation });
    expect(list[0].generated).toBeFalsy();
    expect(list[0].onLoan).toBeFalsy();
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

it('isolates both editions in the same session, including the transfer market and opposition', () => {
  const old = open('Arsenal', true);
  const current = open('Arsenal');
  const people = Object.values(backLines20).flat();
  expect(new Set(people.map(p => p[0])).size).toBe(51);
  for (const opening of [current, old, current]) {
    const s = read(opening);
    const latest = s.roster2020 === DEFENCES_2020;
    const market = buildMarket(s);
    for (const [club, rows] of Object.entries(backLines20)) {
      const opposition = oppRosterFor(s, club);
      for (const [, name] of rows) {
        expect(opposition.filter(p => !p.g && p.n === name && p.p === 'CB')).toHaveLength(Number(latest));
        expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(latest ? [club] : []);
      }
    }
    for (const [name, before, after] of [
      ['Keven Schlotterbeck', 'Union Berlin', 'Freiburg'],
      ['Jeffrey Bruma', 'Mainz', 'Wolfsburg'],
      ['Nico Schlotterbeck', 'Freiburg', 'Union Berlin'],
    ]) {
      const team = latest ? after : before;
      for (const club of [before, after]) expect(oppRosterFor(s, club).filter(p => p.n === name)).toHaveLength(Number(club === team));
      expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(latest && name.startsWith('Nico') ? [] : [team]);
    }
  }
});

it('leaves Keven registered at Freiburg while Nico is on loan at Union Berlin', () => {
  const home = read(open('Freiburg'));
  const berlin = read(open('Union Berlin'));
  const nico = 'Nico Schlotterbeck';
  const keven = 'Keven Schlotterbeck';
  expect(home.squad.filter(p => p.name === keven)).toHaveLength(1);
  expect(home.squad.some(p => p.name === nico)).toBe(false);
  expect(berlin.squad.some(p => p.name === keven)).toBe(false);
  const player = berlin.squad.find(p => p.name === nico)!;
  expect(player).toMatchObject({ onLoan: true, loanFrom: 'Freiburg', openingLoan: { endDate: '2021-06-30' } });
  expect(worldRosterOwner(berlin, player.worldRosterKey!)).toBe('Freiburg');
  expect(home.loanedOut?.filter(l => l.club === 'Union Berlin' && l.player.name === nico)).toHaveLength(1);
});
