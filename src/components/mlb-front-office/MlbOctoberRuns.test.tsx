import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MLB_TEAM_MAP } from '@/data/conquestDataMlb';
import { keyedRng } from '@/lib/keyedRng';
import { readMlbOctoberScoredMatches } from '@/lib/mlbFoOctoberRuns';
import { archiveMlbFoRounds, readMlbFoRoundArchive } from '@/lib/mlbFoRoundArchive';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { initMlbLeague, mlbAiMoves, mlbWinProb, readMlbOctoberReceipt, runMlbPlayoffs, setMlbOctoberRotation, simMlbRound,
  MLB_ROUNDS, type MlbLeague, type MlbSeriesResult } from '@/lib/mlbFrontOffice';
import { indexCompletedMatches } from '@/lib/simulationMatchArchive';
import MlbFrontOfficeBoard from './MlbFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const team = 'BOS';
const key = 'mlb-front-office-save-v1';
const worldId = 'a'.repeat(32);
const stored = () => localStorage.getItem(key)!;
const saved = () => JSON.parse(stored());
const label = (club: string) => {
  const row = MLB_TEAM_MAP.get(club)!;
  return [row.city, row.name].join(' ');
};
const startPlay = () => fireEvent.click(screen.getByText('Play', { exact: true }));
const finishSeason = () => fireEvent.click(screen.getByRole('button', { name: 'Final stretch + October' }));

function reopen(raw: string) {
  cleanup();
  localStorage.setItem(key, raw);
  render(<MlbFrontOfficeBoard />);
  expect(stored()).toBe(raw);
}

function endOfRegularSeason() {
  const league = initMlbLeague(keyedRng('October scored roster'));
  league.inSeasonRatings = true;
  league.round = MLB_ROUNDS;
  for (const club of Object.values(league.teams)) {
    club.wins = 78;
    club.losses = 78;
  }
  league.teams[team].wins = 104;
  league.teams[team].losses = 52;
  return league;
}

