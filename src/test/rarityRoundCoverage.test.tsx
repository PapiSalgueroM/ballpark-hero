import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RarityRound from '@/pages/RarityRound';
import { CATEGORIES, scoreRound } from '@/lib/rarityRound';

const daily = vi.hoisted(() => ({ id: 'nationality-netherlands', searches: [] as string[] }));

vi.mock('@/lib/rarityRound', async original => {
  const real = await original<typeof import('@/lib/rarityRound')>();
  return { ...real, pickDailyCategories: () => real.CATEGORIES.filter(category => category.id === daily.id) };
});

vi.mock('@/integrations/supabase/client', () => {
  const tables: Record<string, Record<string, string | number>[]> = {
    player_nationality_peaks: [
      { player_name: 'Virgil van Dijk', nationality: 'Netherlands', peak_value_usd: 108_000_000 },
      { player_name: 'Portugal Fixture', nationality: 'Portugal', peak_value_usd: 30_000_000 },
    ],
    player_position_peaks: [
      { player_name: 'Striker Fixture', position: 'Centre-Forward', peak_value_usd: 15_000_000 },
      { player_name: 'Left Fixture', position: 'Left Winger', peak_value_usd: 20_000_000 },
      { player_name: 'Oleksandr Pikhalyonok', position: 'Central Midfield', peak_value_usd: 5_000_000 },
    ],
    player_market_values: [
      { player_name: 'Virgil van Dijk', name_folded: 'virgil van dijk', nationality: 'Netherlands', market_value_usd: 108_000_000, club: 'Liverpool FC' },
      { player_name: 'Paolo Maldini', name_folded: 'paolo maldini', market_value_usd: 3_000_000, club: 'AC Milan' },
      { player_name: 'Kaká', name_folded: 'kaka', market_value_usd: 76_000_000, club: 'AC Milan' },
      { player_name: 'Milan Fixture', name_folded: 'milan fixture', market_value_usd: 20_000_000, club: 'AC Milan' },
      { player_name: 'Oleksandr Pikhalyonok', name_folded: 'oleksandr pikhalyonok', position: 'Central Midfield', market_value_usd: 5_000_000 },
      { player_name: 'Enzo Fernández', name_folded: 'enzo fernandez', market_value_usd: 97_000_000 },
      { player_name: 'Lower Fixture', name_folded: 'lower fixture', market_value_usd: 99_999_999 },
    ],
    player_peak_values: [
      { player_name: 'Top Fixture', peak_value_usd: 200_000_000 },
      { player_name: 'Jamal Musiala', peak_value_usd: 151_000_000 },
      { player_name: 'Lower Fixture', peak_value_usd: 99_999_999 },
      { player_name: 'Enzo Fernández', peak_value_usd: 97_000_000 },
      { player_name: 'Julián Alvarez', peak_value_usd: 108_000_000 },
    ],
    ballon_dor: [1971, 1973, 1974].map(year => ({
      player_name: 'Johan Cruyff', nationality: 'Netherlands', rank: 1, award_type: 'Men', year,
    })),
  };
  return {
    supabase: {
      from(table: string) {
        let rows = tables[table] ?? [];
        const builder = {
          select: () => builder,
          order: () => builder,
          limit: () => builder,
          range: () => builder,
          abortSignal: () => builder,
          or: (filter: string) => {
            rows = rows.filter(row => filter.includes('club.eq."' + row.club + '"'));
            return builder;
          },
          gte: (column: string, value: number) => {
            rows = rows.filter(row => Number(row[column]) >= value);
            return builder;
          },
          eq: (column: string, value: string | number) => {
            rows = rows.filter(row => row[column] === value);
            return builder;
          },
          in: (column: string, values: (string | number)[]) => {
            rows = rows.filter(row => values.includes(row[column]));
            return builder;
          },
          ilike: (column: string, pattern: string) => {
            daily.searches.push(pattern);
            rows = rows.filter(row => String(row[column]).toLowerCase().includes(pattern.replace(/%/g, '').toLowerCase()));
            return builder;
          },
          then: (resolve: (value: { data: typeof rows; error: null }) => unknown) => resolve({ data: rows, error: null }),
        };
        return builder;
      },
    },
  };
});
vi.mock('@/components/game/GameShell', () => ({
  GameShell: ({ children, headerExtra }: { children: ReactNode; headerExtra: ReactNode }) => <>{headerExtra}{children}</>,
}));
vi.mock('@/components/game/HowToPlayPopover', () => ({
  HowToPlayPopover: ({ children, title }: { children: ReactNode; title: string }) => <section aria-label={title}>{children}</section>,
}));
vi.mock('@/components/game/GameNav', () => ({ GameNav: () => null }));
vi.mock('@/components/game/ResultScreen', () => ({ ResultScreen: () => null }));
vi.mock('@/components/ads/AdBanner', () => ({ default: () => null }));
vi.mock('@/components/seo/PageSeo', () => ({ default: () => null }));
vi.mock('@/components/seo/GameSeoContent', () => ({ default: () => null }));
vi.mock('@/hooks/useGameCompletion', () => ({ useGameCompletion: () => undefined }));

async function start(category: string) {
  daily.id = category;
  render(<RarityRound />);
  return screen.findByPlaceholderText('Search for a player...');
}

const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });
const lock = () => screen.getByRole('button', { name: 'Lock in answer' });

afterEach(() => {
  cleanup();
  daily.searches.length = 0;
  localStorage.clear();
});

