import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => 'Tester' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: () => Promise.resolve([]) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: () => undefined }) }));

import CareerSeasonReview from '@/components/us-career/CareerSeasonReview';
import UsCareerBoard from '@/components/us-career/UsCareerBoard';
import { defaultAppearance } from '@/lib/soccerCareerAppearance';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { mlbEraTeamIds } from '@/lib/mlbMyCareer';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { nbaEraTeamIds } from '@/lib/nbaMyCareer';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { nflEraById } from '@/lib/nflMyCareer';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { nhlEraTeamIds } from '@/lib/nhlMyCareer';
import { readUsCareerChampionTeam, settleUsCareerChampion, usCareerChampionText } from '@/lib/usCareerChampion';
import { buildUsSeason, usPlayoffLay, type UsRow } from '@/lib/season/us';
import { NBA_SEASON } from '@/lib/season/nba';
import { NFL_SEASON } from '@/lib/season/nfl';
import { classicFinalFixtures, makeClassicFinal, reviewSave } from '@/test/fixtures/careerSeasonReview1008';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(.44);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function makeCareer(sport: UsCareerSport) {
  const pos = sport.create.defaultPos;
  const career = sport.startCareer('Champion Tester', pos, sport.create.archetypes[pos][0], Math.random, defaultAppearance(), 'now');
  Object.assign(career, { ovr: 65, pot: 90, health: 100, contractYears: 3, role: 'starter' });
  return career;
}

