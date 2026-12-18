import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UsCareerBoard from '@/components/us-career/UsCareerBoard';
import { filmPlays } from '@/lib/usCareerFilm';
import { keyedRng } from '@/lib/keyedRng';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NBA_ROTATION_CAMP } from '@/lib/nbaRotationCamp';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { defaultAppearance } from '@/lib/soccerCareerAppearance';
import {
  applyUsCareerDevelopmentStats, changeUsCareerDevelopment, prepareUsCareerDevelopment,
  settleUsCareerDevelopment, usCareerDevelopmentView,
} from '@/lib/usCareerDevelopment';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => 'Development Test Player' }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));

const sports: { sport: UsCareerSport; pos: string; team: string; stat: string; unchanged: string }[] = [
  { sport: NFL_CAREER_SPORT, pos: 'QB', team: 'BUF', stat: 'passYds', unchanged: 'ints' },
  { sport: NBA_CAREER_SPORT, pos: 'PG', team: 'LAL', stat: 'apg', unchanged: 'ppg' },
  { sport: NHL_CAREER_SPORT, pos: 'C', team: 'TOR', stat: 'assists', unchanged: 'goals' },
  { sport: MLB_CAREER_SPORT, pos: 'SP', team: 'DET', stat: 'so', unchanged: 'era' },
];

