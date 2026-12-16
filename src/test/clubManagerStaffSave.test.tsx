import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { StaffScreen } from '@/components/club-manager/StaffScreen';
import { useClubManager } from '@/hooks/useClubManager';
import { loadCareer, money, SAVE_KEY, saveCareer, startCareer } from '@/lib/clubManager';
import { hireStaff, rolloverStaff, staffOf, staffShortlist } from '@/lib/clubManagerStaff';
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

it.each(['hire', 'promotion'] as const)('records the %s fee and season only after the accepted write', async kind => {
  const career = startCareer('Everton');
  career.staff = { ...staffOf(career), attack: null };
  expect(saveCareer(career)).toBe(true);
  const view = render(<StaffDesk />);
  fireEvent.click(await view.findByRole('button', { name: 'Resume career' }));
  const before = localStorage.getItem(SAVE_KEY);
  const admitted = loadCareer()!;
  const candidate = staffShortlist(admitted, 'attack').find(row => row.person.academy === (kind === 'promotion'))!;
  const attack = view.getByRole('group', { name: 'Attack coach post' });
  expect(attack).not.toHaveTextContent('In post since');
  fireEvent.click(within(attack).getByRole('button', { name: 'Find one' }));
  const candidateCard = view.getByText(candidate.person.name).closest('[data-staff-candidate]')! as HTMLElement;
  const appoint = within(candidateCard).getByRole('button', { name: kind === 'promotion' ? 'Promote' : /^Hire/ });
  const nativeWrite = Storage.prototype.setItem;
  let ignored = true;
  const attempted: string[] = [];
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
    if (key === SAVE_KEY) {
      attempted.push(value);
      if (ignored) return;
    }
    nativeWrite.call(this, key, value);
  });

  fireEvent.click(appoint);
  expect(await view.findByText('The staff change could not be saved. Try again.')).toBeVisible();
  expect(localStorage.getItem(SAVE_KEY)).toBe(before);
  expect(attack).toHaveTextContent('nobody');
  expect(attack).not.toHaveTextContent('Hiring fee');
  const refusedCount = attempted.length;
  expect(refusedCount).toBeGreaterThan(0);

  ignored = false;
  fireEvent.click(appoint);
  const receipt = kind === 'promotion' ? 'Academy staff member promoted.' : 'Staff member hired.';
  expect(await within(attack).findByText(receipt)).toBeVisible();
  const accepted = localStorage.getItem(SAVE_KEY)!;
  expect(attempted.length).toBeGreaterThan(refusedCount);
  expect(attempted.every(payload => payload === accepted)).toBe(true);
  const saved = loadCareer()!;
  const person = staffOf(saved).attack!;
  expect(person).toMatchObject({ id: candidate.person.id, since: saved.season, appointmentFee: candidate.fee });
  expect(saved.budget).toBe(hireStaff(admitted, 'attack', candidate.person.id)?.budget);
  const fee = candidate.fee ? `Hiring fee ${money(candidate.fee, saved)}` : 'No hiring fee';
  expect(attack).toHaveTextContent(`In post since season ${saved.season}`);
  expect(attack).toHaveTextContent(fee);

  const later = { ...saved, season: saved.season + 1 };
  rolloverStaff(later, saved, false);
  expect(staffOf(later).attack).toMatchObject({ id: person.id, since: person.since, appointmentFee: candidate.fee });

  view.unmount();
  const reopened = render(<StaffDesk />);
  fireEvent.click(await reopened.findByRole('button', { name: 'Resume career' }));
  expect(reopened.getByRole('group', { name: 'Attack coach post' })).toHaveTextContent(fee);
  expect(localStorage.getItem(SAVE_KEY)).toBe(accepted);
});
