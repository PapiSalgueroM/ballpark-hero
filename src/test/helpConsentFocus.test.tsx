import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieConsent } from '@/components/CookieConsent';
import { HowToPlayPopover } from '@/components/game/HowToPlayPopover';
import { LineupHowToPlay } from '@/components/lineup/LineupHowToPlay';
import { openConsentChoices } from '@/lib/consentPreferences';

const essentialChoice = () => JSON.stringify({ version: 2, advertising: false, analytics: false, updatedAt: Date.now() });

const consent = vi.hoisted(() => ({ load: vi.fn(), changed: vi.fn() }));
vi.mock('@/lib/consentedScripts', () => ({
  CONSENT_CHANGED_EVENT: 'dukb-consent-changed',
  loadConsentedScripts: consent.load,
  stopRevokedServices: vi.fn(), publisherWaitingForRegion: () => false, pausePublisherForRegion: vi.fn(), syncPublisherPersonalization: vi.fn(),
}));

function Fixture({ initialOpen = true, inline = false }: { initialOpen?: boolean; inline?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return <MemoryRouter>
    <CookieConsent inline={inline} />
    <button>Fixture game action</button>
    <HowToPlayPopover title="Fixture rules" open={open} onOpenChange={setOpen}>
      <p>Fixture instructions.</p><p>Fixture worked example.</p>
    </HowToPlayPopover>
  </MemoryRouter>;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  window.addEventListener('dukb-consent-changed', consent.changed);
});
afterEach(() => {
  cleanup();
  window.removeEventListener('dukb-consent-changed', consent.changed);
});

