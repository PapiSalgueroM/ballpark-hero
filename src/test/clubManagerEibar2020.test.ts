import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, loanIn, loadCareer, oppRosterFor,
  registerLeagueOverrides, releasePlayer, renewContract, startCareer, trimCareer,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import { NEWCASTLE_2020 } from '@/data/clubManagerLoans2020';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

function open(club = 'Eibar', previous = false) {
  const career = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1, inSeasonRatings: true,
    ...(previous ? { roster2020: NEWCASTLE_2020 } : { latestRosters: true as const }),
  });
  return loadCareer(JSON.stringify(trimCareer(career)))!;
}
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('eibar-october')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it('matches preview and opposition, keeps the previous edition and rejects obsolete deals', () => {
  const preview = openingSnapshot(clubEditions('Eibar').find(c => c.id === 'era2020')!, latestSquads('era2020'))!;
  const home = open(), visitor = open('Arsenal');
  const names = home.squad.map(p => p.name).sort();
  expect(new Set(names).size).toBe(24);
  expect(preview.players.map(p => p.name).sort()).toEqual(names);
  expect(oppRosterFor(visitor, 'Eibar').filter(p => !p.g).map(p => p.n).sort()).toEqual(names);
  expect(home.squad.filter(p => p.position === 'CB')).toHaveLength(4);
  expect(heldPositions(home.squad.find(p => p.name === 'Anaitz Arbilla')!)).toEqual(['CB', 'LB', 'RB']);
  expect(heldPositions(home.squad.find(p => p.name === 'Pedro Bigas')!)).toEqual(['CB', 'LB']);
  const market = buildMarket(visitor), old = buildMarket(open('Arsenal', true));
  for (const [name, club] of [['Gonzalo Escalante', 'Lazio'], ['Fabián Orellana', 'Valladolid'], ['Álvaro Tejero'], ['Pablo de Blasis']]) {
    expect(names).not.toContain(name);
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual(club ? [club] : []);
    const offer = old.find(p => p.name === name)!;
    expect(offer.club).toBe('Eibar');
    expect(buyPlayer(visitor, offer)).toBeNull();
    expect(loanIn(visitor, offer)).toBeNull();
  }
  expect(home.loanedOut?.map(l => [l.player.name, l.club])).toEqual([['Álvaro Tejero', 'Real Zaragoza']]);
});

it('keeps six borrowed players tied to their actual owners', () => {
  const home = open(), market = buildMarket(open('Arsenal'));
  const loans = home.squad.filter(p => p.onLoan);
  expect(Object.fromEntries(loans.map(p => [p.name, p.loanFrom]))).toEqual({
    'Yoshinori Muto': 'Newcastle', 'Álex Pozo': 'Sevilla', 'Bryan Gil': 'Sevilla',
    'Kévin Rodrigues': 'Real Sociedad', Recio: 'Leganés', 'Rafa Soares': 'Vitória de Guimarães',
  });
  for (const p of loans) {
    expect(worldRosterOwner(home, p.worldRosterKey!)).toBe(p.loanFrom);
    expect(market.some(m => m.name === p.name)).toBe(false);
    expect(releasePlayer(home, p.id)).toBeNull();
    expect(renewContract(home, p.id)).toBeNull();
  }
});