function play(league: MlbLeague, name: string) {
  const random = keyedRng(name);
  const draws: number[] = [];
  const result = runMlbPlayoffs(league, () => {
    const value = random();
    draws.push(value);
    return value;
  }, undefined, team);
  return { result, draws };
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('MLB Front Office October game results', () => {
  it.each([false, true, 'elimination'] as const)('keeps the bracket, all actual winners, pitcher decisions and exact draw tape with rotation %s', mode => {
    const earlier = setMlbOctoberRotation(endOfRegularSeason(), team, mode);
    const scored = { ...structuredClone(earlier), octoberScoring: 1 as const };
    const [old, next] = [earlier, scored].map(league => play(league, 'October scored replay ' + String(mode)));
    expect(next.draws).toEqual(old.draws);
    expect(next.result.champion).toBe(old.result.champion);
    expect(next.result.series.map(({ runScores, ...series }) => series)).toEqual(old.result.series);
    let cursor = 0;
    for (const [index, row] of next.result.series.entries()) {
      const games = readMlbOctoberScoredMatches(row, index, scored.season, team, worldId)!;
      expect(games).toHaveLength(row.homeWins + row.awayWins);
      expect(games.filter(game => game.homeScore > game.awayScore)).toHaveLength(row.homeWins);
      expect(games.every(game => game.edition.worldId === worldId && game.stage === 'postseason' && game.date === undefined)).toBe(true);
      if (!mode) {
        const probability = mlbWinProb(scored.teams[row.home], scored.teams[row.away]);
        expect(games.map(game => game.homeScore > game.awayScore))
          .toEqual(old.draws.slice(cursor, cursor + games.length).map(draw => draw < probability));
      }
      if (row.october) {
        expect(games.map(game => (game.homeScore > game.awayScore) === (game.home === team)))
          .toEqual(row.october.games.map(game => game.won));
      }
      cursor += games.length;
    }
    expect(cursor).toBe(next.draws.length);
    expect(next.result.series).toHaveLength(11);
    expect(next.result.series.some(row => !!row.october)).toBe(Boolean(mode));

    scored.champions.push({ season: scored.season, team: next.result.champion });
    const archive = archiveMlbFoRounds(scored, team, null, null, next.result)!;
    expect(archive[0].postseason).toEqual(next.result);
    const prior = readMlbFoRoundArchive({ ...scored, season: scored.season + 1, roundArchive: archive })[0];
    expect(prior.postseason).toEqual(next.result);

    const damaged = structuredClone(archive);
    damaged[0].postseason!.series[0].runScores!.games[0][0] = 1;
    expect(damaged).not.toEqual(archive);
    const repaired = readMlbFoRoundArchive({ ...scored, season: scored.season + 1, roundArchive: damaged })[0].postseason!;
    expect(repaired.series[0].runScores).toBeUndefined();
    expect(repaired.series.slice(1)).toEqual(next.result.series.slice(1));
    expect(repaired.champion).toBe(next.result.champion);
    expect(damaged[0].postseason!.series[0].runScores!.games[0][0]).toBe(1);
  });

  it('refuses altered series placement, conflicting pitching and an impossible decisive-game sequence', () => {
    const legacy: MlbSeriesResult = {
      name: 'AL Wild Card 3v6', home: 'BOS', away: 'NYY', homeWins: 2, awayWins: 1, winner: 'BOS',
      october: { team, games: [true, false, true].map((won, index) => ({ pitcher: 'Starter ' + (index + 1), rating: 83, won })) },
    };
    expect(readMlbOctoberReceipt(legacy, team)).toEqual(legacy.october);
    expect(readMlbOctoberScoredMatches(legacy, 0, 2026, team)).toBeUndefined();

    const row: MlbSeriesResult = { ...legacy, runScores: { v: 1, season: 2026, round: 28, games: [
      [0, 'BOS', 'NYY', 6, 2], [1, 'BOS', 'NYY', 3, 7], [2, 'BOS', 'NYY', 1, 0],
    ] } };
    expect(readMlbOctoberScoredMatches(row, 0, 2026, team)?.map(game => [game.homeScore, game.awayScore]))
      .toEqual([[6, 2], [3, 7], [1, 0]]);
    expect(readMlbOctoberScoredMatches(row, 1, 2026, team)).toBeUndefined();
    expect(readMlbOctoberScoredMatches(row, 0, 2027, team)).toBeUndefined();
    const [game] = readMlbOctoberScoredMatches(row, 0, 2026, team)!;
    expect(() => indexCompletedMatches(game.edition, [{ ...game, stage: 'regular', round: 1 }])).toThrow(/Invalid fixture coordinates/);

    const contradictory = structuredClone(row);
    const [, loss, clincher] = contradictory.runScores!.games;
    [loss[3], loss[4], clincher[3], clincher[4]] = [clincher[3], clincher[4], loss[3], loss[4]];
    delete contradictory.october;
    expect(readMlbOctoberScoredMatches(contradictory, 0, 2026, team)).toBeUndefined();

    const wrongPitcherGame = structuredClone(row);
    [wrongPitcherGame.october!.games[0].won, wrongPitcherGame.october!.games[1].won] = [false, true];
    expect(readMlbOctoberReceipt(wrongPitcherGame, team)).not.toBeNull();
    expect(readMlbOctoberScoredMatches(wrongPitcherGame, 0, 2026, team)).toBeUndefined();
    const lossAfterClinch = structuredClone(row);
    [lossAfterClinch.october!.games[1].won, lossAfterClinch.october!.games[2].won] = [true, false];
    expect(readMlbOctoberReceipt(lossAfterClinch, team)).toBeNull();
    expect(readMlbOctoberScoredMatches(lossAfterClinch, 0, 2026, team)).toHaveLength(3);
  });

  it('opens the same October runs after a refused final stretch and after draft rollover', () => {
    vi.spyOn(Math, 'random').mockImplementation(keyedRng('October scores actual board'));
    const league = setMlbOctoberRotation({ ...endOfRegularSeason(), octoberScoring: 1 }, team, 'elimination');
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, worldId, phase: 'hub', seasonsPlayed: 0, titles: 0,
      trust: 100, draftClass: null, picksLeft: 0 }));
    const initial = stored();
    const set = Storage.prototype.setItem;
    const writes: string[] = [];
    let deny: 'october' | 'winter' | null = 'october';
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key) {
        const next = JSON.parse(value);
        if (next.phase === 'recap' || next.league.season > league.season) {
          writes.push(value);
          if (deny === 'october' || (deny === 'winter' && next.league.season > league.season)) return;
        }
      }
      set.call(this, name, value);
    });
    const check = (row: MlbSeriesResult) => {
      const panel = within(screen.getByRole('region', { name: 'October game scores' }));
      const summary = panel.getByText([row.name, label(row.home) + ' vs ' + label(row.away)].join(' · '), { exact: true });
      fireEvent.click(summary);
      const visibleSeries = summary.closest('details')!;
      expect(visibleSeries).toHaveAttribute('open');
      const results = within(within(visibleSeries).getByRole('list', { name: 'Game scores' })).getAllByRole('listitem');
      expect(results.map(item => item.textContent)).toEqual(row.runScores!.games.map(([index, home, away, homeRuns, awayRuns]) =>
        'Game ' + (index + 1) + label(home) + ' ' + homeRuns + ' · ' + label(away) + ' ' + awayRuns));
    };

    const view = render(<MlbFrontOfficeBoard />);
    fireEvent.click(screen.getByText('Play', { exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Final stretch + October' }));
    expect(stored()).toBe(initial);
    expect(writes).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'October game scores' })).toBeNull();
    deny = null;
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(writes).toEqual([writes[0], writes[0]]);
    const settled = stored();
    const postseason = saved().postseason;
    const final = postseason.series[10] as MlbSeriesResult;
    check(final);
    view.unmount();

    const recap = render(<MlbFrontOfficeBoard />);
    expect(stored()).toBe(settled);
    check(final);
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    expect(saved().phase).toBe('draft');
    deny = 'winter';
    const beforeWinter = writes.length;
    let draftBytes = stored();
    for (let i = 0; i < 12 && writes.length === beforeWinter; i += 1) {
      draftBytes = stored();
      fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
    }
    expect(writes.length).toBe(beforeWinter + 1);
    expect(stored()).toBe(draftBytes);
    const proposed = writes.at(-1)!;
    expect(JSON.parse(proposed).league.roundArchive[0].postseason).toEqual({
      champion: postseason.champion, series: postseason.series,
    });
    deny = null;
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(stored()).toBe(proposed);
    expect(writes.slice(-2)).toEqual([proposed, proposed]);
    recap.unmount();

    render(<MlbFrontOfficeBoard />);
    fireEvent.click(screen.getByText('Play', { exact: true }));
    fireEvent.click(screen.getByText('Playoff series', { exact: true }));
    check(final);
    expect(stored()).toBe(proposed);
  });

  it('settles the same eleven October scorebooks and four managed series after the same ambient final round', () => {
    const ambient = vi.spyOn(Math, 'random').mockImplementation(keyedRng('MLB October franchise creator'));
    render(<MlbFrontOfficeBoard />);
    fireEvent.click(screen.getByRole('button', { name: /Boston Red Sox/ }));
    const admitted = saved();
    expect(admitted.league).toMatchObject({ regularRngVersion: 1, postseasonRngVersion: 1, octoberScoring: 1 });

    const prior = endOfRegularSeason();
    const priorPostseason = runMlbPlayoffs(prior, keyedRng('Earlier aggregate October data'), undefined, team);
    prior.champions.push({ season: prior.season, team: priorPostseason.champion });
    const priorArchive = archiveMlbFoRounds(prior, team, null, null, priorPostseason);
    expect(priorArchive?.[0].postseason?.series).toHaveLength(11);

    const league: MlbLeague = { ...admitted.league, season: 2027, round: MLB_ROUNDS, champions: prior.champions,
      regularCalendar: createFoRegularCalendar('mlb', 2027), roundRuns: { v: 1, season: 2027, team, rounds: [] }, roundArchive: priorArchive };
    for (const club of Object.values(league.teams)) {
      club.wins = club.abbr === team ? 97 : club.abbr === 'NYY' ? 106 : 78;
      club.losses = 156 - club.wins;
    }
    const simulated = setMlbOctoberRotation(structuredClone(league), team, 'elimination');
    const regular = keyedRng('MLB October marked final regular round');
    const finalDraws: number[] = [];
    const draw = () => { const value = regular(); finalDraws.push(value); return value; };
    simMlbRound(simulated, team, draw, { recordGameOutcomes: true, recordInjuries: true });
    mlbAiMoves(simulated, team, draw);

    function scorebooks(id: string) {
      return runMlbPlayoffs(structuredClone(simulated),
        keyedRng(JSON.stringify(['mlb-front-office', 'postseason', 1, id, league.season])), undefined, team);
    }
    const octoberWorld = Array.from({ length: 128 }, (_, slot) => (slot + 1).toString(16).padStart(32, '0')).find(id => {
      const clubSeries = scorebooks(id).series.filter(row => row.october);
      return clubSeries.length === 4 && clubSeries.some(row => row.october!.games.some(game => game.shortRest));
    });
    expect(octoberWorld).toBeDefined();
    const expected = scorebooks(octoberWorld!);
    const input = JSON.stringify({ league, myTeam: team, worldId: octoberWorld, phase: 'hub', seasonsPlayed: 1,
      titles: 0, trust: 100, draftClass: null, picksLeft: 0 });
    const bookPitching = (raw: string) => {
      reopen(raw);
      startPlay();
      fireEvent.change(screen.getByRole('combobox', { name: 'October rotation' }), { target: { value: 'elimination' } });
      expect(saved().league.octoberRotation.mode).toBe('elimination');
      return stored();
    };
    const opening = bookPitching(input);
    const useFinalTape = (fallback: number) => {
      let cursor = 0;
      ambient.mockImplementation(() => finalDraws[cursor++] ?? fallback).mockClear();
    };
    useFinalTape(.03);
    finishSeason();
    const accepted = stored();
    const result = saved();
    expect(ambient.mock.results.map(value => value.value)).toEqual(finalDraws);
    expect(result.postseason).toMatchObject(expected);
    expect(result.postseason.series).toHaveLength(11);
    expect(result.league.roundArchive).toEqual(priorArchive);
    expect(result.league.champions.at(-1)).toEqual({ season: 2027, team: expected.champion });
    expect(result.league.roundRuns.rounds[0].games).toHaveLength(6);
    for (const [slot, row] of (result.postseason.series as MlbSeriesResult[]).entries()) {
      const scored = readMlbOctoberScoredMatches(row, slot, 2027, team, octoberWorld);
      expect(scored).toHaveLength(row.homeWins + row.awayWins);
    }

    reopen(opening);
    startPlay();
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key && attempts.push(value) === 1) return;
      set.call(this, name, value);
    });
    useFinalTape(.97);
    finishSeason();
    expect(stored() === opening && attempts[0] === accepted).toBe(true);
    expect(screen.queryByRole('region', { name: 'October game scores' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(attempts.length === 2 && attempts[1] === accepted && stored() === accepted).toBe(true);
    expect(ambient.mock.results.map(value => value.value)).toEqual(finalDraws);
    reopen(accepted);
    expect(within(screen.getByRole('region', { name: 'October game scores' })).getByText(/World Series/)).toBeVisible();
    ambient.mockImplementation(keyedRng('MLB October marked winter'));
    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    expect(saved().picksLeft).toBe(2);
    for (let selection = 0; selection < 2; selection++) {
      fireEvent.click(screen.getAllByRole('button', { name: /· age \d+/ })[0]);
    }
    expect(saved().league).toMatchObject({ season: 2028, postseasonRngVersion: 1 });
    const archive = saved().league.roundArchive;
    expect(archive.find((entry: { season: number }) => entry.season === 2026)).toEqual(priorArchive![0]);
    expect(archive.find((entry: { season: number }) => entry.season === 2027).postseason).toEqual(expected);

    const earlier = JSON.parse(opening);
    delete earlier.league.postseasonRngVersion;
    const older = JSON.stringify(earlier);
    const unmarked = [.03, .97].map(end => {
      reopen(older);
      startPlay();
      useFinalTape(end);
      finishSeason();
      const replay = saved();
      expect(replay.league.regularRngVersion).toBe(1);
      expect(replay.league.postseasonRngVersion).toBeUndefined();
      expect(ambient.mock.results.map(value => value.value)).toEqual([
        ...finalDraws, ...Array(replay.postseason.series.flatMap((row: MlbSeriesResult) => row.runScores!.games).length).fill(end),
      ]);
      expect(replay.league.roundArchive).toEqual(priorArchive);
      return replay.postseason;
    });
    expect(unmarked[0]).not.toEqual(unmarked[1]);
  });

  it.each([{ version: 2, worldId }, { version: 1, worldId: undefined }])(
    'holds a franchise with unsupported October stream metadata ($version)', ({ version, worldId }) => {
      const league = { ...endOfRegularSeason(), postseasonRngVersion: version };
      const raw = JSON.stringify({ league, myTeam: team, worldId, phase: 'hub' });
      reopen(raw);
      expect(screen.getByRole('alert')).toHaveTextContent('This save uses an unsupported October format. It is still stored.');
      expect(screen.queryByText('Play', { exact: true })).toBeNull();
      expect(stored()).toBe(raw);
    },
  );
});
