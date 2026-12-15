import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NflWeekResults } from '@/components/front-office/NflWeekResults';
import { createFoRegularCalendar } from '@/lib/foRegularCalendar';
import { initLeague, REGULAR_WEEKS, settleNflWeekResults, simGame, type GmGame, type LeagueState } from '@/lib/frontOffice';
import { nflTell, nflWhere } from '@/lib/frontOfficeGameDay';
import { keyedRng } from '@/lib/keyedRng';
import {
  archiveNflRegularSeason, nflArchivedWeek, readNflRegularSeasonArchive, readNflRegularSeasonCalendar, readNflWeekMatches,
} from '@/lib/nflRegularSeasonArchive';
import * as matchArchive from '@/lib/simulationMatchArchive';
import { readSimulationCompetitionRules } from '@/lib/simulationCompetitionRules';

const worldId = 'a'.repeat(32);
const team = 'SEA';

function playedLeague(weeks: number): LeagueState {
  const rng = keyedRng('NFL front office scored outcomes');
  const league = initLeague(rng);
  league.regularCalendar = createFoRegularCalendar('nfl', league.season);
  for (let index = 0; index < weeks; index++) {
    league.week = index + 1;
    const games = league.schedule[index].map(game => simGame(game, league.teams, rng));
    const scored = games.map(game => nflTell(game, league.teams, league.season, nflWhere(league.week)).game);
    league.schedule[index] = settleNflWeekResults(league, scored, team);
  }
  if (league.week < REGULAR_WEEKS) league.week++;
  return league;
}

function displayedScores(panel: HTMLElement) {
  return [...panel.querySelectorAll('div.grid.max-h-56 > div')].map(row =>
    [row.firstElementChild?.textContent, row.lastElementChild?.textContent],
  );
}

function scores(games: readonly GmGame[]) {
  return games.map(game => [`${game.home} ${game.homeScore}`, `${game.awayScore} ${game.away}`]);
}

function dates() {
  const panel = screen.queryByRole('group', { name: 'Modeled week window' });
  return panel ? [...panel.querySelectorAll('time')].map(time => time.dateTime) : [];
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('routes the ordinary and archived week scores through the same scored competition reader', () => {
  const read = vi.spyOn(matchArchive, 'indexCompletedMatches');
  const league = playedLeague(REGULAR_WEEKS);
  const original = JSON.stringify(league);
  const calendar = readNflRegularSeasonCalendar(league);
  const edition = { sport: 'american-football', competition: 'nfl-front-office', startYear: league.season, worldId } as const;
  const view = render(<NflWeekResults league={league} team={team} calendar={calendar} worldId={worldId} />);

  fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  const originalWeek = screen.getByRole('region', { name: 'Week 1 league scores' });
  expect(displayedScores(originalWeek)).toEqual(scores(league.schedule[0]));
  expect(dates()).toEqual(['2026-09-09', '2026-09-16']);
  const activeCalls = read.mock.calls.slice();
  expect(activeCalls).toHaveLength(REGULAR_WEEKS);
  expect(activeCalls[0]).toEqual([edition, expect.arrayContaining([
    expect.objectContaining({ homeScore: league.schedule[0][0].homeScore, awayScore: league.schedule[0][0].awayScore, round: 1 }),
  ])]);
  expect(JSON.stringify(league)).toBe(original);

  const archived: LeagueState = {
    ...initLeague(keyedRng('selected newer NFL franchise season')),
    season: league.season + 1,
    regularSeasonArchive: archiveNflRegularSeason(league),
  };
  const archivedBytes = JSON.stringify(archived);
  view.rerender(<NflWeekResults league={archived} team={team} worldId={worldId} />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  const olderWeek = screen.getByRole('region', { name: '2026 · Week 1 league scores' });
  expect(displayedScores(olderWeek)).toEqual(scores(league.schedule[0]));
  expect(dates()).toEqual(['2026-09-09', '2026-09-16']);
  expect(read.mock.calls.slice(activeCalls.length)).toEqual(activeCalls);
  expect(JSON.stringify(archived)).toBe(archivedBytes);
});

it('projects the same 272 saved scores before and after rollover and never invents a fixture day', () => {
  const league = playedLeague(REGULAR_WEEKS);
  const archive = archiveNflRegularSeason(league)![0];
  expect(archive.v).toBe(1);
  const active = league.schedule.flatMap((games, index) => readNflWeekMatches(league, league.season, index + 1, games, worldId));
  const historical = archive.weeks.flatMap((rows, index) =>
    readNflWeekMatches(league, archive.season, index + 1, nflArchivedWeek(rows, index + 1), worldId));
  expect(active).toEqual(historical);
  expect(active).toHaveLength(272);
  expect(new Set(active.map(row => row.id)).size).toBe(272);
  expect(active.map(({ round, home, away, homeScore, awayScore }) => ({ week: round, home, away, homeScore, awayScore })))
    .toEqual(league.schedule.flat().map(({ week, home, away, homeScore, awayScore }) => ({ week, home, away, homeScore, awayScore })));
  for (const match of active) {
    expect(match).toMatchObject({ kind: 'MatchCompleted', version: 1, stage: 'regular' });
    expect(match).not.toHaveProperty('date');
  }
  expect(readSimulationCompetitionRules(active[0].edition)).toMatchObject({
    version: 'nfl-front-office-v1', regularRounds: REGULAR_WEEKS, allowsDraw: false,
  });
});

it('reads an earlier partial week without a world or window and isolates an unsafe archived score', () => {
  const league = playedLeague(REGULAR_WEEKS);
  const good = archiveNflRegularSeason(league)![0];
  const bad = structuredClone(good);
  bad.season -= 1;
  bad.weeks[0][0][2] = Number.MAX_SAFE_INTEGER + 1;
  const next = { ...league, season: league.season + 1, regularSeasonArchive: [bad, good] };
  expect(readNflRegularSeasonArchive(next)).toEqual([good]);

  league.schedule[0] = league.schedule[0].slice(1);
  expect(readNflRegularSeasonCalendar(league)).toBeUndefined();
  const projected = readNflWeekMatches(league, league.season, 1, league.schedule[0]);
  expect(projected).toHaveLength(15);
  expect(projected[0].edition).not.toHaveProperty('worldId');
  expect(readNflWeekMatches(league, league.season, 1, league.schedule[0], 'unreadable')).toEqual([]);
  expect(readNflWeekMatches(league, league.season, 2, league.schedule[0])).toEqual([]);

  render(<NflWeekResults league={league} team={team} />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Played week' }), { target: { value: '1' } });
  expect(displayedScores(screen.getByRole('region', { name: 'Week 1 league scores' }))).toEqual(scores(league.schedule[0]));
  expect(dates()).toEqual([]);
});

it('withholds a corrupted live week while keeping the last trustworthy scores', () => {
  const league = playedLeague(2);
  const [home, away] = [league.schedule[1][0].home, league.schedule[1][1].away];
  league.schedule[1][1] = { week: 2, home, away, homeScore: 100, awayScore: 93, winner: home };
  const original = JSON.stringify(league);
  render(<NflWeekResults league={league} team={team} />);
  const panel = screen.getByRole('region', { name: 'Week 1 league scores' });
  expect(displayedScores(panel)).toEqual(scores(league.schedule[0]));
  expect(screen.queryByRole('region', { name: 'Week 2 league scores' })).toBeNull();
  expect(within(panel).queryByRole('combobox', { name: 'Played week' })).toBeNull();
  expect(dates()).toEqual([]);
  expect(JSON.stringify(league)).toBe(original);
});
