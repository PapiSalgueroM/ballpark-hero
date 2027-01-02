import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameJump } from '@/components/game/GameJump';
import { bottomInset } from '@/hooks/useRevealScroll';

// jsdom doesn't lay out a page. The phone walkthrough in scripts/qa/gameOpening.mjs
// checks the real rectangles, tap targets and the transition into a club.
const hitTest = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');
const resize = { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
let measure: (entries?: Pick<ResizeObserverEntry, 'target'>[]) => void;
let banner: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal('innerHeight', 730);
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: typeof measure) { measure = callback; }
    observe = resize.observe;
    unobserve = resize.unobserve;
    disconnect = resize.disconnect;
  });
  banner = document.createElement('div');
  banner.style.position = 'fixed';
  banner.style.height = '84px';
  banner.style.bottom = '0px';
  document.body.append(banner);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true,
    value: (_x: number, y: number) => Array.from(document.querySelectorAll<HTMLElement>('[style], [data-game-entry-dock]'))
      .filter(el => el.style.position === 'fixed')
      .filter(el => { const rect = el.getBoundingClientRect(); return rect.top <= y && rect.bottom >= y; }),
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const height = parseInt(this.style.height) || 0;
    const top = this.style.bottom ? innerHeight - height : parseInt(this.style.top) || 0;
    return { top, bottom: top + height, height, left: 0, right: 390,
      x: 0, y: top, width: 390, toJSON: () => ({ top, height }) };
  });
});

afterEach(() => {
  cleanup();
  banner.remove();
  if (hitTest) Object.defineProperty(document, 'elementsFromPoint', hitTest);
  else Reflect.deleteProperty(document, 'elementsFromPoint');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const jump = () => screen.queryByRole('button', { name: 'Jump to game' });

it('keeps the action above a resized banner without treating the confirmation bar as a second banner', () => {
  render(<div id="root"><GameJump />
    <main id="dukb-main">
      <button data-game-entry="" style={{ top: 620, height: 52 }}>Start career</button>
      <div data-game-entry-dock="" style={{ position: 'fixed', bottom: 0, height: 69 }} />
    </main>
  </div>);
  const style = screen.getByRole('main').style;
  expect(jump()).toBeTruthy();
  expect(resize.observe).toHaveBeenCalledWith(banner, { box: 'border-box' });
  expect(style.getPropertyValue('--dukb-game-bottom')).toBe('84px');
  act(() => { banner.style.height = '40px'; measure(); });
  expect(bottomInset()).toBe(69);
  expect(style.getPropertyValue('--dukb-game-bottom')).toBe('40px');
  expect(jump()).toBeNull();
  act(() => { banner.style.height = '0px'; measure(); });
  expect(style.getPropertyValue('--dukb-game-bottom')).toBe('');
  expect(jump()).toBeNull();
});

it('coalesces body height changes, reads the final position and cancels a queued frame on unmount', () => {
  const view = render(<div id="root"><GameJump />
    <main id="dukb-main"><button data-game-entry="" style={{ top: 150, height: 52 }}>Start career</button></main>
  </div>);
  const start = screen.getByRole('button', { name: 'Start career' });
  const queue = vi.fn((_callback: FrameRequestCallback) => 42);
  const cancel = vi.fn();
  vi.stubGlobal('requestAnimationFrame', queue);
  vi.stubGlobal('cancelAnimationFrame', cancel);
  act(() => {
    start.style.top = '100px';
    measure([{ target: document.body }]);
    start.style.top = '650px';
    measure([{ target: document.body }]);
  });
  expect(jump()).toBeNull();
  expect(queue).toHaveBeenCalledTimes(1);
  act(() => queue.mock.calls[0][0](1));
  expect(jump()).toBeTruthy();
  act(() => measure([{ target: document.body }]));
  view.unmount();
  expect(cancel).toHaveBeenCalledWith(42);
});

it('keeps the top clearance through a jump and rechecks it on returning to the top', () => {
  banner.style.bottom = '';
  banner.style.top = '0px';
  banner.style.height = '202px';
  const view = render(<div id="root"><GameJump />
    <main id="dukb-main"><button data-game-entry="" style={{ top: 175, height: 52 }}>Start career</button></main>
  </div>);
  const shortcut = jump()!.parentElement!;
  expect(shortcut.style.paddingTop).toBe('210px');
  Object.defineProperty(shortcut, 'offsetHeight', { value: 262 });
  const start = screen.getByRole('button', { name: 'Start career' });
  vi.stubGlobal('scrollY', 159);
  start.style.top = '278px';
  act(() => { measure(); });
  expect(jump()?.parentElement).toBe(shortcut);
  banner.style.height = '0px';
  start.style.top = '437px';
  vi.stubGlobal('scrollY', 0);
  act(() => { window.dispatchEvent(new Event('scroll')); });
  expect(jump()).toBeNull();
  view.unmount();
  expect(resize.disconnect).toHaveBeenCalledTimes(1);
});

it('tracks movement of an outside banner without observing game content, and stops after unmount', async () => {
  const watch = { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
  let moved!: () => void;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: () => void) { moved = callback; }
    observe = watch.observe;
    unobserve = watch.unobserve;
    disconnect = watch.disconnect;
  });
  const setVisibleHeight = (height: number) => {
    const top = innerHeight - height;
    vi.spyOn(banner, 'getBoundingClientRect').mockReturnValue({
      top, bottom: top + 84, height: 84, left: 0, right: 390, width: 390, x: 0, y: top, toJSON: () => ({}),
    });
  };
  setVisibleHeight(0);
  const view = render(<div id="root"><GameJump />
    <main id="dukb-main"><button data-game-entry="" style={{ top: 620, height: 52 }}>Start career</button></main>
  </div>);
  const start = screen.getByRole('button', { name: 'Start career' });
  expect(watch.observe).toHaveBeenCalledWith(banner);
  expect(watch.observe).not.toHaveBeenCalledWith(start);
  expect(jump()).toBeNull();
  setVisibleHeight(84);
  act(() => moved());
  expect(jump()).toBeTruthy();
  setVisibleHeight(8);
  act(() => { banner.dispatchEvent(new Event('transitionend', { bubbles: true })); });
  expect(jump()).toBeNull();
  setVisibleHeight(64);
  act(() => { start.dispatchEvent(new Event('animationend', { bubbles: true })); });
  expect(jump()).toBeNull();
  act(() => { banner.dispatchEvent(new Event('animationend', { bubbles: true })); });
  expect(jump()).toBeTruthy();
  await act(async () => { banner.remove(); });
  expect(watch.unobserve).toHaveBeenCalledWith(banner);
  expect(jump()).toBeNull();
  view.unmount();
  expect(watch.disconnect).toHaveBeenCalledTimes(1);
});
