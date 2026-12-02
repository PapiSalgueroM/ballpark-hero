import { CLUB_MANAGER_ACTIVE_RESUME_QUERY } from '@/lib/clubManagerSaveKeys';
import { ALL_GAMES } from '@/data/gameRegistry';
import { normalizeRoutePath } from '@/lib/routePath';
import { HUB_NAV } from '@/lib/sportHubNav';
import { EDITORIAL_RAIL_ROUTES } from './editorialRailRoutes';

export const DESKTOP_RAIL_MEDIA = '(min-width: 1280px), (min-width: 1254px) and (hover: hover) and (pointer: fine)';

const routes = new Set([
  '/', ...ALL_GAMES.map(game => game.path), ...HUB_NAV.map(hub => hub.route), ...EDITORIAL_RAIL_ROUTES,
]);

export function isPublicDesktopRailRoute(pathname: string): boolean {
  return routes.has(normalizeRoutePath(pathname));
}

// These four manifest launch addresses carry the same fixed public marker.
const installedLaunchPages = new Set(['/', '/soccer-career', '/club-manager', '/face-off']);

export function isPublicAdAddress(path: string, search: string, hash: string): boolean {
  return !hash && isPublicDesktopRailRoute(path) &&
    (!search || (search === '?source=pwa' && installedLaunchPages.has(normalizeRoutePath(path))) ||
      (search === CLUB_MANAGER_ACTIVE_RESUME_QUERY && normalizeRoutePath(path) === '/club-manager'));
}

// These screens can open without changing the address.
export const AD_EXCLUDED_SCREEN = [
  '[data-home-search-active]', '#soccer-career-slots', '#nrl-save-slots',
  '[data-cm-startup]', '[data-cm-save-files]', '[data-testid="cm-slots"]', '[data-testid="cm-points"]', '[data-dukb-set-aside]', '[data-soccer-shield-kick]',
  '[data-soccer-continental-final]', '[data-soccer-played-league]',
].join(',');

export const AD_SCREEN_MARKERS = AD_EXCLUDED_SCREEN + ',[data-cm-playing],[data-soccer-admitted],[data-soccer-backup-clear]';

export const AD_BLOCKING_MODAL = '[data-ad-blocking-backdrop],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]';
export const FOOTER_AD_REQUESTED = 'dukb-footer-ad-requested';

export function hasBlockingAdModal(): boolean {
  return Array.from(document.querySelectorAll<HTMLElement>(AD_BLOCKING_MODAL)).some(el => {
    if (el.closest('[hidden]')) return false;
    if (el.checkVisibility) return el.checkVisibility({ visibilityProperty: true });
    for (let node: HTMLElement | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
  });
}

export function isPublicAdContent(): boolean {
  const path = normalizeRoutePath(location.pathname);
  if (!isPublicAdAddress(path, location.search, location.hash) || Reflect.get(window, '__DUKB_PRERENDER__')) return false;
  if (path === '/soccer-career' && (!document.querySelector('[data-soccer-admitted]') || !document.querySelector('[data-soccer-backup-clear]'))) return false;
  if (location.search === CLUB_MANAGER_ACTIVE_RESUME_QUERY && !document.querySelector('[data-cm-playing]')) return false;
  if (document.querySelector('meta[name="robots"][content*="noindex" i]') || document.querySelector(AD_EXCLUDED_SCREEN)) return false;
  return Array.from(document.querySelectorAll('head link[rel="canonical"]'))
    .some(link => link.getAttribute('href') === 'https://douknowball.com' + path);
}

export function isPublicAdDocument(): boolean {
  return !document.documentElement.hasAttribute('data-dukb-ad-load-failed') && isPublicAdContent();
}

export function isPublicAdPlacementAllowed(): boolean {
  return isPublicAdDocument() && !hasBlockingAdModal();
}
