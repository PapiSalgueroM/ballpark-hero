import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TennisPlayerBoard } from '@/components/tennis-player/TennisPlayerBoard';
import { NascarDriverBoard } from '@/components/nascar-driver/NascarDriverBoard';
import { recordCompletion } from '@/lib/completions';

const fixture = vi.hoisted(() => ({
  tennis: { id: 'fictional', player_name: 'Fixture Player', common_names: [], vibe_word: 'starting clue',
    nationality_era_hint: 'second clue', tour_hint: 'third clue', slam_count_hint: 'fourth clue',
    slam_detail_hint: 'fifth clue', famous_moment_hint: 'sixth clue' },
  posts: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  const query = { select: () => query, order: async () => ({ data: [fixture.tennis] }),
    eq: () => query, maybeSingle: async () => ({ data: { player_id: fixture.tennis.id } }),
    single: async () => ({ data: fixture.tennis }), insert: async (data: unknown) => { fixture.posts(table, data); } };
  return query;
} } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), getCurrentPlayerName: () => 'Fixture' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/hooks/useScrollToGame', () => ({ useScrollToGame: () => ({ current: null }) }));

beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
afterEach(cleanup);

for (const [route, Board] of [['/guess-tennis-player', TennisPlayerBoard], ['/guess-nascar-driver', NascarDriverBoard]] as const) {
  for (const end of ['win', 'miss', 'surrender'] as const) {
    it(route + ' restores mixed hints and guesses through a final ' + end, async () => {
      localStorage.setItem('rules-gate-seen:' + route, '1');
      async function enter() {
        const view = render(<MemoryRouter initialEntries={[route]}><Board/></MemoryRouter>);
        await act(async () => {});
        await act(async () => { fireEvent.click(view.getByRole('button', { name: /Daily Challenge/ })); });
        return view;
      }
      let view = await enter();
      const hint = () => fireEvent.click(view.getByRole('button', { name: /Hint \(/ }));
      const guess = (name: string) => {
        const field = view.getByRole('textbox', { name: /Search/ });
        fireEvent.change(field, { target: { value: name } });
        fireEvent.keyDown(field, { key: 'Enter' });
      };
      hint(); guess('Wrong one');
      const key = Object.keys(localStorage).find(k => k.startsWith(route.slice(1) + '-daily-'))!;
      const playing = localStorage.getItem(key)!;
      view.unmount(); view = await enter();
      expect(localStorage.getItem(key)).toBe(playing);
      expect(view.getByText('1 hint used')).toBeVisible();
      if (end === 'win') {
        const record = JSON.parse(playing);
        guess(record.puzzle?.player_name ?? record.puzzleId);
        expect(view.getByText('600 pts')).toBeVisible();
      } else {
        hint(); hint();
        if (end === 'miss') { hint(); guess('Wrong two'); }
        else {
          guess('Wrong two');
          fireEvent.click(view.getByRole('button', { name: /Give Up/ }));
          fireEvent.click(view.getByRole('button', { name: 'Yes, Give Up' }));
        }
        expect(view.getByText('Round ended on clue 6 of 6 after 2 guesses.')).toBeVisible();
      }
      const expected = end === 'miss' ? '4 hints used' : end === 'surrender' ? '3 hints used' : '1 hint used';
      expect(view.getByText(expected)).toBeVisible();
      const finish = localStorage.getItem(key)!;
      view.unmount(); view = await enter();
      expect(localStorage.getItem(key)).toBe(finish);
      expect(view.getByText(expected)).toBeVisible();
      expect(recordCompletion).toHaveBeenCalledTimes(1);
      expect(fixture.posts).toHaveBeenCalledTimes(end === 'surrender' ? 0 : 1);
      if (end !== 'win') {
        const legacy = JSON.parse(finish);
        expect(legacy.finalClueMiss).toBe(end === 'miss');
        delete legacy.finalClueMiss;
        const bytes = JSON.stringify(legacy);
        localStorage.setItem(key, bytes);
        view.unmount(); view = await enter();
        expect(view.queryByText(/\d hints? used/)).toBeNull();
        expect(view.getByText('Round ended on clue 6 of 6 after 2 guesses.')).toBeVisible();
        expect(localStorage.getItem(key)).toBe(bytes);
        expect(recordCompletion).toHaveBeenCalledTimes(1);
      }
    });
  }
}
