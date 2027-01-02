import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  buildMarket, buyPlayer, ensureAllEraRosters, heldPositions, loanIn, loadCareer, oppRosterFor,
  registerLeagueOverrides, releasePlayer, renewContract, shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import { ENGLAND_2020 } from '@/data/clubManagerLoans2020';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

function open(club: string, previous = false) {
  const career = startCareer(club, 'era2020', undefined, undefined, undefined, undefined, {
    historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1, inSeasonRatings: true,
    ...(previous ? { roster2020: ENGLAND_2020 } : { latestRosters: true as const }),
  });
  return loadCareer(JSON.stringify(trimCareer(career)))!;
}
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('newcastle-october')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

// https://www.premierleague.com/en/news/1869523, plus Matthew Ben Longstaff from the U21 list.
const seniors = [
  'Miguel Almirón', 'Joelinton', 'Andy Carroll', 'Ciaran Clark', 'Karl Darlow', 'Martin Dúbravka', 'Paul Dummett',
  'Federico Fernández', 'Ryan Fraser', 'Dwight Gayle', 'Mark Gillespie', 'Isaac Hayden', 'Jeff Hendrick', 'Emil Krafth',
  'Jamaal Lascelles', 'Jamal Lewis', 'Sean Longstaff', 'Javier Manquillo', 'Jacob Murphy', 'Matt Ritchie',
  'Allan Saint-Maximin', 'Fabian Schär', 'Jonjo Shelvey', 'Callum Wilson', 'DeAndre Yedlin',
];

it('keeps all 25 October registrations and Matty Longstaff at the 26 player limit', () => {
  const preview = openingSnapshot(clubEditions('Newcastle').find(c => c.id === 'era2020')!, latestSquads('era2020'))!;
  const home = open('Newcastle');
  const visitor = open('Arsenal');
  const list = [...seniors, 'Matty Longstaff'].sort();
  expect(preview.players.map(p => p.name).sort()).toEqual(list);
  expect(home.squad.map(p => p.name).sort()).toEqual(list);
  expect(oppRosterFor(visitor, 'Newcastle').filter(p => !p.g).map(p => p.n).sort()).toEqual(list);
  expect(home.squad.filter(p => p.position === 'GK')).toHaveLength(3);
  expect(home.squad.find(p => p.name === 'Joelinton')!.position).toBe('ST');
  expect(open('Newcastle', true).squad.find(p => p.name === 'Joelinton')!.position).toBe('CM');
});

it.each([
  ['Jamaal Lascelles', 'CB', 'England', 26], ['Ryan Fraser', 'LW', 'Scotland', 25],
  ['Mark Gillespie', 'GK', 'England', 27], ['Jamal Lewis', 'LB', 'Northern Ireland', 21],
  ['Jacob Murphy', 'RM', 'England', 24], ['Fabian Schär', 'CB', 'Switzerland', 28],
  ['Jetro Willems', 'LB', 'Netherlands', 25],
] as const)('keeps %s on one squad and one market listing', (name, position, nation, age) => {
  const club = name === 'Jetro Willems' ? 'Eintracht Frankfurt' : 'Newcastle';
  const squad = open(club).squad.filter(p => p.name === name);
  expect(squad).toHaveLength(1);
  expect(squad[0]).toMatchObject({ position, age });
  expect(shownNation('era2020', squad[0])).toBe(nation);
  expect(buildMarket(open('Arsenal')).filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  expect(open(club, true).squad.some(p => p.name === name)).toBe(false);
});

function staleListing(visitor: CareerState, name: string) {
  const old = buildMarket(open('Arsenal', true)).find(p => p.name === name)!;
  expect(old.club).toBe('Newcastle');
  expect(buyPlayer(visitor, old)).toBeNull();
  expect(loanIn(visitor, old)).toBeNull();
}

it.each(['Danny Rose', 'Christian Atsu'])('leaves unregistered %s off league squads without inventing a release', name => {
  const visitor = open('Arsenal');
  expect(buildMarket(visitor).some(p => p.name === name)).toBe(false);
  expect(visitor.freeAgents?.some(p => p.name === name)).toBeFalsy();
  for (const team of ['Newcastle', 'Tottenham']) {
    expect(oppRosterFor(visitor, team).some(p => p.n === name)).toBe(false);
  }
  staleListing(visitor, name);
});

it.each([
  ['Valentino Lazaro', 'Inter Milan', 'Gladbach', ['RM', 'RB'], 'Austria'],
  ['Florian Lejeune', 'Newcastle', 'Alavés', ['CB', 'CDM'], 'France'],
  ['Yoshinori Muto', 'Newcastle', 'Eibar', ['ST', 'LW', 'RW'], 'Japan'],
] as const)('keeps the October loan and the real parent together for %s', (name, parent, club, positions, nation) => {
  const visitor = open('Arsenal');
  const home = open(club);
  const lender = open(parent);
  const players = home.squad.filter(p => p.name === name);
  expect(players).toHaveLength(1);
  const [player] = players;
  expect(player).toMatchObject({ onLoan: true, loanFrom: parent, openingLoan: { endDate: '2021-06-30' } });
  expect(shownNation('era2020', player)).toBe(nation);
  expect(heldPositions(player)).toEqual(positions);
  expect(worldRosterOwner(home, player.worldRosterKey!)).toBe(parent);
  expect(lender.squad.some(p => p.name === name)).toBe(false);
  expect(lender.loanedOut!.filter(l => l.player.name === name).map(l => [l.club, l.player.worldRosterKey]))
    .toEqual([[club, player.worldRosterKey]]);
  expect(oppRosterFor(visitor, club).filter(p => p.n === name)).toHaveLength(1);
  expect(oppRosterFor(visitor, parent).some(p => p.n === name)).toBe(false);
  expect(buildMarket(visitor).some(p => p.name === name)).toBe(false);
  expect(releasePlayer(home, player.id)).toBeNull();
  expect(renewContract(home, player.id)).toBeNull();
  staleListing(visitor, name);
});
