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

// Ordinary campaign and click identifiers that say where a visit came from and
// nothing about an account, a save or a session. Anything else keeps a page out.
const TRACKING_KEY = /^(?:utm_[a-z0-9_]{1,40}|fbclid|gclid|gclsrc|gbraid|wbraid|dclid|msclkid|ttclid|twclid|li_fat_id|igshid|mc_cid|mc_eid|yclid|epik|rdt_cid|_ga|_gl)$/i;
const SENSITIVE_KEY = /^(?:code|state|error|error_code|error_description|token|token_hash|access_token|refresh_token|id_token|provider_token|provider_refresh_token|type|redirect_to|next|email|key)$/i;

/** Returns the query with recognised tracking keys removed, or null when the query cannot be read safely. */
export function significantSearch(search: string): string | null {
  if (!search || search === '?') return '';
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const kept: string[] = [];
  for (const part of raw.split('&')) {
    if (!part) continue;
    let key: string;
    try { key = decodeURIComponent(part.split('=')[0].replace(/\+/g, ' ')); } catch { return null; }
    if (SENSITIVE_KEY.test(key)) return null;
    if (!TRACKING_KEY.test(key)) kept.push(part);
  }
  return kept.length ? '?' + kept.join('&') : '';
}

/** A plain in-page anchor such as #rules. Hashes with = carry OAuth or recovery data. */
export function isHarmlessHash(hash: string): boolean {
  if (!hash || hash === '#') return true;
  return /^#[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(hash) &&
    !/token|code|error|recovery|access|refresh|session|save|slot/i.test(hash);
}

export function isPublicAdAddress(path: string, search: string, hash: string): boolean {
  if (!isHarmlessHash(hash) || !isPublicDesktopRailRoute(path)) return false;
  const rest = significantSearch(search);
  if (rest === null) return false;
  return !rest || (rest === '?source=pwa' && installedLaunchPages.has(normalizeRoutePath(path))) ||
    (rest === CLUB_MANAGER_ACTIVE_RESUME_QUERY && normalizeRoutePath(path) === '/club-manager');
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
  if (significantSearch(location.search) === CLUB_MANAGER_ACTIVE_RESUME_QUERY && !document.querySelector('[data-cm-playing]')) return false;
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
