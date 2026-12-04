// @vitest-environment-options {"url":"https://douknowball.com/"}
import { StrictMode, createElement } from 'react';
import { act, cleanup, render, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import AdBanner from '@/components/ads/AdBanner';
import { GameDesktopRails } from '@/components/ads/GameDesktopRails';
import { PublicFooterAd } from '@/components/ads/PublicFooterAd';
import { loadAdSense } from '@/lib/consentedScripts';
import { isPublicAdAddress } from '@/components/ads/publicAdEligibility';
import { ALL_GAMES } from '@/data/gameRegistry';
import { HUB_NAV } from '@/lib/sportHubNav';
import { saveConsentPreferences } from '@/lib/consentPreferences';
import { confirmAdOptInRegion, mountPublicFooterSlot, publicAdCanonical } from './fixtures/publicAdSlot';
import manifest from '../../public/manifest.json';

const slot = () => document.querySelector('[data-public-footer-ad] ins.adsbygoogle');
const tags = () => document.querySelectorAll('script[src*="adsbygoogle.js"]');
const originalMedia = window.matchMedia;
const defaultConsent = { advertising: true, analytics: false };
beforeAll(confirmAdOptInRegion);

beforeEach(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({ ...originalMedia(query), matches: true }));
  saveConsentPreferences(defaultConsent);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  history.replaceState({}, '', '/');
  localStorage.clear();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('data-dukb-ad-load-failed');
  for (const observation of ['requested', 'filled', 'unfilled']) document.documentElement.removeAttribute('data-dukb-display-' + observation);
  for (const name of ['adsbygoogle', 'gtag', 'dataLayer', '__DUKB_CONSENT_DEFAULTED__']) Reflect.deleteProperty(window, name);
});

it('leaves legacy game placements empty and refuses a misplaced display unit', () => {
  publicAdCanonical();
  render(createElement(AdBanner, { slot: '7540487748', format: 'horizontal' }));
  expect(document.querySelector('[data-dukb-manual-ad],ins,iframe')).toBeNull();
  const misplaced = mountPublicFooterSlot();
  misplaced.closest('[data-public-footer-ad]')!.removeAttribute('data-public-footer-ad');
  expect(loadAdSense(misplaced)).toBe(false);
  expect(tags()).toHaveLength(0);
});

it.each([true, false])('requires desktop pointer and hover in the extra rail width band (matched: %s)', matched => {
  publicAdCanonical();
  const display = mountPublicFooterSlot();
  const wrapper = display.parentElement!;
  wrapper.dataset.dukbManualAd = 'left-rail';
  wrapper.parentElement!.dataset.adRail = 'left';
  const viewport = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1254);
  const query = vi.spyOn(window, 'matchMedia').mockImplementation(value => ({
    ...originalMedia(value), matches: matched && value.includes('(hover: hover)') && value.includes('(pointer: fine)'),
  }));
  expect(loadAdSense(display)).toBe(matched);
  expect(tags()).toHaveLength(matched ? 1 : 0);
  expect(query).toHaveBeenCalled();
  viewport.mockRestore();
});

it('admits each registered game and sport hub by its ordinary campaign URL', () => {
  const paths = [...ALL_GAMES.map(game => game.path), ...HUB_NAV.map(hub => hub.route)];
  expect(paths.length).toBeGreaterThan(100);
  expect(paths.filter(path => !isPublicAdAddress(path, '?utm_source=newsletter', ''))).toEqual([]);
});

it.each([manifest.start_url, ...manifest.shortcuts.map(shortcut => shortcut.url)])(
  'loads one publisher tag on the installed app launch %s', async address => {
    history.replaceState({}, '', address);
    publicAdCanonical();
    if (location.pathname === '/soccer-career') document.body.insertAdjacentHTML('beforeend', '<span data-soccer-admitted></span><span data-soccer-backup-clear></span>');
    render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
    await waitFor(() => expect(slot()).toBeInTheDocument());
    expect(tags()).toHaveLength(1);
    act(() => { tags()[0].dispatchEvent(new Event('load')); });
    expect(window.adsbygoogle).toHaveLength(1);
    expect(location.pathname + location.search).toBe(address);
  },
);


