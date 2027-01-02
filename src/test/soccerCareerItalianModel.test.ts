import { describe, expect, it } from 'vitest';
import { historicalSerieAMembers, juventusRuling } from '@/lib/soccerCareerHistoricalSerieA';
import { leagueForecast } from '@/lib/soccerCareerLeagueForecast';
import { leagueControl, leagueShots } from '@/lib/soccerCareerLiveMatch';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueRates, playedLeagueView, playLeagueMinutes, readPlayedLeague,
  type PlayedLeagueInput,
} from '@/lib/soccerCareerPlayedLeague';

function setup(year: number, enabled = true): PlayedLeagueInput {
  const club = 'Juventus';
  const names = historicalSerieAMembers(Math.min(year, 2025), club)!;
  return {
    league: 'Serie A', club, seed: 71368, year,
    ...(enabled && { italianModel: year < 2022 ? 'serie-a-early-v1' as const : 'serie-a-modern-v1' as const }),
    ...(year < 2026 && { italianCalendar: 'serie-a-v1' as const }),
    members: names.map(name => ({ club: name, strength: 61 })),
    player: { position: 'CM', goalShare: .27, assistShare: .24, appearances: Array(38).fill({ onAt: 1, offAt: 91 }) },
  };
}

describe('Serie A live scoring', () => {
  it('keeps the original equal-team rates in an existing save, including neutral matches', () => {
    const old = openPlayedLeague(setup(2024, false))!;
    const next = openPlayedLeague(setup(2024))!;
    expect(old.edition).toBe(next.edition);
    expect(old).not.toHaveProperty('italianModel');
    expect(old).not.toHaveProperty('italianModelSeal');
    expect(playedLeagueRates(old, [0, 1])).toEqual([1.45, 1.17]);
    expect(playedLeagueRates(old, [0, 1], true)).toEqual([1.25, 1.25]);
    expect(playedLeagueRates(next, [0, 1])).toEqual([1.37, 1.17]);
    expect(playedLeagueRates(next, [0, 1], true)).toEqual([1.27, 1.27]);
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
    expect(home).toBeCloseTo(1.92);
    expect(away).toBeCloseTo(.62);
    expect(playedLeagueRates(side, [0, 1], true)).toEqual(playedLeagueRates(side, [1, 0], true).reverse());
    expect(leagueForecast([home, away], true)[0]).toBeGreaterThan(leagueForecast([home, away], false)[0]);
    expect(playedLeagueRates(rates(100, 1), [0, 1])).toEqual([4.2, .12]);
  });

  it('rejects a foreign, missing, stale or early model marker', () => {
    expect(openPlayedLeague(setup(2019, false))).not.toBeNull();
    expect(openPlayedLeague(setup(2019))).toBeNull();
    const other = { ...setup(2026), league: 'Premier League' as const };
    expect(openPlayedLeague({ ...other, italianModel: undefined })).not.toBeNull();
    expect(openPlayedLeague(other)).toBeNull();
    expect(openPlayedLeague({ ...setup(2021), italianModel: 'serie-a-modern-v1' })).toBeNull();
    expect(openPlayedLeague({ ...setup(2022), italianModel: 'serie-a-early-v1' })).toBeNull();
    const current = openPlayedLeague(setup(2024))!;
    expect(current.italianModelSeal).toBeTruthy();
    const stale = openPlayedLeague(setup(2025))!;
    expect(readPlayedLeague({ ...current, italianModel: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, italianModel: 'serie-a-modern-v2' })).toBeNull();
    expect(readPlayedLeague({ ...current, italianModelSeal: stale.italianModelSeal })).toBeNull();
    expect(readPlayedLeague({ ...current, italianModelSeal: undefined })).toBeNull();
    expect(readPlayedLeague({ ...current, spanishShots: 'laliga-1' })).toBeNull();
    expect(readPlayedLeague({ ...current, englishShots: 'premier-1' })).toBeNull();
  });

  it.each([2020, 2021, 2022, 2023, 2024, 2025, 2026])('preserves the %i forecast and both live decisions after reload', year => {
    let state = openPlayedLeague(setup(year), true)!;
    const before = playedLeagueView(state)!;
    const own = before.nextOwn!;
    expect(own.homeGoals).toBeNull();
    expect(own.awayGoals).toBeNull();
    const expected = year < 2022 ? 'serie-a-early-v1' : 'serie-a-modern-v1';
    expect(own.forecastRates).toEqual(year < 2022 ? [1.56, 1.39] : [1.37, 1.17]);
    const neutral = year < 2022 ? 1.475 : 1.27;
    expect(playedLeagueRates(state, [0, 1], true)).toEqual([neutral, neutral]);
    expect(before.rounds.flatMap(r => r.matches).filter(m => m.forecastRates)).toHaveLength(38);
    const fixture = own.id;
    state = playLeagueMinutes(state, { kind: 'kickoff', fixture });
    for (const choice of ['support', 'commit'] as const) {
      const live = playedLeagueView(state)!.live!;
      expect(live.italianModel).toBe(expected);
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
    expect(settled.italianModel).toBe(expected);
    const replay = { fixture, stop: null, position: before.position, home: settled.home === state.club, goals: settled.goals!,
      plays: settled.plays!, italianModel: settled.italianModel, homeShare: settled.homeShare };
    expect(leagueShots(replay)).toEqual(all);
    expect(leagueControl(replay, all)).toEqual(leagueControl(final, all));
  });

  it('dates each ruling without leaking later changes', () => {
    expect(juventusRuling(2022)).toBeUndefined();
    expect(juventusRuling(2022, '2023-01-19')).toBeUndefined();
    expect(juventusRuling(2022, '2023-01-20')).toEqual({ date: '2023-01-20', points: 15 });
    expect(juventusRuling(2022, '2023-04-19')?.points).toBe(15);
    expect(juventusRuling(2022, '2023-04-20')).toEqual({ date: '2023-04-20', points: 0 });
    expect(juventusRuling(2022, '2023-05-21')?.points).toBe(0);
    expect(juventusRuling(2022, '2023-05-22')).toEqual({ date: '2023-05-22', points: 10 });
    expect(juventusRuling(2023, '2024-05-22')).toBeUndefined();
  });

  it.each([['Juventus', true], ['Napoli', true], ['Juventus', false]] as const)(
    'checks the table from %s after every matchday, new career %s', (club, enabled) => {
      const base = setup(2022, enabled);
      let state = openPlayedLeague({ ...base, club, player: { ...base.player, appearances: Array(38).fill(null) } })!;
      const seen = new Set<number | undefined>();
      for (let played = 0; played <= 38; played++) {
        const view = playedLeagueView(state)!;
        expect(view.roundsPlayed).toBe(played);
        const through = view.rounds[played - 1]?.matches.at(-1)?.date ?? '';
        const points = !enabled || through < '2023-01-20' ? undefined
          : through < '2023-04-20' ? 15 : through < '2023-05-22' ? 0 : 10;
        seen.add(points);
        const juve = view.table.find(team => team.club === 'Juventus')!;
        expect(juve.juventusRuling?.points).toBe(points);
        expect(view.table.every(team => team.points === 3 * team.wins + team.draws
          - (team.club === 'Juventus' ? points ?? 0 : 0))).toBe(true);
        expect(view.table.every(team => team.club === 'Juventus' || !team.juventusRuling)).toBe(true);
        if (played < 38) state = readPlayedLeague(JSON.parse(JSON.stringify(advancePlayedLeague(state))))!;
      }
      expect([...seen]).toEqual(enabled ? [undefined, 15, 0, 10] : [undefined]);
    });
});
