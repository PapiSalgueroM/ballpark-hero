import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { normalizeRoutePath } from '@/lib/routePath';
import { isGameRoute } from '@/components/StorageNotice';
import AdBanner, { AD_CONTROL_GAP_PX, AD_RAIL_HEIGHT_PX, AD_RAIL_LABEL_PX } from './AdBanner';
import { usePublicAdEligibility } from './usePublicAdEligibility';
import { DESKTOP_RAIL_MEDIA } from './publicAdEligibility';
import styles from './GameDesktopRails.module.css';
export { isPublicDesktopRailRoute } from './publicAdEligibility';

const playTargets = [
  'a[href], button, input, select, textarea, summary, form, [role="button"], [contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"]), [draggable="true"], .cursor-pointer',
  'canvas, video, svg[viewBox], table, [role="grid"], [role="application"], [class*="aspect-"]',
  '[data-cm-pitch], [data-drill-board], [data-first-touch-board], [data-through-ball-board], [data-soccer-moment-board], [data-rail-play-board]',
].join(', ');
const menuTrigger = 'button[aria-label="Open site menu"]';
const menuPanel = '[role="dialog"][data-site-chrome]';
const toolbarMenu = ':is([data-site-chrome], [data-home-heading]) [aria-haspopup]';

function safeRailOffset(frame: HTMLElement, content: HTMLElement, path: string): number | null {
  const left = frame.querySelector('[data-rail-edge="left"]')?.getBoundingClientRect();
  const right = frame.querySelector('[data-rail-edge="right"]')?.getBoundingClientRect();
  const main = content.querySelector('main, [role="main"], #dukb-main');
  if (!main || !left || !right || Math.min(left.width, right.width) < 120 || content.scrollWidth > content.clientWidth + 1) return null;
  if (content.querySelector('[data-game-help-pending], [data-seo-content="loading"], [aria-busy="true"]')) return null;
  const frameTop = frame.getBoundingClientRect().top;
  const nav = content.querySelector('nav[data-site-chrome]');
  const navBottom = Math.max(frameTop, nav?.getBoundingClientRect().bottom ?? frameTop);
  const belowNav = navBottom + AD_CONTROL_GAP_PX;
  const shelfBounds = new Map<Element, DOMRect>();
  for (const shelf of content.querySelectorAll('[data-home-shelf-rail]')) {
    if (getComputedStyle(shelf).overflowX === 'auto') shelfBounds.set(shelf, shelf.getBoundingClientRect());
  }
  const firstScreen = path === '/' || path === '/club-manager' || (path === '/soccer-career' && !!content.querySelector('[data-active-career-saves]'));
  // The full desktop masthead and Home search scroll with the document.
  const chromeRows = firstScreen ? [...document.querySelectorAll<HTMLElement>(
    'header[data-site-chrome] > div:first-child, section[aria-label="Live scores ticker"] > div:first-child, nav[data-site-chrome] > div:first-child, [data-home-heading]'
  )].filter(row => row.clientWidth > 0) : [];
  if (chromeRows.some(row => row.scrollWidth > row.clientWidth + 1)) return null;
  const lift = chromeRows.length > 0;
  let top = lift ? frameTop : belowNav;
  let hasControl = false;
  const near: { box: DOMRect; horizontal: number }[] = [];
  const pinned = new Map<Element, boolean>();
  const scrollsWithPage = (el: Element | null): boolean => {
    if (!el || el === content) return true;
    if (!pinned.has(el)) {
      const position = getComputedStyle(el).position;
      pinned.set(el, position === 'fixed' || position === 'sticky' || !scrollsWithPage(el.parentElement));
    }
    return !pinned.get(el);
  };
  const targets = [...content.querySelectorAll(playTargets)];
  for (const row of chromeRows) {
    const box = row.getBoundingClientRect();
    if (Math.min(box.left - left.right, right.left - box.right) >= AD_CONTROL_GAP_PX) continue;
    if (!scrollsWithPage(row)) return null;
    top = Math.max(top, Math.ceil(box.bottom - frameTop + AD_CONTROL_GAP_PX) + frameTop);
  }
  for (const target of targets) {
    if (!lift && target.closest('[data-site-chrome]')) continue;
    // A shelf clips its cards. The scrollbar and any fixed controls still need clearance.
    const shelf = shelfBounds.size ? target.closest('[data-home-shelf-rail]') : null;
    const shelfBox = shelf && shelfBounds.get(shelf);
    const box = shelfBox && scrollsWithPage(target) ? shelfBox : target.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || getComputedStyle(target).visibility === 'hidden') continue;
    if (!target.closest('[data-seo-content]')) hasControl = true;
    const horizontal = Math.max(0, Math.min(box.left - left.right, right.left - box.right));
    if (horizontal >= AD_CONTROL_GAP_PX) continue;
    // A fixed or sticky target can pass the full rail as the player scrolls.
    if (!scrollsWithPage(target)) return null;
    // Start below near-edge controls in the navigation band, including Help.
    if (!lift && box.top >= navBottom - 1 && box.bottom <= belowNav) top = Math.max(top, box.bottom + AD_CONTROL_GAP_PX);
    near.push({ box, horizontal });
  }
  const height = AD_RAIL_LABEL_PX + AD_RAIL_HEIGHT_PX;
  const contentBottom = content.getBoundingClientRect().bottom;
  if (!hasControl || contentBottom < top + height) return null;
  // Each control rules out one interval of possible rail tops. Move just past
  // each conflict once, keeping both units in the same normal-flow row.
  const blocked = near.map(({box, horizontal}) => {
    const clearance = Math.sqrt(AD_CONTROL_GAP_PX ** 2 - horizontal ** 2);
    return { start: box.top - height - clearance, end: box.bottom + clearance };
  }).sort((a,b) => a.start - b.start);
  const preferred = top;
  for (const interval of blocked) {
    if (top > interval.start && top < interval.end) top = Math.ceil(interval.end - frameTop) + frameTop;
  }
  if (top !== preferred) {
    if (!frame.hasAttribute('data-playable-route')) return null;
    const guide = content.querySelector('[data-seo-content]');
    const playBottom = guide?.getBoundingClientRect().top ?? main.getBoundingClientRect().bottom;
    // An alternate must begin alongside play and within the first screen,
    // with room for at least one full-size control before either ends.
    if (top + 44 > Math.min(playBottom, frameTop + window.innerHeight) || top + height + AD_CONTROL_GAP_PX > contentBottom) return null;
  }
  return top - frameTop;
}

