import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORLD_XI_YEARS, fetchWorldXiYear, worldXiClub, worldXiYearPool, type WorldXiYear } from '@/lib/worldXiYears';
import { allowedLabel, drawCountries, fitsSlot, respinSlotCountry, type WxPlayer } from '@/lib/worldXi';
import { FORMATIONS } from '@/lib/squadShape';

const io = vi.hoisted(() => ({ page: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: io.from }, SUPABASE_URL: 'http://localhost', SUPABASE_PUBLISHABLE_KEY: 'stub',
}));
afterEach(() => { vi.restoreAllMocks(); vi.resetAllMocks(); });

const roles = ['GK', 'LB', 'CB', 'RB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'CF', 'ST'];
function cohort(year: WorldXiYear) {
  return Array.from({ length: 2285 }, (_, i) => ({
    year, id: i + 1, position: roles[i % roles.length], age: 22,
    club: 'Town ' + i % 54, nationality: 'Squad ' + i % 39, player_name: 'Fictional ' + i,
    market_value_usd: i * 1250 + 2000,
  }));
}

function source(rows: ReturnType<typeof cohort>, count = rows.length) {
  const queries: number[] = [];
  io.from.mockImplementation(table => {
    expect(table).toBe('player_market_values');
    const query = {
      select: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
      eq: (key: string, value: number) => { expect(key).toBe('year'); queries.push(value); return query; },
      range: (start: number, end: number) => ({
        abortSignal: (signal: AbortSignal) => {
          io.page(start, end, signal);
          return Promise.resolve({ count: start === 0 ? count : null, data: rows.slice(start, end + 1), error: null });
        },
      }),
    };
    return query;
  });
  return queries;
}

describe('World XI historical player records', () => {
  it.each(WORLD_XI_YEARS)('draws all formations and a new fitting nation for every slot in %s', async year => {
    const rows = cohort(year);
    const queries = source(rows);
    const signal = new AbortController().signal;
    const pool = await fetchWorldXiYear(year, signal);
    expect(queries).toEqual([year, year, year]);
    expect(io.page.mock.calls).toEqual([[0, 999, signal], [1000, 1999, signal], [2000, 2999, signal]]);
    expect(pool?.players).toHaveLength(rows.length);
    expect(pool?.players.every(p => p.archiveYear === year && !p.positionsPlayed)).toBe(true);
    for (const shape of FORMATIONS) {
      const countries = drawCountries(shape, pool!)!;
      expect(new Set(countries).size).toBe(11);
      for (const [i, slot] of shape.slots.entries()) {
        const next = respinSlotCountry(shape, pool!, i, countries)!;
        expect(next).toBeTruthy();
        expect(countries).not.toContain(next);
        for (const nation of [countries[i], next]) {
          expect(pool!.byCountry.get(nation)?.some(p => fitsSlot(p, slot))).toBe(true);
        }
      }
    }
  });

  it('separates wide midfield from wing-back and only accepts verified exceptions for that slot', () => {
    const wide: WxPlayer = { name: 'Fictional Winger', club: 'Town', country: 'England', position: 'RW', value: 12 };
    for (const slot of FORMATIONS.flatMap(shape => shape.slots)) {
      if (['RB', 'RWB', 'LWB', 'LM'].includes(slot.label)) {
        expect(fitsSlot(wide, slot)).toBe(false);
        expect(allowedLabel(slot).split(' / ')).not.toContain('RW');
      }
      if (slot.label === 'RM') expect(fitsSlot(wide, slot)).toBe(true);
      if (slot.label === 'RWB') {
        expect(fitsSlot({ ...wide, positionsPlayed: ['RB', 'RM'] }, slot)).toBe(false);
        expect(fitsSlot({ ...wide, positionsPlayed: ['RWB'] }, slot)).toBe(true);
        expect(fitsSlot({ ...wide, position: 'GK', positionsPlayed: ['RWB'] }, slot)).toBe(false);
        expect(allowedLabel(slot)).toBe('RWB / RB');
      }
      if (slot.label === 'RW') {
        expect(fitsSlot({ ...wide, position: 'CF' }, slot)).toBe(false);
        expect(fitsSlot({ ...wide, position: 'CF', positionsPlayed: ['RW'] }, slot)).toBe(true);
      }
    }
  });

  it('keeps namesakes separate at different clubs and keeps the higher value for a duplicate', () => {
    const rows = cohort(2010);
    const first = { ...rows[0], player_name: 'A. Test', nationality: 'Chile / Brazil', position: 'GK' };
    rows.push({ ...first, id: 2300 }, { ...first, id: 2301, market_value_usd: 9000000 },
      { ...first, id: 2302, position: 'CB', club: 'City' }, { ...first, id: 2303, club: '' });
    const pool = worldXiYearPool(rows, 2010)!;
    expect(pool.byCountry.get('Chile')).toMatchObject([
      { name: 'A. Test', position: 'GK', value: 9000000, age: 22, archiveYear: 2010 },
      { name: 'A. Test', position: 'CB', club: 'City', archiveYear: 2010 },
      { name: 'A. Test', position: 'GK', club: 'Club unlisted', archiveYear: 2010 },
    ]);
  });

  it('keeps players with dated position data without treating status strings as shared clubs', () => {
    const rows = cohort(2006);
    const labels = ['Retired', 'Without Club', '---', 'Unknown', '', 'Free Agent'];
    for (const [i, label] of labels.entries()) rows[i].club = label;
    const pool = worldXiYearPool(rows, 2006)!;
    expect(pool.players).toHaveLength(rows.length);
    for (const [i, label] of labels.entries()) {
      expect(worldXiClub(label)).toBeUndefined();
      expect(pool.players[i].club).toBe('Club unlisted');
      expect(worldXiClub(pool.players[i].club)).toBeUndefined();
    }
    expect(worldXiClub(null)).toBeUndefined();
    expect(worldXiClub('  Club Brugge ')).toBe('Club Brugge');
  });

  it('rejects mixed years, overlapping pages, incomplete snapshots and an aborted request', async () => {
    const rows = cohort(2014);
    expect(worldXiYearPool(rows, 2018)).toBeNull();
    expect(worldXiYearPool([ ...rows, rows[1] ], 2014)).toBeNull();
    const controller = new AbortController();
    source(rows, 2286);
    expect(await fetchWorldXiYear(2014, controller.signal)).toBeNull();
    source(rows, 9000);
    expect(await fetchWorldXiYear(2014, controller.signal)).toBeNull();
    controller.abort();
    io.from.mockClear();
    expect(await fetchWorldXiYear(2014, controller.signal)).toBeNull();
    expect(io.from).not.toHaveBeenCalled();
  });
});