function opening<C extends UsCareerCore>(sport: UsCareerSport<C>, pos: string, team: string): C {
  const career = sport.startCareer('Development Test Player', pos, sport.create.archetypes[pos][0],
    keyedRng(`${sport.slug} development test`), defaultAppearance(), 'now');
  return Object.assign(career, { team, ovr: 79, pot: 94, health: 95, contractYears: 3, role: 'starter' });
}

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, 'random').mockReturnValue(0.42);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('US Career development', () => {
  it.each(sports)('$sport.label earns the trait, assigns it and applies only the chosen effect during real seasons', ({ sport, pos, team, stat, unchanged }) => {
    let c = opening(sport, pos, team);
    const original = c;
    for (const year of [original.year - 1, original.year]) {
      c = { ...c, year };
      for (const [step, play] of filmPlays(sport.slug, pos, year).entries()) {
        const action = { type: 'read', step, play, year, answer: 0 } as const;
        c = changeUsCareerDevelopment(c, sport.slug, action);
        expect(changeUsCareerDevelopment(c, sport.slug, action)).toBe(c);
        c = JSON.parse(JSON.stringify(c));
      }
    }
    expect(usCareerDevelopmentView(c, sport.slug)?.film.unlocked).toBe(true);
    expect(c.development?.points).toBe(3);
    const assign = (branch: 'primary' | 'secondary' | null) => ({ type: 'focus' as const, year: c.year, branch });
    const primary = changeUsCareerDevelopment(c, sport.slug, assign('primary'));
    const secondary = changeUsCareerDevelopment(primary, sport.slug, assign('secondary'));
    expect(usCareerDevelopmentView(primary, sport.slug)?.branches.map(b => b.boost)).toEqual([2, 0]);
    expect(usCareerDevelopmentView(secondary, sport.slug)?.branches.map(b => b.boost)).toEqual([0, 2]);
    expect(changeUsCareerDevelopment(secondary, sport.slug, assign(null))).toEqual(c);
    const seed = sport.slug + ' production with and without training';
    const play = (player: typeof c) => sport.simSeason(structuredClone(player), 76, keyedRng(seed), true).line;
    const ordinary = play(original);
    expect(play(c)).toEqual(ordinary);
    const improved = play(primary);
    expect(improved[stat]).toBeGreaterThan(ordinary[stat]);
    expect(improved[unchanged]).toBe(ordinary[unchanged]);
    expect(improved.games).toBe(ordinary.games);
    expect(improved.ovr).toBe(ordinary.ovr);
    expect(play(secondary)[stat]).toBe(ordinary[stat]);
    const retired = { ...primary, retired: true };
    expect(changeUsCareerDevelopment(retired, sport.slug, assign(null))).toBe(retired);
    const suspended = { ...primary, suspendedSeasons: 1 };
    expect(changeUsCareerDevelopment(suspended, sport.slug, assign(null))).toBe(suspended);
  });

  it.each(sports)('applies $sport.label training to the intended regular season stat', ({ sport, pos, team, stat, unchanged }) => {
    const career = opening(sport, pos, team);
    const trained = changeUsCareerDevelopment(career, sport.slug, { type: 'train', branch: 'primary' });
    const seed = `${sport.slug} production with and without training`;
    const baseline = sport.simSeason(structuredClone(career), 76, keyedRng(seed), true).line;
    const improved = sport.simSeason(structuredClone(trained), 76, keyedRng(seed), true).line;
    const empty = { ...trained, development: { ...trained.development!, ranks: { primary: 0, secondary: 0 } } };
    expect(sport.simSeason(structuredClone(empty), 76, keyedRng(seed), true).line).toEqual(baseline);
    expect(improved[stat]).toBeGreaterThan(baseline[stat]);
    expect(improved[unchanged]).toBe(baseline[unchanged]);
    expect(improved.games).toBe(baseline.games);
    expect(improved.ovr).toBe(baseline.ovr);
    expect(career.development).toBeUndefined();
  });

  it.each(sports)('saves $sport.label training and life choices, reloads, then banks a season receipt', async ({ sport, pos, team }) => {
    const career = opening(sport, pos, team);
    const read = (): UsCareerCore => JSON.parse(localStorage.getItem(sport.saveKey)!).c;
    localStorage.setItem(sport.saveKey, JSON.stringify({ c: career, phase: 'season', teamQuality: 76, coach: null }));
    const first = render(<MemoryRouter><UsCareerBoard sport={sport} inSeasonRating /></MemoryRouter>);
    const panel = screen.getByRole('button', { name: /Player development/ });
    fireEvent.click(panel);
    const skill = usCareerDevelopmentView(career, sport.slug)!.branches[0];
    fireEvent.click(screen.getByRole('button', { name: `Train ${skill.title}` }));
    expect(read().development).toMatchObject({ points: 0, ranks: { primary: 1, secondary: 0 } });
    expect(screen.getByRole('button', { name: `Train ${skill.title}` })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: 'Work with a mentor' }));
    expect(read().development?.life).toEqual({ year: career.year, plan: 'film' });
    expect(read().ovr).toBe(career.ovr);
    const selected = read().development;
    first.unmount();

    render(<MemoryRouter><UsCareerBoard sport={sport} inSeasonRating /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Player development/ }));
    expect(screen.getByRole('radio', { name: 'Work with a mentor' })).toBeChecked();
    expect(screen.getByText(/Rank 1\/3/)).toBeVisible();
    expect(read().development).toEqual(selected);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /^Play the \d+ season$/ })); });
    const played = read();
    expect(played.seasons).toHaveLength(1);
    expect(played.development).toMatchObject({ points: 2, ranks: { primary: 1, secondary: 0 },
      last: { year: career.year, notes: ['Work with a mentor: lost 4 health before camp.', 'Earned 2 development points.'] },
    });
    expect(played.development?.life).toBeUndefined();
  }, 20000);

  it('requires earlier ranks, caps ratings and points, and grants only one trait', () => {
    const { sport, pos, team } = sports[0];
    let c = opening(sport, pos, team);
    c = changeUsCareerDevelopment(c, sport.slug, { type: 'train', branch: 'primary' });
    expect(changeUsCareerDevelopment(c, sport.slug, { type: 'train', branch: 'primary' })).toBe(c);
    c.development = { ...c.development!, points: 5, ranks: { primary: 2, secondary: 2 } };
    c.ovr = 97;
    const specialized = changeUsCareerDevelopment(c, sport.slug, { type: 'train', branch: 'primary' });
    const view = usCareerDevelopmentView(specialized, sport.slug)!;
    expect(view.branches[0]).toMatchObject({ rank: 3, rating: 99, boost: 5.4, traitUnlocked: true });
    expect(view.branches[1].disabledReason).toMatch(/already has its trait/);
    expect(changeUsCareerDevelopment(specialized, sport.slug, { type: 'train', branch: 'secondary' })).toBe(specialized);

    const stats = { passYds: 5400, passTd: 30, ints: 10 };
    applyUsCareerDevelopmentStats(specialized, sport.slug, stats, 17);
    expect(stats.passYds).toBe(5450);
    expect(stats.ints).toBeLessThanOrEqual(10);
  });

  it('covers every offered position and carries traits into contested camp decisions', () => {
    for (const { sport, pos, team } of sports) {
      const initial = opening(sport, pos, team);
      for (const job of Object.keys(sport.create.archetypes)) {
        const branches = usCareerDevelopmentView({ ...initial, pos: job }, sport.slug)?.branches;
        expect(branches, `${sport.label} ${job}`).toHaveLength(2);
        expect(new Set(branches?.map(branch => branch.trait)).size).toBe(2);
      }
    }

    const nfl = opening(NFL_CAREER_SPORT, 'QB', 'BUF');
    const ordinary = { ...nfl, ovr: 76, role: 'backup' as const };
    const withTrait = { ...ordinary, development: {
      version: 1 as const, sport: 'nfl' as const, pos: 'QB', points: 0, ranks: { primary: 3, secondary: 0 },
    } };
    NFL_CAREER_SPORT.campBattle(ordinary, 82, () => 0.5);
    NFL_CAREER_SPORT.campBattle(withTrait, 82, () => 0.5);
    expect(ordinary.role).toBe('backup');
    expect(withTrait.role).toBe('starter');
    expect(withTrait.ovr).toBe(76);

    const nba = opening(NBA_CAREER_SPORT, 'PG', 'LAL');
    const prospect = { ...nba, ovr: 76, role: 'backup' as const, development: {
      version: 1 as const, sport: 'nba' as const, pos: 'PG', points: 0, ranks: { primary: 3, secondary: 0 },
    } };
    expect(NBA_ROTATION_CAMP.open(prospect, 82, () => 0.5)).toBe(true);
    const resumed = NBA_ROTATION_CAMP.view(structuredClone(prospect), 82);
    expect(resumed).toMatchObject({ rating: 78, ordinaryRole: 'starter', position: 'PG' });
  });

  it('settles the chosen tradeoff once with health, money, fans and bank caps', () => {
    const { sport, pos, team } = sports[1];
    const c = changeUsCareerDevelopment(opening(sport, pos, team), sport.slug, { type: 'life', plan: 'media' });
    c.fanbase = 99;
    c.netWorth = 2;
    c.development!.points = 5;
    const health = c.health;
    const delta = prepareUsCareerDevelopment(c, sport.slug);
    expect(delta).toBe(-6);
    expect(c.health).toBe(health - 6);
    const line: UsCareerSeason = { year: c.year, team, age: c.age, ovr: c.ovr, games: 30, awards: [], teamResult: 'Missed the playoffs', salary: c.salary };
    c.seasons.push(line);
    expect(settleUsCareerDevelopment(c, sport.slug, line, delta)).toContain('Media work added $0.2M to your balance and raised your fanbase by 1.');
    expect(c).toMatchObject({ fanbase: 100, netWorth: 2.2, development: { points: 5 } });
    expect(settleUsCareerDevelopment(c, sport.slug, line, delta)).toEqual([]);
    expect(c.netWorth).toBe(2.2);
  });
});
