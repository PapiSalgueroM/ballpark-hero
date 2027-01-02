import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import {
  breakLoan, buildMarket, buyPlayer, ensureAllEraRosters, exerciseLoanOption, heldPositions, loanIn, loadCareer, oppRosterFor,
  registerLeagueOverrides, releasePlayer, renewContract, shownNation, startCareer, trimCareer, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { latestSquads } from '@/data/clubManagerHistoricalSquads';
import { PAIRINGS_2020 } from '@/data/clubManagerLoans2020';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const open = (club: string, previous = false) => startCareer(club, 'era2020', undefined, undefined, undefined,
  undefined, { historicalMatchdayCover: 1, historicalEnglishPyramid: 1, historicalEfl: 1, inSeasonRatings: true,
    ...(previous ? { roster2020: PAIRINGS_2020 } : { latestRosters: true as const }) });
const read = (s: CareerState) => loadCareer(JSON.stringify(trimCareer(s)))!;
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('england-2020')); });
afterEach(() => {
  registerLeagueOverrides(null);
  vi.restoreAllMocks();
});

const clubs = {
  'Aston Villa': [
    ['Ezri Konsa', 'CB', 'England', 22],
    ['Kortney Hause', 'CB', 'England', 24],
    ['Ollie Watkins', 'ST', 'England', 24],
    ['Matty Cash', 'RB', 'England', 22],
    ['Keinan Davis', 'ST', 'England', 21],
    ['Jacob Ramsey', 'CM', 'England', 18],
  ],
  Burnley: [
    ['Ben Mee', 'CB', 'England', 30],
    ['Kevin Long', 'CB', 'Ireland', 29],
    ['Jimmy Dunne', 'CB', 'Ireland', 22],
    ['Jack Cork', 'CM', 'England', 30],
    ['Phil Bardsley', 'RB', 'Scotland', 34],
    ['Will Norris', 'GK', 'England', 26],
    ['Josh Benson', 'CM', 'England', 20],
    ['Dale Stephens', 'CM', 'England', 30],
  ],
} as const;

it.each(Object.entries(clubs))('records the October %s starters consistently in the picker, squad and market', (club, players) => {
  const edition = clubEditions(club).find(c => c.id === 'era2020')!;
  const before = openingSnapshot(edition, PAIRINGS_2020)!;
  const after = openingSnapshot(edition, latestSquads('era2020'))!;
  const old = read(open(club, true));
  const current = read(open(club));
  const visiting = read(open('Arsenal'));
  const away = oppRosterFor(visiting, club);
  const market = buildMarket(visiting);
  for (const [name, position, nation, age] of players) {
    expect(before.players.some(p => p.name === name)).toBe(false);
    expect(old.squad.some(p => p.name === name)).toBe(false);
    const rows = current.squad.filter(p => p.name === name);
    expect(rows, name).toHaveLength(1);
    const [player] = rows;
    expect(player.generated).toBeFalsy();
    expect(player).toMatchObject({ age, position });
    expect(shownNation('era2020', player)).toBe(nation);
    expect(heldPositions(player)).toEqual(name === 'Ezri Konsa' ? ['CB', 'RB'] : [position]);
    expect(after.players.find(p => p.name === name)).toMatchObject({ position, age, rating: player.rating });
    expect(away.filter(p => p.n === name && !p.g)).toHaveLength(1);
    expect(market.filter(p => p.name === name).map(p => p.club)).toEqual([club]);
  }
  const centre = (s: CareerState) => s.squad.filter(p => !p.generated && !p.isYouth && p.position === 'CB');
  expect(centre(old)).toHaveLength(1);
  expect(centre(current)).toHaveLength(club === 'Burnley' ? 4 : 3);
});

it.each([['Nabil Bentaleb', 'Newcastle', 'Schalke 04'], ['Jeff Hendrick', 'Burnley', 'Newcastle'], ['Dale Stephens', 'Brighton', 'Burnley'],
  ['Jota Peleteiro', 'Aston Villa', 'Alavés']])('moves %s once and rejects offers from the prior club', (name, from, to) => {
  const old = read(open('Arsenal', true));
  const current = read(open('Arsenal'));
  const card = buildMarket(old).find(p => p.name === name)!;
  expect(card.club).toBe(from);
  expect(buildMarket(current).filter(p => p.name === name).map(p => p.club)).toEqual([to]);
  expect(oppRosterFor(current, from).some(p => p.n === name)).toBe(false);
  expect(read(open(to)).squad.filter(p => p.name === name)).toHaveLength(1);
  expect(buyPlayer(current, card)).toBeNull();
  expect(loanIn(current, card)).toBeNull();
  expect(buildMarket(read(old))).toContainEqual(card);
});