export function GameDesktopRails({ active, children }: { active: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  const path = normalizeRoutePath(pathname);
  const playable = isGameRoute(path);
  const eligible = usePublicAdEligibility(DESKTOP_RAIL_MEDIA);
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(false);
  const [clearPath, setClearPath] = useState<string | null>(null);
  const visit = useRef({ issued: false, retired: false, issuedWidth: 0 });
  useLayoutEffect(() => {
    visit.current = { issued: false, retired: false, issuedWidth: 0 };
    frame.current?.removeAttribute('data-wide-rails');
  }, [path]);
  const recordRailRequest = useCallback((unit: HTMLModElement) => {
    visit.current.issued = true;
    visit.current.issuedWidth = Math.max(visit.current.issuedWidth, unit.getBoundingClientRect().width);
  }, []);
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const media = window.matchMedia(DESKTOP_RAIL_MEDIA);
    const measure = (width: number) => {
      element.style.setProperty('--ad-frame-width', width + 'px');
      const pageWidth = document.documentElement.clientWidth;
      // A native scrollbar narrows the full page, including its rail frame.
      setFits(width >= 1280 || (media.matches && pageWidth > 0 && Math.round(width) >= pageWidth));
    };
    const check = () => measure(element.clientWidth);
    check();
    // Expanding a season review changes only the height. Rewriting the
    // width and forcing another layout here can re-enter WebKit's observer.
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (element.style.getPropertyValue('--ad-frame-width') !== width + 'px') measure(width);
    });
    observer.observe(element);
    media.addEventListener('change', check);
    return () => { observer.disconnect(); media.removeEventListener('change', check); };
  }, [active]);

  useLayoutEffect(() => {
    const container = frame.current, game = content.current;
    if (!eligible || !fits || !container || !game) {
      if (visit.current.issued) visit.current.retired = true;
      setClearPath(null);
      return;
    }
    const wide = window.matchMedia('(min-width: 1366px)');
    const measure = (beforePaint = false) => {
      // The edge drawer covers a rail. Closing it must not buy another impression.
      const menuOpen = document.querySelector(`${menuPanel}, ${menuTrigger}[aria-expanded="true"], ${toolbarMenu}[aria-expanded="true"]`);
      if (menuOpen && container.querySelector('[data-ad-rail]')) visit.current.retired = true;
      const canPlace = !visit.current.retired && !menuOpen;
      let offset = canPlace ? safeRailOffset(container, game, path) : null;
      if (canPlace && !visit.current.issued && wide.matches && path !== '/') {
        if (offset !== null && !container.hasAttribute('data-wide-rails')) {
          container.setAttribute('data-wide-rails', '');
          const wideOffset = safeRailOffset(container, game, path);
          if (wideOffset !== null) offset = wideOffset;
          else container.removeAttribute('data-wide-rails');
        } else if (offset === null && container.hasAttribute('data-wide-rails')) {
          container.removeAttribute('data-wide-rails');
          offset = safeRailOffset(container, game, path);
        }
      }
      if (offset === null && visit.current.issued) {
        visit.current.retired = true;
        if (beforePaint) {
          flushSync(() => setClearPath(null));
          return;
        }
      }
      if (offset !== null) container.style.setProperty('--rail-start', offset + 'px');
      setClearPath(offset !== null ? path : null);
    };
    let pending = 0;
    const schedule = () => {
      if (!pending) pending = requestAnimationFrame(() => { pending = 0; measure(); });
    };
    const edge = container.querySelector('[data-rail-edge="left"]');
    const resized = new ResizeObserver(() => {
      // A delivered creative can retain its original width when the window shrinks.
      if (!visit.current.retired && edge && edge.getBoundingClientRect().width + 0.5 < visit.current.issuedWidth) {
        visit.current.retired = true;
        flushSync(() => setClearPath(null));
      } else schedule();
    });
    resized.observe(game);
    if (edge) resized.observe(edge);
    const changed = new MutationObserver(() => {
      // A newly rendered board can cover a filled rail before the next animation frame.
      if (visit.current.issued && !visit.current.retired) measure(true);
      else schedule();
    });
    changed.observe(game, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'aria-busy', 'data-seo-content'] });
    if (path === '/' || path === '/soccer-career' || path === '/club-manager') {
      for (const chrome of document.querySelectorAll('header[data-site-chrome], section[aria-label="Live scores ticker"]')) {
        resized.observe(chrome);
        changed.observe(chrome, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      }
    }
    const menu = new MutationObserver(records => {
      if (records.some(record => (record.target instanceof Element && record.target.matches(menuTrigger + ', ' + toolbarMenu)) ||
        [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && node.matches(menuPanel)))) measure(true);
    });
    menu.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-expanded'] });
    // A document scroll translates the rails and normal-flow controls together.
    // Scrolling a container inside the game moves its controls independently.
    game.addEventListener('scroll', schedule, true);
    game.addEventListener('focusin', schedule);
    game.addEventListener('transitionend', schedule);
    measure();
    return () => {
      cancelAnimationFrame(pending);
      resized.disconnect();
      changed.disconnect();
      menu.disconnect();
      game.removeEventListener('scroll', schedule, true);
      game.removeEventListener('focusin', schedule);
      game.removeEventListener('transitionend', schedule);
      container.style.removeProperty('--rail-start');
    };
  }, [eligible, fits, path]);

  if (!active) return children;
  const showRails = eligible && fits && clearPath === path;
  return (
    <div ref={frame} className={styles.frame} data-desktop-room={fits ? '' : undefined} data-public-ad-layout={eligible && fits ? '' : undefined} data-playable-route={playable ? '' : undefined} data-manager-ad-layout={path === '/club-manager' && eligible && fits ? '' : undefined} data-home-route={path === '/' ? '' : undefined}>
      <div ref={content} className={styles.game} data-game-desktop-rails="" google-side-rail-overlap="false">
        {children}
      </div>
      {(['left', 'right'] as const).map(side => (
        <div key={side} data-rail-edge={side} data-no-prerender="" className={styles.rail}>
          {showRails && <div key={path} data-ad-rail={side} google-side-rail-overlap="false">
            <AdBanner placement={side === 'left' ? 'left-rail' : 'right-rail'} slot="7540487748" format="vertical" onRequested={recordRailRequest} />
          </div>}
        </div>
      ))}
    </div>
  );
}
