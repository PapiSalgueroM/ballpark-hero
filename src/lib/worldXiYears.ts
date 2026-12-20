import { supabase } from '@/integrations/supabase/client';
import { normalizePosition } from '@/lib/squadShape';
import { primaryCountry, type WorldXiData, type WxPlayer } from '@/lib/worldXi';
import { selectWorldXiNationPool } from '@/lib/worldXiNationPools';

export const WORLD_XI_YEARS = [2006, 2010, 2014, 2018, 2022] as const;
export type WorldXiYear = typeof WORLD_XI_YEARS[number];
const PAGE = 1000;
const LIMIT = 8000;
const MIN_PLAYERS = 800;
const COLUMNS = 'id,player_name,nationality,position,club,market_value_usd,year,age';

interface YearRow {
  id: number;
  player_name: string | null;
  nationality: string | null;
  position: string | null;
  club: string | null;
  age: number | null;
  year: number | null;
  market_value_usd: number | null;
}

// Market snapshots also carry status labels. Two players with no recorded
// club are never teammates, even if they have the same status string.
export function worldXiClub(club: string | null | undefined): string | undefined {
  const name = club?.trim();
  return !name || /^(?:without club|retired|unknown|club unlisted|free agent|unattached|n\/a|[-–—]+)$/i.test(name)
    ? undefined : name;
}

// Work only with the named year's market snapshot. Neither current secondary
// positions nor later transfer records are reliable for these past seasons.
export function worldXiYearPool(rows: YearRow[], year: WorldXiYear): WorldXiData | null {
  if (!WORLD_XI_YEARS.includes(year) || rows.length > LIMIT) return null;
  const unique = new Map<string, WxPlayer>();
  let lastId = -Infinity;
  for (const row of rows) {
    if (row.year !== year || !Number.isSafeInteger(row.id) || row.id <= lastId) return null;
    lastId = row.id;
    const name = row.player_name?.trim();
    const club = worldXiClub(row.club) ?? 'Club unlisted';
    const country = primaryCountry(row.nationality ?? '');
    const position = normalizePosition(row.position?.trim() ?? '');
    const value = Number(row.market_value_usd);
    if (!name || !country || !position || !Number.isFinite(value) || value <= 0) continue;
    const key = JSON.stringify([name, country, club]);
    if ((unique.get(key)?.value ?? 0) >= value) continue;
    unique.set(key, { name, country, club, position, value, archiveYear: year,
      ...(row.age && row.age > 0 ? { age: row.age } : {}) });
  }
  if (unique.size < MIN_PLAYERS) return null;
  const players = [...unique.values()];
  const byCountry = new Map<string, WxPlayer[]>();
  for (const player of players) {
    const group = byCountry.get(player.country);
    if (group) group.push(player);
    else byCountry.set(player.country, [player]);
  }
  const pool = selectWorldXiNationPool({ players, byCountry, countries: [] }, 'expanded');
  return pool.countries.length >= 12 ? pool : null;
}

export async function fetchWorldXiYear(year: WorldXiYear, signal: AbortSignal): Promise<WorldXiData | null> {
  if (!WORLD_XI_YEARS.includes(year) || signal.aborted) return null;
  try {
    const page = (index: number) => supabase.from('player_market_values')
      .select(COLUMNS, index === 0 ? { count: 'exact' } : {})
      .eq('year', year).gt('market_value_usd', 0).order('id', { ascending: true })
      .range(index * PAGE, (index + 1) * PAGE - 1).abortSignal(signal);
    const first = await page(0);
    const count = first.count;
    if (signal.aborted || first.error || count === null || count < MIN_PLAYERS || count > LIMIT
      || !Array.isArray(first.data) || first.data.length !== Math.min(count, PAGE)) return null;
    const rest = await Promise.all(Array.from({ length: Math.ceil(count / PAGE) - 1 }, (_, i) => page(i + 1)));
    const rows: YearRow[] = [...first.data];
    for (const part of rest) {
      if (signal.aborted || part.error || !Array.isArray(part.data)
        || part.data.length !== Math.min(count - rows.length, PAGE)) return null;
      rows.push(...part.data);
    }
    return rows.length === count ? worldXiYearPool(rows, year) : null;
  } catch {
    return null;
  }
}
