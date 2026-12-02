import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import GroundshareCalendar from '@/components/tycoon/GroundshareCalendar';
import { calendarKey, readCalendar } from '@/lib/groundshareCalendar';

const opening = JSON.stringify({ draw: 0, moves: [] });
const fromOtherTab = JSON.stringify({ draw: 0, moves: [{ job: 'rest' }] });
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

function open() {
  render(<GroundshareCalendar />);
  fireEvent.click(screen.getByRole('button', { name: /Groundshare Calendar/ }));
}

function forecastPractice() {
  const select = screen.getByLabelText("Today's ground work");
  const pick = screen.getByRole('option', { name: /Schools cup · Practice pitch/ }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: pick.value } });
  return screen.getByRole('button', { name: 'Confirm day 1' });
}

it('requires a confirmed forecast and keeps unrelated saves byte-identical after remount', () => {
  localStorage.setItem(calendarKey, opening);
  const existing = ['stadiumTycoonSaveV1', 'dukb-stadium-gate-control-v1', 'dukb-matchday-director-v1'];
  existing.forEach(key => localStorage.setItem(key, 'kept ' + key));
  open();
  expect(screen.getByRole('button', { name: 'Confirm day 1' })).toBeDisabled();
  const confirm = forecastPractice();
  expect(screen.getByRole('region', { name: 'Ground work forecast' })).toHaveTextContent('4 of 6 squads');
  expect(localStorage.getItem(calendarKey)).toBe(opening);
  fireEvent.click(confirm);
  const raw = localStorage.getItem(calendarKey);
  expect(readCalendar(raw)?.state).toMatchObject({ day: 1, main: 10, practice: 5, net: 56 });
  cleanup();
  open();
  expect(screen.getByRole('heading', { name: 'Day 2 of 8' })).toBeInTheDocument();
  expect(localStorage.getItem(calendarKey)).toBe(raw);
  existing.forEach(key => expect(localStorage.getItem(key)).toBe('kept ' + key));
});

it('keeps the other tab’s confirmed shift when a player submits an old forecast', () => {
  localStorage.setItem(calendarKey, opening);
  open();
  const confirm = forecastPractice();
  localStorage.setItem(calendarKey, fromOtherTab);
  fireEvent.click(confirm);
  expect(screen.getByRole('alert')).toHaveTextContent('Another tab');
  expect(localStorage.getItem(calendarKey)).toBe(fromOtherTab);
  expect(screen.getByRole('heading', { name: 'Day 2 of 8' })).toBeInTheDocument();
});

it('a refused write leaves the selected job available for one successful retry', () => {
  localStorage.setItem(calendarKey, opening);
  open();
  const confirm = forecastPractice();
  const write = Storage.prototype.setItem;
  const mock = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
    if (key === calendarKey) throw new DOMException('Full', 'QuotaExceededError');
    write.call(this, key, value);
  });
  fireEvent.click(confirm);
  expect(screen.getByRole('alert')).toHaveTextContent('Could not save this turn');
  expect(localStorage.getItem(calendarKey)).toBe(opening);
  mock.mockRestore();
  fireEvent.click(confirm);
  expect(readCalendar(localStorage.getItem(calendarKey))?.run.moves).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
});
