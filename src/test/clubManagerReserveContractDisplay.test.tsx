import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { OpeningContractOption } from '@/components/club-manager/OpeningTerms';
import { PremierLeagueReserves } from '@/components/club-manager/PremierLeagueReserves';
import {
  OPENING_CONTRACT_EDITION, OPENING_CONTRACT_EDITION_V2, PL_OPENING_RESERVES_2026,
  engineRegistrations, restoreEngineRegistrations, startCareer,
} from '@/lib/clubManager';
import { withSeed } from '@/lib/managerHotSeat';

const registrations = engineRegistrations();
afterEach(() => restoreEngineRegistrations(registrations));

const chelsea = (edition: typeof OPENING_CONTRACT_EDITION | typeof OPENING_CONTRACT_EDITION_V2) =>
  withSeed(116137, () => startCareer('Chelsea', 'now', undefined, undefined, undefined, undefined, {
    opening2026Transfers: true,
    opening2026Loans: true,
    openingContractTerms: edition,
    premierLeagueReserves: PL_OPENING_RESERVES_2026,
  }));

function openChelsea(edition: typeof OPENING_CONTRACT_EDITION | typeof OPENING_CONTRACT_EDITION_V2) {
  const career = chelsea(edition);
  render(<PremierLeagueReserves career={career} onCommit={() => false} />);
  fireEvent.click(screen.getByRole('button', { name: /^Reserves / }));
  return within(screen.getByText('Teddy Sharman-Lowe').closest('li')!);
}

it('shows the verified Chelsea reserve term alongside the game wage and separate registration date', () => {
  const row = openChelsea(OPENING_CONTRACT_EDITION_V2);
  expect(row.getByText('30 June 2028')).toHaveAttribute('datetime', '2028-06-30');
  expect(row.getByText(/Game wage/)).toBeVisible();
  expect(row.getByText(/3 Sep 2026/)).toHaveAttribute('datetime', '2026-09-03');
  expect(row.getByText('September registration is pending.')).toBeVisible();
});

it('leaves the earlier Chelsea reserve row on its existing display', () => {
  const row = openChelsea(OPENING_CONTRACT_EDITION);
  expect(row.queryByText(/Published contract|Opening end unpublished/)).not.toBeInTheDocument();
  expect(row.getByText(/Game wage/)).toBeVisible();
  expect(row.getByText(/3 Sep 2026/)).toHaveAttribute('datetime', '2026-09-03');
});

it('labels the reported option holder where supplied without creating an exercise action', () => {
  const career = chelsea(OPENING_CONTRACT_EDITION_V2);
  const colwill = career.squad.find(player => player.name === 'Levi Colwill')!;
  const pedro = career.squad.find(player => player.name === 'João Pedro')!;
  render(<>
    <OpeningContractOption player={colwill} />
    <OpeningContractOption player={pedro} />
  </>);
  expect(screen.getByText('Reported club option for 1 more year (for reference).')).toBeVisible();
  expect(screen.getByText('Reported option for 2 more years (for reference).')).toBeVisible();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