it.each([['Aston Villa', 'Jonathan Kodjia'], ['Aston Villa', 'Borja Bastón'], ['Aston Villa', 'Ørjan Nyland'],
  ['Burnley', 'Aaron Lennon']])('keeps the former %s listing for %s only in older slots', (club, name) => {
  const before = buildMarket(read(open('Arsenal', true))).find(p => p.name === name)!;
  expect(before.club).toBe(club);
  const now = read(open('Arsenal'));
  expect(oppRosterFor(now, club).some(p => p.n === name)).toBe(false);
  expect(buyPlayer(now, before)).toBeNull();
  expect(loanIn(now, before)).toBeNull();
});

it('keeps Darlow available at Newcastle after Hendrick arrives and the Schalke loan ends', () => {
  for (const previous of [true, false]) {
    const s = read(open('Newcastle', previous));
    expect(s.squad.find(p => p.name === 'Karl Darlow')?.position).toBe('GK');
    expect(s.squad.some(p => p.name === 'Nabil Bentaleb')).toBe(previous);
    expect(s.squad.some(p => p.name === 'Jeff Hendrick')).toBe(!previous);
  }
});

it('keeps both Villa loans on the correct side of the registration after reload', () => {
  const club = read(open('Aston Villa'));
  const parent = read(open('Chelsea'));
  const visitor = read(open('Arsenal'));
  const ross = club.squad.find(p => p.name === 'Ross Barkley')!;
  expect(ross).toMatchObject({ onLoan: true, loanFrom: 'Chelsea', openingLoan: { endDate: '2021-05-31' } });
  expect(heldPositions(ross)).toEqual(['CM', 'CAM']);
  expect(worldRosterOwner(club, ross.worldRosterKey!)).toBe('Chelsea');
  expect(parent.squad.some(p => p.name === ross.name)).toBe(false);
  expect(parent.loanedOut!.filter(l => l.player.name === ross.name).map(l => l.club)).toEqual(['Aston Villa']);
  expect(parent.loanedOut!.some(l => l.player.name === 'Ethan Ampadu')).toBe(true);
  expect(releasePlayer(club, ross.id)).toBeNull();
  expect(renewContract(club, ross.id)).toBeNull();
  const out = club.loanedOut!.find(l => l.player.name === 'Ally Samatta')!;
  expect(out.club).toBe('Fenerbahçe');
  expect(out.player.openingLoan?.endDate).toBe('2021-06-30');
  expect(worldRosterOwner(club, out.player.worldRosterKey!)).toBe('Aston Villa');
  expect(club.squad.some(p => p.name === out.player.name)).toBe(false);
  const old = read(open('Arsenal', true));
  for (const name of [ross.name, out.player.name]) {
    const card = buildMarket(old).find(p => p.name === name)!;
    expect(buildMarket(visitor).some(p => p.name === name)).toBe(false);
    expect(buyPlayer(visitor, card)).toBeNull();
    expect(loanIn(visitor, card)).toBeNull();
  }
});

it('keeps Konsa eligible on the flank when bought or borrowed', () => {
  const buyer = read(open('Arsenal'));
  const card = buildMarket(buyer).find(p => p.name === 'Ezri Konsa')!;
  expect(card.club).toBe('Aston Villa');
  for (const sign of [buyPlayer, loanIn]) {
    const signed = read(sign(buyer, card)!);
    const p = signed.squad.find(row => row.name === card.name)!;
    expect(heldPositions(p)).toEqual(['CB', 'RB']);
    expect(buildMarket(signed).some(row => row.name === card.name)).toBe(false);
    expect(oppRosterFor(signed, card.club).some(row => row.n === card.name)).toBe(false);
    // A new loan leaves the original contract untouched. Only the permanent
    // move writes a new owner. Check both ways the loan can end this window.
    const owner = p.worldRosterKey ? worldRosterOwner(signed, p.worldRosterKey) : p.loanFrom;
    expect(owner).toBe(sign === buyPlayer ? 'Arsenal' : 'Aston Villa');
    if (sign === loanIn) {
      expect(p).toMatchObject({ onLoan: true, loanFrom: 'Aston Villa' });
      const bought = read(exerciseLoanOption(signed, p.id)!);
      const owned = bought.squad.find(row => row.name === card.name)!;
      expect(worldRosterOwner(bought, owned.worldRosterKey!)).toBe('Arsenal');
      expect(heldPositions(owned)).toEqual(['CB', 'RB']);
      expect(owned.onLoan).toBeFalsy();
      const returned = read(breakLoan(signed, p.id)!);
      expect(returned.squad.some(row => row.name === card.name)).toBe(false);
      expect(oppRosterFor(returned, card.club).filter(row => row.n === card.name)).toHaveLength(1);
    }
  }
});