describe('Rarity Round pool coverage', () => {
  it.each([
    ['nationality-portugal', 'varela', 'Cardoso Varela'],
    ['position-left-winger', 'cardoso', 'Cardoso Varela'],
    ['club-liverpool', 'dalglish', 'Kenny Dalglish'],
    ['position-forward', 'kenny', 'Kenny Dalglish'],
    ['club-ac-milan', 'vieri', 'Christian Vieri'],
    ['position-central-midfielder', 'pikhalyonok', 'Oleksandr Pikhalyonok'],
    ['elite-100m', 'enzo fernandez', 'Enzo Fernández'],
  ])('finds and scores the eligible player in %s', async (id, query, name) => {
    const input = await start(id);
    type(input, query);
    fireEvent.click(await screen.findByRole('option', { name: new RegExp(name) }));
    fireEvent.click(lock());
    expect(await screen.findByText(/Ranked \d+ of \d+ by fame/)).toBeVisible();
  });

  it('ranks frequent club answers above a late-career price without admitting absent players', async () => {
    const pool = await CATEGORIES.find(c => c.id === 'club-ac-milan')!.fetchPool();
    expect(pool.map(p => [p.key, p.rank, p.prominence])).toEqual([
      ['paolo maldini', 1, 3_000_000],
      ['kaka', 2, 76_000_000],
      ['milan fixture', 3, 20_000_000],
      ['christian vieri', 4, 10_800_000],
    ]);
    expect(scoreRound(pool[0].rank, pool.length, 'rarity')).toBe(100);
    expect(scoreRound(pool[0].rank, pool.length, 'crowd')).toBe(100);
    const input = await start('club-ac-milan');
    type(input, 'maldini');
    fireEvent.click(await screen.findByRole('option', { name: /Paolo Maldini/ }));
    fireEvent.click(lock());
    expect(await screen.findByText('Ranked 1 of 4 by fame in this category')).toBeVisible();
    expect(screen.getByText(/Frequent club picks/)).toBeVisible();
    expect(screen.getByText(/Top fame scores/)).toBeVisible();
  });

  it('keeps each market value suggestion inside the actual ranked tier', async () => {
    const { pickDailyCategories } = await vi.importActual<typeof import('@/lib/rarityRound')>('@/lib/rarityRound');
    const dailyIds = pickDailyCategories(CATEGORIES, '2026-12-07').map(c => c.id);
    expect(dailyIds).toEqual(['club-ac-milan', 'nationality-portugal', 'elite-50m', 'position-left-back', 'elite-100m']);
    const input = await start('elite-100m');
    expect(screen.getByText(/Transfer fees/)).toBeVisible();
    type(input, 'lower');
    expect(await screen.findByText(/No matches/)).toBeVisible();
    expect(lock()).toBeDisabled();
    for (const id of ['elite-100m', 'elite-50m']) {
      const pool = await CATEGORIES.find(c => c.id === id)!.fetchPool();
      expect(pool.filter(row => row.key === 'enzo fernandez').map(row => row.prominence)).toEqual([129_600_000]);
      expect(pool.filter(row => row.key === 'julian alvarez').map(row => row.prominence)).toEqual([129_600_000]);
      expect(pool.filter(row => row.key === 'jamal musiala').map(row => row.prominence)).toEqual([151_000_000]);
      expect(pool[0].key).toBe('top fixture');
      expect(pool.some(row => row.key === 'lower fixture')).toBe(id === 'elite-50m');
    }
  });

  it.each(['Johan Cryuff', 'Cryuff', 'Johan Cruijff', 'Johan Cruyff'])('finds %s as a single Dutch Johan Cruyff record', async query => {
    const input = await start('nationality-netherlands');
    expect(screen.getByText('Name a Dutch footballer')).toBeVisible();
    expect(screen.getByText(/Includes historic players/)).toBeVisible();
    type(input, query);
    fireEvent.click(await screen.findByRole('option', { name: /Johan Cruyff/ }));
    fireEvent.click(lock());
    expect(await screen.findByText('Ranked 2 of 2 by fame in this category')).toBeVisible();
    expect((await CATEGORIES.find(c => c.id === 'elite-50m')!.fetchPool()).some(row => row.key === 'johan cruyff')).toBe(false);
  });

  it('keeps Dutch market entries searchable and rejects unrelated spellings', async () => {
    const input = await start('nationality-netherlands');
    type(input, 'Johan Cruxx');
    await waitFor(() => expect(daily.searches).toContain('%johan cruxx%'));
    expect(await screen.findByText('No matches in this category. Try a different name.')).toBeVisible();
    expect(lock()).toBeDisabled();
    type(input, 'Virgil van Dijk');
    fireEvent.click(await screen.findByRole('option', { name: /Virgil Van Dijk/i }));
    expect(lock()).toBeEnabled();
    fireEvent.click(lock());
    expect(await screen.findByText('Ranked 1 of 2 by fame in this category')).toBeVisible();
  });

  it('keeps the Ballon d’Or winners searchable without requiring a valuation', async () => {
    const input = await start('ballon-dor');
    expect(screen.queryByText(/Choose a player with a recorded market value/)).not.toBeInTheDocument();
    type(input, 'Johan Cryuff');
    fireEvent.click(await screen.findByRole('option', { name: /Johan Cruyff/ }));
    expect(lock()).toBeEnabled();
    fireEvent.click(lock());
    expect(await screen.findByText('Ranked 1 of 1 by fame in this category')).toBeVisible();
  });
});
