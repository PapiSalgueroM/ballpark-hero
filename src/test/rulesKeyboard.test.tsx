import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import IdleArena from '@/pages/IdleArena';
import AcademyPanel from '@/components/tycoon/AcademyPanel';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'http://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture' }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn() }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/hooks/useRevealScroll', () => ({ useRevealScroll: () => ({ current: null }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); localStorage.clear(); });

describe('first visit to the idle games', () => {
  it.each([
    ['Idle Arena', <IdleArena />, 'Start tapping'],
    ['Wonderkid Factory', <AcademyPanel />, "Let's go"],
  ] as const)('%s keeps keyboard focus in the rules and restores it on every exit', async (_, game, label) => {
    const view = render(<HelmetProvider><MemoryRouter>{game}</MemoryRouter></HelmetProvider>);
    const dialog = await view.findByRole('dialog');
    const close = within(dialog).getByRole('button', { name: 'Close the rules' });
    const play = within(dialog).getByRole('button', { name: label });
    // Scope the accessible-name query to the controls beside the rules link.
    // The arena contains a large list of unrelated upgrade buttons.
    const toolbar = view.getByText(/How it works/i, { selector: 'button' }).parentElement!;
    const trigger = within(toolbar).getByRole('button', { name: /How it works/i });
    expect(dialog).toHaveFocus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(play).toHaveFocus();
    fireEvent.keyDown(play, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.keyDown(close, { key: 'Escape' });
    expect(view.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
    for (const name of ['Close the rules', label]) {
      fireEvent.click(trigger);
      const opened = view.getByRole('dialog');
      expect(opened).toHaveFocus();
      fireEvent.click(within(opened).getByRole('button', { name }));
      expect(view.queryByRole('dialog')).toBeNull();
      expect(trigger).toHaveFocus();
    }
  });
});
