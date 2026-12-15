import './dailyReload/mocks';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import RankEm from '@/pages/RankEm';
import { getDailyRankRound } from '@/lib/orderTheList';
import { CIRCUIT_SAVE_KEY, createCircuit, parseCircuit, startCircuit, editCircuit, lockCircuit, advanceCircuit, circuitRound, saveCircuit, type CircuitState } from '@/lib/rankEmCircuit';
import { consumeRestoredFinish } from '@/lib/restoredFinish';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { recordCompletion, resetMocks } from './dailyReload/mocks';

vi.mock('@/components/game/GameShell', () => ({ GameShell: ({ children, headerExtra }: { children: ReactNode; headerExtra: ReactNode }) => <main>{headerExtra}{children}</main> }));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/ReportQuestion', () => ({ default: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));

const fresh = () => createCircuit(getDailyRankRound().id, 123)!;
const names = (state: CircuitState) => circuitRound(state).items.map(item => item.name);
const orderFor = (state: CircuitState, correct: 0 | 3 | 5) => {
  const all = names(state);
  return correct === 5 ? all : correct === 3 ? [...all.slice(0, 3), all[4], all[3]] : [...all.slice(1), all[0]];
};
const answer = (state: CircuitState, count: 0 | 3 | 5) => lockCircuit(editCircuit(state, orderFor(state, count)));
const flush = async () => { await act(async () => {}); };
const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
const saved = () => {
  const value = parseCircuit(localStorage.getItem(CIRCUIT_SAVE_KEY));
  expect(value).not.toBeNull();
  return value!;
};
async function mount() {
  const view = render(<HelmetProvider><MemoryRouter initialEntries={['/rank-em']}><RankEm /></MemoryRouter></HelmetProvider>);
  await flush(); return view;
}
type Page = Awaited<ReturnType<typeof mount>>;
const click = (view: Page, name: string | RegExp) => fireEvent.click(view.getByRole('button', { name }));
async function enter(view: Page, start = true) {
  click(view, 'Legends circuit'); await flush();
  if (start && view.queryByRole('button', { name: 'Start circuit' })) click(view, 'Start circuit');
  await flush();
}
function fill(view: Page, order: string[]) {
  for (const name of order) {
    const button = [...view.container.querySelectorAll<HTMLButtonElement>('[data-rank-player]')].find(element => element.dataset.rankPlayer === name);
    expect(button).toBeDefined(); fireEvent.click(button!);
  }
}
function next(view: Page) { click(view, saved().index === 2 ? 'View circuit results' : 'Next sport'); }
async function playToLastReveal(view: Page) {
  await enter(view);
  for (const [index, count] of ([5, 3, 0] as const).entries()) {
    expect(circuitRound(saved()).sport).toBe(['NBA', 'NHL', 'MLB'][index]);
    fill(view, orderFor(saved(), count));
    click(view, 'Lock order');
    if (index < 2) next(view);
  }
  expect(saved()).toMatchObject({ index: 2, phase: 'reveal' });
}
function holdCircuitLock() {
  const queued: { grant: () => void; refuse: () => void }[] = [];
  const request = vi.fn((_name: string, _options: LockOptions, write: () => boolean) => new Promise<boolean>((resolve, reject) => {
    queued.push({ grant: () => resolve(write()), refuse: () => reject(new Error('Lock unavailable')) });
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  return { request, queued };
}

beforeEach(() => {
  localStorage.clear(); resetMocks(); consumeRestoredFinish('rank-em');
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-10-03T16:00:00Z'));
  vi.spyOn(Math, 'random').mockReturnValue(0.25);
});
afterEach(() => {
  cleanup();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
  vi.restoreAllMocks(); vi.useRealTimers();
});

describe('Rank Em circuit save recovery', () => {
  it('retries the refused final circuit save without replaying the completed run', async () => {
    let view = await mount();
    await playToLastReveal(view);
    const before = localStorage.getItem(CIRCUIT_SAVE_KEY);
    const completed = JSON.stringify(advanceCircuit(saved()));
    const put = Storage.prototype.setItem;
    let refuse = true;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === CIRCUIT_SAVE_KEY && JSON.parse(value).phase === 'done') {
        attempts.push(value);
        if (refuse) throw new DOMException('Storage is full', 'QuotaExceededError');
      }
      put.call(this, key, value);
    });

    next(view);
    expect(view.getByText('Circuit complete')).toBeVisible();
    expect(view.getByText('8 / 15')).toBeVisible();
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(before);
    expect(attempts).toEqual([completed]);
    expect(view.getByRole('button', { name: 'Retry save' })).toBeVisible();
    expect(hasPendingSaves()).toBe(true);
    click(view, 'Retry save');
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(before);
    expect(attempts).toEqual([completed, completed]);
    expect(hasPendingSaves()).toBe(true);

    refuse = false;
    click(view, 'Retry save');
    expect(attempts).toEqual([completed, completed, completed]);
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(completed);
    expect(view.queryByRole('button', { name: 'Retry save' })).toBeNull();
    expect(hasPendingSaves()).toBe(false);
    view.unmount(); view = await mount(); await enter(view, false);
    expect(view.getByText('8 / 15')).toBeVisible();
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(completed);
    expect(recordCompletion).not.toHaveBeenCalled();
  });

  it('holds a queued final save and preserves newer circuit bytes when retry gets the lock', async () => {
    const view = await mount(); await playToLastReveal(view);
    const before = localStorage.getItem(CIRCUIT_SAVE_KEY);
    const { request, queued } = holdCircuitLock();
    next(view);
    expect(request).toHaveBeenCalledWith(localCareerSaveLockName(CIRCUIT_SAVE_KEY), { mode: 'exclusive' }, expect.any(Function));
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(before);
    expect(hasPendingSaves()).toBe(true);
    expect(settlePendingSaves()).toBe(false);
    expect(queued).toHaveLength(1);

    await act(async () => queued.shift()!.refuse());
    expect(view.getByRole('button', { name: 'Retry save' })).toBeVisible();
    act(() => {
      expect(settlePendingSaves()).toBe(false);
      click(view, 'Retry save'); click(view, 'Retry save');
    });
    expect(queued).toHaveLength(1);
    expect(request).toHaveBeenCalledTimes(2);
    let external = startCircuit(createCircuit(getDailyRankRound().id, 987)!);
    for (let index = 0; index < 3; index++) external = advanceCircuit(answer(external, 5));
    const externalBytes = JSON.stringify(external, null, 1);
    localStorage.setItem(CIRCUIT_SAVE_KEY, externalBytes);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    await act(async () => queued.shift()!.grant());

    expect(writes).not.toHaveBeenCalled();
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(externalBytes);
    expect(view.getByText('15 / 15')).toBeVisible();
    expect(view.getByText('Another tab updated this circuit. The latest order is open.')).toBeVisible();
    expect(view.queryByRole('button', { name: 'Retry save' })).toBeNull();
    expect(hasPendingSaves()).toBe(false);
    expect(settlePendingSaves()).toBe(true);
  });

  it('releases its refresh hold on unmount and ignores a late circuit lock', async () => {
    let reveal = startCircuit(fresh());
    for (let index = 0; index < 3; index++) {
      reveal = answer(reveal, 5);
      if (index < 2) reveal = advanceCircuit(reveal);
    }
    expect(saveCircuit(reveal)).toBe(true);
    const view = await mount(); await enter(view, false);
    const before = localStorage.getItem(CIRCUIT_SAVE_KEY);
    const { queued } = holdCircuitLock();
    next(view);
    expect(queued).toHaveLength(1);
    expect(hasPendingSaves()).toBe(true);
    view.unmount();
    expect(hasPendingSaves()).toBe(false);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    await act(async () => queued.shift()!.grant());
    expect(writes).not.toHaveBeenCalled();
    expect(localStorage.getItem(CIRCUIT_SAVE_KEY)).toBe(before);
    expect(settlePendingSaves()).toBe(true);
  });
});
