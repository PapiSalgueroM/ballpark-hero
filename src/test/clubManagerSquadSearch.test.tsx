import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { startCareer } from '@/lib/clubManager';

afterEach(cleanup);

it('finds unaccented names, distinguishes loaned players and explains missing names', () => {
  const career = startCareer('Inter Miami');
  const player = career.squad.find(p => p.name === 'Sergio Reguilón')!;
  career.squad = career.squad.filter(p => p !== player);
  career.loanedOut = [{ player, club: 'Toronto FC', fee: 0, season: 1 }];
  render(<SquadScreen squad={career.squad} xiIds={career.xiIds} career={career} />);
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'reguilon' } });
  expect(screen.getByText(/Reguilón · LB · Toronto FC/)).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('0 in squad · 1 out on loan');
  fireEvent.change(search, { target: { value: 'messi' } });
  expect(screen.getByRole('status')).toHaveTextContent('1 in squad · 0 out on loan');
  fireEvent.change(search, { target: { value: 'no-such-player' } });
  expect(screen.getByRole('status')).toHaveTextContent('Transfers');
});
