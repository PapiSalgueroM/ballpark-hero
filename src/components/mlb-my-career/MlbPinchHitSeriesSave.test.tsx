import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MlbPinchHitSeries from './MlbPinchHitSeries';
import { hasPendingSaves, safeSessionStorage, settlePendingSaves } from '@/lib/safeStorage';
import type { UsCareerCore } from '@/lib/usCareerSport';

const career = { name: 'Fixture hitter', pos: 'DH', draftPick: 14, summerSalt: 'fixture-salt' } as UsCareerCore;
const owner = JSON.stringify([career.name, career.pos, career.draftPick, career.summerSalt]);
const key = 'mlb-pinch-hit-series-v1';
const careerKey = 'mlb-my-career-save-v1';
const preserved = '{"fixture":"saved MLB career"}';
const opened = JSON.stringify({
  atBats: [['contact'], ['take'], ['contact']], best: null, open: true, owner,
});
const finished = JSON.stringify({
  atBats: [['contact'], ['take'], ['contact', 'offspeed']], best: 5, open: true, owner,
});
const mount = () => render(<MlbPinchHitSeries career={career} />);
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const stored = () => sessionStorage.getItem(key);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  safeSessionStorage.removeItem(key);
  sessionStorage.clear();
  localStorage.clear();
});

describe('Pinch-Hit Series tab save', () => {
  it.each(['silent', 'quota'] as const)('keeps the terminal card during %s refusal and retries its exact tab bytes', fault => {
    localStorage.setItem(careerKey, preserved);
    localStorage.setItem(key, 'a separate local record');
    sessionStorage.setItem(key, opened);
    const set = Storage.prototype.setItem;
    const attempts: string[] = [];
    let refuse = true;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, name, raw) {
      if (this === sessionStorage && name === key) {
        attempts.push(raw);
        if (refuse) {
          if (fault === 'quota') throw new DOMException('Tab storage fixture', 'QuotaExceededError');
          return;
        }
      }
      set.call(this, name, raw);
    });
    const view = mount();
    click('Sit on offspeed');
    expect(screen.getByRole('heading', { name: 'Series won · 5 RBI' })).toBeVisible();
    expect(screen.getByText('Target 3 RBI · Best in this tab 5 RBI')).toBeVisible();
    expect(stored()).toBe(opened);
    expect(attempts).toEqual([finished]);
    expect(hasPendingSaves()).toBe(true);
    act(() => { expect(settlePendingSaves()).toBe(false); });
    expect(attempts).toEqual([finished, finished]);

    refuse = false;
    click('Retry scorecard save');
    expect(attempts).toEqual([finished, finished, finished]);
    expect(stored()).toBe(finished);
    expect(hasPendingSaves()).toBe(false);
    expect(localStorage.getItem(careerKey)).toBe(preserved);
    expect(localStorage.getItem(key)).toBe('a separate local record');
    view.unmount();

    mount();
    expect(screen.getByRole('heading', { name: 'Series won · 5 RBI' })).toBeVisible();
    expect(stored()).toBe(finished);
  });
});
