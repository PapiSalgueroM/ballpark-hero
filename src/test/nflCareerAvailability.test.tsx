import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NflMyCareerBoard from '@/components/nfl-my-career/NflMyCareerBoard';
import CareerSeasonReview from '@/components/us-career/CareerSeasonReview';
import { NFL_SEASON, recordNflPlayedSeason } from '@/lib/season/nfl';
import { readNflCareerReplay } from '@/lib/season/nflCareerReplay';
import type { UsRow } from '@/lib/season/us';
import { keyedRng } from '@/lib/keyedRng';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { NFL_MISSED_PLAYOFFS, NFL_PLAYOFF_RESULTS, simSeason, type CareerState } from '@/lib/nflMyCareer';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const sport = NFL_CAREER_SPORT;
const teamQuality = 75;
const open = () => render(<MemoryRouter><NflMyCareerBoard /></MemoryRouter>);

function fixture(era: string, ovr: number) {
  const c = sport.startCareer('Fixture Quarterback', 'QB', sport.create.archetypes.QB[0], keyedRng(era), null, era);
  const { line } = simSeason(c, teamQuality, () => 0.8);
  sport.progress(c, keyedRng('first winter'), line.seasonRating);
  delete c.rival;
  delete c.pendingRivalryEvent;
  delete c.pendingRivalryChoice;
  return { ...c, role: 'starter' as const, ovr, pot: ovr, health: 100, contractYears: 3, purchased: [] };
}

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

