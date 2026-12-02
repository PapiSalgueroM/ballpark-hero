import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import CbbGrid from '@/pages/CbbGrid';
import { buildCbbGridPuzzle, loadCbbBoard } from '@/lib/cbbGrid';
import { getTodayET } from '@/lib/dateUtils';

vi.mock('@/lib/cbbGrid', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/cbbGrid')>(),
  loadCbbBoard: vi.fn(),
}));
vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children, headerExtra }: { children: ReactNode; headerExtra: ReactNode }) => <main>{headerExtra}{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => {} }));

afterEach(() => { cleanup(); localStorage.clear(); vi.resetAllMocks(); });

it('ignores a late Unlimited response and leaves an existing Daily save intact across failure and retry', async () => {
  type Reply = Awaited<ReturnType<typeof loadCbbBoard>>;
  const pending: { seed: number; signal: AbortSignal; finish: (board: Reply) => void }[] = [];
  vi.mocked(loadCbbBoard).mockImplementation((seed, _full, signal) => new Promise(finish => pending.push({ seed, signal, finish })));
  const today = getTodayET(), saveKey = 'cbb-grid-daily-' + today;
  const raw = JSON.stringify({ date: today, cells: { 0: { playerName: 'Saved selection' } }, wrong: 2 });
  localStorage.setItem(saveKey, raw);
  const view = render(<MemoryRouter><CbbGrid /></MemoryRouter>);
  const resolveBoard = (index: number, prefix: string) => {
    const schools = ['One', 'Two', 'Three'].map(s => ({ kind: 'school' as const, id: prefix + s, label: prefix + s }));
    pending[index].finish({ puzzle: buildCbbGridPuzzle(pending[index].seed, schools)!, data: { players: [], byNormalizedName: new Map() }, full: false });
  };
  fireEvent.click(view.getByRole('button', { name: /Unlimited/ }));
  fireEvent.click(view.getByRole('button', { name: /Daily/ }));
  expect(pending.map(r => r.signal.aborted)).toEqual([true, true, false]);
  await act(async () => pending[2].finish(null));
  expect(view.queryAllByRole('button', { name: /^Answer for/ })).toHaveLength(0);
  expect(localStorage.getItem(saveKey)).toBe(raw);
  fireEvent.click(view.getByRole('button', { name: 'Try again' }));
  await act(async () => resolveBoard(3, 'Daily'));
  await act(async () => { resolveBoard(1, 'Late Unlimited'); resolveBoard(0, 'Stale Daily'); });
  expect(view.getAllByRole('button', { name: /^Answer for Daily/ })).toHaveLength(8);
  expect(view.getByRole('button', { name: /Daily.*Saved selection/ })).toBeDisabled();
  expect(localStorage.getItem(saveKey)).toBe(raw);
});
