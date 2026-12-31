import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAP, revealChoice, useRevealScroll } from '@/hooks/useRevealScroll';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function reveal(top: number, height: number, whole = true, panelTop?: number, immediate = false) {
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
    if (panelTop !== undefined) {
      const panel = document.createElement('section');
      panel.getBoundingClientRect = () => rect(panelTop, 1800);
      panel.append(node);
      node.style.scrollMarginTop = '5px';
    }
    node.scrollIntoView = vi.fn(() => node.style.scrollMarginTop);
    if (immediate) {
      expect(revealChoice(node, 'section', 'instant')).toBe(true);
      expect(frames).toHaveLength(0);
      return node;
    }
    const { result, rerender, unmount } = renderHook((step: string) =>
      useRevealScroll(step, panelTop !== undefined ? { context: 'section' } : whole ? { revealWholeIfFits: true } : undefined),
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

describe('First choice in the Club Manager picker', () => {
  it('places the team picker before interaction without scheduling a later move', () => {
    const team = reveal(900, 100, false, 190, true);
    expect(team.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'instant', inline: 'nearest' });
  });

  it('moves a clipped button and keeps the heading when they fit together', () => {
    const node = reveal(610, 92, false, 190);
    expect(node.scrollIntoView).toHaveReturnedWith(`${48 + GAP + 420}px`);
    expect(node.style.scrollMarginTop).toBe('5px');
  });

  it('keeps the entire choice above a bottom banner even with a very tall introduction', () => {
    const node = reveal(890, 92, false, 48);
    expect(node.scrollIntoView).toHaveReturnedWith(`${684 - GAP - 92}px`);
  });

  it('brings a choice above the viewport back below the header', () => {
    const node = reveal(-35, 92, false, -120);
    expect(node.scrollIntoView).toHaveReturnedWith(`${48 + GAP + 85}px`);
  });

  it('leaves a visible choice alone even when part of the heading is off screen', () => {
    expect(reveal(49, 92, false, -80).scrollIntoView).not.toHaveBeenCalled();
    expect(reveal(592, 92, false, 48).scrollIntoView).not.toHaveBeenCalled();
  });

  it('keeps the top of an oversized option readable', () => {
    expect(reveal(460, 900, false, 48).scrollIntoView).toHaveReturnedWith(`${48 + GAP}px`);
  });
});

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
