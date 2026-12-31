import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { BallonVoteReview } from '@/components/soccer-career/BallonVoteReview';
import { ballotField } from '@/lib/soccerBallotSeason';
import type { BallonDorResult, SeasonRecord } from '@/lib/soccerCareerEngine';
import { clubWorldCup2025Campaign, clubWorldCupSeasonStats } from '@/lib/soccerClubWorldCup';

afterEach(cleanup);

const row: SeasonRecord = {
  year: 2020, age: 26, type: 'playing', club: 'Manchester United', clubCountry: 'England', clubTier: 1,
  goals: 20, assists: 10, apps: 42, cleanSheets: 0, yellowCards: 3, redCards: 0, rating: 8.4,
  injury: null, injuryWeeks: 0, injurySevere: false, leagueTitle: false, domesticCup: false,
  championsLeague: false, worldCup: false, ballonDor: false, ballonDorRank: 2, intApps: 0,
  intGoals: 0, intAssists: 0, intRating: 0, tournament: null, tournamentResult: null,
};
const night: BallonDorResult = {
  year: 2020, playerPoints: 25, playerNominated: true, playerRank: 2,
  vote: { competitive: true, eligible: true, goals: 20, assists: 10, rolePoints: 0, trophies: [] },
  nominees: [
    { name: 'First', nationality: 'Spain', club: 'Harbour', position: 'ST', points: 33, goals: 30,
      assists: 0, rolePoints: 0, trophies: ['Cup'], isPlayer: false },
    { name: 'Player', nationality: 'France', club: row.club, position: 'ST', points: 25, goals: 20,
      assists: 10, rolePoints: 0, trophies: [], isPlayer: true },
    { name: 'Reed', nationality: 'England', club: 'Man United', position: 'GK', points: 24, goals: 0,
      assists: 1, rolePoints: 24, trophies: [], isPlayer: false,
      performance: { apps: 40, rating: 7.7, cleanSheets: 17 } },
    { name: 'Cross', nationality: 'Brazil', club: row.club, position: 'ST', points: 10.5, goals: 9,
      assists: 3, rolePoints: 0, trophies: [], isPlayer: false },
  ],
};

function expand() {
  fireEvent.click(screen.getByRole('button', { name: 'Season dates, keepers and teammates' }));
}

it('explains both sides of the 2008 Liverpool finish and compares third on request', () => {
  const finalist = (name: string, position: string, goals: number, assists: number,
    rolePoints: number, trophies: string[], points: number, isPlayer = false) => ({
    name, position, club: isPlayer ? 'Liverpool' : 'Other club', nationality: 'Spain',
    goals, assists, rolePoints, trophies, points, isPlayer,
  });
  const saved: BallonDorResult = {
    year: 2008, playerRank: 4, playerNominated: true, playerPoints: 44,
    vote: { competitive: false, eligible: true, goals: 15, assists: 12, rolePoints: 13, trophies: ['League', 'Cup', 'Continental'] },
    nominees: [
      finalist('First', 'CM', 14, 10, 29, ['UCL'], 47),
      finalist('Second', 'ST', 19, 17, 0, ['UCL'], 45.5),
      finalist('Third', 'CAM', 22, 4, 20, ['League', 'Continental'], 44),
      finalist('Player', 'CAM', 15, 12, 13, ['League', 'Cup', 'Continental'], 44, true),
    ],
  };
  const original = JSON.stringify(saved);
  render(<BallonVoteReview night={saved} expanded />);
  const lead = screen.getByText(/You had more goals, assists and trophies than First/);
  expect(lead).toHaveTextContent('3 points ahead of you');
  expect(lead).toHaveTextContent('10 points more than goals and assists alone');
  expect(screen.getByText(/both scored 44/)).toHaveTextContent('keeps third');
  fireEvent.click(screen.getByRole('button', { name: 'Compare with third place' }));
  expect(screen.getByRole('combobox')).toHaveValue('2');
  expect(screen.getByText('Level on points')).toBeVisible();
  expect(screen.getByText(/Performance -3 · Honours \+3/)).toBeVisible();
  expect(JSON.stringify(saved)).toBe(original);
});

