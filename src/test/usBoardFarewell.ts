import { act } from '@testing-library/react';
import { expect, vi } from 'vitest';

// Both recordings include the first hub paint, before the farewell chunk
// resolves. Keep that ordering even when Vite already has the module cached.
// The fixture boards have no Hall, so there is no earlier retirement talk.
const firstPaint = vi.hoisted(() => {
  function signal() {
    let send!: () => void;
    const received = new Promise<void>(resolve => { send = resolve; });
    return { received, send };
  }
  return { loaded: signal(), recorded: signal(), done: false };
});

export const farewellLoaded = firstPaint.loaded.received;

vi.mock('@/components/career/FarewellCard', async importOriginal => {
  const actual = await importOriginal<typeof import('@/components/career/FarewellCard')>();
  firstPaint.loaded.send();
  await firstPaint.recorded.received;
  return actual;
});

// Only called after record() has captured the actual text, markup and save.
// A fault can change the action or year, so follow the save, never a step index.
export async function revealFarewell(key: string) {
  if (firstPaint.done) return;
  const raw = localStorage.getItem(key);
  if (!raw) return;
  const { c, phase } = JSON.parse(raw);
  if (phase !== 'season' || typeof c?.year !== 'number' || c.retirement?.farewellYear !== c.year) return;

  const banner = `🎤 Farewell season, ${c.year}`;
  const draws = vi.mocked(Math.random).mock.calls.length;
  expect(document.body.textContent).not.toContain(banner);
  firstPaint.done = true;
  await act(async () => {
    firstPaint.recorded.send();
    await vi.dynamicImportSettled();
  });
  expect(document.body.textContent).toContain(banner);
  expect(localStorage.getItem(key)).toBe(raw);
  expect(vi.mocked(Math.random).mock.calls.length).toBe(draws);
}
