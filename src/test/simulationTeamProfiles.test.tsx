import { cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NbaSharedSeasonBoard from '@/components/nba-shared-season/NbaSharedSeasonBoard';
import { PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { CHAMPIONSHIP_FIXTURES_2026 } from '@/data/clubManagerChampionshipFixtures2026';
import { NBA_TEAM_MAP } from '@/data/conquestDataNba';
import { createNbaSharedSeason, type NbaSharedSeason } from '@/lib/nbaSharedSeason';
import { commitNbaSharedSeason, loadNbaSharedSeason } from '@/lib/nbaSharedSeasonSave';
import {
  advancePlayedLeague, openPlayedLeague, playedLeagueView, PLAYED_CHAMPIONSHIP_2026, readPlayedLeague,
  type PlayedLeague,
} from '@/lib/soccerCareerPlayedLeague';

vi.mock('@/lib/nbaSharedSeasonSave', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/nbaSharedSeasonSave')>(),
  commitNbaSharedSeason: vi.fn(),
  loadNbaSharedSeason: vi.fn(),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([true, false])('reads the next Soccer opponent from the saved table without writing (calendar %s)', hasCalendar => {
  const opening = openPlayedLeague({
    league: 'Championship', year: 2026, club: 'Wolves', seed: 23,
    members: CHAMPIONSHIP_FIXTURES_2026.clubs.map(club => ({ club, strength: 65 })),
    player: { position: 'ST', goalShare: 0, assistShare: 0, appearances: Array.from({ length: 46 }, () => null) },
    ...(hasCalendar ? { championship: PLAYED_CHAMPIONSHIP_2026 } : {}),
  })!;
  const key = 'saved-played-league';
  const stored = () => localStorage.getItem(key)!;
  const read = () => playedLeagueView(readPlayedLeague(JSON.parse(stored()))!)!;
  localStorage.setItem(key, JSON.stringify(opening));
  const original = stored();
  const put = vi.spyOn(Storage.prototype, 'setItem');
  const view = render(<PlayedLeagueSeason view={read()} disabled={false} />);
  expect(view.getByText('League record · 0 wins, 0 draws, 0 losses')).toBeVisible();
  if (hasCalendar) expect(view.getByText(/Simulated date/)).toBeVisible();
  else expect(view.queryByText(/Simulated date|In-game date/)).toBeNull();
  fireEvent.click(view.getByRole('button', { name: 'Table' }));
  fireEvent.click(view.getByRole('button', { name: 'Matchday' }));
  expect(stored()).toBe(original);
  expect(put).not.toHaveBeenCalled();

  const accepted = advancePlayedLeague(readPlayedLeague(JSON.parse(stored())) as PlayedLeague);
  expect(accepted.rounds).toHaveLength(1);
  localStorage.setItem(key, JSON.stringify(accepted));
  const updated = stored();
  put.mockClear();
  const reloaded = read();
  const next = reloaded.nextOwn!;
  const opponent = next.home === reloaded.club ? next.away : next.home;
  const firstGame = reloaded.rounds[0].matches.find(game => game.home === opponent || game.away === opponent)!;
  const goals = firstGame.home === opponent ? [firstGame.homeGoals!, firstGame.awayGoals!] : [firstGame.awayGoals!, firstGame.homeGoals!];
  const record = goals[0] > goals[1] ? '1 win, 0 draws, 0 losses'
    : goals[0] < goals[1] ? '0 wins, 0 draws, 1 loss' : '0 wins, 1 draw, 0 losses';

  view.unmount();
  const reopened = render(<PlayedLeagueSeason view={reloaded} disabled={false} />);
  expect(reopened.getByText(opponent + (next.home === reloaded.club ? ' (home)' : ' (away)'))).toBeVisible();
  expect(reopened.getByText('League record · ' + record)).toBeVisible();
  expect(stored()).toBe(updated);
  expect(put).not.toHaveBeenCalled();
});

it('reads the same next NBA opponent in both roles and updates only after one accepted round', async () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  let bytes = JSON.stringify(createNbaSharedSeason({ name: 'Riley Mercer', team: 'OKC', position: 'G', seed: 1956 }));
  const world = () => JSON.parse(bytes) as NbaSharedSeason;
  const store = vi.mocked(commitNbaSharedSeason);
  vi.mocked(loadNbaSharedSeason).mockImplementation(async () => world());
  store.mockImplementation(async (expected, change) => {
    const current = world();
    expect(expected).toEqual(current);
    const accepted = change(current)!;
    const saved = { ...accepted, revision: current.revision + 1 };
    bytes = JSON.stringify(saved);
    return saved;
  });

  const initial = bytes;
  const initialRevision = world().revision;
  const frontOffice = render(<MemoryRouter><NbaSharedSeasonBoard role="front-office" /></MemoryRouter>);
  expect(await frontOffice.findByText('Opponent record · 0 wins, 0 losses')).toBeVisible();
  expect(store).not.toHaveBeenCalled();
  expect(bytes).toBe(initial);
  fireEvent.click(frontOffice.getByRole('button', { name: 'Play next round' }));
  await frontOffice.findByText(/^Round 2 of 41/);
  const accepted = world();
  expect(accepted.revision).toBe(initialRevision + 1);
  expect(accepted.results).toHaveLength(30);
  const [home, away] = accepted.league.schedule![1].map(game => game.split('-')).find(pair => pair.includes(accepted.team))!;
  const opponent = home === accepted.team ? away : home;
  const reference = NBA_TEAM_MAP.get(opponent)!;
  const team = accepted.league.teams[opponent];
  const record = team.wins > team.losses ? 'Opponent record · 2 wins, 0 losses'
    : team.wins === team.losses ? 'Opponent record · 1 win, 1 loss' : 'Opponent record · 0 wins, 2 losses';
  const opponentName = `${reference.city} ${reference.name}`;
  expect(frontOffice.getByText(record)).toBeVisible();
  expect(frontOffice.getByText(/^Round 2 of 41/)).toHaveTextContent(opponentName);
  expect(store).toHaveBeenCalledTimes(1);
  const stored = bytes;
  frontOffice.unmount();

  const career = render(<MemoryRouter><NbaSharedSeasonBoard role="career" /></MemoryRouter>);
  expect(await career.findByText(record)).toBeVisible();
  expect(career.getByText(/^Round 2 of 41/)).toHaveTextContent(opponentName);
  expect(career.queryByText(/Opponent record.*draws?/)).toBeNull();
  expect(store).toHaveBeenCalledTimes(1);
  expect(bytes).toBe(stored);
});
