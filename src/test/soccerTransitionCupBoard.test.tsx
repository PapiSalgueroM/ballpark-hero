import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import BreakThePressBoard from '@/components/soccer-career/BreakThePressBoard';
import { localCareerSaveLockName } from '@/lib/careerSaveLock';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';
import { CUP_KEY } from '@/lib/soccerTransitionCup';

const originalLocks = Object.getOwnPropertyDescriptor(navigator, 'locks');
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  if (originalLocks) Object.defineProperty(navigator, 'locks', originalLocks);
  else Reflect.deleteProperty(navigator, 'locks');
});
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const click = (name: string | RegExp) => fireEvent.click(button(name));
const pass = (number: number) => fireEvent.keyDown(screen.getByRole('group', { name: 'Passing pitch' }), { key: String(number) });

it('resumes inside a defensive passage, preserves practice, and gives both outcomes from the same draw', () => {
  const key = 'dukb-press-practice-v1:outlet';
  localStorage.setItem(key, '[1,3,4]');
  render(<BreakThePressBoard onBack={() => {}} />);
  click(/^Transition Cup/);
  expect(screen.getByText(/^Example: if the ball is at C2/)).toBeVisible();
  click('Start cup');
  [2, 4, 5].forEach(pass);
  click('Hold at E3');
  expect(screen.getByText(/Pass 2 of 4. Ball at C2/)).toBeVisible();
  expect(button('Spend recovery at C3')).toBeDisabled();
  const snapshot = localStorage.getItem(CUP_KEY);
  cleanup();
  render(<BreakThePressBoard onBack={() => {}} />);
  click(/^Transition Cup/);
  click('Resume quarterfinal');
  expect(screen.getByText(/Pass 2 of 4. Ball at C2/)).toBeVisible();
  click('Use recovery run');
  click('Spend recovery at C3');
  expect(screen.getByText(/1-0, counter intercepted/)).toBeVisible();
  expect(screen.getByText('Recovery run used')).toBeVisible();
  click('Back to practice');
  expect(button(/^Transition Cup/)).toHaveFocus();
  expect(screen.getByText('Personal best · 3 passes')).toBeVisible();

  localStorage.setItem(CUP_KEY, snapshot!);
  click(/^Transition Cup/);
  click('Resume quarterfinal');
  for (let i = 0; i < 3; i++) click('Hold at E3');
  expect(screen.getByText(/Level at 1-1/)).toBeVisible();
  for (let i = 0; i < 3; i++) click('Hold at A3');
  expect(screen.getByRole('heading', { name: 'Cup run ended' })).toHaveFocus();
  expect(screen.getByText(/1-1, tiebreak conceded/)).toBeVisible();
  click('Replay the same draw');
  expect(screen.getByText(/Your attack · Find the outlet/)).toBeVisible();
  expect(localStorage.getItem(CUP_KEY)).toBe('[]');
  expect(localStorage.getItem(key)).toBe('[1,3,4]');
});

it('reopens the latest cup when another tab has already moved', () => {
  render(<BreakThePressBoard onBack={() => {}} />);
  click(/^Transition Cup/);
  click('Start cup');
  localStorage.setItem(CUP_KEY, '[1,3,4,13]');
  click(/^Pass to 2/);
  expect(localStorage.getItem(CUP_KEY)).toBe('[1,3,4,13]');
  click('Resume quarterfinal');
  expect(screen.getByText(/You defend from D3/)).toBeVisible();
});

it('keeps refused cup turns through further play, retry and reopening the practice', () => {
  const write = Storage.prototype.setItem;
  let refusing = false;
  const attempts: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, raw) {
    if (key === CUP_KEY) {
      attempts.push(raw);
      if (refusing) return;
    }
    write.call(this, key, raw);
  });
  render(<BreakThePressBoard onBack={() => {}} />);
  click(/^Transition Cup/);
  click('Start cup');
  refusing = true;
  [2, 4, 5].forEach(pass);
  click('Hold at E3');
  expect(screen.getByText(/Pass 2 of 4/)).toBeVisible();
  expect(localStorage.getItem(CUP_KEY)).toBe('[]');
  expect(hasPendingSaves()).toBe(true);
  act(() => expect(settlePendingSaves()).toBe(false));
  click('Back to practice');
  expect(screen.getByText(/Pass 2 of 4/)).toBeVisible();
  const refused = '[1,3,4,14]';
  expect(attempts.at(-1)).toBe(refused);
  refusing = false;
  click('Retry cup save');
  expect(attempts.at(-1)).toBe(refused);
  expect(localStorage.getItem(CUP_KEY)).toBe(refused);
  expect(hasPendingSaves()).toBe(false);
  click('Back to practice');
  click(/^Transition Cup/);
  click('Resume quarterfinal');
  expect(screen.getByText(/Pass 2 of 4/)).toBeVisible();
});

it('holds a cup turn waiting for a lock and preserves a peer result accepted under it', async () => {
  const peer = '[1,3,4,13]';
  localStorage.setItem(CUP_KEY, '[]');
  let grant: (() => void) | undefined;
  const request = vi.fn((_name: string, _options: unknown, mutate: () => unknown) => new Promise(resolve => {
    grant = () => resolve(mutate());
  }));
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
  render(<BreakThePressBoard onBack={() => {}} />);
  click(/^Transition Cup/);
  click('Resume quarterfinal');
  pass(2);
  expect(request).toHaveBeenCalledWith(localCareerSaveLockName(CUP_KEY), { mode: 'exclusive' }, expect.any(Function));
  expect(hasPendingSaves()).toBe(true);
  click('Back to practice');
  expect(button('Back to practice')).toBeVisible();
  localStorage.setItem(CUP_KEY, peer);
  await act(async () => grant!());
  expect(localStorage.getItem(CUP_KEY)).toBe(peer);
  expect(hasPendingSaves()).toBe(false);
  click('Resume quarterfinal');
  expect(screen.getByText(/You defend from D3/)).toBeVisible();
});
