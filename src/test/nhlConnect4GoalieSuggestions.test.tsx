import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NHL_STATS_PLAYER_SOURCE } from '@/lib/hockeyGrid';
import { searchPlayers } from '@/lib/playerSearch';
import NhlConnect4 from '@/pages/NhlConnect4';

vi.mock('@/data/nhlConnect4Boards', async importOriginal => {
  const boards = await importOriginal<typeof import('@/data/nhlConnect4Boards')>();
  return { ...boards, getRandomConnect4Board: () => boards.curatedBoards.find(board => board.id === 'crease-1') };
});
vi.mock('@/lib/playerSearch', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/playerSearch')>(),
  searchPlayers: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({
  SUPABASE_URL: 'https://supabase.test',
  SUPABASE_PUBLISHABLE_KEY: 'fixture-key',
}));
vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => {} }));
vi.mock('@/components/game/GameShell', () => ({
  GameShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));

const validate = vi.fn(async (_url: string, { body }: RequestInit) => {
  const { playerName } = JSON.parse(String(body));
  return playerName === 'Patrick Roy'
    ? Response.json({ valid: false, reason: 'Did not play for the Kings.' })
    : Response.json({ valid: true, fullName: playerName });
});

beforeEach(() => {
  validate.mockClear();
  vi.mocked(searchPlayers).mockReset().mockResolvedValue({ results: [], error: null });
  vi.stubGlobal('fetch', validate);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function enter(query: string) {
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: query } });
  return input;
}

it.each([
  ['Quick', 'Jonathan Quick'],
  ['Kuemper', 'Darcy Kuemper'],
])('suggests %s and sends the selected goalie through the normal Kings validator', async (query, playerName) => {
  render(<NhlConnect4 />);
  fireEvent.click(screen.getByRole('button', { name: 'Goaltender' }));
  enter(query);
  fireEvent.click(await screen.findByRole('option', { name: playerName }));
  await screen.findByRole('button', { name: `${playerName}, Kings and Goaltender` });
  expect(searchPlayers).toHaveBeenCalledWith(expect.objectContaining({ source: NHL_STATS_PLAYER_SOURCE, query }));
  expect(validate).toHaveBeenCalledOnce();
  expect(validate.mock.calls[0][0]).toBe('https://supabase.test/functions/v1/nhl-connect4-validate');
  expect(JSON.parse(String(validate.mock.calls[0][1].body))).toEqual({
    playerName, rowAttribute: 'Kings', columnAttribute: 'Goaltender',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Goaltender' }));
  enter(query);
  await screen.findByText('No players found');
  expect(screen.queryByRole('option', { name: playerName })).not.toBeInTheDocument();
});

it('keeps remote skater suggestions and permits a full name outside the suggestion pool', async () => {
  vi.mocked(searchPlayers).mockResolvedValueOnce({
    results: [{
      key: 'luc robitaille', name: 'Luc Robitaille', rawName: 'Luc Robitaille',
      meta: { position: 'LW' }, matchRank: 0, prominence: 1394,
    }],
    error: null,
  });
  render(<NhlConnect4 />);
  fireEvent.click(screen.getByRole('button', { name: 'Hall of Famer' }));
  enter('Robitaille');
  fireEvent.click(await screen.findByRole('option', { name: /Luc Robitaille/ }));
  await screen.findByRole('button', { name: 'Luc Robitaille, Kings and Hall of Famer' });
  expect(JSON.parse(String(validate.mock.calls[0][1].body))).toEqual({
    playerName: 'Luc Robitaille', rowAttribute: 'Kings', columnAttribute: 'Hall of Famer',
  });

  fireEvent.click(screen.getByRole('button', { name: 'Goaltender' }));
  const input = enter('Patrick Roy');
  await screen.findByText('No players found');
  fireEvent.keyDown(input, { key: 'Enter' });
  await screen.findByText('Did not play for the Kings.');
  expect(screen.getByRole('button', { name: 'Empty square, Kings and Goaltender' })).toBeInTheDocument();
  expect(JSON.parse(String(validate.mock.calls[1][1].body))).toEqual({
    playerName: 'Patrick Roy', rowAttribute: 'Kings', columnAttribute: 'Goaltender',
  });
});
