import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { UclSquadDesk } from '@/components/club-manager/UclSquadDesk';
import { startCareer, type CareerState } from '@/lib/clubManager';
import { uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';

afterEach(cleanup);

it('shows the voluntary choice and validates named places before the manager submits a player list', () => {
  let career = startCareer('Real Madrid');
  const commit = (change: (c: CareerState) => CareerState | null) => {
    const updated = change(career);
    if (updated) career = updated;
    return !!updated;
  };
  const view = render(<UclSquadDesk career={career} commit={commit} />);
  fireEvent.click(screen.getByRole('button', { name:/European squad list/ }));
  expect(screen.getByText(/Submitting a list turns on registration/)).toBeVisible();
  const before = uclRegistrationDesk(career)!.suggested;
  const reserve = career.squad.find(p => !before.includes(p.id))!;
  const starter = career.squad.find(p => p.position !== 'GK' && career.xiIds.includes(p.id) && before.includes(p.id))!;
  fireEvent.click(screen.getByRole('checkbox', { name:reserve.name }));
  expect(screen.getByRole('button', { name:'Submit European squad' })).toBeDisabled();
  expect(screen.getByText(/Leave out 1/)).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox', { name:starter.name }));
  fireEvent.click(screen.getByRole('button', { name:'Submit European squad' }));
  expect(career.uclRegistration!.ids).toContain(reserve.id);
  expect(career.uclRegistration!.ids).not.toContain(starter.id);
  const restored = JSON.parse(JSON.stringify(career));
  view.unmount();
  render(<UclSquadDesk career={restored} commit={commit} />);
  fireEvent.click(screen.getByRole('button', { name:/Submitted.*25\/25/ }));
  expect(screen.getByText('Submitted · 25/25 · 2 keepers')).toBeVisible();
  expect(screen.getByRole('checkbox', {name:starter.name})).not.toBeChecked();
  expect(screen.getByRole('checkbox', {name:reserve.name})).toBeChecked();
});

it('describes an unregistered finished campaign as automatic', () => {
  const career = { ...startCareer('Real Madrid'), sacked:true };
  render(<UclSquadDesk career={career} commit={() => false} />);
  fireEvent.click(screen.getByRole('button', {name:/European squad list/}));
  expect(screen.getByText('Automatic selection uses the available squad.')).toBeVisible();
  expect(screen.queryByText('Out')).toBeNull();
});
