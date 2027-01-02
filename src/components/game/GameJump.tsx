import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { bottomInset, GAP, MIN_LEAD, topInset } from '@/hooks/useRevealScroll';

// The shell starts below the game navbar. Standalone careers have their own
// main. A game can mark the actual first action when the intro is taller.
function opening() {
  const main = document.getElementById('dukb-main');
  if (!main || main.role === 'status' || main.querySelector('[data-cm-startup]')) return null;
  const area = main.querySelector<HTMLElement>(':scope > [data-game-play-area]') ?? main;
  const action = area.querySelector<HTMLElement>('[data-game-entry]');
  const start = action ?? area.querySelector('h1') ?? area;
  const rect = start.getBoundingClientRect();
  if (!rect.height) return null;
  return {
    area,
    target: action ?? area,
    top: rect.top,
    bottom: action ? rect.bottom : Math.min(area.getBoundingClientRect().bottom, rect.top + MIN_LEAD),
  };
}

/** A user-initiated shortcut, never a forced scroll over a notice or a banner. */
export function GameJump() {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  const [clearance, setClearance] = useState(0);

  useLayoutEffect(() => {
    // Keep the clearance measured at the opening while the player is below
    // it. Removing the shortcut mid-jump would pull the focused button back
    // under the banner when the next step loads.
    let pinned = 0;
    const measure = () => {
      // Opening the phone keyboard in the game must not move the form.
      if (document.activeElement?.matches('#dukb-main :is(input, textarea, [contenteditable])')) return;
      const entry = opening();
      // Compare the original document position, independent of how far the
      // player has scrolled and of the space taken by the shortcut itself.
      const offset = window.scrollY - (ref.current?.offsetHeight ?? 0);
      if (window.scrollY === 0) {
        pinned = topInset();
        setClearance(pinned);
      }
      // A fixed confirmation bar needs to sit above a bottom banner. Skip
      // the bar itself so its own height never pushes it up and down.
      const main = document.getElementById('dukb-main');
      const bottom = bottomInset(main?.querySelector('[data-game-entry-dock]'));
      if (bottom) main?.style.setProperty('--dukb-game-bottom', bottom + 'px');
      else main?.style.removeProperty('--dukb-game-bottom');
      setShow(!!entry && (entry.bottom + offset > window.innerHeight - bottom
        || entry.top + offset < pinned));
    };
    // A fixed banner can arrive or expand without resizing the document.
    // Observe only the page and siblings of the app root, never the
    // contents of an ad or every update inside a game.
    // The shortcut itself changes body height. Read the new opening
    // outside the body's resize delivery, once per frame. A banner resize
    // still moves the dock immediately.
    let frame: number | undefined;
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(entries => {
      if (!entries?.some(entry => entry.target === document.body)) {
        measure();
        return;
      }
      if (frame === undefined) frame = requestAnimationFrame(() => {
        frame = undefined;
        measure();
      });
    });
    // Sliding in from just outside the viewport leaves the border box the
    // same size. An edge touching the viewport can count as intersecting
    // even at zero area, so check both a positive fraction and full entry.
    const position = typeof IntersectionObserver === 'undefined' ? null
      : new IntersectionObserver(measure, { threshold: [0.001, 1] });
    const observe = (node: Node) => {
      if (!(node instanceof HTMLElement) || node.id === 'root') return;
      observer?.observe(node, { box: 'border-box' });
      position?.observe(node);
    };
    // A collapsed anchor can leave a small tab onscreen at both ends of
    // a transition. Check its final position even if no threshold changed.
    const moved = (event: Event) => {
      const node = event.target;
      if (node instanceof HTMLElement && node.parentElement === document.body && node.id !== 'root') measure();
    };
    document.body.addEventListener('transitionend', moved);
    document.body.addEventListener('animationend', moved);
    observer?.observe(document.body, { box: 'border-box' });
    for (const el of Array.from(document.body.children)) observe(el);
    const siblings = new MutationObserver(changes => {
      for (const change of changes) {
        change.removedNodes.forEach(el => {
          if (!(el instanceof HTMLElement)) return;
          observer?.unobserve(el);
          position?.unobserve(el);
        });
        change.addedNodes.forEach(observe);
      }
      measure();
    });
    siblings.observe(document.body, { childList: true });
    const recheckTop = () => { if (window.scrollY === 0) measure(); };
    window.addEventListener('scroll', recheckTop, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      document.getElementById('dukb-main')?.style.removeProperty('--dukb-game-bottom');
      document.body.removeEventListener('transitionend', moved);
      document.body.removeEventListener('animationend', moved);
      siblings.disconnect();
      observer?.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      position?.disconnect();
      window.removeEventListener('scroll', recheckTop);
      window.removeEventListener('resize', measure);
    };
  }, []);

  function jump() {
    const entry = opening();
    if (!entry) return;
    const inset = topInset() + GAP;
    const available = window.innerHeight - inset - bottomInset();
    // Keep the club name with Resume when an active save is several cards down.
    const panel = entry.target.closest('[data-game-entry-panel]');
    const top = [entry.area, panel]
      .map(el => el?.getBoundingClientRect().top)
      .find(y => y !== undefined && entry.bottom - y <= available) ?? entry.top;
    entry.target.focus({ preventScroll: true });
    window.scrollBy({ top: top - inset, behavior: 'instant' });
  }

  if (!show) return null;
  return (
    <div ref={ref} data-site-chrome="" data-no-prerender="" className="bg-background px-4 py-2 text-center"
      style={clearance ? { paddingTop: clearance + 8 } : undefined}>
      <button type="button" onClick={jump} aria-controls="dukb-main"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary bg-primary/10 px-5 text-sm font-bold text-primary hover:bg-primary/20">
        Jump to game <ArrowDown aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
