import { cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TennisPlayerHowToPlay } from '@/components/tennis-player/TennisPlayerHowToPlay';
import { NascarDriverHowToPlay } from '@/components/nascar-driver/NascarDriverHowToPlay';
import { CookieConsent } from '@/components/CookieConsent';

vi.mock('@/lib/consentedScripts', () => ({
  CONSENT_CHANGED_EVENT: 'dukb-consent-changed', loadConsentedScripts: vi.fn(), stopRevokedServices: vi.fn(),
  publisherWaitingForRegion: () => false, pausePublisherForRegion: vi.fn(), syncPublisherPersonalization: vi.fn(),
}));
beforeEach(() => localStorage.clear());
afterEach(cleanup);

for (const [route, Help] of [['/guess-tennis-player', TennisPlayerHowToPlay], ['/guess-nascar-driver', NascarDriverHowToPlay]] as const) {
  for (const choice of ['Reject all', 'Accept all']) {
    it(route + ' keeps ' + choice + ' reachable in the first rules and returns to the help button', async () => {
      const view = render(<MemoryRouter initialEntries={[route]}><CookieConsent inline/><Help/></MemoryRouter>);
      const dialog = await view.findByRole('dialog', { name: 'How to Play' });
      const region = await within(dialog).findByRole('region', { name: 'Cookie choices' });
      fireEvent.click(within(region).getByRole('button', { name: choice }));
      await waitFor(() => expect(view.queryByRole('region', { name: 'Cookie choices' })).toBeNull());
      const stored = JSON.parse(localStorage.getItem('cookie-consent-v2')!);
      expect(stored.advertising).toBe(choice === 'Accept all');
      fireEvent.click(within(dialog).getByRole('button', { name: "Let's Play!" }));
      const help = view.getByRole('button', { name: 'How to Play' });
      await waitFor(() => expect(help).toHaveFocus());
      fireEvent.click(help);
      expect(view.getByRole('dialog', { name: 'How to Play' })).toBeVisible();
    });
  }
}
