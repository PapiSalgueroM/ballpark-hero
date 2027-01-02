import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LeagueForecast } from '@/components/soccer-career/LeagueForecast';
import { leagueForecast } from '@/lib/soccerCareerLeagueForecast';
import type { PlayedLeagueFixture } from '@/lib/soccerCareerPlayedLeague';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const fixture: PlayedLeagueFixture = {
  home: 'Mallorca', away: 'Real Madrid', round: 1, id: 'first', homeGoals: null, awayGoals: null,
  forecastRates: [.735, 1.885],
};

it('reproduces capped scoring probabilities and rounds the three outcomes together', () => {
  // Independent enumeration using exp(-rate) * rate^k / k! and the residual mass at 7.
  expect(leagueForecast([1.45, 1.17], true)).toEqual([44, 26, 30]);
  expect(leagueForecast([.735, 1.885], true)).toEqual([14, 21, 65]);
  expect(leagueForecast([.735, 1.885], false)).toEqual([65, 21, 14]);
  // At 4.2 each, treating scores above seven as separate results reduces the draw rate.
  expect(leagueForecast([4.2, 4.2], true)[1]).toBe(15);
  const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw Error('A forecast drew a result'); });
  for (let delta = -30; delta <= 30; delta++) {
    const values = leagueForecast([Math.max(.12, 1.45 + .055 * delta), Math.max(.12, 1.17 - .055 * delta)], true);
    expect(values.reduce((a, b) => a + b)).toBe(100);
    expect(values.every(n => Number.isInteger(n) && n >= 0 && n <= 100)).toBe(true);
  }
  expect(random).not.toHaveBeenCalled();
});

it('shows the exact same forecast before kickoff and after the away team wins', () => {
  const view = render(<LeagueForecast club="Real Madrid" fixture={fixture} />);
  const summary = screen.getByText('Match forecast').closest('summary')!;
  expect(summary).toHaveTextContent('65% to win');
  fireEvent.click(summary);
  const percentages = () => [...view.container.querySelectorAll('dd')].map(cell => cell.textContent);
  expect(percentages()).toEqual(['65%', '21%', '14%']);
  expect(screen.queryByText(/You won|You lost|You drew/)).toBeNull();
  view.rerender(<LeagueForecast club="Real Madrid" fixture={{ ...fixture, homeGoals: 0, awayGoals: 3 }} />);
  expect(screen.getByText('Before kickoff').closest('summary')).toHaveTextContent('Win · 65%');
  expect(screen.getByText('You won · 3-0')).toBeVisible();
  expect(percentages()).toEqual(['65%', '21%', '14%']);
  view.rerender(<LeagueForecast club="Real Madrid" fixture={{ ...fixture, id: 'next', round: 2 }} />);
  expect(view.container.querySelector('details')).not.toHaveAttribute('open');
});

it.each([[0, 0, 'Draw · 21%', 'You drew · 0-0'], [1, 3, 'Loss · 65%', 'You lost · 1-3'],
  [2, 0, 'Win · 14%', 'You won · 2-0']] as const)('keeps an unexpected home result separate from its forecast at %i-%i',
  (homeGoals, awayGoals, expected, outcome) => {
    render(<LeagueForecast club="Mallorca" fixture={{ ...fixture, homeGoals, awayGoals }} />);
    const summary = screen.getByText('Before kickoff').closest('summary')!;
    expect(summary).toHaveTextContent(expected);
    fireEvent.click(summary);
    expect(screen.getByText(outcome)).toBeVisible();
  });

it('keeps fixtures without validated rates and unrelated clubs out of the comparison', () => {
  const view = render(<LeagueForecast club="Mallorca" fixture={{ ...fixture, forecastRates: undefined }} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<LeagueForecast club="Valencia" fixture={fixture} />);
  expect(view.container).toBeEmptyDOMElement();
});

it('distinguishes fixed rates, both versions of second-half pressure and the score cap', () => {
  // Independent enumeration of halftime scores and conditional goals per remaining period.
  expect(leagueForecast([1.525, 1.315], true)).toEqual([42, 25, 33]);
  expect(leagueForecast([1.525, 1.315], true, 'premier-clock-v1')).toEqual([39, 30, 31]);
  expect(leagueForecast([1.525, 1.315], true, 'premier-clock-v2')).toEqual([41, 28, 31]);
  expect(leagueForecast([1.525, 1.315], false, 'premier-clock-v2')).toEqual([31, 28, 41]);
  expect(leagueForecast([4.2, 4.2], true, 'premier-clock-v2')).toEqual([40, 19, 41]);
  expect(leagueForecast([2.1, 1], false, 'premier-clock-v1')).toEqual([16, 24, 60]);
  expect(leagueForecast([2.1, 1], false, 'premier-clock-v2')).toEqual([16, 23, 61]);
});
