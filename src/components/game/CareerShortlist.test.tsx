import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CareerShortlist } from './CareerShortlist';
import { advanceShortlist, shortlistSaveKey, type ScoutFacts, type ScoutRun } from '@/lib/careerShortlist';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

const key = shortlistSaveKey('mlb');
const labels: ScoutFacts = ['League', 'Position', 'Debut', 'Last club'];

function lastCase(): ScoutRun {
  const cases = Array.from({ length: 3 }, (_, round) => ({
    names: Array.from({ length: 6 }, (_, pick) => ({
      name: ['Fixture', round, pick].join(' '),
      facts: ['League ' + round, 'Position ' + pick, '2001', 'Club ' + pick] as ScoutFacts,
    })),
    answer: 0,
    opener: 0,
    bought: [],
    pick: 0,
  }));
  return { stage: 2, cases };
}

const mount = () => render(<CareerShortlist sport="mlb" labels={labels} players={() => []} />);
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const stored = () => localStorage.getItem(key);
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('Scout’s Shortlist terminal save', () => {
  it('holds a refused report and retries the exact choices after a silent write', () => {
    const original = lastCase();
    const opening = JSON.stringify(original);
    const expected = JSON.stringify(advanceShortlist(original));
    localStorage.setItem(key, opening);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name === key) {
        attempts.push(value);
        if (refuse) return;
      }
      set.call(this, name, value);
    });

    const view = mount();
    press('Resume Scout’s Shortlist');
    press('See the scouting report');
    expect(screen.getByText('Personal best · 3 of 3 with 6 credits left')).toBeVisible();
    expect(stored()).toBe(opening);
    expect(hasPendingSaves()).toBe(true);
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(attempts).toEqual([expected, expected]);

    refuse = false;
    press('Retry save');
    expect(attempts).toEqual([expected, expected, expected]);
    expect(stored()).toBe(expected);
    expect(hasPendingSaves()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Retry save' })).toBeNull();
    view.unmount();

    mount();
    press('Scout’s Shortlist');
    expect(screen.getByText('Personal best · 3 of 3 with 6 credits left')).toBeVisible();
    expect(stored()).toBe(expected);
  });

  it('reopens a peer’s accepted report without writing over it on Retry', () => {
    const original = lastCase();
    localStorage.setItem(key, JSON.stringify(original));
    const set = Storage.prototype.setItem;
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, value) {
      if (name !== key) set.call(this, name, value);
    });
    mount();
    press('Resume Scout’s Shortlist');
    press('See the scouting report');
    expect(hasPendingSaves()).toBe(true);

    const peer = lastCase();
    peer.cases[2].pick = 1;
    const peerBytes = JSON.stringify(advanceShortlist(peer));
    expect(peerBytes).not.toBe(JSON.stringify(advanceShortlist(original)));
    set.call(localStorage, key, peerBytes);
    press('Retry save');
    expect(writes.mock.calls.filter(([name]) => name === key)).toHaveLength(1);
    expect(stored()).toBe(peerBytes);
    expect(screen.getByText('Personal best · 2 of 3 with 6 credits left')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('latest case is open');
    expect(hasPendingSaves()).toBe(false);
  });
});
