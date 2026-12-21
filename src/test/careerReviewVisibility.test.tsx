import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRevealScroll } from '@/hooks/useRevealScroll';

function Summary({ whole }: { whole: boolean }) {
  const ref = useRevealScroll('season', { skipFirst: false, revealWholeIfFits: whole });
  return <div ref={ref} />;
}

const original = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('innerHeight', 720);
  Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (original) Object.defineProperty(document, 'elementsFromPoint', original);
  else Reflect.deleteProperty(document, 'elementsFromPoint');
});

function bounds(top: number, height: number): DOMRect {
  const rect = { x: 0, y: top, width: 320, height, top, bottom: top + height, left: 0, right: 320 };
  return { ...rect, toJSON: () => rect };
}

function show(top: number, height: number, whole = true) {
  const { container } = render(<Summary whole={whole} />);
  const panel = container.firstElementChild as HTMLElement;
  panel.getBoundingClientRect = () => bounds(top, height);
  const scroll = panel.scrollIntoView = vi.fn();
  vi.advanceTimersByTime(70);
  return scroll;
}

describe('Showing a complete saved season when space allows', () => {
  it('brings awards just below the fold into view with the smallest scroll', () => {
    const scroll = show(245, 512);
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  });
  it('leaves a fully visible summary and an oversized readable panel alone', () => {
    expect(show(147, 562)).not.toHaveBeenCalled();
    expect(show(147, 970)).not.toHaveBeenCalled();
  });
  it('retains the leading edge behavior outside the season overview', () => {
    expect(show(245, 512, false)).not.toHaveBeenCalled();
    expect(show(-120, 512, false)).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
  });
  it('keeps the heading in view when reduced motion is enabled', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    expect(show(-90, 512)).toHaveBeenCalledExactlyOnceWith({ behavior: 'auto', block: 'start', inline: 'nearest' });
  });
  it('keeps the final award above a fixed action bar', () => {
    const bar = document.createElement('div');
    bar.style.position = 'fixed';
    bar.getBoundingClientRect = () => bounds(660, 60);
    Object.defineProperty(document, 'elementsFromPoint', { configurable: true, value: () => [bar] });
    expect(show(185, 512)).toHaveBeenCalledWith(expect.objectContaining({ block: 'start' }));
  });
  it('unmounting a pending review cancels the scroll', () => {
    const view = render(<Summary whole />);
    const panel = view.container.firstElementChild as HTMLElement;
    panel.getBoundingClientRect = () => bounds(250, 512);
    const scroll = panel.scrollIntoView = vi.fn();
    vi.advanceTimersByTime(17);
    view.unmount();
    vi.advanceTimersByTime(80);
    expect(scroll).not.toHaveBeenCalled();
  });
});
