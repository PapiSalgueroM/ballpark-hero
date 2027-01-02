import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { UclSquadDesk } from '@/components/club-manager/UclSquadDesk';
import { loadCareer, startCareer, type CareerState } from '@/lib/clubManager';
import { submitUclList, uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';

afterEach(cleanup);

it('shows the surviving places, keeps failed writes and protects future lists', () => {
  const start = startCareer('Real Madrid');
  const ids = uclRegistrationDesk(start)!.suggested;
  const saved = submitUclList(start, ids)!;
  const broken = { ...saved, uclRegistration: { ...saved.uclRegistration!, ids: [...ids, ids[2]], locked: true as const } };
  const view = render(<UclSquadDesk career={broken} commit={() => false} />);
  expect(screen.getByRole('alert')).toHaveTextContent(/kickoff is paused/);
  fireEvent.click(screen.getByText('Review the saved places'));
  expect(screen.getAllByRole('listitem')).toHaveLength(25);
  fireEvent.click(screen.getByRole('button', { name:'Restore saved places' }));
  expect(screen.getByRole('status')).toHaveTextContent(/Couldn’t save/);
  expect(broken.uclRegistration.ids).toHaveLength(26);
  let current: CareerState = broken;
  view.rerender(<UclSquadDesk career={broken} commit={change => { current = change(current)!; return !!current; }} />);
  fireEvent.click(screen.getByRole('button', { name:'Restore saved places' }));
  expect(current.uclRegistration?.ids).toEqual(ids);
  expect(current.uclRegistration?.locked).toBe(true);
  const future = loadCareer(JSON.stringify({ ...broken, uclRegistration: { ...broken.uclRegistration, v: 2 } }))!;
  expect(future.uclRegistration?.v).toBe(2);
  view.rerender(<UclSquadDesk career={future} commit={() => false} />);
  expect(screen.queryByRole('button', { name:'Restore saved places' })).toBeNull();
  expect(screen.getByText(/working backup/)).toBeVisible();
});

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
  fireEvent.click(screen.getByText('Squad rules and example'));
  expect(screen.getByText(/2 September 2026 and 4 February 2027/)).toHaveTextContent('both lists lock at kickoff');
  fireEvent.click(screen.getByText('Squad rules and example'));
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
