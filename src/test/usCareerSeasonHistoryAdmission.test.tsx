import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import UsCareerBoard from '@/components/us-career/UsCareerBoard';
import { defaultAppearance } from '@/lib/soccerCareerAppearance';
import { MLB_CAREER_SPORT } from '@/lib/mlbCareerSport';
import { NBA_CAREER_SPORT } from '@/lib/nbaCareerSport';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { NHL_CAREER_SPORT } from '@/lib/nhlCareerSport';
import { readableUsCareerSeasonHistory } from '@/lib/usCareerSeasonHistory';
import type { UsCareerSport } from '@/lib/usCareerSport';
import { keyedStream } from '@/test/helpers/usCareerDrive';

const calls = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('@/lib/brokenSaveRecovery', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/brokenSaveRecovery')>(), openGame: calls.open,
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {}, SUPABASE_URL: 'https://fixture.invalid', SUPABASE_PUBLISHABLE_KEY: 'fixture-public-key' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null, refreshProfile: vi.fn() }) }));
vi.mock('@/lib/completions', () => ({ recordCompletion: vi.fn(), recordActivity: vi.fn(), getCurrentPlayerName: () => null }));
vi.mock('@/lib/badges', () => ({ getNewlyEarnedBadges: async () => [] }));

const historic = JSON.parse(readFileSync('scripts/data/usBoardFixture.json', 'utf8')).sports;
const earlyNba = JSON.parse(readFileSync('src/test/fixtures/nbaOldSaves1103.json', 'utf8')).entries
  .find((entry: { key: string }) => entry.key === 'board:mid').save;
const unreadable = /season history could not be read/;

