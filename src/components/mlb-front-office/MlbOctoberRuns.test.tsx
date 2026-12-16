import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MLB_TEAM_MAP } from '@/data/conquestDataMlb';
import { keyedRng } from '@/lib/keyedRng';
import { readMlbOctoberScoredMatches } from '@/lib/mlbFoOctoberRuns';
import { archiveMlbFoRounds, readMlbFoRoundArchive } from '@/lib/mlbFoRoundArchive';
import { initMlbLeague, mlbWinProb, readMlbOctoberReceipt, runMlbPlayoffs, setMlbOctoberRotation, MLB_ROUNDS, type MlbLeague, type MlbSeriesResult } from '@/lib/mlbFrontOffice';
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
});
