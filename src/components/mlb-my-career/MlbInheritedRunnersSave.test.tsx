import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MlbInheritedRunners from './MlbInheritedRunners';
import { hasPendingSaves, settlePendingSaves } from '@/lib/safeStorage';

const owner = 'MLB bullpen fixture';
const key = 'dukb-mlb-inherited-runners-v1';
const careerKey = 'mlb-my-career-save-v1';
const career = '{"fixture":"accepted career"}';
const opened = JSON.stringify({ owner, card: [[]], open: true });
const prepared = JSON.stringify({ owner, card: [['sinker']], open: true });
const stored = () => localStorage.getItem(key);
const mount = () => render(<MlbInheritedRunners owner={owner} />);
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

function setup() {
  localStorage.setItem(key, opened);
  localStorage.setItem(careerKey, career);
  const set = Storage.prototype.setItem;
  const attempts: string[] = [];
  let refuse = true;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
    if (name === key) {
      attempts.push(raw);
      if (refuse) return;
    }
    set.call(this, name, raw);
  });
  return { set, attempts, allow: () => { refuse = false; } };
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('MLB Inherited Runners pending scorecard', () => {
  it('holds an ignored scorecard for the update check and retries the accepted payload unchanged', () => {
    const { attempts, allow } = setup();
    const view = mount();
    click('Sinker down');
    expect(screen.getByText('Lead held')).toBeVisible();
    expect(stored()).toBe(opened);
    expect(hasPendingSaves()).toBe(true);
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(attempts).toEqual([prepared, prepared]);

    allow();
    click('Retry scorecard save');
    expect(attempts).toEqual([prepared, prepared, prepared]);
    expect(stored()).toBe(prepared);
    expect(localStorage.getItem(careerKey)).toBe(career);
    expect(hasPendingSaves()).toBe(false);
    view.unmount();

    mount();
    expect(screen.getByText('Lead held')).toBeVisible();
    expect(stored()).toBe(prepared);
  });

  it('keeps an accepted peer scorecard when a tab with an ignored pitch closes its dialog', () => {
    const { set, attempts, allow } = setup();
    mount();
    click('Sinker down');
    expect(stored()).toBe(opened);
    const peer = JSON.stringify({ owner, card: [['fastball']], open: true });
    expect(peer).not.toBe(prepared);
    allow();
    set.call(localStorage, key, peer);

    click('Back to career');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(attempts).toEqual([prepared]);
    expect(stored()).toBe(peer);
    expect(localStorage.getItem(careerKey)).toBe(career);
    expect(hasPendingSaves()).toBe(false);
  });
});