beforeEach(() => {
  localStorage.clear();
  calls.open.mockClear();
  vi.spyOn(Math, 'random').mockReturnValue(0.44);
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function mount(sport: UsCareerSport) {
  return render(<MemoryRouter initialEntries={[`/${sport.gameSlug}`]}><UsCareerBoard sport={sport} /></MemoryRouter>);
}

function recordCareer(sport: UsCareerSport, pos: string) {
  const rng = keyedStream(`history admission ${sport.slug}`);
  const c = sport.startCareer('Casey Miles', pos, sport.create.archetypes[pos][0], rng, defaultAppearance(), 'now');
  for (let season = 0; season < 2; season++) {
    Object.assign(c, { role: 'starter', ovr: 75, pot: 95, health: 100, contractYears: 4 });
    sport.simSeason(c, 80, rng);
    sport.progress(c, rng);
  }
  Object.assign(c, { pendingRivalryEvent: null, pendingRivalryChoice: null, summer: undefined });
  return { c, phase: 'season', teamQuality: 80, coach: null };
}

const sports = [
  { sport: NBA_CAREER_SPORT, pos: 'PG', stat: 'ppg', missing: 'mpg' },
  { sport: MLB_CAREER_SPORT, pos: 'RF', stat: 'hr', missing: 'poEra' },
  { sport: NFL_CAREER_SPORT, pos: 'QB', stat: 'passYds', missing: 'fgMade' },
  { sport: NHL_CAREER_SPORT, pos: 'C', stat: 'points', missing: 'svpct' },
] satisfies { sport: UsCareerSport; pos: string; stat: string; missing: string }[];

for (const { sport, pos, stat, missing } of sports) {
  it(`${sport.slug} restores a genuine earlier career and records a normal turn from a current career`, async () => {
    for (const raw of Object.values(historic[sport.slug].saves) as string[]) {
      expect(readableUsCareerSeasonHistory(JSON.parse(raw).c.seasons, sport.slug)).toBe(true);
    }
    const oldRaw = sport.slug === 'nba' ? JSON.stringify({ c: earlyNba, phase: 'season', teamQuality: 80 })
      : historic[sport.slug].saves.mid;
    const oldCareer = JSON.parse(oldRaw).c;
    expect(oldCareer.seasons.length).toBeGreaterThan(0);
    expect(oldCareer.seasons.some((season: Record<string, unknown>) => !(missing in season))).toBe(true);
    localStorage.setItem(sport.saveKey, oldRaw);
    const writes = vi.spyOn(Storage.prototype, 'setItem').mockClear();
    const old = mount(sport);
    await old.findByRole('button', { name: /^Play the \d+ season$/ });
    await old.findByText(/^Career so far:/);
    expect(localStorage.getItem(sport.saveKey)).toBe(oldRaw);
    expect(writes.mock.calls.some(([key]) => key === sport.saveKey)).toBe(false);
    old.unmount();

    const current = recordCareer(sport, pos);
    const before = current.c.seasons.slice();
    localStorage.setItem(sport.saveKey, JSON.stringify(current));
    const view = mount(sport);
    fireEvent.click(await view.findByRole('button', { name: /^Play the \d+ season$/ }));
    await waitFor(() => {
      const accepted = JSON.parse(localStorage.getItem(sport.saveKey)!);
      expect(accepted.c.seasons).toHaveLength(before.length + 1);
      expect(accepted.c.seasons.slice(0, -1)).toEqual(before);
      expect(readableUsCareerSeasonHistory(accepted.c.seasons, sport.slug)).toBe(true);
    });
  });

  it(`${sport.slug} holds real saves with a null season or a numeric-string stat in recovery`, async () => {
    const original = recordCareer(sport, pos);
    const otherKey = sports.find(entry => entry.sport !== sport)!.sport.saveKey;
    localStorage.setItem(otherKey, 'sibling save bytes');
    for (const corrupt of [
      (career: { seasons: unknown[] }) => { career.seasons[0] = null; },
      (career: { seasons: unknown[] }) => {
        const latest = career.seasons.at(-1) as Record<string, unknown>;
        expect(typeof latest[stat]).toBe('number');
        latest[stat] = String(latest[stat]);
      },
    ]) {
      const changed = structuredClone(original);
      corrupt(changed.c);
      const raw = JSON.stringify(changed);
      expect(raw).not.toBe(JSON.stringify(original));
      localStorage.setItem(sport.saveKey, raw);
      const writes = vi.spyOn(Storage.prototype, 'setItem').mockClear();
      const deletes = vi.spyOn(Storage.prototype, 'removeItem').mockClear();
      const view = mount(sport);
      expect(await view.findByRole('alert')).toHaveTextContent(unreadable);
      expect(view.queryByRole('button', { name: /^Play the \d+ season$/ })).toBeNull();
      expect(view.getByRole('button', { name: 'Back up save and start fresh' })).toBeEnabled();
      expect(localStorage.getItem(sport.saveKey)).toBe(raw);
      expect(localStorage.getItem(otherKey)).toBe('sibling save bytes');
      expect(writes).not.toHaveBeenCalled();
      expect(deletes).not.toHaveBeenCalled();
      view.unmount();
    }
  });
}

it('only backs up the refused save when it still matches the version the player saw', async () => {
  const sport = NBA_CAREER_SPORT;
  const invalid = recordCareer(sport, 'PG');
  invalid.c.seasons[0] = null;
  const raw = JSON.stringify(invalid);
  localStorage.setItem(sport.saveKey, raw);
  const first = mount(sport);
  const backup = await first.findByRole('button', { name: 'Back up save and start fresh' });
  const replacement = JSON.stringify(recordCareer(sport, 'PG'));
  localStorage.setItem(sport.saveKey, replacement);
  fireEvent.click(backup);
  expect(await first.findByText(/changed in another tab/)).toBeVisible();
  expect(localStorage.getItem(sport.saveKey)).toBe(replacement);
  expect(Object.keys(localStorage).filter(key => key.startsWith(`${sport.saveKey}.broken-`))).toEqual([]);
  expect(calls.open).not.toHaveBeenCalled();
  first.unmount();

  localStorage.setItem(sport.saveKey, raw);
  const again = mount(sport);
  fireEvent.click(await again.findByRole('button', { name: 'Back up save and start fresh' }));
  await waitFor(() => expect(calls.open).toHaveBeenCalledWith('/nba-my-career'));
  const copies = Object.keys(localStorage).filter(key => key.startsWith(`${sport.saveKey}.broken-`));
  expect(copies).toHaveLength(1);
  expect(localStorage.getItem(copies[0])).toBe(raw);
  expect(localStorage.getItem(sport.saveKey)).toBeNull();
});
