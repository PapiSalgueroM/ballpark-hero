import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CareerSeasonReview from '@/components/us-career/CareerSeasonReview';
import UsCareerBoard from '@/components/us-career/UsCareerBoard';
import UsSeasonCentre from '@/components/us-career/season/UsSeasonCentre';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { buildUsSeason, usPlayoffLay, type UsRow } from '@/lib/season/us';
import { defaultAppearance } from '@/lib/soccerCareerAppearance';
import { settleUsCareerChampion, usCareerChampionLabel } from '@/lib/usCareerChampion';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => 'Season Test' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: () => Promise.resolve([]) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: () => undefined }) }));

const sports: { sport: UsCareerSport; team: string; loss: string; win: string; poGames: number }[] = [
  { sport: MLB_CAREER_SPORT, team: 'DET', loss: 'Lost the World Series', win: 'WON THE WORLD SERIES', poGames: 20 },
  { sport: NBA_CAREER_SPORT, team: 'BOS', loss: 'Lost the NBA Finals', win: 'WON THE NBA FINALS', poGames: 20 },
  { sport: NFL_CAREER_SPORT, team: 'BUF', loss: 'Lost the Super Bowl', win: 'WON THE SUPER BOWL', poGames: 4 },
  { sport: NHL_CAREER_SPORT, team: 'TOR', loss: 'Lost the Cup Final', win: 'WON THE STANLEY CUP', poGames: 20 },
];

function startCareer(sport: UsCareerSport, team: string) {
  const pos = sport.create.defaultPos;
  const career = sport.startCareer('Season Test', pos, sport.create.archetypes[pos][0], () => 0.4, defaultAppearance(), 'now');
  Object.assign(career, { team, ovr: 70, pot: 90, health: 100, contractYears: 3, role: 'starter' });
  return career;
}

