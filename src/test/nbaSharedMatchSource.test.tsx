import { fireEvent, render, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import NbaSharedSeasonEntry from '@/components/nba-shared-season/NbaSharedSeasonEntry';
import { useNbaSharedSeason } from '@/hooks/useNbaSharedSeason';
import { advanceNbaSharedSeason, createNbaSharedSeason, startNextNbaSharedSeason, type NbaSharedSeason } from '@/lib/nbaSharedSeason';
import { advanceNbaSharedSeasonWithEvents, type NbaSharedTurnCommand } from '@/lib/nbaSharedSeasonEvents';

vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/hooks/useNbaSharedSeason');

const turn = (world: NbaSharedSeason, role: NbaSharedTurnCommand['role'], action: NbaSharedTurnCommand['action']) =>
  advanceNbaSharedSeasonWithEvents(world, { worldId: world.id, season: world.league.season, round: world.league.round, role, action });

it('reads the selected match source from its own edition even in the other role', async () => {
  const opening = createNbaSharedSeason({ name: 'Riley Mercer', position: 'G', team: 'BOS', seed: 48219, slot: 2 });
  const legacy = advanceNbaSharedSeason(opening);
  const career = turn(legacy, 'career', 'play-round');
  const office = turn(career, 'front-office', 'play-round');
  const regular = turn(office, 'front-office', 'sim-regular-season');
  const complete = turn(regular, 'career', 'play-postseason');
  const next = turn(startNextNbaSharedSeason(complete), 'career', 'sim-regular-season');
  const commit = vi.fn();
  const snapshot = JSON.stringify(next);
  vi.mocked(useNbaSharedSeason).mockReturnValue({
    world: next, error: null, pending: false, commit,
    simulateRegularSeason: vi.fn(), pauseRegularSeason: vi.fn(), cancelDateAdvance: vi.fn(),
    simulationTargetRound: null, simulatingRegularSeason: false,
  });
  const legacyGame = legacy.games.at(-1)!;
  const careerGame = career.games.at(-1)!;
  const officeGame = office.games.at(-1)!;
  const batchGame = regular.games.at(-1)!;
  const playoffGame = complete.games.at(-1)!;
  expect(playoffGame.stage).toBe('postseason');
  const collision = next.games.find(game => regular.matchEvents?.some(event => event.subject.id === game.id
    && event.source.action === 'sim-regular-season'));
  expect(collision).toBeDefined();
  expect(next.seasonArchive?.[0].matchEvents?.some(event => event.subject.id === legacyGame.id)).toBe(false);

  for (const role of ['career', 'front-office'] as const) {
    const route = role === 'career' ? '/nba-my-career' : '/nba-front-office';
    const view = render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[`${route}?season=shared&slot=2`]}>
          <NbaSharedSeasonEntry role={role}>{null}</NbaSharedSeasonEntry>
        </MemoryRouter>
      </HelmetProvider>,
    );
    const latest = await view.findByRole('region', { name: 'Latest game' });
    expect(within(latest).getByText('Regular season simulated from Player career')).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: 'Schedule and results' }));
    fireEvent.change(view.getByRole('combobox', { name: 'Completed games' }), { target: { value: collision!.id } });
    expect(view.getByText('Regular season simulated from Player career')).toBeVisible();
    fireEvent.click(view.getByRole('button', { name: 'Back to season' }));
    fireEvent.click(view.getByRole('button', { name: 'Season archive' }));
    const selector = view.getByRole('combobox', { name: 'Completed games' });
    for (const [game, source] of [
      [playoffGame, 'Postseason played from Player career'],
      [batchGame, 'Regular season simulated from Front office'],
      [collision!, 'Regular season simulated from Front office'],
      [officeGame, 'Round played from Front office'],
      [careerGame, 'Round played from Player career'],
    ] as const) {
      fireEvent.change(selector, { target: { value: game.id } });
      expect(view.getByText(source)).toBeVisible();
      expect(view.container.querySelectorAll('[data-shared-match-source]')).toHaveLength(1);
    }
    fireEvent.change(selector, { target: { value: legacyGame.id } });
    expect(view.container.querySelector('[data-shared-match-source]')).toBeNull();
    const legacyScore = `${legacyGame.box.away.team} ${legacyGame.box.away.pts}, ${legacyGame.box.home.team} ${legacyGame.box.home.pts}`;
    expect(view.getByText(legacyScore, { selector: 'p' })).toBeVisible();
    view.unmount();
  }
  expect(commit).not.toHaveBeenCalled();
  expect(JSON.stringify(next)).toBe(snapshot);
});
