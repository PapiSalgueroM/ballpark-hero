import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAP, useRevealScroll } from '@/hooks/useRevealScroll';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function reveal(top: number, height: number, whole = true) {
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  vi.stubGlobal('innerHeight', 720);
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const rect = (top: number, height: number) =>
    ({ top, height, bottom: top + height } as DOMRect);
  const header = document.createElement('header');
  header.style.position = 'sticky';
  header.getBoundingClientRect = () => rect(0, 48);
  const footer = document.createElement('footer');
  footer.style.position = 'fixed';
  footer.getBoundingClientRect = () => rect(684, 36);
  const old = Object.getOwnPropertyDescriptor(document, 'elementsFromPoint');
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true, value: () => [header, footer],
  });
  try {
    const node = document.createElement('div');
    node.getBoundingClientRect = () => rect(top, height);
    node.scrollIntoView = vi.fn();
    const { result, rerender, unmount } = renderHook((step: string) =>
      useRevealScroll(step, whole ? { revealWholeIfFits: true } : undefined),
    { initialProps: 'picker' });
    Object.assign(result.current, { current: node });
    rerender('details');
    while (frames.length) frames.shift()!(0);
    unmount();
    return node;
  } finally {
    if (old) Object.defineProperty(document, 'elementsFromPoint', old);
    else Reflect.deleteProperty(document, 'elementsFromPoint');
  }
}

describe('Fitting a complete panel between pinned bars', () => {
  it('reveals the last action when the title is readable but the action is below the fold', () => {
    const node = reveal(230, 523);
    expect(node.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'auto', inline: 'nearest' });
    expect(node.style.scrollMarginTop).toBe(`${48 + GAP}px`);
  });
  it('counts a saved value behind a pinned footer as clipped', () => {
    expect(reveal(180, 520).scrollIntoView).toHaveBeenCalledTimes(1);
  });
  it('leaves a fully readable panel alone', () => {
    expect(reveal(70, 550).scrollIntoView).not.toHaveBeenCalled();
  });
  it('keeps the readable top of a tall screen in place', () => {
    expect(reveal(230, 1361).scrollIntoView).not.toHaveBeenCalled();
  });
  it('keeps the usual behavior for callers that did not opt in', () => {
    expect(reveal(230, 523, false).scrollIntoView).not.toHaveBeenCalled();
  });
});