const row = (team: string, teamResult: string, poGames: number): UsRow =>
  ({ year: 2026, team, age: 24, ovr: 80, games: 50, awards: [], teamResult, salary: 8, poGames });

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(0.4);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('shared My Career champions', () => {
  it.each(sports)('shows and saves the $sport.label champion when the athlete plays a season', async ({ sport, team }) => {
    const career = startCareer(sport, team);
    localStorage.setItem(sport.saveKey, JSON.stringify({ c: career, phase: 'season', teamQuality: 75, coach: null }));
    const board = render(<MemoryRouter><UsCareerBoard sport={sport} /></MemoryRouter>);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Play the \d+ season$/ })); });
    const raw = localStorage.getItem(sport.saveKey)!;
    const saved = JSON.parse(raw).c as UsCareerCore;
    const played = saved.seasons[0];
    expect(played.championTeam).toBeDefined();
    const champion = sport.teamLabelOf(played.championTeam!, career.eraId);
    expect(screen.getByText(`Champion in this career: ${champion}`)).toBeInTheDocument();
    board.unmount();

    render(<CareerSeasonReview career={JSON.parse(raw).c} sport={sport} backLabel="Back" onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: `Review ${played.year} season` }));
    expect(screen.getByText('Champion in this career')).toBeInTheDocument();
    expect(screen.getByText(champion)).toBeInTheDocument();
    expect(localStorage.getItem(sport.saveKey)).toBe(raw);
  });

  it.each(sports)('agrees with $sport.label title and runner-up outcomes', async ({ sport, team, loss, win, poGames }) => {
    const career = startCareer(sport, team);
    const runnerUp = row(team, loss, poGames);
    const title = row(team, win, poGames);
    const before = JSON.stringify(runnerUp);
    expect(usCareerChampionLabel(sport, career.eraId, runnerUp)).toBeNull();
    expect(usCareerChampionLabel(sport, career.eraId, title)).toBe(sport.teamLabelOf(team, career.eraId));
    expect(JSON.stringify(runnerUp)).toBe(before);
    expect(title.championTeam).toBeUndefined();

    const random = vi.mocked(Math.random);
    random.mockClear();
    settleUsCareerChampion(sport, career, runnerUp);
    settleUsCareerChampion(sport, career, title);
    expect(random).not.toHaveBeenCalled();
    expect(title.championTeam).toBe(team);
    expect(runnerUp.championTeam).toBeDefined();
    expect(runnerUp.championTeam).not.toBe(team);
    expect(sport.preDraft('now').teamIds()).toContain(runnerUp.championTeam);

    const viewer = await sport.loadSeasonCentre?.();
    if (!viewer || 'prepare' in viewer) return;
    const saved = JSON.parse(JSON.stringify(runnerUp)) as UsRow;
    const built = buildUsSeason(viewer, { ...career, pos: sport.slug === 'mlb' ? 'SP' : career.pos }, saved, sport.teamLabelOf);
    if (built.ok === false) throw new Error(built.line);
    const lay = usPlayoffLay(viewer, saved, built.ctx, built.key);
    expect(lay?.series.at(-1)).toMatchObject({ won: false, opp: sport.teamLabelOf(saved.championTeam!, career.eraId) });
    expect(lay?.series.slice(0, -1).every(series => series.won)).toBe(true);
  });

  it('shows the saved World Series champion when an MLB playoffs-only replay ends', async () => {
    const sport = MLB_CAREER_SPORT;
    const career = startCareer(sport, 'NYY');
    const saved = row('NYY', 'Lost the World Series', 20);
    settleUsCareerChampion(sport, career, saved);
    const champion = usCareerChampionLabel(sport, career.eraId, saved);
    render(<MemoryRouter><UsSeasonCentre sport={sport} career={career} row={saved} playoffsOnly onClose={() => {}} /></MemoryRouter>);
    await screen.findByRole('dialog', { name: 'Playoff replay' });
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    for (let game = 1; game <= 20; game += 1) {
      expect(screen.queryByText(`Champion in this career: ${champion}`)).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Show game result' }));
      if (game < 20) fireEvent.click(screen.getByRole('button', { name: 'Next playoff game' }));
    }
    expect(screen.getByText('Lost the World Series')).toBeInTheDocument();
    expect(screen.getByText(`Champion in this career: ${champion}`)).toBeInTheDocument();
  });

  it('keeps the champion out of teams eliminated earlier in the playoffs', async () => {
    const sport = NBA_CAREER_SPORT;
    const career = startCareer(sport, 'BOS');
    const season = row('BOS', 'Lost the Conference Finals', 17);
    const bind = await sport.loadSeasonCentre!();
    if ('prepare' in bind) throw new Error('NBA must have a named playoff path');
    const built = buildUsSeason(bind, career, season, sport.teamLabelOf);
    if (built.ok === false) throw new Error(built.line);
    const legacy = usPlayoffLay(bind, season, built.ctx, built.key)!;
    const eliminated = legacy.series[0].slot!;
    const champion = built.ctx.order[eliminated];
    const held = usPlayoffLay(bind, { ...season, championTeam: champion }, built.ctx, built.key)!;
    expect(legacy.series[0]).toMatchObject({ won: true, slot: eliminated });
    expect(held.series.some(series => series.won && series.slot === eliminated)).toBe(false);
    expect(held.series.map(series => [series.round, series.won, series.games])).toEqual(
      legacy.series.map(series => [series.round, series.won, series.games]),
    );
  });

  it('keeps unfinished, unsupported and invalid saved outcomes honest', () => {
    const { sport, team, loss } = sports[0];
    const career = startCareer(sport, team);
    const historical = { ...row('NYY', loss, 20), year: 2004 };
    const suspended: UsCareerSeason = { ...row(team, 'SUSPENDED', 0), games: 0 };
    settleUsCareerChampion(sport, { ...career, eraId: 'y2004' }, historical);
    settleUsCareerChampion(sport, career, suspended);
    expect(historical.championTeam).toBeUndefined();
    expect(suspended.championTeam).toBeUndefined();
    expect(usCareerChampionLabel(sport, career.eraId, { ...row(team, loss, 20), championTeam: team })).toBeNull();
    expect(usCareerChampionLabel(sport, career.eraId, { ...row(team, loss, 20), championTeam: 'BOS' })).toBeNull();
    expect(usCareerChampionLabel(sport, career.eraId, { ...row(team, loss, 20), championTeam: 'INVALID' })).toBeNull();
  });
});
