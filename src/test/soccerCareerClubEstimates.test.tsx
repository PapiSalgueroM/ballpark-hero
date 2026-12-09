import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlayedLeagueOffer, PlayedLeagueSeason } from '@/components/soccer-career/PlayedLeagueSeason';
import { openPlayedLeague, playedLeagueView } from '@/lib/soccerCareerPlayedLeague';

function openingView() {
  const clubs = ['Meadow Town', ...Array.from({ length: 19 }, (_, index) => `Rival ${index + 1}`)];
  const league = openPlayedLeague({
    league: 'Premier League', year: 2028, club: clubs[0], seed: 21,
    members: clubs.map(club => ({ club, strength: 65 })),
    player: { position: 'CM', goalShare: 0, assistShare: 0, appearances: Array(38).fill(null) },
  });
  return playedLeagueView(league!)!;
}

describe('played league club estimates', () => {
  it('discloses the club and the upcoming opponent with unambiguous directions on Matchday', async () => {
    const view = openingView();
    const match = view.nextOwn!;
    const opponent = match.home === view.club ? match.away : match.home;
    const estimated = {
      ...view,
      clubEstimates: {
        own: { club: view.club, attack: 12, allowed: -8, basis: 'prior-results' as const },
        opponent: { club: opponent, attack: -3, allowed: 5, basis: 'promoted' as const },
      },
    };
    render(<PlayedLeagueSeason view={estimated} disabled={false} onAdvance={() => {}} />);
    expect(screen.getByRole('button', { name: 'Play matchday' })).toBeVisible();
    const title = screen.getByText('Preseason club estimates');
    expect(title.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(title);

    const own = await screen.findByRole('region', { name: view.club });
    expect(within(own).getByText('12% above league average')).toBeVisible();
    expect(within(own).getByText('8% fewer goals allowed than average')).toBeVisible();
    expect(within(own).getByText(/Premier League results through 2025\/26/)).toBeVisible();
    const rival = screen.getByRole('region', { name: opponent });
    expect(within(rival).getByText('3% below league average')).toBeVisible();
    expect(within(rival).getByText('5% more goals allowed than average')).toBeVisible();
    expect(within(rival).getByText(/promoted-team baseline/)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Fixtures' }));
    expect(screen.queryByText('Preseason club estimates')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.queryByText('Preseason club estimates')).not.toBeInTheDocument();
  });

  it('keeps the archived landing on Table and shows only the own baseline on Matchday', async () => {
    const view = openingView();
    const estimated = {
      ...view,
      nextOwn: null,
      clubEstimates: { own: { club: view.club, attack: 0, allowed: 0, basis: 'league-baseline' as const } },
    };
    render(<PlayedLeagueSeason view={estimated} disabled={false} readOnly />);
    expect(screen.getByRole('button', { name: 'Table' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Preseason club estimates')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Matchday' }));
    fireEvent.click(screen.getByText('Preseason club estimates'));
    const own = await screen.findByRole('region', { name: view.club });
    expect(within(own).getAllByText('League average')).toHaveLength(2);
    expect(within(own).getByText(/No verified prior Premier League season/)).toBeVisible();
  });

  it('only adds estimate help to marked offers and leaves the old season without a disclosure', () => {
    const view = openingView();
    const { rerender } = render(<PlayedLeagueSeason view={view} disabled={false} />);
    expect(screen.queryByText('Preseason club estimates')).not.toBeInTheDocument();
    expect(screen.queryByText(/8% fewer goals allowed/)).not.toBeInTheDocument();

    const markedOffer = { showClubEstimates: true };
    rerender(<PlayedLeagueOffer league="Premier League" roundCount={38} onStart={() => {}} {...markedOffer} />);
    fireEvent.click(screen.getByText('? How to play'));
    expect(screen.getByText(/8% fewer goals allowed/)).toBeVisible();
  });
});
