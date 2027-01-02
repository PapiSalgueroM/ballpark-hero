import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_CLUBS, type CareerState } from '@/lib/soccerCareerEngine';
import type { DerivedGame, SeasonEvent } from '@/lib/season/core';
import { soccerVisibleStats } from '@/lib/season/soccerLiveRating';
import { MatchClock } from '@/components/season-centre/MatchClock';
import { SoccerMatchStats } from '@/components/soccer-career/SoccerMatchStats';
import SoccerSeasonCentre from '@/components/soccer-career/SoccerSeasonCentre';
import { cupSeason, clubCampaign } from './fixtures/soccerSeasonCompetitions1173';

const goal: SeasonEvent = { min: 16, kind: 'goal', side: 'us', pts: 1 };
const assist: SeasonEvent = { min: 16, kind: 'assist', side: 'us', mine: true };
const chance: SeasonEvent = { min: 53, kind: 'goal', side: 'us', mine: true, pts: 1 };
const against: SeasonEvent = { min: 78, kind: 'goal', side: 'them', pts: 1 };
const match: DerivedGame = {
  md: 1, opp: 0, home: true, us: 2, them: 1, fixed: false, played: true, started: true,
  events: [goal, assist, chance, against], line: { goals: 1, assists: 1, rating: 8.4 },
};
const source = JSON.stringify(match);
const onHold = vi.fn();
const onFullTime = vi.fn();
function fixture(stepRequest: number | undefined, holdAt?: number, active = true, game = match) {
  return <StrictMode>
    <MatchClock game={game} usName="Home" themName="Away" clock={{ length: 90, label: String, words: e => e.kind }}
      speed={1} paused={false} reduced active={active} onFullTime={onFullTime} onHold={onHold} holdAt={holdAt} stepRequest={stepRequest}
      stage={({ shown }) => <SoccerMatchStats game={game} minute={shown} role="ATT" />} />
  </StrictMode>;
}
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('seasonCentre:help', '1');
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion'), media: query, addEventListener() {}, removeEventListener() {} }));
  onHold.mockReset();
  onFullTime.mockReset();
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Soccer Career manual match playback', () => {
  it('stops before a playable moment, applies the changed feed once and respects inactive tabs', () => {
    const view = render(fixture(0, 53));
    const clock = view.container.querySelector('[data-match-clock]')!;
    const at = (minute: number, score: string) => {
      expect(clock).toHaveAttribute('data-minute', String(minute));
      expect(clock).toHaveAttribute('data-score', score);
    };
    at(0, '0-0');
    fireEvent.click(screen.getByText('Your stats'));
    view.rerender(fixture(1, 53));
    at(16, '1-0');
    expect(screen.getByText('Assists').nextElementSibling).toHaveTextContent('1');
    expect(screen.getByText('Goals').nextElementSibling).toHaveTextContent('0');
    expect(screen.queryByText('8.4')).toBeNull();
    view.rerender(fixture(2, 53, false));
    view.rerender(fixture(2, 53));
    at(16, '1-0');
    view.rerender(fixture(3, 53));
    at(52, '1-0');
    expect(onHold).toHaveBeenCalledTimes(1);
    const changed = { ...match, us: 1, events: [goal, assist, against], line: { goals: 0, assists: 1, rating: 6.9 } };
    view.rerender(fixture(3, undefined, true, changed));
    at(52, '1-0');
    view.rerender(fixture(4, undefined, true, changed));
    at(78, '1-1');
    expect(screen.getByText('Goals').nextElementSibling).toHaveTextContent('0');
    expect(screen.queryByText('6.9')).toBeNull();
    expect(onFullTime).not.toHaveBeenCalled();
    view.rerender(fixture(5, undefined, true, changed));
    at(90, '1-1');
    expect(screen.getByText('6.9')).toBeVisible();
    expect(view.container.querySelector('details')).toHaveAttribute('open');
    view.rerender(fixture(6, undefined, true, changed));
    expect(onFullTime).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(match)).toBe(source);
  });
  it('takes a scoreless game to the whistle and resumes automatic results from a step', () => {
    const view = render(fixture(0, undefined, true, { ...match, events: [], us: 0, them: 0 }));
    view.rerender(fixture(1, undefined, true, { ...match, events: [], us: 0, them: 0 }));
    expect(onFullTime).toHaveBeenCalledTimes(1);
    view.unmount();
    const replay = render(fixture(0));
    replay.rerender(fixture(1));
    replay.rerender(fixture(undefined));
    expect(replay.container.querySelector('[data-match-clock]')).toHaveAttribute('data-score', '2-1');
    expect(onFullTime).toHaveBeenCalledTimes(2);
  });
  it('isolates substitute minutes, own goals, the dismissal itself and an injury from post-exit scoring', () => {
    const sub: DerivedGame = { ...match, started: false, onAt: 47, offAt: 67, events: [goal, assist,
      { ...chance, min: 49, kind: 'yellow' }, { ...against, min: 50, ownGoalBy: 'you' }, chance,
      { ...goal, min: 55, ownGoalBy: 'opponent', mine: true }, { ...goal, min: 67 },
      { ...chance, min: 67, kind: 'red' }, against] };
    expect(soccerVisibleStats(sub, 46)).toBeNull();
    expect(soccerVisibleStats({ ...sub, played: false }, 90)).toBeNull();
    expect(soccerVisibleStats(sub, 49)).toMatchObject({ minutes: 3, yellows: 1, goals: 0, assists: 0, ownGoals: 0, off: false });
    expect(soccerVisibleStats(sub, 67)).toEqual({
      minutes: 20, goals: 1, assists: 0, ownGoals: 1, scored: 2, conceded: 1, yellows: 1, reds: 1, injured: false, off: true,
    });
    expect(soccerVisibleStats(sub, 90)).toEqual(soccerVisibleStats(sub, 67));
    const injured = { ...sub, events: sub.events.map(e => e.kind === 'red' ? { ...e, kind: 'injury' } : e) };
    expect(soccerVisibleStats(injured, 90)).toMatchObject({ injured: true, reds: 0, off: true });
  });
  it('keeps the actual manual clock and open stats across cup tabs, then resumes without rewriting the season', () => {
    const row = { ...cupSeason, goals: 30, assists: 18 };
    const career = {
      playerName: 'Competition fixture', position: 'ST', seasons: [row], awards: [], events: [],
      overall: 85, age: row.age, currentClub: row.club, currentClubCountry: row.clubCountry,
      currentClubTier: row.clubTier, currentClubColor: '#ef4444', phase: 'season_summary',
      pendingSummary: row, pendingBallonDor: null, lastUCLResult: { ...clubCampaign, playerGoals: 1 },
      phone: { world: { year: row.year, leagues: {}, ucl: '' } },
    } as unknown as CareerState;
    const before = JSON.stringify(career);
    const view = render(<MemoryRouter><SoccerSeasonCentre career={career} clubs={FALLBACK_CLUBS} row={row} mode="watch" offer={false} onClose={() => {}} /></MemoryRouter>);
    fireEvent.click(screen.getByText(/Step through events/));
    const clock = view.container.querySelector('[data-match-clock]')!;
    expect(clock).toHaveAttribute('data-minute', '0');
    fireEvent.click(screen.getByText('Your stats'));
    fireEvent.click(screen.getByText('Next event'));
    const minute = Number(clock.getAttribute('data-minute'));
    expect(minute).toBeGreaterThan(0);
    expect(minute).toBeLessThan(90);
    fireEvent.click(screen.getByRole('button', { name: 'FA Cup' }));
    fireEvent.click(screen.getByRole('button', { name: 'Premier League' }));
    expect(view.container.querySelector('[data-match-clock]')).toBe(clock);
    expect(clock).toHaveAttribute('data-minute', String(minute));
    expect(clock.querySelector('details')).toHaveAttribute('open');
    fireEvent.click(screen.getByText('▶ Resume'));
    expect(clock).toHaveAttribute('data-minute', '90');
    expect(JSON.stringify(career)).toBe(before);
  });
});
