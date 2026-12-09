import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChampionshipPromotionPanel } from '@/components/soccer-career/ChampionshipPromotionPanel';
import { CHAMPIONSHIP_PROMOTION_2026, readPromotionReceipt, type ChampionshipPromotionReceipt } from '@/lib/soccerCareerChampionshipPromotion';

const receipt: ChampionshipPromotionReceipt = {
  rules: CHAMPIONSHIP_PROMOTION_2026,
  season: 2026,
  automatic: ['Summit City', 'Kestrel Town'],
  seeds: ['Eastport', 'Westgate', 'Hawthorn', 'Birch Vale', 'Cedar Rovers', 'Elm Valley'],
  fixtures: [
    { stage: 'eliminator', home: 'Hawthorn', away: 'Elm Valley', regulation: [0, 0], extraTime: [0, 0], penalties: [4, 5] },
    { stage: 'eliminator', home: 'Birch Vale', away: 'Cedar Rovers', regulation: [2, 1] },
    { stage: 'semi', leg: 1, home: 'Elm Valley', away: 'Eastport', regulation: [1, 0] },
    { stage: 'semi', leg: 1, home: 'Birch Vale', away: 'Westgate', regulation: [2, 0] },
    { stage: 'semi', leg: 2, home: 'Eastport', away: 'Elm Valley', regulation: [1, 0], extraTime: [0, 1] },
    { stage: 'semi', leg: 2, home: 'Westgate', away: 'Birch Vale', regulation: [3, 0] },
    { stage: 'final', home: 'Elm Valley', away: 'Westgate', regulation: [1, 1], extraTime: [0, 0], penalties: [5, 4] },
  ],
};
const promotion = readPromotionReceipt(receipt, receipt.season)!;

describe('Championship promotion results', () => {
  it('keeps seven fixtures collapsed and distinguishes regulation, extra time, aggregate and penalties', () => {
    const { container } = render(<ChampionshipPromotionPanel promotion={promotion} club="Elm Valley" league="Championship" />);
    expect(screen.getByText('Your club won promotion through the play-offs.')).toBeVisible();
    const disclosure = screen.getByText('Championship play-offs');
    expect(disclosure.closest('details')?.open).toBe(false);
    fireEvent.click(disclosure);
    const matches = [...container.querySelectorAll('[data-championship-match]')];
    expect(matches).toHaveLength(7);
    expect(matches.map(match => match.getAttribute('data-championship-match')))
      .toEqual(['eliminator', 'eliminator', 'semi', 'semi', 'semi', 'semi', 'final']);
    const returning = matches[3] as HTMLElement;
    expect(within(returning).getByText('Second leg')).toBeVisible();
    expect(within(returning).getByText('1-1')).toBeVisible();
    expect(within(returning).getByText('After extra time · 1-0 after 90 minutes')).toBeVisible();
    expect(screen.getByText('Aggregate · Elm Valley 2-1 Eastport · Elm Valley advances')).toBeVisible();
    const final = matches.at(-1) as HTMLElement;
    expect(within(final).getByText('1-1')).toBeVisible();
    expect(within(final).getByText('Penalties 5-4')).toBeVisible();
    expect(screen.getByText('Elm Valley promoted')).toBeVisible();
  });

  it('shows a Premier League player the two automatic entrants and only the playoff winner', () => {
    const { container } = render(<ChampionshipPromotionPanel promotion={promotion} club="Harbour Athletic" league="Premier League" />);
    const entrants = container.querySelector('[data-championship-entrants]');
    expect(entrants).toHaveTextContent('Summit City · Kestrel Town · Elm Valley');
    expect(entrants).not.toHaveTextContent('Westgate');
    expect(container.querySelector('[data-championship-bracket]')).not.toHaveAttribute('open');
  });

  it('does not announce promotion for an unfinished bracket', () => {
    const incomplete = { ...promotion, playoffs: { ...promotion.playoffs, ties: promotion.playoffs.ties.slice(0, -1) } };
    const { container } = render(<ChampionshipPromotionPanel promotion={incomplete} club="Elm Valley" league="Championship" />);
    expect(container).toBeEmptyDOMElement();
  });
});
