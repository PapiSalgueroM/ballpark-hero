import { render, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TrainingScreen } from '@/components/club-manager/TrainingScreen';
import { developingPlayers, startCareer } from '@/lib/clubManager';
import type { CMPlayer } from '@/lib/clubManager';

it('shows players near 90 OVR who can still grow after age 24', () => {
  const opening = startCareer('Barcelona');
  const squad: CMPlayer[] = [
    { ...opening.squad[0], name: 'Prime-age regular', age: 25, rating: 89, potential: 92, onLoan: false },
    { ...opening.squad[1], name: 'Late-prime regular', age: 28, rating: 89, potential: 91, onLoan: false },
    { ...opening.squad[2], name: 'Past growth window', age: 29, rating: 89, potential: 91, onLoan: false },
    { ...opening.squad[3], name: 'Reached ceiling', age: 23, rating: 89, potential: 89, onLoan: false },
  ];
  const career = { ...opening, squad };
  const view = render(<TrainingScreen career={career} onSetPlan={vi.fn()} onRetrain={vi.fn()} onStopRetrain={vi.fn()} />);
  const development = within(view.getByText('Who is actually getting better').parentElement!);

  expect(development.getByText(squad[0].name)).toBeVisible();
  expect(development.getByText(squad[1].name)).toBeVisible();
  expect(development.queryByText(squad[2].name)).not.toBeInTheDocument();
  expect(development.queryByText(squad[3].name)).not.toBeInTheDocument();
  expect(development.queryByText(/Nobody in this squad/)).not.toBeInTheDocument();
  expect(developingPlayers(career).map(player => player.id)).toEqual(squad.slice(0, 2).map(player => player.id));
});
