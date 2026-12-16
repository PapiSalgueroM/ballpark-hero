import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { buildCriteria, type BingoData, type BingoPlayer } from '@/lib/playerBingo';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

// Replay the actual older market rows and compare all nine reported names
// against the October 2026/27 squad valuations, independent of the overlay.
const upper = ['Arda Güler', 'Enzo Fernández', 'Fermín López', 'Julián Alvarez', 'Khvicha Kvaratskhelia', 'Pau Cubarsí'];
const middle = ['Estêvão', 'Federico Valverde', 'Jamal Musiala'];
const names = [...upper, ...middle];
type MarketRow = Omit<BingoPlayer, 'value' | 'name'> & { player_name: string; market_value_usd: number };
const rows: MarketRow[] = JSON.parse(readFileSync('scripts/data/bingoPoolHistory-2026-10-29.json', 'utf8')).rows;
const pool: BingoPlayer[] = rows.filter(r => r.year === 2026 && names.includes(r.player_name))
  .map(r => ({ name: r.player_name, nationality: r.nationality, position: r.position, club: r.club, age: r.age, year: r.year, value: r.market_value_usd }));
const data: BingoData = {
  pool, clubHistory: new Map(), clubYears: new Map(), seasonStats: new Map(),
  worldCupAll: new Set(), worldCup2022: new Set(), wcWinners: new Set(), ballonDor: new Set(),
};
const criteria = buildCriteria(data);
const high = criteria.find(c => c.id === 'value-100m')!;
const mid = criteria.find(c => c.id === 'value-50m-under-100m')!;

describe('Player Bingo latest market values', () => {
  it('uses the same value bands when building the deck and checking a placement', () => {
    expect(pool).toHaveLength(9);
    expect(high.label).toBe('Latest $100M+');
    expect(high.support.sort()).toEqual(upper);
    expect(mid.support.sort()).toEqual(middle);
    for (const p of pool) {
      expect(high.test(p, data), p.name).toBe(upper.includes(p.name));
      expect(mid.test(p, data), p.name).toBe(middle.includes(p.name));
    }
  });

  it('keeps other identities, new years and refreshed prices on their own data', () => {
    for (const p of pool) {
      for (const change of [{ name: p.name + ' II' }, { club: 'Other' }, { nationality: 'Other' }, { age: 32 },
        { position: 'Goalkeeper' }, { year: 2027 }, { value: 90_000_000 }, { value: 100_000_000 }]) {
        const different = { ...p, ...change };
        expect(high.test(different, data)).toBe(different.value >= 100_000_000);
        expect(mid.test(different, data)).toBe(different.value < 100_000_000);
      }
    }
  });
});