describe('NFL impact on team strength', () => {
  it.each([
    { name: 'modern full schedule', era: 'now', ovr: 96, draws: [0.8], tail: 0.7, games: 17, seasonLen: 17, result: NFL_PLAYOFF_RESULTS[0] },
    { name: 'throwback full schedule', era: 'y2005', ovr: 96, draws: [0.8], tail: 0.7, games: 16, seasonLen: 16, result: NFL_PLAYOFF_RESULTS[0] },
    { name: 'elite starter hurt', era: 'now', ovr: 96, draws: [0.8, 0, 0.6], tail: 0.7, games: 10, seasonLen: 17, result: NFL_MISSED_PLAYOFFS },
    { name: 'below-average player benched', era: 'now', ovr: 68, draws: [0.8, ...Array<number>(8).fill(0.7), 0.3], tail: 0.7, games: 5, seasonLen: 17, result: NFL_PLAYOFF_RESULTS[0] },
    { name: 'backup stays below the roster-only playoff threshold', era: 'now', ovr: 68, draws: [0.8], tail: 0.35, games: 4, seasonLen: 17, result: NFL_MISSED_PLAYOFFS },
  ])('plays the $name fixture through the season hub', async ({ era, ovr, draws, tail, games, seasonLen, result }) => {
    const c = fixture(era, ovr);
    localStorage.setItem(sport.saveKey, JSON.stringify({ c, phase: 'season', teamQuality, coach: null }));
    const view = open();
    const rng = vi.spyOn(Math, 'random').mockReturnValue(tail);
    for (const draw of draws) rng.mockReturnValueOnce(draw);
    fireEvent.click(view.getByRole('button', { name: 'Play the ' + c.year + ' season' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.seasons).toHaveLength(c.seasons.length + 1));

    const final = localStorage.getItem(sport.saveKey)!;
    const after = JSON.parse(final).c as CareerState;
    expect(after.seasons.at(-1)).toMatchObject({ year: c.year, games, teamResult: result });
    expect(after.seasons.slice(0, -1)).toEqual(c.seasons);
    const note = view.queryByText(`You played ${games} of ${seasonLen} regular-season games. Your rating had ${Math.round(games / seasonLen * 100)}% of its full-season effect on the team.`);
    if (games < seasonLen) expect(note).toBeInTheDocument();
    else expect(note).toBeNull();
    view.unmount();

    open();
    expect(localStorage.getItem(sport.saveKey)).toBe(final);
  });
});

it('reopens the actual season injury count from the normal NFL career turn', async () => {
  const c = fixture('now', 96);
  const initial = JSON.stringify({ c, phase: 'season', teamQuality, coach: null });
  localStorage.setItem(sport.saveKey, initial);
  const view = open();
  const draws = vi.spyOn(Math, 'random').mockReturnValue(0.7);
  for (const draw of [0.8, 0, 0.6]) draws.mockReturnValueOnce(draw);
  fireEvent.click(view.getByRole('button', { name: 'Play the ' + c.year + ' season' }));
  expect(await view.findByText(/Missed 7 games hurt/)).toBeInTheDocument();
  await waitFor(() => expect(JSON.parse(localStorage.getItem(sport.saveKey)!).c.seasons).toHaveLength(c.seasons.length + 1));
  const accepted = localStorage.getItem(sport.saveKey)!;
  const played = JSON.parse(accepted).c as CareerState;
  const injurySeason = played.seasons.at(-1)!;
  expect(injurySeason).toMatchObject({ year: c.year, games: 10, injuryGamesMissed: 7 });
  expect(played.seasons.slice(0, -1)).toEqual(c.seasons);
  const replay = readNflCareerReplay(injurySeason as unknown as UsRow, NFL_SEASON)!;
  expect(replay.season.games).toHaveLength(17);
  expect(replay.season.games.filter(game => !game.played)).toHaveLength(7);
  expect(replay.season.games.some(game => game.why === 'injured')).toBe(false);
  view.unmount();

  const history = render(<CareerSeasonReview career={played} sport={sport} onBack={() => {}} backLabel="Back to career" />);
  fireEvent.click(history.getByRole('button', { name: 'Review ' + injurySeason.year + ' season' }));
  fireEvent.click(history.getByRole('button', { name: /^Regular season$/ }));
  expect(history.getByText('Games missed with injury')).toBeVisible();
  expect(history.getByText('Games missed with injury').nextElementSibling).toHaveTextContent(/^7$/);
  expect(localStorage.getItem(sport.saveKey)).toBe(accepted);
  fireEvent.click(history.getByRole('button', { name: 'Back to seasons' }));
  fireEvent.click(history.getByRole('button', { name: 'Review ' + c.seasons[0].year + ' season' }));
  fireEvent.click(history.getByRole('button', { name: /^Regular season$/ }));
  expect(history.queryByText('Games missed with injury')).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(accepted);
});

it('keeps the injury absence separate from a backup’s role-limited appearances', () => {
  const c = { ...fixture('now', 68), role: 'backup' as const };
  const draws = [0, 0.6, 0.3];
  const { line, notes } = simSeason(c, teamQuality, () => draws.shift() ?? 0.7);
  expect(line).toMatchObject({ games: 2, injuryGamesMissed: 7 });
  expect(notes).toContain('🚑 Missed 7 games hurt.');
  expect(notes).toContain('🪑 A backup season: 2 games of real action.');
  recordNflPlayedSeason(c, line);
  const replay = readNflCareerReplay(line as unknown as UsRow, NFL_SEASON)!;
  expect(replay.season.games.filter(game => !game.played)).toHaveLength(15);
  expect(replay.season.games.some(game => game.why === 'injured')).toBe(false);
  const view = render(<CareerSeasonReview career={c} sport={sport} onBack={() => {}} backLabel="Back to career" />);
  fireEvent.click(view.getByRole('button', { name: 'Review ' + line.year + ' season' }));
  fireEvent.click(view.getByRole('button', { name: /^Regular season$/ }));
  expect(view.getByText('Games missed with injury').nextElementSibling).toHaveTextContent(/^7$/);
});

it.each([undefined, 8, '7'])('keeps the real earlier result readable if the optional injury count is %s', value => {
  const c = fixture('now', 96);
  const draws = [0, 0.6];
  const { line } = simSeason(c, teamQuality, () => draws.shift() ?? 0.7);
  expect(line).toMatchObject({ games: 10, injuryGamesMissed: 7 });
  recordNflPlayedSeason(c, line);
  if (value === undefined) delete line.injuryGamesMissed;
  else Reflect.set(line, 'injuryGamesMissed', value);
  const initial = JSON.stringify({ c, phase: 'season', teamQuality, coach: null });
  localStorage.setItem(sport.saveKey, initial);
  const career = open();
  expect(career.getByRole('button', { name: 'Play the ' + c.year + ' season' })).toBeVisible();
  career.unmount();
  const replay = readNflCareerReplay(line as unknown as UsRow, NFL_SEASON)!;
  expect(replay.season.games).toHaveLength(17);
  const view = render(<CareerSeasonReview career={c} sport={sport} onBack={() => {}} backLabel="Back to career" />);
  fireEvent.click(view.getByRole('button', { name: 'Review ' + line.year + ' season' }));
  fireEvent.click(view.getByRole('button', { name: /^Regular season$/ }));
  expect(view.getByText('Passing yards')).toBeVisible();
  expect(view.queryByText('Games missed with injury')).toBeNull();
  expect(localStorage.getItem(sport.saveKey)).toBe(initial);
});
