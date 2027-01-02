import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { SquadScreen } from '@/components/club-manager/SquadScreen';
import { startCareer } from '@/lib/clubManager';

let source: ReturnType<typeof startCareer>;
beforeAll(() => {
  source = startCareer('Inter Miami');
});
afterEach(cleanup);

it('finds unaccented names, distinguishes loaned players and explains missing names', () => {
  const career = structuredClone(source);
  const player = career.squad.find(p => p.name === 'Sergio Reguilón')!;
  career.squad = career.squad.filter(p => p !== player);
  career.loanedOut = [{ player, club: 'Toronto FC', fee: 0, season: 1 }];
  render(<SquadScreen squad={career.squad} xiIds={career.xiIds} career={career} />);
  const search = screen.getByRole('searchbox');
  fireEvent.change(search, { target: { value: 'reguilon' } });
  expect(screen.getByText(/Reguilón · LB · Toronto FC/)).toBeVisible();
  const status = screen.getByRole('status');
  expect(status).toHaveTextContent('0 in squad · 1 out on loan');
  fireEvent.change(search, { target: { value: 'messi' } });
  expect(status).toBeVisible();
  expect(status).toHaveTextContent('1 in squad · 0 out on loan');
  fireEvent.change(search, { target: { value: 'no-such-player' } });
  expect(status).toBeVisible();
  expect(status).toHaveTextContent('Transfers');
});
