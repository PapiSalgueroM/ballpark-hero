import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NHL_TEAM_MAP } from '@/data/conquestDataNhl';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { keyedRng } from '@/lib/keyedRng';
import { readNhlPlayoffScoredMatches } from '@/lib/nhlFoPlayoffGoals';
import { archiveNhlFoRounds, readNhlFoPostseason, readNhlFoRoundArchive } from '@/lib/nhlFoRoundArchive';
import { initNhlLeague, nhlWinProb, runNhlFoPlayoffs, NHL_FO_ROUNDS, type NhlLeague, type NhlSeriesResult } from '@/lib/nhlFrontOffice';
import NhlFrontOfficeBoard from './NhlFrontOfficeBoard';

vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));
vi.mock('@/lib/completions', () => ({ recordActivity: () => undefined }));
vi.mock('@/components/game/ShareButtons', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));

const team = 'BOS';
const worldId = 'b'.repeat(32);
const key = 'nhl-front-office-save-v1';
const panel = 'Modeled playoff game scores';
const stored = () => localStorage.getItem(key)!;
const saved = () => JSON.parse(stored());
const teamName = (id: string) => {
  const club = NHL_TEAM_MAP.get(id)!;
  return club.city + ' ' + club.name;
};
const heading = (row: NhlSeriesResult) => row.name + ' · ' + teamName(row.home) + ' vs ' + teamName(row.away);

function precededByPlayedRounds() {
  const league = initNhlLeague(keyedRng('NHL playoff scored archive'));
  league.inSeasonRatings = true;
  league.round = NHL_FO_ROUNDS;
  league.regularCalendar = createFoRegularCalendar('nhl', league.season);
  for (const [i, club] of Object.values(league.teams).entries()) {
    club.wins = 32 + i % 15;
    club.losses = 72 - club.wins;
    club.otLosses = 4;
  }
  league.teams[team].wins = 53;
  league.teams[team].losses = 19;
  return league;
}

function playBracket(league: NhlLeague, edges?: Record<string, number>) {
  const next = keyedRng('NHL exact bracket winner tape');
  const draws: number[] = [];
  const postseason = runNhlFoPlayoffs(league, () => {
    const draw = next();
    draws.push(draw);
    return draw;
  }, edges);
  return { postseason, draws };
}