describe('My Career season champions', () => {
  it.each([
    [MLB_CAREER_SPORT, 'World Series'],
    [NBA_CAREER_SPORT, 'NBA'],
    [NFL_CAREER_SPORT, 'Super Bowl'],
    [NHL_CAREER_SPORT, 'Stanley Cup'],
  ] as const)('records and shows the $1 champion across reload', async (sport, title) => {
    const career = makeCareer(sport);
    localStorage.setItem(sport.saveKey, JSON.stringify({ c: career, phase: 'season', teamQuality: 39, coach: null }));
    const board = render(<MemoryRouter><UsCareerBoard sport={sport} /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: `Play the ${career.year} season` }));
    await waitFor(() => expect(document.querySelector('[data-season-reveal]')).toBeInTheDocument());
    const stored = localStorage.getItem(sport.saveKey);
    expect(stored).toBeTruthy();
    const saved = JSON.parse(stored!).c as UsCareerCore;
    const row = saved.seasons[0];
    expect(row.teamResult).not.toMatch(/^WON THE/);
    expect(row.championTeam).toBeTruthy();
    expect(row.championTeam).not.toBe(row.team);
    const shown = `Simulated ${title} champion: ${sport.teamLabelOf(row.championTeam!, saved.eraId)}`;
    expect(screen.getByText(shown)).toBeInTheDocument();
    board.unmount();

    render(<CareerSeasonReview career={saved} sport={sport} backLabel="Back to career" onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: `Review ${row.year} season` }));
    expect(screen.getByText(shown)).toBeInTheDocument();
    expect(localStorage.getItem(sport.saveKey)).toBe(stored);
  });

  it.each(classicFinalFixtures)('suppresses the losing club as saved $slug champion in Career Log', async fixture => {
    const { career, line, sport } = makeClassicFinal(fixture);
    expect(line).toMatchObject({ team: fixture.club, teamResult: fixture.result, championTeam: fixture.champion });
    const checkReview = async (state: UsCareerCore, champion?: string) => {
      const raw = reviewSave(state);
      localStorage.setItem(sport.saveKey, raw);
      const board = render(<MemoryRouter><UsCareerBoard sport={sport} /></MemoryRouter>);
      fireEvent.click(await screen.findByRole('button', { name: /Career Log/ }));
      fireEvent.click(await screen.findByRole('button', { name: `Review ${line.year} season` }));
      expect(document.querySelector('[data-season-result]')).toHaveTextContent(fixture.result);
      if (champion) expect(screen.getByText(`Simulated ${fixture.title} champion: ${sport.teamLabelOf(champion, state.eraId)}`)).toBeInTheDocument();
      else expect(screen.queryByText(/simulated .* champion/i)).toBeNull();
      expect(localStorage.getItem(sport.saveKey)).toBe(raw);
      board.unmount();
    };
    await checkReview(career, fixture.champion);
    const altered = structuredClone(career);
    const row = altered.seasons[0];
    row.championTeam = row.team;
    expect(row.championTeam).not.toBe(line.championTeam);
    await checkReview(altered);
    delete row.championTeam;
    await checkReview(altered);
  });

  it.each(classicFinalFixtures.filter(fixture => fixture.slug === 'nba' || fixture.slug === 'nfl'))(
    'keeps the final loss without assigning a replacement $slug champion in a contradictory record', fixture => {
      const { career, line, sport } = makeClassicFinal(fixture);
      const bind = fixture.slug === 'nba' ? NBA_SEASON : NFL_SEASON;
      const built = buildUsSeason(bind, career, line as UsRow, sport.teamLabelOf);
      if (!built.ok) throw new Error('The recorded season needs a named replay.');
      const lay = (row: UsCareerSeason) => usPlayoffLay(bind, row as UsRow, built.ctx, built.key)!.series;
      const original = lay(line);
      expect(original.at(-1)).toMatchObject({ opp: sport.teamLabelOf(fixture.champion, career.eraId), won: false });
      expect(original[0].opp).toBe(sport.teamLabelOf(fixture.firstOpponent, career.eraId));
      for (const championTeam of [line.team, fixture.firstOpponent]) {
        const conflicting = lay({ ...line, championTeam });
        expect(conflicting.at(-1)).toMatchObject({ slot: null, opp: bind.view.words.unnamed, won: false });
        expect(conflicting.slice(0, -1)).toEqual(original.slice(0, -1));
        expect(conflicting.map(({ won, games }) => ({ won, games }))).toEqual(original.map(({ won, games }) => ({ won, games })));
      }
      const earlier = { ...line };
      delete earlier.championTeam;
      expect(lay(earlier).at(-1)?.slot).not.toBeNull();
    },
  );

  it('does not invent a winner for an older season where no champion was saved', () => {
    const sport = MLB_CAREER_SPORT;
    const career = makeCareer(sport);
    const { line } = sport.simSeason(career, 39, Math.random);
    delete line.championTeam;
    const old = JSON.stringify(career);
    render(<CareerSeasonReview career={career} sport={sport} backLabel="Back to career" onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: `Review ${line.year} season` }));
    expect(screen.getByText(line.teamResult)).toBeInTheDocument();
    expect(screen.queryByText(/simulated .* champion/i)).toBeNull();
    expect(JSON.stringify(career)).toBe(old);
  });

  it.each([
    [MLB_CAREER_SPORT, 'y2004', 2004, 'HOU', 'Lost the World Series', ['ANA', 'OAK'], 'STL', mlbEraTeamIds('y2004')],
    [NBA_CAREER_SPORT, 'y2004', 2003, 'NOH', 'Lost the NBA Finals', ['SEA', 'LAL'], 'NJN', nbaEraTeamIds('y2004')],
    [NFL_CAREER_SPORT, 'y2005', 2005, 'STL', 'Lost the Super Bowl', ['SD', 'OAK'], 'SF', nflEraById('y2005').teams.map(team => team.abbr)],
    [NHL_CAREER_SPORT, 'y2006', 2006, 'ATL', 'Lost the Cup Final', ['PHX', 'VAN'], 'PIT', nhlEraTeamIds('y2006')],
  ] as const)('chooses an opponent from the opposite side of the throwback final ($4)', (sport, eraId, year, team, teamResult, opposite, same, pool) => {
    expect(pool).toEqual(expect.arrayContaining([...opposite, team, same]));
    const row = { team, teamResult, year };
    const candidate = settleUsCareerChampion(sport.slug, row, { eraId, name: 'Champion Tester' }, [team, ...opposite]);
    expect(candidate).toBeTruthy();
    expect(opposite).toContain(candidate);
    expect(settleUsCareerChampion(sport.slug, row, { eraId, name: 'Champion Tester' }, [team, same])).toBeUndefined();
    expect(readUsCareerChampionTeam(sport.slug, { ...row, championTeam: candidate }, eraId)).toBe(candidate);
    expect(readUsCareerChampionTeam(sport.slug, { ...row, championTeam: same }, eraId)).toBeNull();
  });

  it('retains a known championship in an older World Series winning season', () => {
    const { line } = MLB_CAREER_SPORT.simSeason(makeCareer(MLB_CAREER_SPORT), 95, () => .2);
    expect(line.teamResult).toBe('WON THE WORLD SERIES');
    expect(line.championTeam).toBe(line.team);
    const older: UsCareerSeason = { ...line };
    delete older.championTeam;
    expect(usCareerChampionText(MLB_CAREER_SPORT, older))
      .toBe(`Simulated World Series champion: ${MLB_CAREER_SPORT.teamLabelOf(line.team)}`);
  });
});
