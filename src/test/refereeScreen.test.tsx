import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import RefereeCareer from '@/pages/RefereeCareer';
import { newOfficial, OFFICIAL_SAVE, readOfficial, assess } from '@/lib/refereeCareer';
import { buildReportContext } from '@/lib/reportContext';
import { soccerProgressSummary } from '@/lib/soccerProgressSummary';
import { saveFence, fenceKeyOf } from '@/lib/saveFence';
import { recordActivity, recordStreakDay } from '@/lib/completions';

vi.mock('@/lib/completions', () => ({ recordActivity: vi.fn(), recordStreakDay: vi.fn() }));
vi.mock('@/components/game/GameNavbar', () => ({ GameNavbar: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
const open = () => render(<MemoryRouter><RefereeCareer /></MemoryRouter>);
const press = (text: RegExp) => fireEvent.click(screen.getByRole('button', { name: text }));
const read = () => localStorage.getItem(OFFICIAL_SAVE);
afterEach(() => {
  cleanup();
  window.history.replaceState({}, '', '/');
  saveFence.release(OFFICIAL_SAVE);
  vi.restoreAllMocks();
  vi.clearAllMocks();
  localStorage.clear();
});

it('persists every ruling, counts only kickoffs and keeps the player slots unchanged', () => {
  localStorage.setItem('soccerCareerSave', 'player');
  localStorage.setItem('soccerCareerSave-slot-2', 'other');
  localStorage.setItem(OFFICIAL_SAVE, JSON.stringify(newOfficial(42)));
  const ui = open();
  press(/Study film/);
  press(/Start match/);
  press(/Ask assistant/);
  press(/Check film/);
  const incident = assess(readOfficial(read()!)!, 0).current!;
  const choices = within(ui.container.querySelector<HTMLElement>('[data-ref-choices]')!);
  fireEvent.click(choices.getByText(incident.options[incident.correct].label));
  expect(screen.getByRole('status')).toHaveTextContent('Correct call');
  const raw = read();
  ui.unmount();
  open();
  expect(screen.getByRole('status')).toHaveTextContent('Correct call');
  expect(read()).toBe(raw);
  expect(recordActivity).toHaveBeenCalledTimes(1);
  expect(recordStreakDay).toHaveBeenCalledTimes(1);
  press(/Next incident/);
  const protectedRow = read();
  press(/Start a new referee career/);
  press(/Keep career/);
  expect(read()).toBe(protectedRow);
  expect(localStorage.getItem('soccerCareerSave')).toBe('player');
  expect(localStorage.getItem('soccerCareerSave-slot-2')).toBe('other');
});

it('holds a newer tab and preserves malformed and future saves', () => {
  for (const raw of ['{', JSON.stringify({ ...newOfficial(11), version: 3 })]) {
    localStorage.setItem(OFFICIAL_SAVE, raw);
    const page = open();
    expect(screen.getByRole('alert')).toHaveTextContent('left untouched');
    expect(screen.queryByText('Start match')).toBeNull();
    expect(read()).toBe(raw);
    page.unmount();
  }
  localStorage.clear();
  open();
  const newer = JSON.stringify(newOfficial(40));
  localStorage.setItem(OFFICIAL_SAVE, newer);
  press(/Start match/);
  expect(screen.getByRole('alert')).toHaveTextContent('another tab');
  expect(read()).toBe(newer);
  expect(recordActivity).not.toHaveBeenCalled();
});

it('rejects a generation change and a storage event before another call', () => {
  const page = open();
  press(/Start match/);
  const original = read();
  localStorage.setItem(fenceKeyOf(OFFICIAL_SAVE), '40');
  press(/Ask assistant/);
  expect(screen.getByRole('alert')).toHaveTextContent('another tab');
  expect(read()).toBe(original);
  page.unmount();
  open();
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: OFFICIAL_SAVE, newValue: 'updated' })); });
  expect(screen.getByRole('alert')).toHaveTextContent('another tab');
  expect(read()).toBe(original);
});

it('does not award play for a failed write and retries without losing progress', () => {
  open();
  const original = Storage.prototype.setItem;
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function(this: Storage, key: string, value: string) {
    if (key === OFFICIAL_SAVE) throw new DOMException('Storage full', 'QuotaExceededError');
    original.call(this, key, value);
  });
  press(/Start match/);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save');
  expect(read()).toBeNull();
  expect(recordActivity).not.toHaveBeenCalled();
  spy.mockRestore();
  press(/Start match/);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(readOfficial(read()!)?.games).toHaveLength(1);
  expect(recordActivity).toHaveBeenCalledTimes(1);
});

it('offers only the current screen and counts to either consented report, excluding player decisions and seeds', () => {
  window.history.replaceState({}, '', '/soccer-career?view=referee');
  const ui = open();
  press(/Start match/);
  for (const via of ['game-report-button', 'footer-report-button'] as const) {
    const row = buildReportContext({}, via, true, 'soccer-career');
    expect(row.soccerProgress).toEqual({ phase: 'referee', screen: 'live', season: 1, match: 1, level: 0, incident: 1 });
    expect(soccerProgressSummary('soccer-career', row)).toEqual({
      heading: 'Referee Career · Incident', details: 'District · Season 1 · Match 1 · Call 1',
    });
    expect(buildReportContext({}, via, false)).not.toHaveProperty('soccerProgress');
    expect(buildReportContext({}, via, true, 'club-manager')).not.toHaveProperty('soccerProgress');
  }
  expect(soccerProgressSummary('soccer-career', { path: '/soccer-career', soccerProgress: { phase: 'referee', screen: 'constructor' } })).toBeNull();
  ui.unmount();
  expect(buildReportContext()).not.toHaveProperty('soccerProgress');
});
