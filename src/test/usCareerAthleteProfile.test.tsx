import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import NbaMyCareerBoard from '@/components/nba-my-career/NbaMyCareerBoard';
import NflMyCareerBoard from '@/components/nfl-my-career/NflMyCareerBoard';
import MlbMyCareerBoard from '@/components/mlb-my-career/MlbMyCareerBoard';
import NhlMyCareerBoard from '@/components/nhl-my-career/NhlMyCareerBoard';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { classicUsCareerAthleteProfile } from '@/lib/simulationAthleteProfile';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const fixtures = JSON.parse(readFileSync('scripts/data/usBoardFixture.json', 'utf8')).sports as Record<string, { saves: { mid: string } }>;
const games = [
  { sport: NFL_CAREER_SPORT, Board: NflMyCareerBoard, slug: 'nfl', expected: 'Burner' },
  { sport: NBA_CAREER_SPORT, Board: NbaMyCareerBoard, slug: 'nba', expected: 'Bucket Getter' },
  { sport: MLB_CAREER_SPORT, Board: MlbMyCareerBoard, slug: 'mlb', expected: 'Five-Tool Freak' },
  { sport: NHL_CAREER_SPORT, Board: NhlMyCareerBoard, slug: 'nhl', expected: 'Offensive Defenseman' },
] as const;

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

it.each(games)('opens the $slug My Player profile from admitted legacy and earlier-format saves', async ({ sport, Board, slug, expected }) => {
  const original = fixtures[slug].saves.mid;
  const { c } = JSON.parse(original);
  expect(c.worldId).toBeUndefined();
  const profile = {
    name: c.name, age: c.age, position: c.pos, overall: c.ovr,
  };

  const positions = sport.create.archetypes[c.pos].map(style => style.id);
  const siblingStyle = Object.entries(sport.create.archetypes)
    .flatMap(([position, styles]) => position === c.pos ? [] : styles)
    .find(style => !positions.includes(style.id));
  if (!siblingStyle) throw new Error('The control must use a real style available to a sibling position.');
  expect(siblingStyle.id).not.toBe(c.archetype.id);
  const wrongStyle = JSON.parse(original);
  wrongStyle.c.archetype = { ...wrongStyle.c.archetype, id: siblingStyle.id, label: siblingStyle.label };
  const missingStyle = JSON.parse(original);
  delete missingStyle.c.archetype.id;

  expect(classicUsCareerAthleteProfile({ ...c, archetype: { ...c.archetype, label: 'Untrusted saved label' } }, sport.create))
    .toEqual({ ...profile, playingStyle: expected });
  for (const [bytes, label] of [
    [original, expected],
    [JSON.stringify(wrongStyle), null],
    [JSON.stringify(missingStyle), null],
  ] as const) {
    localStorage.setItem(sport.saveKey, bytes);
    const view = render(<MemoryRouter><Board /></MemoryRouter>);
    const tile = await view.findByRole('button', { name: /My Player/ });
    const put = vi.spyOn(Storage.prototype, 'setItem');
    const remove = vi.spyOn(Storage.prototype, 'removeItem');
    const rng = vi.spyOn(Math, 'random');
    const entropy = vi.spyOn(crypto, 'getRandomValues');
    fireEvent.click(tile);
    const identity = view.getByText(`${profile.name} · ${profile.position} · age ${profile.age}`, { exact: true });
    const card = within(identity.parentElement!);
    expect(card.getByText(String(profile.overall), { exact: true })).toBeVisible();
    const playingStyle = card.queryByText(/^Playing style/);
    if (label) expect(playingStyle).toHaveTextContent(`Playing style · ${label}`);
    else expect(playingStyle).toBeNull();
    expect(put.mock.calls.some(([key]) => key === sport.saveKey)).toBe(false);
    expect(remove.mock.calls.some(([key]) => key === sport.saveKey)).toBe(false);
    expect(rng).not.toHaveBeenCalled();
    expect(entropy).not.toHaveBeenCalled();
    expect(localStorage.getItem(sport.saveKey)).toBe(bytes);
    view.unmount();
    put.mockRestore();
    remove.mockRestore();
    rng.mockRestore();
    entropy.mockRestore();
  }
});
