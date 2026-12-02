import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CookieConsent } from '@/components/CookieConsent';
import HallOfChampions from '@/pages/HallOfChampions';
import IdleArena from '@/pages/IdleArena';
import StadiumTycoon from '@/pages/StadiumTycoon';

const loadConsentedScripts = vi.hoisted(() => vi.fn());
vi.mock('@/lib/consentedScripts', () => ({
  CONSENT_CHANGED_EVENT: 'dukb-consent-changed',
  loadConsentedScripts,
  stopRevokedServices: vi.fn(),
  publisherWaitingForRegion: () => false,
  pausePublisherForRegion: vi.fn(),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'http://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture' }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn() }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/game/GameHelp', () => ({ GameHelp: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/lib/hallOfChampions', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/hallOfChampions')>();
  const clubs = Array.from({ length: 8 }, (_, index) => ({ year: 2000 + index, team: `Fixture Champion ${index}` }));
  const wings = real.buildCatalog(new Map([['sb', clubs]]));
  return { ...real, fetchCatalog: async () => wings };
});

beforeEach(() => {
  localStorage.clear();
  loadConsentedScripts.mockClear();
});
afterEach(cleanup);

const games = [
  { Page: IdleArena, path: '/idle-arena', title: 'How Idle Arena works', begin: 'Start tapping' },
  { Page: HallOfChampions, path: '/hall-of-champions', title: 'How Hall of Champions works', begin: 'Open the doors' },
  { Page: StadiumTycoon, path: '/stadium-tycoon', title: 'How Stadium Tycoon works', begin: "Let's go" },
];

for (const { Page, path, title, begin } of games) {
  it(`${path} moves the original choices into its rules, returns them on close and accepts a refusal on reopening`, async () => {
    render(<HelmetProvider><MemoryRouter initialEntries={[path]}>
      <CookieConsent />
      <Page />
    </MemoryRouter></HelmetProvider>);
    const getGuide = () => screen.getByRole('dialog', { name: title });
    const initialGuide = await screen.findByRole('dialog', { name: title });
    const getChoices = () => screen.getByRole('region', { name: 'Cookie choices' });
    await waitFor(() => expect(initialGuide).toContainElement(getChoices()));
    expect(loadConsentedScripts).not.toHaveBeenCalled();
    expect(localStorage.getItem('cookie-consent-v2')).toBeNull();
    fireEvent.click(within(initialGuide).getByRole('button', { name: begin }));
    await waitFor(() => expect(getChoices().parentElement).toBe(document.body));
    expect(screen.queryByRole('dialog', { name: title })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'How it works' }));
    await waitFor(() => expect(getGuide()).toContainElement(getChoices()));
    fireEvent.click(within(getChoices()).getByRole('button', { name: 'Reject all' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Cookie choices' })).toBeNull());
    expect(JSON.parse(localStorage.getItem('cookie-consent-v2')!)).toMatchObject({ advertising: false, analytics: false });
    expect(within(getGuide()).getByRole('button', { name: begin })).toBeVisible();
    expect(loadConsentedScripts).not.toHaveBeenCalled();
  });
}
