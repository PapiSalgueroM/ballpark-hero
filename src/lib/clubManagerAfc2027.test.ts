import { describe, expect, it } from 'vitest';
import { AFC_2027_CLUBS, AFC_2027_FINALS_WINDOW, AFC_2027_FIXTURES, AFC_2027_ROUND_OF_16_WINDOWS } from '@/data/clubManagerAfc2027Fixtures';
import { rankAfcLeague, settleAfcTie, simulateAfc2027, type AfcKnockoutMatch, type AfcLeagueMatch } from '@/lib/clubManagerAfc2027';

const { A1: ain, A2: shabab, A3: gharafa, B2: nassr, C3: wasl } = AFC_2027_CLUBS;
const lastDay = '2027-02-15';
const match = (home: AfcLeagueMatch['home'], away: AfcLeagueMatch['away'], round = 8, homeConduct = 0, awayConduct = 0): AfcLeagueMatch => ({
  home, away, region: 'West', round, date: lastDay, homeGoals: 0, awayGoals: 0, homeConduct, awayConduct,
});
const leg = (home: AfcKnockoutMatch['home'], away: AfcKnockoutMatch['away'], homeGoals: number, awayGoals: number): AfcKnockoutMatch =>
  ({ home, away, homeGoals, awayGoals, start: '2027-03-01', end: '2027-03-02' });