it.each([
  '/footle?utm_source=instagram',
  '/?utm_source=newsletter&utm_medium=email&utm_campaign=winter%20sports#home-dailies',
  '/#sport-soccer',
  '/soccer?filter=daily',
  '/college?filter=sim&utm_source=newsletter',
  '/fight-promoter?mode=mma',
  '/fight-promoter?mode=boxing',
])('loads one publisher for the public URL %s', address => {
  history.replaceState({}, '', address);
  publicAdCanonical(location.pathname);
  expect(loadAdSense(mountPublicFooterSlot())).toBe(true);
  expect(tags()).toHaveLength(1);
});

it.each([
  '/footle?utm_source=instagram&slot=1',
  '/footle?utm_source=instagram&utm_source=email',
  '/footle?utm_source=',
  '/footle?utm_source=%C3',
  '/footle?utm_source=name%40example.com',
  '/?utm_source=instagram#shared',
  '/soccer?filter=saved',
  '/college?filter=sim&q=personal',
  '/footle?filter=sim',
  '/fight-promoter?mode=other',
])('keeps protected or malformed URLs ineligible %s', address => {
  history.replaceState({}, '', address);
  publicAdCanonical(location.pathname);
  expect(loadAdSense(mountPublicFooterSlot())).toBe(false);
  expect(tags()).toHaveLength(0);
});

