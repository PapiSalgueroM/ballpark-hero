import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfidenceChallenge } from './ConfidenceChallenge';
import { confidenceSaveKey, pickConfidence, type ConfidenceRun } from '@/lib/higherLowerConfidence';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

const key = confidenceSaveKey('cfb');
const beforeLast: ConfidenceRun = {
  cards: Array.from({ length: 16 }, (_, value) => ({ name: 'Fixture ' + value, value, through: '2025', clue: 'Fixture club' })),
  answers: Array.from({ length: 7 }, () => ({ side: 1, boosted: false })),
  armed: true,
  reveal: false,
};
const openBytes = JSON.stringify(beforeLast);
const answered = pickConfidence(beforeLast, 1);
const finalBytes = JSON.stringify({ ...answered, reveal: false });
const stored = () => localStorage.getItem(key);
const mount = () => render(<ConfidenceChallenge sport="cfb" metric="Fixture totals" cards={() => { throw new Error('The saved deal is already open'); }} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const finish = () => {
  click('Resume confidence challenge');
  click(/^Fixture 15 /);
  click('See final score');
};

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('Confidence Challenge terminal saves', () => {
  it('holds the eighth pick and final view until an exact retry succeeds', () => {
    localStorage.setItem(key, openBytes);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let ignore = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
      if (name === key) {
        attempts.push(raw);
        if (ignore) return;
      }
      set.call(this, name, raw);
    });
    const view = mount();
    finish();
    expect(screen.getByRole('heading', { name: 'Final score: 90' })).toBeVisible();
    expect(stored()).toBe(openBytes);
    expect(attempts).toEqual([JSON.stringify(answered), finalBytes]);
    expect(hasPendingSaves()).toBe(true);
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(attempts.at(-1)).toBe(finalBytes);

    ignore = false;
    click('Retry save');
    expect(stored()).toBe(finalBytes);
    expect(attempts.slice(1)).toEqual([finalBytes, finalBytes, finalBytes]);
    expect(hasPendingSaves()).toBe(false);
    view.unmount();

    mount();
    click('Confidence challenge');
    expect(screen.getByRole('heading', { name: 'Final score: 90' })).toBeVisible();
    expect(stored()).toBe(finalBytes);
  });

  it('reopens a differently scored final that another tab accepted without writing over it', () => {
    localStorage.setItem(key, openBytes);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
      if (name === key) attempts.push(raw);
      else set.call(this, name, raw);
    });
    mount();
    finish();
    expect(hasPendingSaves()).toBe(true);
    const accepted = JSON.stringify({ ...pickConfidence(beforeLast, 0), reveal: false });
    expect(accepted).not.toBe(finalBytes);
    set.call(localStorage, key, accepted);
    click('Retry save');
    expect(attempts).toEqual([JSON.stringify(answered), finalBytes]);
    expect(stored()).toBe(accepted);
    expect(screen.getByRole('heading', { name: 'Final score: 60' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Another tab played on.');
    expect(hasPendingSaves()).toBe(false);
  });
});