describe('pending cookie choices belong to the open help focus scope', () => {
  it('lets a new Build Your XI player reject inside the guide and keep reading', async () => {
    // Let the cookie portal move inside the dialog before the accessible
    // role queries inspect the full rules and scoring guide.
    await act(async () => {
      render(<MemoryRouter>
        <CookieConsent inline />
        <LineupHowToPlay open onOpenChange={() => {}} />
      </MemoryRouter>);
    });
    const guide = screen.getByRole('dialog', { name: 'How to Play: Build Your XI' });
    const choices = await within(guide).findByRole('region', { name: 'Cookie choices' });
    expect(within(choices).getByRole('checkbox', { name: 'Advertising' })).not.toBeChecked();
    expect(within(choices).getByRole('checkbox', { name: 'Google Analytics' })).not.toBeChecked();
    fireEvent.click(within(choices).getByRole('button', { name: 'Reject all' }));
    expect(JSON.parse(localStorage.getItem('cookie-consent-v2')!)).toMatchObject({ advertising: false, analytics: false });
    expect(within(guide).getByRole('button', { name: 'Got it!' })).toBeVisible();
    expect(consent.load).not.toHaveBeenCalled();
  });

  it('places pending choices inside a newly opened rules dialog before its first paint', async () => {
    render(<Fixture initialOpen={false} inline />);
    const opener = screen.getByRole('button', { name: 'How to play' });
    expect(screen.getByRole('region', { name: 'Cookie choices' })).toHaveAttribute('data-game-consent-inline');

    const firstDelivery = new Promise<boolean>(resolve => {
      const observer = new MutationObserver(() => {
        const host = document.querySelector('[data-dukb-help-cookie-choices]');
        if (!host) return;
        observer.disconnect();
        resolve(!!host.querySelector('[aria-label="Cookie choices"]'));
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
    await act(async () => { fireEvent.click(opener); });

    expect(await firstDelivery).toBe(true);
  });

  for (const choice of ['Reject all', 'Accept all'] as const) {
    it(`${choice} receives focus inside initial rules and keeps its original consent behavior`, async () => {
      render(<Fixture />);
      const dialog = await screen.findByRole('dialog');
      const region = await screen.findByRole('region', { name: 'Cookie choices' });
      const button = within(region).getByRole('button', { name: choice });
      act(() => button.focus());
      expect(button).toHaveFocus();
      expect(dialog).toContainElement(region);
      expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
      expect(consent.load).not.toHaveBeenCalled();
      fireEvent.click(button);
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull());
      const accepted = choice === 'Accept all';
      expect(JSON.parse(localStorage.getItem('cookie-consent-v2')!)).toMatchObject({ version: 2, advertising: accepted, analytics: accepted });
      expect(consent.changed).toHaveBeenCalledTimes(1);
      expect(consent.load).toHaveBeenCalledTimes(choice === 'Accept all' ? 1 : 0);
      expect(screen.getByRole('dialog')).toBe(dialog);
      expect(dialog).toHaveTextContent('Fixture instructions.Fixture worked example.');
      expect(within(dialog).getByRole('region', { name: 'Game instructions' })).toHaveFocus();
      fireEvent.click(screen.getByRole('button', { name: "Let's Play!" }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      await waitFor(() => expect(screen.getByRole('button', { name: 'How to play' })).toHaveFocus());
    });
  }

  it('keeps its single pending banner reachable when initial help is dismissed', async () => {
    render(<Fixture />);
    const dialog = await screen.findByRole('dialog');
    const first = await screen.findByRole('region', { name: 'Cookie choices' });
    expect(dialog).toContainElement(first);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const region = await screen.findByRole('region', { name: 'Cookie choices' });
    region.setAttribute('aria-hidden', 'true');
    await waitFor(() => expect(region).not.toHaveAttribute('aria-hidden'));
    const essential = within(region).getByRole('button', { name: 'Reject all' });
    act(() => essential.focus());
    expect(essential).toHaveFocus();
    expect(region.parentElement).toBe(document.body);
    expect(screen.getAllByRole('button', { name: 'Accept all' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Reject all' })).toHaveLength(1);
    expect(document.body.dataset.consentPending).toBe('1');
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
    expect(consent.load).not.toHaveBeenCalled();
  });

  it('reuses the banner and its choices when help is reopened without a decision', async () => {
    render(<Fixture initialOpen={false} />);
    const banner = await screen.findByRole('region', { name: 'Cookie choices' });
    expect(banner.parentElement).toBe(document.body);
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog).toContainElement(screen.getByRole('region', { name: 'Cookie choices' })));
    const accept = screen.getByRole('button', { name: 'Accept all' });
    act(() => accept.focus());
    expect(accept).toHaveFocus();
    expect(document.body.dataset.consentPending).toBeUndefined();
    expect(screen.getAllByRole('button', { name: 'Accept all' })).toHaveLength(1);
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
    expect(consent.load).not.toHaveBeenCalled();
  });

  it('honors storage choices and restores pending choices within the same open rules', async () => {
    render(<Fixture />);
    const dialog = await screen.findByRole('dialog');
    await screen.findByRole('region', { name: 'Cookie choices' });
    act(() => {
      localStorage.setItem('cookie-consent-v2', essentialChoice());
      window.dispatchEvent(new StorageEvent('storage', { key: 'cookie-consent-v2', oldValue: null, newValue: essentialChoice() }));
    });
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull());
    expect(screen.getByRole('dialog')).toBe(dialog);
    act(() => {
      localStorage.removeItem('cookie-consent-v2');
      window.dispatchEvent(new StorageEvent('storage', { key: 'cookie-consent-v2', oldValue: essentialChoice(), newValue: null }));
    });
    const region = await screen.findByRole('region', { name: 'Cookie choices' });
    await waitFor(() => expect(dialog).toContainElement(region));
    const essential = within(region).getByRole('button', { name: 'Reject all' });
    act(() => essential.focus());
    expect(essential).toHaveFocus();
    expect(consent.load).not.toHaveBeenCalled();
    expect(consent.changed).not.toHaveBeenCalled();
  });

  it('preserves the normal modal trap and manual opener once consent is answered', async () => {
    localStorage.setItem('cookie-consent-v2', essentialChoice());
    render(<Fixture initialOpen={false} />);
    const opener = screen.getByRole('button', { name: 'How to play' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull();
    act(() => screen.getByRole('button', { name: 'Fixture game action', hidden: true }).focus());
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(opener).toHaveFocus());
    expect(JSON.parse(localStorage.getItem('cookie-consent-v2')!)).toMatchObject({ version: 2, advertising: false, analytics: false });
    expect(consent.load).not.toHaveBeenCalled();
  });

  it('keeps the original focused bottom banner on a page without open rules', async () => {
    render(<Fixture initialOpen={false} />);
    const region = await screen.findByRole('region', { name: 'Cookie choices' });
    expect(region.parentElement).toBe(document.body);
    expect(region).toHaveFocus();
    expect(region).toHaveClass('fixed', 'bottom-0');
    expect(document.body.dataset.consentPending).toBe('1');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
    expect(consent.load).not.toHaveBeenCalled();
  });

  it('shows pending choices in flow before the game without taking focus', async () => {
    const { container } = render(<Fixture initialOpen={false} inline />);
    const region = await screen.findByRole('region', { name: 'Cookie choices' });
    expect(container).toContainElement(region);
    expect(region).toHaveAttribute('data-game-consent-inline');
    expect(region).not.toHaveClass('fixed');
    expect(region).not.toHaveFocus();
    expect(document.body.dataset.consentPending).toBeUndefined();
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
    expect(consent.load).not.toHaveBeenCalled();

    const game = screen.getByRole('button', { name: 'Fixture game action' });
    game.focus();
    expect(game).toHaveFocus();
    act(() => openConsentChoices(game));
    expect(region).toHaveFocus();
    fireEvent.click(within(region).getByRole('button', { name: 'Reject all' }));
    await waitFor(() => expect(game).toHaveFocus());
    expect(JSON.parse(localStorage.getItem('cookie-consent-v2')!)).toMatchObject({ advertising: false, analytics: false });
  });

  it('uses one consent region inside rules and restores its inline placement on close', async () => {
    const { container } = render(<Fixture inline />);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog).toContainElement(screen.getByRole('region', { name: 'Cookie choices' })));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const region = screen.getByRole('region', { name: 'Cookie choices' });
    expect(container).toContainElement(region);
    expect(region).toHaveAttribute('data-game-consent-inline');
    expect(region).not.toHaveFocus();
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
  });
});
