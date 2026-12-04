import { CLUB_MANAGER_ACTIVE_RESUME_QUERY } from '@/lib/clubManagerSaveKeys';
import { requiresRegionalAdNotice } from '@/lib/advertisingRegion';
import { ALL_GAMES } from '@/data/gameRegistry';
import { CATEGORY_SPORT } from '@/data/homeFront';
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

const hubRoutes = new Set(HUB_NAV.map(hub => hub.route));
const homeContentAnchors = new Set([
  '#browse-sports', '#home-dailies', '#home-game-picks', '#home-career-sims',
  ...Object.values(CATEGORY_SPORT).map(sport => '#sport-' + sport),
]);
const campaignLabels = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_id', 'utm_content', 'utm_term',
  'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic',
]);
const campaignClickIds = new Set(['gclid', 'dclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'ttclid', 'igshid']);

function hasPublicQuery(path: string, search: string): boolean {
  if (!search) return true;
  if (search === '?source=pwa') return installedLaunchPages.has(path);
  if (search === CLUB_MANAGER_ACTIVE_RESUME_QUERY) return path === '/club-manager';
  const seen = new Set<string>();
  for (const [name, value] of new URLSearchParams(search)) {
    if (seen.has(name)) return false;
    seen.add(name);
    if (campaignLabels.has(name) && /^[\p{L}\p{N}_.~ +\-]{1,200}$/u.test(value.trim())) continue;
    if (campaignClickIds.has(name) && /^[a-z0-9_.~-]{1,200}$/i.test(value)) continue;
    if (name === 'filter' && hubRoutes.has(path) && (value === 'daily' || value === 'sim')) continue;
    if (name === 'mode' && path === '/fight-promoter' && (value === 'mma' || value === 'boxing')) continue;
    return false;
  }
  return seen.size > 0 && !/[?&](?:&|$)/.test(search);
}

export function isPublicAdAddress(pathname: string, search: string, hash: string): boolean {
  const path = normalizeRoutePath(pathname);
  return routes.has(path) &&
    (!hash || hash === '#dukb-main' || (path === '/' && homeContentAnchors.has(hash))) &&
    hasPublicQuery(path, search);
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

export function isPublicPrivacyMessagingContent(): boolean {
  const path = normalizeRoutePath(location.pathname);
  if (!isPublicAdAddress(path, location.search, location.hash) || Reflect.get(window, '__DUKB_PRERENDER__')) return false;
  if (path === '/soccer-career' && !document.querySelector('[data-soccer-admitted]')) return false;
  if (location.search === CLUB_MANAGER_ACTIVE_RESUME_QUERY && !document.querySelector('[data-cm-playing]')) return false;
  if (document.querySelector('meta[name="robots"][content*="noindex" i]') || document.querySelector(AD_EXCLUDED_SCREEN)) return false;
  return Array.from(document.querySelectorAll('head link[rel="canonical"]'))
    .some(link => link.getAttribute('href') === 'https://douknowball.com' + path);
}

export function isPublicAdContent(): boolean {
  return isPublicPrivacyMessagingContent() &&
    (!requiresRegionalAdNotice() || !!document.querySelector('[data-regional-ad-notice]')) &&
    (normalizeRoutePath(location.pathname) !== '/soccer-career' || !!document.querySelector('[data-soccer-backup-clear]'));
}

export function isPublicAdDocument(): boolean {
  return !document.documentElement.hasAttribute('data-dukb-ad-load-failed') && isPublicAdContent();
}

export function isPublicAdPlacementAllowed(): boolean {
  return isPublicAdDocument() && !hasBlockingAdModal();
}
