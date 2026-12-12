import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StaffScreen } from '@/components/club-manager/StaffScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { loadCareer, SAVE_KEY, saveCareer, startCareer } from '@/lib/clubManager';
import { staffOf } from '@/lib/clubManagerStaff';
import { saveFence } from '@/lib/saveFence';

function StaffDesk() {
  const game = useClubManager();
  if (game.phase === 'resume') return <button onClick={game.resume}>Resume career</button>;
  return game.career && <StaffScreen career={game.career} onHire={game.appointStaff} onSack={game.payOffStaff}
    onMatch={game.matchStaff} onLetGo={game.letStaffGo} />;
}

afterEach(() => {
  cleanup();
  saveFence.release(SAVE_KEY);
  localStorage.clear();
  vi.restoreAllMocks();
});

it('only confirms a staff payoff after the accepted write', async () => {
  const career = startCareer('Everton');
  const name = staffOf(career).attack!.name;
  expect(saveCareer(career)).toBe(true);
  const view = render(<StaffDesk />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  const attack = view.getByRole('group', { name: 'Attack coach post' });
  fireEvent.click(within(attack).getByRole('button', { name: /^Pay off/ }));
  const before = localStorage.getItem(SAVE_KEY);
  const setItem = Storage.prototype.setItem;
  const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === SAVE_KEY) throw new DOMException('Storage is full', 'QuotaExceededError');
    setItem.call(this, key, value);
  });
  try {
    fireEvent.click(within(attack).getByRole('button', { name: 'Confirm payoff' }));
    expect(refusal).toHaveBeenCalledWith(SAVE_KEY, expect.any(String));
    expect(localStorage.getItem(SAVE_KEY)).toBe(before);
    expect(attack).toHaveTextContent(name);
    expect(attack).not.toHaveAttribute('data-staff-feedback');
    expect(within(attack).getByRole('button', { name: 'Confirm payoff' })).toBeEnabled();
  } finally {
    refusal.mockRestore();
  }

  fireEvent.click(within(attack).getByRole('button', { name: 'Confirm payoff' }));
  expect(await within(attack).findByText('Staff payoff completed.')).toBeVisible();
  expect(staffOf(loadCareer()!).attack).toBeNull();
  expect(localStorage.getItem(SAVE_KEY)).not.toBe(before);
});
