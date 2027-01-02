import { cleanup, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { LivePitchPlayer } from '@/components/club-manager/LiveSimMotion';
import { figureLook } from '@/components/pitch-motion/look';
import { LivePitchPlayer as Player } from '@/components/pitch-motion/motion';

// Spy on the real renderer. The SVG and all pose calculations still run.
vi.mock(import('@/components/pitch-motion/motion'), async original => {
  const module = await original();
  return { ...module, LivePitchPlayer: vi.fn(module.LivePitchPlayer) };
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('moves every player while redrawing just the changing pose', () => {
  const looks = Array.from({ length: 22 }, (_, i) => figureLook('match-' + i));
  const frame = (tick: number) => <div>{looks.map((look, i) =>
    <div key={i} style={{ left: i + tick }}>
      <LivePitchPlayer color={i < 11 ? '#123456' : '#fedcba'} keeper={i % 11 === 0}
        look={look} pose={i === 9 ? { kick: tick / 30 } : undefined} />
    </div>)}</div>;
  const view = render(frame(0));
  expect(Player).toHaveBeenCalledTimes(22);
  for (let tick = 1; tick <= 30; tick++) view.rerender(frame(tick));
  expect(Player).toHaveBeenCalledTimes(22 + 30);
  const figures = view.container.querySelectorAll('svg');
  expect(figures).toHaveLength(22);
  figures.forEach((figure, i) => expect(figure.parentElement!.style.left).toBe((i + 30) + 'px'));
  expect(figures[9]).toHaveAttribute('data-cm-actor-pose', 'strike');
});

it('keeps changes to selection, shirt, player and keeper pose identical to the original figure', () => {
  const starter = { color: '#98cc79', keeper: false, look: figureLook('starter') };
  const replacement = { ...starter, color: '#fff', look: figureLook('sub') };
  const keeper = { ...replacement, keeper: true, keeperColor: '#fbb410' };
  const view = render(<LivePitchPlayer {...starter} />);
  for (const props of [{ ...starter, selected: true }, { ...starter, color: replacement.color },
    replacement, keeper, { ...keeper, pose: { dive: 48, catching: 1 } }, starter]) {
    view.rerender(<LivePitchPlayer {...props} />);
    const reference = document.createElement('div');
    reference.innerHTML = renderToStaticMarkup(<Player {...props} />);
    expect(view.container.firstChild!.isEqualNode(reference.firstChild)).toBe(true);
  }
});
