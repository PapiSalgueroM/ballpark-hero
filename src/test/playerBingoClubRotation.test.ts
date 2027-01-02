import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { bingoSeasonFeedback, buildCriteria, fetchBingoData, MIN_TILE_SUPPORT } from '@/lib/playerBingo';

type Row = { player_name: string; year: number; market_value_usd: number; age: number; goals: number };
const { rows }: { rows: Row[] } = JSON.parse(readFileSync('scripts/data/bingoPoolHistory-2026-10-29.json', 'utf8'));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from(table: string) {
    let names: string[] | undefined;
    let range: [number, number] | undefined;
    const query = new Proxy({}, { get(_, prop) {
      if (prop === 'then') return (resolve: (reply: unknown) => void) => {
        const data = table !== 'player_market_values' ? [] : rows.filter(r => !names || names.includes(r.player_name))
          .filter(r => range || (r.year >= 2024 && r.age != null && r.market_value_usd > 0));
        resolve({ data: range ? data.slice(range[0], range[1] + 1) : data, error: null });
      };
      return (a: number | string, b: number | string[]) => {
        if (prop === 'in' && Array.isArray(b)) names = b;
        if (prop === 'range' && typeof a === 'number' && typeof b === 'number') range = [a, b];
        return query;
      };
    } });
    return query;
  } },
}));

it('checks new first teams and traces season results through the complete retained history', async () => {
  const d = (await fetchBingoData())!;
  const criteria = buildCriteria(d);
  const clubs = criteria.filter(t => t.kind === 'club' && t.id.startsWith('club-') && t.support.length >= MIN_TILE_SUPPORT);
  expect(clubs.length).toBe(52);
  expect(new Set(clubs.map(t => t.id)).size).toBe(clubs.length);
  for (const t of clubs) expect(new Set(t.support).size).toBe(t.support.length);
  const goals = criteria.find(t => t.id === 'season-goals-25')!;
  expect(goals.support.length).toBeGreaterThanOrEqual(8);
  for (const name of goals.support) {
    const p = d.pool.find(player => player.name === name)!;
    const proof = bingoSeasonFeedback(p, goals, d);
    const year = Number(proof.match(/Season ending (\d{4})/)?.[1]);
    expect(rows.some(r => r.player_name === name && r.year === year && r.goals >= 25 && proof.includes(' · ' + r.goals + ' goals'))).toBe(true);
  }
  console.log(d.pool.length, 'players,', clubs.length, 'eligible clubs,', goals.support.length, 'verified scoring seasons');
});