describe('Club Manager 2026/27 Asian qualification model', () => {
  it('keeps 32 clubs and all 128 verified fixtures in their original date, region and matchday', () => {
    expect(AFC_2027_FIXTURES).toHaveLength(128);
    for (const region of ['West', 'East']) {
      const rounds = AFC_2027_FIXTURES.filter(item => item.region === region);
      const clubs = new Set(rounds.flatMap(fixture => [fixture.home, fixture.away]));
      expect(clubs.size).toBe(16);
      for (let round = 1; round <= 8; round++) {
        const week = rounds.filter(fixture => fixture.round === round);
        expect(week).toHaveLength(8);
        expect(new Set(week.flatMap(fixture => [fixture.home, fixture.away])).size).toBe(16);
      }
      for (const club of clubs) {
        expect(rounds.filter(fixture => fixture.home === club)).toHaveLength(4);
        expect(rounds.filter(fixture => fixture.away === club)).toHaveLength(4);
        const opponents = rounds.flatMap(fixture => fixture.home === club ? [fixture.away] : fixture.away === club ? [fixture.home] : []);
        expect(new Set(opponents).size).toBe(8);
      }
    }
    expect(AFC_2027_FIXTURES[0]).toEqual({ region: 'West', round: 1, date: '2026-09-14', home: AFC_2027_CLUBS.C2, away: AFC_2027_CLUBS.D2 });
    expect(AFC_2027_FIXTURES.find(fixture => fixture.home === nassr && fixture.away === wasl))
      .toEqual({ region: 'West', round: 3, date: '2026-12-27', home: nassr, away: wasl });
    expect(AFC_2027_FIXTURES.filter(fixture => fixture.round === 8 && fixture.region === 'East').map(row => row.date))
      .toEqual(Array(8).fill('2027-02-16'));
  });

  it('runs a league-stage shootout for an exact pair tied on the final matchday before comparing conduct', () => {
    const last = match(ain, shabab, 8, 10, 1);
    const ranked = rankAfcLeague([ain, shabab], [last], () => 0.25);
    expect(ranked.table.map(row => row.club)).toEqual([ain, shabab]);
    expect(ranked.shootouts).toEqual([{ date: lastDay, home: ain, away: shabab, winner: ain }]);
    expect(ranked.table.map(row => row.points)).toEqual([1, 1]);
    expect(last).toMatchObject({ homeGoals: 0, awayGoals: 0 });

    const noFinal = rankAfcLeague([ain, shabab, gharafa, wasl], [match(ain, shabab, 7, 10, 1),
      { ...match(gharafa, wasl), homeGoals: 2 }], () => 0.25);
    expect(noFinal.shootouts).toEqual([]);
    expect(noFinal.table.map(row => row.club)).toEqual([gharafa, shabab, ain, wasl]);

    const three = rankAfcLeague([ain, shabab, gharafa], [match(ain, shabab, 8, 3, 1),
      match(shabab, gharafa, 8, 0, 6), match(gharafa, ain, 8)], () => 0.25);
    expect(three.shootouts).toEqual([]);
    expect(three.table.map(row => row.club)).toEqual([shabab, ain, gharafa]);
  });

  it('uses extra time and penalties after a level aggregate', () => {
    const [first, second] = [leg(ain, shabab, 2, 1), leg(shabab, ain, 1, 0)];
    const draws = [0.1, 0.1, 0.8];
    const equal = settleAfcTie('Round of 16', [first, second], () => draws.shift() ?? 0.1);
    expect(equal).toMatchObject({ winner: ain, decidedBy: 'penalties', legs: [first, second] });
    const extra = [0.9, 0.1, 0.1];
    const result = settleAfcTie('Round of 16', [first, second], () => extra.shift() ?? 0.1);
    expect(result).toMatchObject({ winner: shabab, decidedBy: 'extra time', legs: [first, { ...second, homeGoals: 2 }] });
    expect(second.homeGoals).toBe(1);
    expect(settleAfcTie('Round of 16', [first, leg(shabab, ain, 0, 0)], () => { throw Error('aggregate decided the tie'); }))
      .toMatchObject({ winner: ain, decidedBy: 'aggregate' });
  });

  it('separates the highest surviving regional seeds until the final and replays the same full season', () => {
    const bothFirst = new Set();
    for (let seed = 0; seed < 32; seed++) {
      const record = simulateAfc2027(String(seed));
      const [west, east] = [record.knockout.slice(0, 4), record.knockout.slice(4, 8)];
      const ranked = record.regions;
      for (const [region, ties] of [['West', west], ['East', east]] as const) {
        const table = ranked[region].table;
        expect(table).toHaveLength(16);
        expect(ties.map(tie => [tie.legs[0].home, tie.legs[0].away])).toEqual(
          [0, 1, 2, 3].map(index => [table[7 - index].club, table[index].club]));
        for (const tie of ties) expect(tie.legs.map(({ start, end }) => ({ start, end }))).toEqual(AFC_2027_ROUND_OF_16_WINDOWS[region]);
      }
      const quarters = record.knockout.slice(8, 12);
      const westTop = ranked.West.table.find(row => west.some(tie => tie.winner === row.club))!;
      const eastTop = ranked.East.table.find(row => east.some(tie => tie.winner === row.club))!;
      expect(new Set([quarters[0].legs[0].home, quarters[2].legs[0].home])).toEqual(new Set([westTop.club, eastTop.club]));
      const westFirst = quarters[0].legs[0].home === westTop.club;
      bothFirst.add(westFirst);
      expect(quarters.filter(tie => west.some(entry => entry.winner === tie.legs[0].home))).toHaveLength(2);
      for (const tie of quarters) expect(west.some(entry => entry.winner === tie.legs[0].home)).not.toBe(west.some(entry => entry.winner === tie.legs[0].away));

      const [semiOne, semiTwo, final] = record.knockout.slice(12);
      expect([semiOne.legs[0].home, semiOne.legs[0].away]).toEqual(quarters.slice(0, 2).map(tie => tie.winner));
      expect([semiTwo.legs[0].home, semiTwo.legs[0].away]).toEqual(quarters.slice(2).map(tie => tie.winner));
      expect([final.legs[0].home, final.legs[0].away]).toEqual([semiOne.winner, semiTwo.winner]);
      expect(final.legs[0]).toMatchObject(AFC_2027_FINALS_WINDOW);
      expect(record.champion).toBe(final.winner);
      expect(record.leagueMatches).toHaveLength(128);
      expect(record.knockout).toHaveLength(15);
      expect(record.knockout.flatMap(tie => tie.legs)).toHaveLength(23);
      expect(simulateAfc2027(String(seed))).toEqual(record);
    }
    expect(bothFirst.size).toBe(2);
  });
});
