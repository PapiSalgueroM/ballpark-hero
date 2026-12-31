import { describe, expect, it } from 'vitest';
import { historicalLigue1Members } from '@/lib/soccerCareerHistoricalLigue1';
import { leagueForecast } from '@/lib/soccerCareerLeagueForecast';
import { leagueControl, leagueShots } from '@/lib/soccerCareerLiveMatch';
import {
  openPlayedLeague, playedLeagueRates, playedLeagueView, playLeagueMinutes, readPlayedLeague,
  type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';

function setup(year: number, enabled = true): PlayedLeagueInput {
  const club = 'PSG';
  const names = historicalLigue1Members(Math.min(year, 2025), club)!;
  return {
    league: 'Ligue 1', club, seed: 71368, year,
    ...(enabled && { frenchModel: year < 2023 ? 'ligue1-20-v1' as const : 'ligue1-18-v1' as const }),
    ...(year >= 2020 && year < 2026 && { frenchCalendar: 'ligue-1-v1' as const }),
    members: names.map(name => ({ club: name, strength: 61 })),
    player: { position: 'CM', goalShare: .27, assistShare: .24, appearances: Array(year === 2019 ? 27 : year < 2023 ? 38 : 34).fill({ onAt: 1, offAt: 91 }) },
  };
}

describe('Ligue 1 live scoring', () => {
  it('keeps the original equal-team rates in an existing save, including neutral matches', () => {
    const old = openPlayedLeague(setup(2024, false))!;
    const next = openPlayedLeague(setup(2024))!;
    expect(old.edition).toBe(next.edition);
    expect(old).not.toHaveProperty('frenchModel');
    expect(old).not.toHaveProperty('frenchModelSeal');
    expect(playedLeagueRates(old, [0, 1])).toEqual([1.45, 1.17]);
    expect(playedLeagueRates(old, [0, 1], true)).toEqual([1.25, 1.25]);
    expect(playedLeagueRates(next, [0, 1])).toEqual([1.55, 1.29]);
    expect(playedLeagueRates(next, [0, 1], true)).toEqual([1.42, 1.42]);
    expect(playedLeagueView(old)!.nextOwn).not.toHaveProperty('forecastRates');
    expect(playedLeagueView(next)!.nextOwn!.id).toBe(playedLeagueView(old)!.nextOwn!.id);
    expect(readPlayedLeague(JSON.parse(JSON.stringify(old)))).toEqual(old);
  });

  it('uses only the entering strengths with symmetric neutral ratings and bounded extremes', () => {
    const base = setup(2026);
    const rates = (a: number, b: number) => openPlayedLeague({ ...base, members: base.members.map((m, i) =>
      ({ ...m, strength: i === 0 ? a : i === 1 ? b : m.strength })) })!;
    const side = rates(70, 60);
    const [home, away] = playedLeagueRates(side, [0, 1]);
    expect(home).toBeCloseTo(2.10);
    expect(away).toBeCloseTo(.74);
    expect(playedLeagueRates(side, [0, 1], true)).toEqual(playedLeagueRates(side, [1, 0], true).reverse());
    expect(leagueForecast([home, away], true)[0]).toBeGreaterThan(leagueForecast([home, away], false)[0]);
    expect(playedLeagueRates(rates(100, 1), [0, 1])).toEqual([4.2, .12]);
  });

  it('rejects a foreign, missing, stale or early model marker', () => {
    expect(openPlayedLeague(setup(2019, false))).not.toBeNull();
    expect(openPlayedLeague(setup(2019))).toBeNull();
    const other = { ...setup(2026), league: 'Bundesliga' as const };
    expect(openPlayedLeague({ ...other, frenchModel: undefined })).not.toBeNull();
    expect(openPlayedLeague(other)).toBeNull();
    expect(openPlayedLeague({ ...setup(2022), frenchModel: 'ligue1-18-v1' })).toBeNull();
    expect(openPlayedLeague({ ...setup(2023), frenchModel: 'ligue1-20-v1' })).toBeNull();
    const current = openPlayedLeague(setup(2024))!;
    expect(current.frenchModelSeal).toBeTruthy();
    const stale = openPlayedLeague(setup(2025))!;
    expect(readPlayedLeague({ ...current, frenchModel: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, frenchModel: 'ligue1-18-v2' })).toBeNull();
    expect(readPlayedLeague({ ...current, frenchModelSeal: stale.frenchModelSeal })).toBeNull();
    expect(readPlayedLeague({ ...current, frenchModelSeal: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, spanishShots: 'laliga-1' })).toBeNull();
    expect(readPlayedLeague({ ...current, englishShots: 'premier-1' })).toBeNull();
  });

  it.each([2020, 2021, 2022, 2023, 2024, 2025, 2026])('preserves the %i forecast and both live decisions after reload', year => {
    let state = openPlayedLeague(setup(year), true)!;
    const before = playedLeagueView(state)!;
    const own = before.nextOwn!;
    expect(own.homeGoals).toBeNull();
    expect(own.awayGoals).toBeNull();
    const expected = year < 2023 ? 'ligue1-20-v1' : 'ligue1-18-v1';
    expect(own.forecastRates).toEqual(year < 2023 ? [1.49, 1.30] : [1.55, 1.29]);
    const neutral = year < 2023 ? 1.395 : 1.42;
    expect(playedLeagueRates(state, [0, 1], true)).toEqual([neutral, neutral]);
    expect(before.rounds.flatMap(r => r.matches).filter(m => m.forecastRates)).toHaveLength(year < 2023 ? 38 : 34);
    const fixture = own.id;
    state = playLeagueMinutes(state, { kind: 'kickoff', fixture });
    for (const choice of ['support', 'commit'] as const) {
      const live = playedLeagueView(state)!.live!;
      expect(live.frenchModel).toBe(expected);
      expect(live.stop?.kind).toBe('duel');
      const earlier = leagueShots(live).filter(shot => shot[0] < live.stop!.minute);
      const step = { kind: 'match-call', fixture, id: live.stop!.id, choice } as const;
      state = readPlayedLeague(JSON.parse(JSON.stringify(playLeagueMinutes(state, step))))!;
      expect(playLeagueMinutes(state, step)).toBe(state);
      const resumed = playedLeagueView(state)!.live!;
      expect(leagueShots(resumed).filter(shot => shot[0] < live.stop!.minute)).toEqual(earlier);
    }
    const final = playedLeagueView(state)!.live!;
    expect(final.stop).toBeNull();
    const all = leagueShots(final);
    const result = readPlayedLeague(JSON.parse(JSON.stringify(playLeagueMinutes(state, { kind: 'whistle', fixture }))))!;
    const settled = playedLeagueView(result)!.rounds[0].matches.find(m => m.id === fixture)!;
    expect(settled.forecastRates).toEqual(own.forecastRates);
    expect(settled.frenchModel).toBe(expected);
    const replay = { fixture, stop: null, position: before.position, home: settled.home === state.club, goals: settled.goals!,
      plays: settled.plays!, frenchModel: settled.frenchModel, homeShare: settled.homeShare };
    expect(leagueShots(replay)).toEqual(all);
    expect(leagueControl(replay, all)).toEqual(leagueControl(final, all));
  });
});