it('explains the simulated 2020 vote, groups saved aliases and compares the selected keeper once', () => {
  const before = JSON.stringify({ row, night });
  render(<BallonVoteReview night={night} season={row} expanded />);
  expect(screen.queryByText(/real 2020 award/)).toBeNull();
  expand();
  expect(screen.getByText(/real 2020 award was cancelled/)).toBeVisible();
  expect(screen.getByText(/no confirmed league dates/)).toBeVisible();
  expect(screen.getByText(/59.5 points across 3 finalists/)).toBeVisible();
  expect(screen.getByText(/24 pts · 40.3%/)).toBeVisible();
  const keeper = screen.getByRole('button', { name: 'Compare with Reed' });
  fireEvent.click(keeper);
  expect(keeper).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox')).toHaveValue('1');
  expect(screen.getByText('1 point ahead')).toBeVisible();
  expect(within(screen.getByRole('table')).getAllByText('24')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Compare with Cross' }));
  expect(screen.getByRole('combobox')).toHaveValue('2');
  expect(keeper).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByText('14.5 points ahead')).toBeVisible();
  expect(JSON.stringify({ row, night })).toBe(before);
});

it('only counts teammates on the shortlist if the player missed it, including an empty club', () => {
  const missed = { ...night, playerRank: 13, playerNominated: false, playerPoints: 1,
    nominees: night.nominees.filter(n => !n.isPlayer), vote: { ...night.vote!, goals: 1, assists: 0 } };
  expect(ballotField(missed, row).total).toBe(34.5);
  const season = { ...row, club: 'Chelsea', ballonDorRank: 13, goals: 1, assists: 0 };
  render(<BallonVoteReview night={missed} season={season} expanded />);
  expand();
  expect(screen.getByText(/No one from your club/)).toBeVisible();
  expect(screen.queryByText(/Your score/)).toBeNull();
  expect(ballotField(missed, { ...row, year: 2021 }).team).toEqual([]);
});

it('leaves the rank intact without rebuilding dates or keeper stats from a different club or season', () => {
  const { container } = render(<BallonVoteReview night={{ ...night, nominees: night.nominees.filter(n => n.position !== 'GK') }}
    season={{ ...row, club: 'Chelsea' }} expanded />);
  expand();
  expect(screen.getByText(/Season dates weren’t saved/)).toBeVisible();
  expect(screen.getByText(/No goalkeeper/)).toBeVisible();
  expect(container.textContent).not.toContain('Chelsea');
  expect(container.textContent).not.toContain('NaN');
});

it('explains the summer tournament only on its closing ballot with reconciled annual totals', () => {
  const form = { overall: 94, lastRating: 8, lastGoals: 30, position: 'ST', age: 26, isCaptain: false };
  const cup = clubWorldCup2025Campaign('Chelsea', 'club campaign', () => 3, form, 1)!;
  const season = { ...row, club: 'Chelsea', year: 2024, clubWorldCup: { ...cup, annualRating: row.rating },
    ...clubWorldCupSeasonStats(row, cup) };
  const vote = { ...night, year: 2024, nominees: night.nominees.map(n => n.isPlayer ? { ...n, club: 'Chelsea' } : n) };
  const view = render(<BallonVoteReview night={vote} season={season} expanded />);
  expand();
  expect(screen.getByText(/14 Jun to 13 Jul 2025/)).toHaveTextContent(cup.apps + ' apps, ' + cup.goals + ' goals');
  view.rerender(<BallonVoteReview night={vote} season={{ ...season, rating: 1 }} expanded />);
  expect(screen.queryByText(/14 Jun to 13 Jul 2025/)).toBeNull();
  view.rerender(<BallonVoteReview night={{ ...vote, year: 2025 }} season={{ ...season, year: 2025 }} expanded />);
  expand();
  expect(screen.queryByText(/14 Jun to 13 Jul 2025/)).toBeNull();
});
