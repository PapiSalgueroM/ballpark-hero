import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CupScoringReport } from '@/components/soccer-career/CupScoringReport';
import { cupSeason, clubCampaign, firstStageCampaign, neutralFinalCampaign } from './fixtures/soccerSeasonCompetitions1173';

afterEach(cleanup);
it('totals only the chosen competition through that season and identifies partial assist coverage', () => {
  const seasons = [2023, 2024, 2025, 2026, 2027, 2028].map(year => ({
    ...cupSeason, year, assists: year === 2023 ? 0 : 5,
    clubCupRun: { ...neutralFinalCampaign, seasonYear: year, cup: year === 2026 ? 'caf' as const : 'ucl' as const,
      playerAssists: year === 2024 ? undefined : year === 2025 ? 2 : 1 },
  }));
  render(<CupScoringReport career={{ seasons, lastUCLResult: seasons.at(-1)!.clubCupRun }} row={seasons[4]} />);
  const report = screen.getByRole('region', { name: 'Cup scoring breakdown' });
  expect(report).toHaveTextContent('4 recorded campaigns through 2027/28');
  expect(report).toHaveTextContent('4 goals · 1 assist in 1 of 4 campaigns with assist data');
  expect(report).toHaveTextContent('Scored in 1 of 1 club game · 1 assist');
  expect(report).toHaveTextContent('Scored in 1 of 1 club game · Assists not recorded');
  expect(report).not.toHaveTextContent(/2026\/27|2028\/29/);
});

it('distinguishes an actual zero from an absent or impossible assist total', () => {
  const career = { lastUCLResult: { ...neutralFinalCampaign, playerAssists: 0 }, seasons: [cupSeason] };
  const { container, rerender } = render(<CupScoringReport career={career} />);
  expect(container).toHaveTextContent('0 assists');
  rerender(<CupScoringReport career={{ ...career, lastUCLResult: { ...neutralFinalCampaign, playerAssists: 2 } }} />);
  expect(container).toHaveTextContent('Assists not recorded');
  expect(container).not.toHaveTextContent('0 assists');
});

it('compares only earlier confirmed campaigns in the same competition across transfers', () => {
  const latest = { ...clubCampaign, firstStage: firstStageCampaign.firstStage };
  const career = { lastUCLResult: latest, seasons: [
    { ...cupSeason, year: 2024, club: 'Inter', clubCupRun: { ...neutralFinalCampaign, club: 'Inter', seasonYear: 2024 } },
    { ...cupSeason, year: 2025, clubCupRun: { ...neutralFinalCampaign, seasonYear: 2025, cup: 'caf' as const } },
    { ...cupSeason, year: 2026, clubCupRun: { ...clubCampaign, seasonYear: 2026 } },
    cupSeason,
    { ...cupSeason, year: 2028, clubCupRun: { ...neutralFinalCampaign, seasonYear: 2028 } },
  ] };
  const saved = JSON.stringify(career);
  render(<CupScoringReport career={career} />);
  const report = screen.getByRole('region', { name: 'Cup scoring breakdown' });
  expect(report).toHaveTextContent('2 of 3 · 67%');
  expect(report).toHaveTextContent('Scored in 2 of 4 club games');
  expect(report).toHaveTextContent('First stage 1 · Knockouts 1');
  expect(report).toHaveTextContent('2024/25 · Inter');
  expect(report).toHaveTextContent('1 of 2 · 50%');
  expect(report).not.toHaveTextContent(/2025\/26|2026\/27|2028\/29/);
  expect(JSON.stringify(career)).toBe(saved);
});
it('does not estimate a share when the saved goals disagree or the campaign is unanchored', () => {
  const career = { lastUCLResult: clubCampaign, seasons: [cupSeason] };
  const view = render(<CupScoringReport career={career} />);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<CupScoringReport career={{ ...career, lastUCLResult: { ...neutralFinalCampaign, seasonYear: undefined } }} />);
  expect(view.container).toBeEmptyDOMElement();
});
it('shows a scoreless campaign without treating zero goals as a percentage', () => {
  const cup = { ...neutralFinalCampaign, playerGoals: 0, matches: [{ ...neutralFinalCampaign.matches[0], goalsFor: 0, playerGoals: 0 }] };
  render(<CupScoringReport career={{ lastUCLResult: cup, seasons: [cupSeason] }} row={cupSeason} />);
  expect(screen.getByText('0 of 0 · —')).toBeInTheDocument();
});
