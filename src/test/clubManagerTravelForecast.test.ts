import { afterEach, describe, expect, it, vi } from 'vitest';
import { evalWorldComp, fixtureFor, startCareer } from '@/lib/clubManager';
import { certainFixturesLeft, projectFinances, travelCost } from '@/lib/clubManagerFinances';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => vi.restoreAllMocks());

describe('Club Manager travel forecast', () => {
  it.each([true, false])('counts an earned two-leg tie once, including before its draw (qualified %s)', wins => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('travel-schedule'));
    const state = startCareer('Manchester City');
    const slice = state.worldComps!.ucl!;
    const mine = Object.fromEntries(evalWorldComp(state, 'ucl')!.nights.slice(0, 8).map((night, n) => {
      const home = night.fixtures.some(f => f.home === state.clubName);
      return [n, home === wins ? { h: 3, a: 0 } : { h: 0, a: 3 }];
    }));
    const at = (n: number) => state.calendar.findIndex(entry => entry.night?.k === 'ucl' && entry.night.n === n);
    const books = JSON.stringify(state.books);
    for (const n of [7, 8, 9, 10]) {
      state.worldComps!.ucl = { ...slice, mine: Object.fromEntries(Object.entries(mine).slice(0, n)) };
      state.week = at(n);
      const result = evalWorldComp(state, 'ucl')!;
      expect(result.nightsDone).toBe(n);
      expect(result.table!.slice(0, 8).some(row => row.club === state.clubName)).toBe(wins);
      const drawn = state.calendar.slice(state.week).flatMap(entry => {
        const fx = entry.type !== 'window' && fixtureFor(state, entry);
        return fx ? [fx] : [];
      });
      const waiting = wins && n < 10 ? 1 : 0;
      expect(certainFixturesLeft(state)).toEqual({
        home: drawn.filter(fx => fx.home === true).length + waiting,
        away: drawn.filter(fx => fx.home === false).length + waiting,
        euroAway: Number(wins) + drawn.filter(fx => fx.competition === 'uclGroup' && !fx.home).length,
      });
      expect(JSON.stringify(state.books)).toBe(books);
    }
  });

  it('prices each guaranteed European trip at the same rate as the match ledger', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('travel-schedule'));
    const state = startCareer('Manchester City');
    const before = JSON.stringify(state);
    const away = state.calendar.flatMap(entry => {
      const fixture = entry.type !== 'window' && fixtureFor(state, entry);
      return fixture && fixture.home === false ? [{ entry, fixture }] : [];
    });
    const european = away.filter(({ entry }) => entry.type === 'uclNight');
    expect(european).toHaveLength(4);
    expect(european.every(({ fixture }) => fixture.competition === 'uclGroup')).toBe(true);
    expect(certainFixturesLeft(state)).toMatchObject({ away: away.length, euroAway: 4 });
    const scheduled = away.reduce((total, { fixture }) => total + travelCost(state, fixture.competition), 0);
    const travel = projectFinances(state).spend.find(row => row.id === 'travel');
    expect(travel?.actual).toBe(0);
    expect(travel?.projected).toBeCloseTo(scheduled, 2);
    expect(JSON.stringify(state)).toBe(before);
    // A played trip is no longer a future cost. Unknown knockout draws
    // must not produce a speculative fifth away day.
    state.week = state.calendar.indexOf(european[0].entry) + 1;
    expect(certainFixturesLeft(state).euroAway).toBe(3);
  });
});