it('keeps the original slot when campaign tags change within a visit', async () => {
  history.replaceState({}, '', '/footle');
  publicAdCanonical(location.pathname);
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  await waitFor(() => expect(slot()).toBeTruthy());
  act(() => tags()[0].dispatchEvent(new Event('load')));
  const original = slot();
  expect(window.adsbygoogle).toHaveLength(1);
  act(() => {
    history.replaceState({}, '', '/footle?utm_source=newsletter');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(slot()).toBe(original);
  expect(tags()).toHaveLength(1);
  expect(window.adsbygoogle).toHaveLength(1);
});
it.each(['/privacy', '/reset-password', '/admin/login', '/unknown-area', '/footle?slot=1', '/footle#shared',
  '/footle?source=pwa', '/soccer-career?source=pwa&slot=1', '/soccer-career?source=pwa#saves',
  '/club-manager?view=saves&source=pwa', '/?source=pwa&q=secret', '/?source=pwa&source=pwa'])(
  'refuses even a mounted approved slot on %s', address => {
    history.replaceState({}, '', address);
    publicAdCanonical(location.pathname);
    expect(loadAdSense(mountPublicFooterSlot())).toBe(false);
    expect(tags()).toHaveLength(0);
  },
);

it.each(['data-soccer-admitted', 'data-soccer-backup-clear'])('holds Soccer Career requests with only %s ready', first => {
  history.replaceState({}, '', '/soccer-career');
  publicAdCanonical();
  const ad = mountPublicFooterSlot();
  const signal = document.createElement('span');
  signal.setAttribute(first, '');
  document.body.append(signal);
  expect(loadAdSense(ad)).toBe(false);
  expect(tags()).toHaveLength(0);
  signal.setAttribute(first === 'data-soccer-admitted' ? 'data-soccer-backup-clear' : 'data-soccer-admitted', '');
  const backup = document.createElement('div');
  backup.dataset.dukbSetAside = '';
  document.body.append(backup);
  expect(loadAdSense(ad)).toBe(false);
  backup.remove();
  expect(loadAdSense(ad)).toBe(true);
  expect(tags()).toHaveLength(1);
});

it.each([
  ['data-soccer-shield-kick', 'ready'],
  ['data-soccer-continental-final', 'ready'],
  ['data-soccer-continental-final', 'unavailable'],
  ['data-soccer-played-league', 'goal'],
  ['data-soccer-played-league', 'unavailable'],
])('holds Soccer Career ads for %s=%s and removes the slot if the decision opens during play', async (marker, state) => {
  history.replaceState({}, '', '/soccer-career');
  publicAdCanonical();
  document.body.insertAdjacentHTML('beforeend', '<span data-soccer-admitted></span><span data-soccer-backup-clear></span>');
  const penalty = document.createElement('section');
  penalty.setAttribute(marker, state);
  document.body.append(penalty);
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  expect(slot()).toBeNull();
  expect(tags()).toHaveLength(0);
  penalty.remove();
  await waitFor(() => expect(slot()).not.toBeNull());
  expect(tags()).toHaveLength(1);
  document.body.append(penalty);
  await waitFor(() => expect(slot()).toBeNull());
  expect(tags()).toHaveLength(1);
});

it('admits the Home resume link only after the manager has loaded and keeps save-file tools private', async () => {
  history.replaceState({}, '', '/club-manager?resume=active');
  publicAdCanonical();
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  expect(slot()).toBeNull();
  const career = document.createElement('span');
  career.dataset.cmPlaying = '';
  document.body.append(career);
  await waitFor(() => expect(slot()).not.toBeNull());
  const files = document.createElement('div');
  files.dataset.cmSaveFiles = '';
  document.body.append(files);
  await waitFor(() => expect(slot()).toBeNull());
  files.remove();
  await waitFor(() => expect(slot()).not.toBeNull());
  career.remove();
  await waitFor(() => expect(slot()).toBeNull());
});

it.each(['/soccer-career?resume=active', '/club-manager?resume=active&slot=1', '/club-manager?resume=active#private',
  '/club-manager?resume=active&source=pwa', '/club-manager?resume=1'])('rejects alternate resume addresses even during play: %s', address => {
  history.replaceState({}, '', address);
  publicAdCanonical();
  const career = document.createElement('span');
  career.dataset.cmPlaying = '';
  document.body.append(career);
  expect(loadAdSense(mountPublicFooterSlot())).toBe(false);
});

it('rejects a stale canonical, prerender and noindex before starting the tag', () => {
  history.replaceState({}, '', '/footle/');
  const canonical = publicAdCanonical('/');
  const display = mountPublicFooterSlot();
  expect(loadAdSense(display)).toBe(false);
  canonical.href = 'https://douknowball.com/footle';
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'NOINDEX';
  document.head.appendChild(robots);
  expect(loadAdSense(display)).toBe(false);
  robots.remove();
  Reflect.set(window, '__DUKB_PRERENDER__', true);
  try { expect(loadAdSense(display)).toBe(false); }
  finally { Reflect.deleteProperty(window, '__DUKB_PRERENDER__'); }
  expect(tags()).toHaveLength(0);
  expect(loadAdSense(display)).toBe(true);
  expect(tags()).toHaveLength(1);
});

it('requests each mounted footer once, hides it on an in-page save screen and reuses the publisher tag on return', async () => {
  history.replaceState({}, '', '/club-manager/');
  publicAdCanonical('/club-manager');
  const view = render(<StrictMode><BrowserRouter><PublicFooterAd /></BrowserRouter></StrictMode>);
  await waitFor(() => expect(slot()).toBeInTheDocument());
  const firstTag = tags()[0];
  expect(firstTag).toBeDefined();
  act(() => { firstTag.dispatchEvent(new Event('load')); });
  expect(window.adsbygoogle).toHaveLength(1);
  view.rerender(<StrictMode><BrowserRouter><PublicFooterAd /></BrowserRouter></StrictMode>);
  expect(window.adsbygoogle).toHaveLength(1);
  const saveScreen = document.createElement('div');
  saveScreen.dataset.testid = 'cm-slots';
  await act(async () => { document.body.appendChild(saveScreen); });
  expect(slot()).toBeNull();
  expect(window.adsbygoogle).toHaveLength(1);
  await act(async () => { saveScreen.remove(); });
  await waitFor(() => expect(slot()).toBeInTheDocument());
  expect(window.adsbygoogle).toHaveLength(2);
  expect(tags()).toHaveLength(1);
  expect(tags()[0]).toBe(firstTag);
});

it.each(['filled', 'unfilled', 'consent during search'])('keeps Home search from repeating an auction after %s', async mode => {
  const canonical = publicAdCanonical('/');
  const search = document.createElement('main');
  document.body.append(search);
  if (mode === 'consent during search') {
    search.setAttribute('data-home-search-active', '');
    saveConsentPreferences({ advertising: false, analytics: false });
  }
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  if (mode === 'consent during search') {
    act(() => { saveConsentPreferences(defaultConsent); });
    expect(slot()).toBeNull();
    expect(tags()).toHaveLength(0);
    await act(async () => { search.removeAttribute('data-home-search-active'); });
  }
  await waitFor(() => expect(slot()).toBeInTheDocument());
  act(() => { tags()[0].dispatchEvent(new Event('load')); });
  await act(async () => { slot()!.setAttribute('data-ad-status', mode === 'unfilled' ? 'unfilled' : 'filled'); });
  expect(window.adsbygoogle).toHaveLength(1);
  for (let i = 0; i < 2; i++) {
    await act(async () => { search.setAttribute('data-home-search-active', ''); });
    expect(slot()).toBeNull();
    await act(async () => { search.removeAttribute('data-home-search-active'); });
    expect(slot()).toBeNull();
    expect(window.adsbygoogle).toHaveLength(1);
  }
  await act(async () => {
    history.pushState({}, '', '/baseball');
    canonical.href = 'https://douknowball.com/baseball';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => expect(slot()).toBeInTheDocument());
  expect(window.adsbygoogle).toHaveLength(2);
  expect(tags()).toHaveLength(1);
});

it.each(['filled', 'unfilled'])('holds the footer behind a backdrop and preserves its %s auction after reopening', async status => {
  history.replaceState({}, '', '/nba-my-career');
  const canonical = publicAdCanonical();
  const dialog = document.createElement('section');
  dialog.dataset.adBlockingBackdrop = '';
  document.body.append(dialog);
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  expect(slot()).toBeNull();
  expect(tags()).toHaveLength(0);
  await act(async () => { dialog.remove(); });
  await waitFor(() => expect(slot()).toBeInTheDocument());
  act(() => { tags()[0].dispatchEvent(new Event('load')); });
  await act(async () => { slot()!.setAttribute('data-ad-status', status); });
  expect(window.adsbygoogle).toHaveLength(1);
  for (let i = 0; i < 2; i++) {
    await act(async () => { document.body.append(dialog); });
    expect(slot()).toBeNull();
    await act(async () => { dialog.remove(); });
    expect(slot()).toBeNull();
    expect(window.adsbygoogle).toHaveLength(1);
  }
  await act(async () => {
    history.pushState({}, '', '/pro-football');
    canonical.href = 'https://douknowball.com/pro-football';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await act(async () => {
    history.pushState({}, '', '/nba-my-career');
    canonical.href = 'https://douknowball.com/nba-my-career';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await waitFor(() => expect(slot()).toBeInTheDocument());
  expect(window.adsbygoogle).toHaveLength(2);
  expect(tags()).toHaveLength(1);
});

it.each(['dialog', 'alertdialog'])('restores unissued inventory after hiding a mounted %s', async role => {
  history.replaceState({}, '', '/nba-my-career');
  publicAdCanonical();
  const layer = document.createElement('section');
  const modal = document.createElement('div');
  modal.setAttribute('role', role);
  modal.setAttribute('aria-modal', 'true');
  layer.append(modal);
  document.body.append(layer);
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  expect(tags()).toHaveLength(0);
  expect(slot()).toBeNull();
  await act(async () => { layer.style.display = 'none'; });
  await waitFor(() => expect(slot()).toBeInTheDocument());
  expect(tags()).toHaveLength(1);
  await act(async () => { layer.style.display = ''; });
  expect(slot()).toBeNull();
  act(() => { tags()[0].dispatchEvent(new Event('load')); });
  expect(window.adsbygoogle).toHaveLength(0);
  await act(async () => { layer.hidden = true; });
  await waitFor(() => expect(window.adsbygoogle).toHaveLength(1));
  await act(async () => { layer.hidden = false; });
  expect(slot()).toBeNull();
  await act(async () => { layer.remove(); });
  expect(slot()).toBeNull();
  expect(window.adsbygoogle).toHaveLength(1);
  expect(tags()).toHaveLength(1);
});

it('keeps public inventory available beside a nonmodal dialog', async () => {
  history.replaceState({}, '', '/connections');
  publicAdCanonical();
  const popover = document.createElement('div');
  popover.setAttribute('role', 'dialog');
  document.body.append(popover);
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  await waitFor(() => expect(slot()).toBeInTheDocument());
  act(() => { tags()[0].dispatchEvent(new Event('load')); });
  expect(window.adsbygoogle).toHaveLength(1);
});

it.each([
  [1366, 330, 160],
  [1366, 280, 120],
  [1280, 330, 120],
  [1366, 260, 0],
])('fits a supported pair at %ipx with a pinned control at %ipx', async (viewport, controlLeft, creativeWidth) => {
  history.replaceState({}, '', '/nba-my-career');
  publicAdCanonical();
  const frameWidth = viewport - 15;
  const rect = (x: number, y: number, width: number, height: number): DOMRect => ({
    x, y, width, height, left: x, right: x + width, top: y, bottom: y + height, toJSON: () => ({}),
  });
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    ...originalMedia(query), matches: query !== '(min-width: 1366px)' || viewport >= 1366,
  }));
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(frameWidth);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const edge = this.closest('[data-rail-edge]')?.getAttribute('data-rail-edge');
    const width = this.closest('[data-wide-rails]') ? 160 : 120;
    if (edge) return rect(edge === 'left' ? 0 : frameWidth - width, 0, width, 600);
    if (this.matches('button')) return rect(controlLeft, 260, 44, 44);
    return rect(0, 0, frameWidth, 1200);
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  try {
    render(<BrowserRouter><GameDesktopRails active><main>
      <button style={{ position: 'fixed' }}>Play season</button>
    </main></GameDesktopRails></BrowserRouter>);
    const rails = () => Array.from(document.querySelectorAll('[data-ad-rail] ins'));
    await waitFor(() => expect(rails()).toHaveLength(creativeWidth ? 2 : 0));
    expect(rails().map(rail => rail.getBoundingClientRect().width)).toEqual(creativeWidth ? [creativeWidth, creativeWidth] : []);
    expect(document.querySelectorAll('[data-ad-rail][google-side-rail-overlap="false"]')).toHaveLength(rails().length);
    if (creativeWidth) {
      expect(tags()).toHaveLength(1);
      act(() => { tags()[0].dispatchEvent(new Event('load')); });
      expect(window.adsbygoogle).toHaveLength(2);
    } else expect(tags()).toHaveLength(0);
  } finally { vi.unstubAllGlobals(); }
});

it('restores unrequested desktop rails after initial rules and retires the pair once requested', async () => {
  history.replaceState({}, '', '/nba-my-career');
  publicAdCanonical();
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1920);
  const rect = (x: number, y: number, width: number, height: number): DOMRect => ({
    x, y, width, height, left: x, right: x + width, top: y, bottom: y + height, toJSON: () => ({}),
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const edge = this.closest('[data-rail-edge]')?.getAttribute('data-rail-edge');
    if (edge) return rect(edge === 'left' ? 0 : 1760, 0, 160, 600);
    if (this.matches('button')) return rect(900, 200, 120, 44);
    return rect(0, 0, 1920, 1200);
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const rails = () => document.querySelectorAll('[data-ad-rail] ins');
  const rules = document.createElement('section');
  rules.setAttribute('role', 'dialog');
  rules.setAttribute('aria-modal', 'true');
  try {
    render(<BrowserRouter><GameDesktopRails active><main><button>Play season</button></main></GameDesktopRails></BrowserRouter>);
    await waitFor(() => expect(rails()).toHaveLength(2));
    expect(window.adsbygoogle).toHaveLength(0);
    await act(async () => { document.body.append(rules); });
    expect(rails()).toHaveLength(0);
    act(() => { tags()[0].dispatchEvent(new Event('load')); });
    expect(window.adsbygoogle).toHaveLength(0);
    await act(async () => { rules.remove(); });
    await waitFor(() => expect(rails()).toHaveLength(2));
    expect(window.adsbygoogle).toHaveLength(2);
    await act(async () => { document.body.append(rules); });
    expect(rails()).toHaveLength(0);
    await act(async () => { rules.remove(); });
    expect(rails()).toHaveLength(0);
    expect(window.adsbygoogle).toHaveLength(2);
    expect(tags()).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each(['/soccer', '/pro-football', '/pro-basketball'])('requests one end unit on approach to the editorial on %s', async path => {
  history.replaceState({}, '', path);
  publicAdCanonical();
  let enter!: (near: boolean) => void;
  const disconnect = vi.fn();
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void, options: IntersectionObserverInit) {
      expect(options.rootMargin).toBe('300px 0px');
      enter = near => callback([{ isIntersecting: near }]);
    }
    observe() {}
    disconnect = disconnect;
  });
  try {
    render(<BrowserRouter><PublicFooterAd afterHubContent /><footer /><PublicFooterAd /></BrowserRouter>);
    expect(document.querySelectorAll('[data-public-footer-ad]')).toHaveLength(1);
    expect(document.querySelector('[data-hub-post-content-ad]')?.nextElementSibling?.tagName).toBe('FOOTER');
    act(() => { tags()[0].dispatchEvent(new Event('load')); enter(false); });
    expect(slot()).toBeNull();
    expect(window.adsbygoogle).toHaveLength(0);
    act(() => enter(true));
    expect(slot()).toBeInTheDocument();
    expect(window.adsbygoogle).toHaveLength(1);
    await act(async () => { slot()!.setAttribute('data-ad-status', 'unfilled'); });
    expect(slot()).toBeNull();
    expect(document.querySelector('[data-hub-post-content-ad]')).toBeEmptyDOMElement();
    act(() => enter(true));
    expect(disconnect).toHaveBeenCalled();
    expect(window.adsbygoogle).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('keeps a slow-loading unit and a delayed fill, then labels it once', async () => {
  vi.useFakeTimers();
  publicAdCanonical();
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  const pending = slot()!;
  expect(pending).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(12000); });
  expect(slot()).toBe(pending);
  expect(window.adsbygoogle).toHaveLength(0);
  act(() => { tags()[0].dispatchEvent(new Event('load')); vi.advanceTimersByTime(15000); });
  expect(slot()).toBe(pending);
  expect(window.adsbygoogle).toHaveLength(1);
  expect(document.body.textContent).not.toContain('Advertisement');
  await act(async () => { pending.setAttribute('data-ad-status', 'filled'); });
  expect(document.body.textContent).toContain('Advertisement');
  expect(document.documentElement).toHaveAttribute('data-dukb-display-requested', '1');
  expect(document.documentElement).toHaveAttribute('data-dukb-display-filled', '1');
  expect(window.adsbygoogle).toHaveLength(1);
});

it('collapses an explicitly unfilled unit', async () => {
  publicAdCanonical();
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  act(() => { tags()[0].dispatchEvent(new Event('load')); });
  await act(async () => { slot()!.setAttribute('data-ad-status', 'unfilled'); });
  expect(slot()).toBeNull();
  expect(document.documentElement).toHaveAttribute('data-dukb-display-requested', '1');
  expect(document.documentElement).toHaveAttribute('data-dukb-display-unfilled', '1');
  expect(window.adsbygoogle).toHaveLength(1);
});

it('removes a blocked tag and pending slot and makes no second request on another eligible page', async () => {
  const canonical = publicAdCanonical();
  const append = vi.spyOn(document.head, 'appendChild');
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  const failedTag = tags()[0];
  await act(async () => { failedTag.dispatchEvent(new Event('error')); });
  expect(tags()).toHaveLength(0);
  expect(slot()).toBeNull();
  await act(async () => {
    history.pushState({}, '', '/footle');
    canonical.href = 'https://douknowball.com/footle';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(slot()).toBeNull();
  expect(window.adsbygoogle).toHaveLength(0);
  const publisherRequests = append.mock.calls.filter(([node]) => node instanceof HTMLScriptElement && node.src.includes('adsbygoogle.js'));
  expect(publisherRequests).toHaveLength(1);
});

it('discards a pending unit when navigation leaves its route before the publisher loads', async () => {
  const canonical = publicAdCanonical();
  render(<BrowserRouter><PublicFooterAd /></BrowserRouter>);
  const pendingTag = tags()[0];
  await act(async () => {
    history.pushState({}, '', '/privacy');
    canonical.href = 'https://douknowball.com/privacy';
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(slot()).toBeNull();
  act(() => { pendingTag.dispatchEvent(new Event('load')); });
  expect(window.adsbygoogle).toHaveLength(0);
  expect(tags()[0]).toBe(pendingTag);
});
