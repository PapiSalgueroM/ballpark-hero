import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { DEFENCES_2015, backLines15, loans15 } from '@/data/clubManagerBackLines2015';
import { SEPT_2015 } from '@/data/clubManagerHistoricalSquads';
import {
  autoPickXI, buildMarket, buyPlayer, ensureAllEraRosters, FORMATIONS, loadCareer, oppRosterFor, playNextEntry,
  recordAiDeals, registerLeagueOverrides, startCareer, worldRosterFor, trimCareer, withUpcomingMatchAvailability, type CareerState,
} from '@/lib/clubManager';
import { clubEditions, openingSnapshot } from '@/lib/clubManagerClubEditions';
import { worldRosterOwner } from '@/lib/clubManagerWorldRoster';
import { keyedRng } from '@/lib/keyedRng';

const open = (club: string, old = false) => startCareer(club, 'era2015', undefined, undefined, undefined, undefined, {
  historicalMatchdayCover: 1, inSeasonRatings: true,
  ...(old ? { historicalRoster: SEPT_2015 } : { historicalRoster: DEFENCES_2015, historicalTransferCover: 1 as const }),
});
function read(s: CareerState) {
  const saved = loadCareer(JSON.stringify(trimCareer(s)));
  expect(saved?.historicalRoster).toBe(s.historicalRoster);
  return saved!;
}
beforeAll(async () => { await ensureAllEraRosters(); });
beforeEach(() => { vi.spyOn(Math, 'random').mockImplementation(keyedRng('2015 registrations')); });
afterEach(() => { registerLeagueOverrides(null); vi.restoreAllMocks(); });

it.each(Object.entries(backLines15))('checks the %s starters in the preview and after a league match', (club, rows) => {
  const entry = clubEditions(club).find(e => e.id === 'era2015')!;
  const preview = openingSnapshot(entry, DEFENCES_2015)!;
  let s = read(open(club));
  expect(s.historicalRoster).toBe(DEFENCES_2015);
  expect(s.roster2020).toBeUndefined();
  for (const [, name, position, nation, age, , , , roles] of rows) {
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

it.each(loans15)('keeps $name with the borrower, off the market and owned by $parent', loan => {
  const team = read(open(loan.club));
  const player = team.squad.find(p => p.name === loan.name)!;
  expect(player).toMatchObject({ onLoan: true, loanFrom: loan.parent, openingLoan: { endDate: '2016-06-30' } });
  expect(worldRosterOwner(team, player.worldRosterKey!)).toBe(loan.parent);
  if (loan.parent !== 'Derby County') {
    const parent = read(open(loan.parent));
    expect(parent.squad.some(p => p.name === loan.name)).toBe(false);
    expect(parent.loanedOut?.filter(l => l.club === loan.club && l.player.name === loan.name)).toHaveLength(1);
  }
  const buyer = read(open('Arsenal'));
  expect(buildMarket(buyer).some(p => p.name === loan.name)).toBe(false);
  expect(oppRosterFor(buyer, loan.club).filter(p => p.n === loan.name)).toHaveLength(1);
  delete team.worldRoster;
  expect(loadCareer(JSON.stringify(team))).toBeNull();
});

it('keeps the previous sellers isolated, rejects stale listings and transfers one player exactly once', () => {
  const old = read(open('Arsenal', true));
  const fresh = read(open('Arsenal'));
  for (const [name, before, after] of [
    ['Iván Ramis', 'Levante', 'Eibar'], ['Daniele Gastaldello', 'Sampdoria', 'Bologna'],
    ['Raúl Navas', 'Eibar', 'Real Sociedad'], ['Sergio Sánchez', 'Málaga', ''],
  ]) {
    const stale = buildMarket(old).filter(p => p.name === name);
    expect(stale.map(p => p.club)).toEqual([before]);
    expect(buildMarket(fresh).filter(p => p.name === name).map(p => p.club)).toEqual(after ? [after] : []);
    expect(buyPlayer(fresh, stale[0])).toBeNull();
    expect(oppRosterFor(fresh, before).some(p => p.n === name)).toBe(false);
    expect(oppRosterFor(read(old), before).some(p => p.n === name)).toBe(true);
  }
  const fullback = buildMarket(fresh).find(p => p.name === 'Craig Cathcart')!;
  const next = read(buyPlayer(fresh, fullback)!);
  expect(next.squad.find(p => p.name === fullback.name)?.verifiedPositions).toContain('RB');
  expect(oppRosterFor(next, 'Watford').some(p => p.n === fullback.name)).toBe(false);
  expect(buyPlayer(next, fullback)).toBeNull();
});

it.each(['era2010', 'era2015', 'era2020'])('keeps the last real keeper and central pair through consecutive computer sales in %s', era => {
  const career = read(startCareer('Arsenal', era, undefined, undefined, undefined, undefined,
    { historicalMatchdayCover: 1, latestRosters: true }));
  expect(career.historicalTransferCover).toBe(1);
  const market = buildMarket(career);
  const to = 'Manchester City';
  for (const position of ['GK', 'CB'] as const) {
    const floor = position === 'GK' ? 1 : 2;
    const names = (s: CareerState, club: string) => worldRosterFor(s, club)
      .filter(p => p.p === position && !p.g).map(p => p.n);
    const offers = market.filter(p => p.position === position && p.club !== to)
      .map(mp => ({ mp, to, fee: mp.price }));
    const lone = offers.find(d => names(career, d.mp.club).length === floor)!;
    const prior = { ...career };
    delete prior.historicalTransferCover;
    expect(recordAiDeals(prior, [lone])).not.toBe(prior);
    expect(recordAiDeals(career, [lone])).toBe(career);
    const team = offers.find(d => names(career, d.mp.club).length === floor + 1)!.mp.club;
    const consecutive = offers.filter(d => d.mp.club === team).slice(0, 2);
    expect(consecutive).toHaveLength(2);
    const saved = read(recordAiDeals(career, consecutive));
    expect(names(saved, team)).toHaveLength(floor);
    expect(names(saved, team)).not.toContain(consecutive[0].mp.name);
    expect(names(saved, team)).toContain(consecutive[1].mp.name);
  }
});
