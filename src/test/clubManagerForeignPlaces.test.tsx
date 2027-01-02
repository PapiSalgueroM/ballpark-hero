import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ForeignPlaces } from '@/components/club-manager/ForeignPlaces';
import { foreignRegistrationRefusal, foreignRosterSlots, loadCareer, startCareer } from '@/lib/clubManager';

afterEach(cleanup);

it('uses the same five places as the transfer check across loans, departures and a reload', () => {
  const club = startCareer('Mito Hollyhock');
  const players = club.squad.map((p, i) => ({ ...p, nation: i < 5 ? 'Brazil' : 'Japan' }));
  const [out, incoming, ...others] = players;
  const loaded = loadCareer(JSON.stringify({ ...club,
    squad: [{ ...incoming, onLoan: true, loanFrom: 'Santos' }, ...others],
    loanedOut: [{ player: out, club: 'FC Tokyo', fee: 1, season: club.season }],
  }))!;
  const before = JSON.stringify(loaded);
  const slots = foreignRosterSlots(loaded)!;
  expect(slots).toEqual({ home: 'Japan', used: 5, limit: 5 });
  const view = render(<ForeignPlaces career={loaded} slots={slots} />);
  fireEvent.click(screen.getByText(/Foreign player slots 5\/5/));
  expect(screen.getByText('No places left')).toBeVisible();
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.getByText('Brazil · On loan at FC Tokyo')).toBeVisible();
  expect(screen.getByText('Brazil · On loan from Santos')).toBeVisible();
  expect(foreignRegistrationRefusal(loaded, { name: 'Guest', nation: 'France' })).toContain('slots are full');
  expect(foreignRegistrationRefusal(loaded, { name: 'Local', nation: 'Japan' })).toBeNull();
  expect(JSON.stringify(loaded)).toBe(before);
  const moved = { ...loaded, squad: loaded.squad.filter(p => p.id !== others[0].id) };
  view.rerender(<ForeignPlaces career={moved} slots={foreignRosterSlots(moved)!} />);
  expect(screen.getByText('1 place left')).toBeVisible();
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(foreignRegistrationRefusal(moved, { name: 'Guest', nation: 'France' })).toBeNull();
  expect(foreignRosterSlots(startCareer('Everton'))).toBeNull();
});

it('counts the archive name for South Korea as local, including incoming and outgoing loans', () => {
  const club = startCareer('FC Seoul');
  const players = club.squad.map((p, i) => ({ ...p, nation: i < 5 ? 'Brazil' : 'South Korea' }));
  const [a, b, c, d, e, local, away, ...others] = players;
  const saved = loadCareer(JSON.stringify({ ...club, squad: [a, b, c, d, e,
    { ...local, nation: 'Korea, South', onLoan: true, loanFrom: 'Santos' }, ...others],
    loanedOut: [{ player: { ...away, nation: 'Korea Republic' }, club: 'FC Tokyo', fee: 1, season: club.season }],
  }))!;
  const slots = foreignRosterSlots(saved)!;
  expect(slots).toEqual({ home: 'South Korea', used: 5, limit: 5 });
  expect(foreignRegistrationRefusal(saved, { name: 'Heung-min Son' })).toBeNull();
  expect(foreignRegistrationRefusal(saved, { name: 'Guest', nation: 'Korea, North' })).toMatch(/slots are full/);
  expect(foreignRegistrationRefusal(saved, { name: 'Unknown country' })).toMatch(/slots are full/);
  render(<ForeignPlaces career={saved} slots={slots} />);
  fireEvent.click(screen.getByText(/Foreign player slots 5\/5/));
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.queryByText(local.name)).toBeNull();
  expect(saved.squad[5].nation).toBe('Korea, South');
});