function openSelectedSeries(row: NhlSeriesResult) {
  const scope = within(screen.getByRole('region', { name: panel }));
  const opener = scope.getByText(panel, { exact: true });
  if (!opener.closest('details')?.open) fireEvent.click(opener);
  const summary = scope.getByText(heading(row), { exact: true });
  fireEvent.click(summary);
  const details = summary.closest('details')!;
  expect(details).toHaveAttribute('open');
  expect(within(within(details).getByRole('list', { name: 'Game scores' })).getAllByRole('listitem').map(item => item.textContent))
    .toEqual(row.goalScores!.games.map(([index, , a, b]) => 'Game ' + (index + 1) + teamName(row.home) + ' ' + a + ' · ' + teamName(row.away) + ' ' + b));
  expect(details.querySelector('time')).toBeNull();
  expect(details.textContent).not.toMatch(/overtime|regulation|home vs|away at/i);
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('NHL Front Office playoff scorebook', () => {
  it.each([undefined, { BOS: 2, FLA: 1, COL: -1 }])('keeps the 15 brackets and every original game winner with desk edges %j', edges => {
    const legacy = precededByPlayedRounds();
    const scored = { ...structuredClone(legacy), playoffGoalScoring: 1 as const };
    const [prior, next] = [legacy, scored].map(league => playBracket(league, edges));
    expect(next.draws).toEqual(prior.draws);
    expect(next.postseason.champion).toBe(prior.postseason.champion);
    expect(next.postseason.series.map(({ goalScores, ...row }) => row)).toEqual(prior.postseason.series);
    expect(next.postseason.series).toHaveLength(15);
    expect(next.draws.length).toBeGreaterThanOrEqual(60);
    expect(next.draws.length).toBeLessThanOrEqual(105);
    let cursor = 0;
    for (const [index, row] of next.postseason.series.entries()) {
      const games = readNhlPlayoffScoredMatches(row, index, scored.season, worldId)!;
      expect(games).toHaveLength(row.homeWins + row.awayWins);
      const prob = nhlWinProb(scored.teams[row.home], scored.teams[row.away], edges?.[row.home], edges?.[row.away]);
      expect(games.map(game => game.homeScore > game.awayScore ? row.home : row.away))
        .toEqual(prior.draws.slice(cursor, cursor + games.length).map(draw => draw < prob ? row.home : row.away));
      expect(games.every(game => game.edition.worldId === worldId && game.stage === 'postseason' && game.round === index + 21
        && game.date === undefined && !('overtime' in game) && !('venue' in game))).toBe(true);
      cursor += games.length;
    }
    expect(cursor).toBe(next.draws.length);
    scored.champions.push({ season: scored.season, team: next.postseason.champion });
    const archive = archiveNhlFoRounds(scored, team, null, null, next.postseason)!;
    expect(readNhlFoPostseason(prior.postseason, scored, scored.season)).toEqual(prior.postseason);
    expect(readNhlFoRoundArchive({ ...scored, season: scored.season + 1, roundArchive: archive })[0].postseason).toEqual(next.postseason);
    expect(archiveNhlFoRounds({ ...scored, roundArchive: archive }, 'MTL', null, null, next.postseason)).toEqual(archive);
  });

  it('rejects a copied fixture, conflicting winner and extra game after the fourth win', () => {
    const row: NhlSeriesResult = {
      name: 'Atlantic Semi', home: 'BOS', away: 'FLA', homeWins: 4, awayWins: 1, winner: 'BOS',
      goalScores: { v: 1, season: 2026, round: 21, home: 'BOS', away: 'FLA', games: [
        [0, 'BOS', 3, 1], [1, 'FLA', 1, 2], [2, 'BOS', 4, 3], [3, 'BOS', 3, 1], [4, 'BOS', 2, 1],
      ] },
    };
    expect(readNhlPlayoffScoredMatches(row, 0, 2026)).toHaveLength(5);
    expect(readNhlPlayoffScoredMatches(row, 1, 2026)).toBeUndefined();
    expect(readNhlPlayoffScoredMatches(row, 0, 2027)).toBeUndefined();
    const wrongClub = structuredClone(row);
    wrongClub.goalScores!.away = 'OTT';
    expect(readNhlPlayoffScoredMatches(wrongClub, 0, 2026)).toBeUndefined();
    const conflicting = structuredClone(row);
    conflicting.goalScores!.games[1][1] = 'BOS';
    expect(readNhlPlayoffScoredMatches(conflicting, 0, 2026)).toBeUndefined();
    const afterClinch = structuredClone(row);
    afterClinch.goalScores!.games[1] = [1, 'BOS', 2, 1];
    afterClinch.goalScores!.games[4] = [4, 'FLA', 1, 2];
    expect(readNhlPlayoffScoredMatches(afterClinch, 0, 2026)).toBeUndefined();
  });

  it('reopens exact accepted goals after the final stretch, isolates damage and keeps regular scores through the draft', async () => {
    const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng('NHL playoff scored board'));
    const league = { ...precededByPlayedRounds(), playoffGoalScoring: 1 as const };
    league.roundGoals = { v: 1, season: league.season, team, rounds: [] };
    localStorage.setItem(key, JSON.stringify({ league, myTeam: team, worldId, phase: 'hub', seasonsPlayed: 0, titles: 0,
      trust: 100, draftClass: null, picksLeft: 0 }));
    const opening = stored();
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key && JSON.parse(value).phase === 'recap') {
        attempts.push(value);
        if (refuse) return;
      }
      set.call(this, name, value);
    });
    const first = render(<NhlFrontOfficeBoard />);
    fireEvent.click(screen.getByText('Play', { exact: true }));
    const close = screen.getByRole('button', { name: 'Final stretch + playoffs' });
    await waitFor(() => expect(close).toBeEnabled());
    fireEvent.click(close);
    expect(attempts).toHaveLength(1);
    expect(stored()).toBe(opening);
    expect(screen.queryByRole('region', { name: panel })).toBeNull();
    const draws = random.mock.calls.length;
    refuse = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry save' }));
    expect(attempts).toEqual([attempts[0], attempts[0]]);
    expect(random.mock.calls).toHaveLength(draws);
    expect(stored()).toBe(attempts[0]);
    const accepted = saved();
    const [broken, final] = [accepted.postseason.series[0], accepted.postseason.series[14]] as NhlSeriesResult[];
    openSelectedSeries(final);
    first.unmount();

    const altered = structuredClone(accepted);
    altered.postseason.series[0].goalScores.games[0][0] = 1;
    const alteredBytes = JSON.stringify(altered);
    localStorage.setItem(key, alteredBytes);
    const review = render(<NhlFrontOfficeBoard />);
    await screen.findByRole('region', { name: panel });
    expect(screen.queryByText(heading(broken), { exact: true })).toBeNull();
    expect(screen.getByText(broken.name + ': ' + teamName(broken.winner) + ' 4-' + Math.min(broken.homeWins, broken.awayWins))).toBeInTheDocument();
    openSelectedSeries(final);
    expect(stored()).toBe(alteredBytes);
    const malformed = structuredClone(accepted.postseason);
    malformed.series[2].home = malformed.series[0].winner === 'OTT' ? 'BOS' : 'OTT';
    expect(readNhlFoPostseason(malformed, accepted.league, league.season)).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'Go to the draft' }));
    for (let i = 0; i < 8 && saved().phase === 'draft'; i += 1) {
      const picks = within(screen.getByRole('region', { name: 'Draft prospects' })).getAllByRole('button', { name: /· age \d+/ });
      fireEvent.click(picks[0]);
    }
    const rolled = stored();
    const archive = saved().league.roundArchive[0];
    expect(saved().league.season).toBe(league.season + 1);
    expect(archive.roundGoals).toEqual(accepted.league.roundGoals);
    expect(archive.postseason.series[0].goalScores).toBeUndefined();
    expect(archive.postseason.series[14]).toEqual(final);
    review.unmount();

    render(<NhlFrontOfficeBoard />);
    fireEvent.click(screen.getByText('Play', { exact: true }));
    fireEvent.click(screen.getByText('Playoff series', { exact: true }));
    openSelectedSeries(final);
    expect(within(screen.getByRole('list', { name: 'Saved playoff series' })).getAllByRole('listitem')).toHaveLength(15);
    expect(screen.queryByText(heading(broken), { exact: true })).toBeNull();
    expect(stored()).toBe(rolled);
  });
});
