import { afterEach, describe, expect, it, vi } from 'vitest';
import { evalWorldComp, fixtureFor, startCareer } from '@/lib/clubManager';
import { certainFixturesLeft, projectFinances, travelCost } from '@/lib/clubManagerFinances';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => vi.restoreAllMocks());

describe('Club Manager travel forecast', () => {
  it.each([
    ['WWWLLLL', false],
    ['WWWDDLL', true],
  ] as const)('prices a possible tie separately before the last league game (%s)', (form, drawEnough) => {
    const rng = vi.spyOn(Math, 'random').mockImplementation(keyedRng('travel-schedule'));
    const state = startCareer('Manchester City');
    const initial = state.worldComps!.ucl!;
    const games = evalWorldComp(state, 'ucl')!.nights.slice(0, 8);
    const results = (text: string) => Object.fromEntries(games.slice(0, text.length).map((night, i) => {
      const home = night.fixtures.some(f => f.home === state.clubName);
      if (text[i] === 'D') return [i, { h: 1, a: 1 }];
      return [i, home === (text[i] === 'W') ? { h: 3, a: 0 } : { h: 0, a: 3 }];
    }));
    const at = (n: number) => state.calendar.findIndex(entry => entry.night?.k === 'ucl' && entry.night.n === n);
    state.worldComps!.ucl = { ...initial, mine: results(form) };
    state.week = at(7);
    const table = evalWorldComp(state, 'ucl')!.table!;
    expect(table).toHaveLength(36);
    const share = table.reduce((n, row) => n + row.w + (drawEnough ? row.d : 0), 0) / (36 * 7);
    const before = JSON.stringify(state);
    rng.mockClear();
    const p = projectFinances(state);
    expect(rng).not.toHaveBeenCalled();
    expect(JSON.stringify(state)).toBe(before);
    const gate = p.income.find(row => row.id === 'possibleGate')!;
    const trip = p.spend.find(row => row.id === 'possibleTrip')!;
    expect(gate).toMatchObject({ actual: 0, kitty: true });
    expect(trip).toMatchObject({ actual: 0, kitty: false });
    expect(p.caveat).toContain(drawEnough ? 'win or draw' : 'A win puts you through');
    const gates = p.income.filter(row => ['tickets', 'concessions'].includes(row.id));
    const perHome = gates.reduce((n, row) => n + row.projected - row.actual, 0) / p.homeGamesLeft;
    expect(Math.abs(gate.projected - perHome * share)).toBeLessThan(0.01);
    expect(trip.projected).toBeCloseTo(travelCost(state, 'uclGroup') * share, 2);
    const known = certainFixturesLeft(state);
    expect(p.homeGamesLeft).toBe(known.home);
    expect(p.awayTripsLeft).toBe(known.away);
    const broken = { ...state, calendar: state.calendar.filter((_, i) => i !== at(10)) };
    for (const other of [broken, { ...state, week: at(8) }]) {
      expect(projectFinances(other).income.some(line => line.id === 'possibleGate')).toBe(false);
      expect(projectFinances(other).spend.some(line => line.id === 'possibleTrip')).toBe(false);
    }
    state.worldComps!.ucl = { ...initial, mine: results(form + 'W') };
    state.week = at(8);
    const settled = projectFinances(state);
    expect(settled.income.some(line => line.id === 'possibleGate')).toBe(false);
    expect(settled.spend.some(line => line.id === 'possibleTrip')).toBe(false);
    expect(certainFixturesLeft(state).euroAway).toBe(1);
    expect(settled.incomeActual).toBe(p.incomeActual);
    expect(settled.spendActual).toBe(p.spendActual);
  });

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
