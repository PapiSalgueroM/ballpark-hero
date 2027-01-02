import './dailyReload/mocks';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FootballConnect4 from '@/pages/FootballConnect4';
import PlayerBingo from '@/pages/PlayerBingo';
import type { BingoCriterion, BingoPlayer } from '@/lib/playerBingo';
import { FOOTBALL_CONNECT4_BOARDS, footballPriceHint } from '@/types/footballConnect4';

const addGuess = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useDailyPuzzle', () => ({
  useDailyPuzzle: () => ({ puzzle: FOOTBALL_CONNECT4_BOARDS.find(b => b.id === 'classic-3'), gameStatus: 'playing', guesses: [], addGuess }),
}));
vi.mock('@/components/game/PlayerAutocomplete', () => ({
  PlayerAutocomplete: ({ onSelect }: { onSelect: (p: { name: string }) => void }) =>
    <button onClick={() => onSelect({ name: 'Alexander Isak' })}>Isak</button>,
}));
vi.mock('@/lib/playerBingo', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/playerBingo')>();
  return {
    ...real,
    fetchBingoData: async () => ({
      pool: [
        { name: 'Gavi', nationality: 'Spain', age: 21, club: 'FC Barcelona', position: 'Central Midfield', year: 2026, value: 32_000_000 },
        { name: 'Enzo Fernández', nationality: 'Argentina', age: 24, club: 'Manchester City', position: 'Central Midfield', year: 2026, value: 97_000_000 },
        ...[1, 2].map(i => ({ name: 'Fixture ' + i, age: 29, nationality: 'Fixture', club: 'Fixture', position: 'Fixture', year: 2024, value: 20_000_000 })),
      ],
      clubHistory: new Map(), clubYears: new Map(), seasonStats: new Map(),
      worldCupAll: new Set(), worldCup2022: new Set(), wcWinners: new Set(), ballonDor: new Set(),
    }),
    generateBoard: (criteria: BingoCriterion[]) => [
      ...criteria.filter(c => c.kind === 'value'), ...criteria.filter(c => c.kind !== 'value'),
    ].slice(0, 24),
    buildDeck: (pool: BingoPlayer[]) => pool,
  };
});
vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));

const mount = (page: ReactNode) => render(<HelmetProvider><MemoryRouter>{page}</MemoryRouter></HelmetProvider>);
afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe('Market estimates and transfer fees', () => {
  it('uses the inclusive euro peak on the board and prompt but sends the original validator keys', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => ({ ok: true, json: async () => ({ valid: true }) }));
    vi.stubGlobal('fetch', send);
    const view = mount(<FootballConnect4 />);
    expect(view.getByText('Peak market value €100M+')).toBeVisible();
    fireEvent.click(view.getByLabelText('Empty square, Peak market value €100M+ and Played for Liverpool'));
    expect(view.getByText(/Name a player who matches/)).toHaveTextContent('Peak market value €100M+');
    expect(view.getByRole('status')).toHaveTextContent('A transfer fee alone does not qualify');
    await act(async () => { fireEvent.click(view.getByText('Isak')); });
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(send.mock.calls[0][1].body))).toEqual({
      playerName: 'Alexander Isak', columnAttribute: 'Played for Liverpool', rowAttribute: 'Market Value Has Exceeded €100M',
    });
    expect(addGuess).toHaveBeenCalledWith({ t: 'move', col: 5, row: 5, team: 'blue', playerName: 'Alexander Isak' });
    const transfer = FOOTBALL_CONNECT4_BOARDS.find(b => b.id === 'classic-12')!;
    const fee = transfer.columnAttributes[0];
    expect(footballPriceHint(fee, transfer.rowAttributes[0])).toContain('€50 million');
    expect(footballPriceHint(fee, transfer.rowAttributes[2])).toContain('Both must apply');
    expect(footballPriceHint(transfer.columnAttributes[1], transfer.rowAttributes[0])).toBeNull();
  });

  it('reveals only the attempted player estimate, on both a miss and a match, then clears it on skip', async () => {
    const view = mount(<PlayerBingo />);
    const tile = await view.findByTitle('Latest $100M+');
    expect(view.queryByText(/market estimate/)).toBeNull();
    fireEvent.click(tile);
    expect(view.getByRole('status')).toHaveTextContent('Miss · Gavi · Latest $100M+');
    expect(view.getByRole('status')).toHaveTextContent('€25,000,000 × 1.08 = US$27,000,000');
    expect(view.queryByText(/129,600,000/)).toBeNull();
    expect(view.getByLabelText('1 of 3 strikes used')).toBeVisible();
    fireEvent.click(tile);
    expect(view.getByRole('status')).toHaveTextContent('Match · Enzo Fernández');
    expect(view.getByRole('status')).toHaveTextContent('US$129,600,000');
    expect(tile).toBeDisabled();
    fireEvent.click(view.getByText('Skip player'));
    expect(view.queryByText(/market estimate/)).toBeNull();
  });
});
