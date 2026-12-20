import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { normalizeName, displayName, SOCCER_MARKET_VALUE_SOURCE, type PlayerSourceConfig } from '@/lib/playerSearch';
import { dailyPrngSeed, dateSeed, getTodayET } from '@/lib/dateUtils';
import { rarityClubPicks } from '@/data/rarityClubPicks';
import { triviaMarketValues } from '@/data/triviaMarketValues';

/**
 * Rarity Round: name the most obscure valid answer you can (Mode 1), with a
 * popularity mirror where the most obvious answer wins (Mode 2, "Crowd Says").
 *
 * MECHANIC
 * Each round shows a category prompt ("Name a Ballon d'Or winner", "Name a
 * player who has played for Real Madrid"). The player answers with a real,
 * valid person for that category via PlayerAutocomplete (validateOnly, so an
 * invalid pick can never be submitted).
 * Club rounds rank frequent past picks first, then use peak club market
 * values. This keeps a late-career price from making a popular club icon
 * look obscure. Other rounds retain their own valuation and award rules.
 *
 * Rarity Round (mode 'rarity'): lower total score is better, 0 is a perfect
 * "Goalless" run (found the rarest possible valid answer every round).
 * Crowd Says (mode 'crowd'): higher total score is better, reward for naming
 * the most obvious, famous answer instead.
 *
 * SCORING (corrected 2026-07-15, see scoreRound for the bug this fixes)
 * Every category pool is ranked by prominence descending (rank 1 = most
 * famous player in the pool, rank poolSize = most obscure). Both modes score
 * the SAME axis and differ only in which end wins. Both are really the same
 * number, "how many people said this", just with opposite goals:
 *   fameScore = round(100 - ((rank - 1) / (poolSize - 1)) * 100)
 *               // 100 = rank 1 (most famous), 0 = last rank (most obscure)
 * Rarity Round: LOWER total is better ("you found a 12 point answer" being a
 * great, rare pick), an obscure pick scores
 * near 0. Crowd Says: HIGHER total is better, rewarding the most obvious,
 * famous answer. It is on a clean 0-100 scale per category regardless of pool
 * size, so a 5-round total is always out of 500.
 *
 * DATA SOURCES (verified live on flawuiqbvjobmkfkauhw, 2026-07-03)
 * - ballon_dor: 76 rows total, 69 Men-award rows with rank = 1 (one winner
 *   per year, 1956-2025; some players repeat, e.g. Messi x8, Ronaldo x5,
 *   which is fine, a repeat winner is still one valid pool entry per row).
 *   award_type is 'Men' or 'Women' (not 'Ballon d'Or' as a stray naming
 *   guess might assume, confirmed by querying distinct award_type).
 * - player_market_values: 171,567 rows, zero null/zero market_value_usd
 *   values (verified by count(*) filter). Players repeat one row per year
 *   they were valued, so every pool query below deduplicates by player name
 *   and keeps peak (max) market_value_usd as the prominence number.
 *
 * Every category pool below was run against the live database before this
 * file was written; verified sizes are recorded on each CATEGORY entry.
 *
 * CATALOG EXPANSION (2026-07-04): 7 categories added to the original 9
 * (Chelsea, PSG, Manchester City clubs; Germany, England nationalities;
 * Right Winger position; a $50M+ value tier alongside the existing $100M+
 * tier), bringing the total to 16. Every new category reuses the same
 * fetchClubPool / fetchNationalityPool / fetchPositionPool factories and
 * player_market_values table as the original set, so scoring, caching, and
 * autocomplete behave identically. Pool sizes verified live on
 * flawuiqbvjobmkfkauhw immediately before this expansion: Chelsea FC 200,
 * Paris Saint-Germain 189, Manchester City 170, Germany 1323, England 1175,
 * Right Winger 2152, $50M+ 341.
 *
 * ROUND 463 EXPANSION (2026-09-05), his note "More puzzles": 20 categories
 * added to the 16, bringing the total to 36, every one on the same three
 * factories and the same tag views, so scoring, caching and the filtered
 * dropdown are untouched. A category was only added where the table serves
 * its WHOLE pool under one string, measured that day:
 *   clubs (distinct players ever on a row with that exact club string)
 *     Inter Milan 209, Tottenham Hotspur 190, AC Milan 187, Liverpool FC 187,
 *     Atletico de Madrid 182, Manchester United 161, Borussia Dortmund 161
 *   nationalities (player_nationality_peaks, one row per player and tag)
 *     Italy 1571, Spain 1542, France 1266, Netherlands 672, Portugal 635,
 *     Belgium 568
 *   positions (player_position_peaks, one row per player and tag)
 *     Centre-Back 2437, Right-Back 2284, Left-Back 2284, Central Midfield
 *     2263, Attacking Midfield 2240, Left Winger 2090, Defensive Midfield 1967
 * Rejected, with the measurement: Juventus (six men who played there, de
 * Ligt among them, only ever carry the short string "Juventus", so an eq
 * pool on "Juventus FC" would refuse a right answer), Bayern Munich (eight
 * men only under "FC Bayern Munich", same defect), Right Midfield, Left
 * Midfield and Second Striker (the tag is assigned to wingers and forwards
 * inconsistently, so "Name a left midfielder" refuses most left wingers,
 * which is a refusal the player cannot reason about), and every award or
 * competition category the tables do not carry (podium finishers: ballon_dor
 * holds winners only, 76 rows; league golden boots and World Cup winners:
 * no table). scripts/simRarityPools.mjs counts each nationality and
 * position pool against the view independently on every run.
 *
 * The review of that expansion found the same shape one level down: a
 * season split between two clubs is stored as one row whose club string is
 * both names joined by " / ", so a man whose only Inter season was such a
 * loan (Vrsaljko, Cédric Soares) was refused by an eq pool on "Inter Milan".
 * fetchClubPool now takes the bare string and both loan shapes, for every
 * club category, old and new.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RarityMode = 'rarity' | 'crowd';

/** One pool entry: a valid answer for a category, ranked by prominence. */
export interface PoolEntry {
  /** Normalized name, used as the unique key and for guess matching. */
  key: string;
  /** Display-ready name. */
  name: string;
  /** Peak market value in USD (or equivalent prominence number). Higher = more famous. */
  prominence: number;
  /** 1 = most famous in this pool. */
  rank: number;
}

export interface RarityCategory {
  id: string;
  /** The prompt shown to the player, e.g. "Name a Ballon d'Or winner". */
  prompt: string;
  /** Short flavor line shown under the prompt. */
  hint: string;
  /** Fetches the full, ranked pool for this category. Cached per session. */
  fetchPool: () => Promise<PoolEntry[]>;
  /**
   * PlayerAutocomplete source config, filtered to exactly this category's
   * valid pool (same filter the fetchPool query above uses). Passed to
   * PlayerAutocomplete with validateOnly=true so the suggestion dropdown
   * itself never offers a player outside the category, and free-typed text
   * can never be submitted, matching the "a wrong or invalid answer cannot
   * be submitted" requirement structurally rather than via post-hoc checks.
   */
  sourceConfig: PlayerSourceConfig;
}

export interface RoundResult {
  categoryId: string;
  prompt: string;
  answerName: string;
  rank: number;
  poolSize: number;
  /** Points for this round, already oriented per mode (0-100, see module docstring). */
  points: number;
}

/**
 * The board reveal after a guess. It used to hand over the mode's ideal
 * answer ("the rarest answer was..."), which taught the answer space but
 * also handed a stealable secret to anyone willing to back out and rejoin
 * (owner review, 2026-08-28). It now shows only the famous head of the
 * pool, the picks most people go for, which teaches the same lesson (what
 * scores badly in rarity mode, what scores well in crowd mode) without ever
 * naming the rare answers.
 */
export interface RoundReveal {
  /** The 3 to 5 most famous names in the pool, most famous first: the picks
   *  the crowd goes for. Round 319, the owner's call from the 08-28 review:
   *  the reveal must NEVER show the rarest answer, because people were
   *  backing out and rejoining to steal it. Only the well known head of the
   *  pool is ever shown. */
  topPicked: PoolEntry[];
  /** How many valid answers existed at all. */
  poolSize: number;
}

// ---------------------------------------------------------------------------
// Pool helpers
// ---------------------------------------------------------------------------

/** Builds a ranked pool from raw (name, prominence) pairs: dedupe by normalized name keeping peak prominence, sort descending, assign rank. */
function rankPool(rows: { name: string; prominence: number }[]): PoolEntry[] {
  const byKey = new Map<string, { name: string; prominence: number }>();
  for (const r of rows) {
    const name = (r.name ?? '').trim();
    if (!name) continue;
    const prominence = Number(r.prominence) || 0;
    const key = normalizeName(name);
    if (!key) continue;
    const existing = byKey.get(key);
    if (!existing || prominence > existing.prominence) {
      byKey.set(key, { name, prominence });
    }
  }
  const sorted = [...byKey.entries()].sort((a, b) => b[1].prominence - a[1].prominence);
  return sorted.map(([key, v], i) => ({
    key,
    name: displayName(v.name),
    prominence: v.prominence,
    rank: i + 1,
  }));
}

// Apply this after all additions to the pool, including historic records.
// The original rank breaks ties and preserves the rest of the field.
function rankClubPicks(id: string, pool: PoolEntry[]): PoolEntry[] {
  const leaders = rarityClubPicks[id];
  if (!leaders) return pool;
  const places = new Map(Object.entries(leaders).map(([name, place]) => [normalizeName(name), place]));
  return [...pool]
    .sort((a, b) => (places.get(a.key) ?? 4) - (places.get(b.key) ?? 4) || a.rank - b.rank)
    .map((row, i) => ({ ...row, rank: i + 1 }));
}

/** Simple in-memory session cache so switching modes/rounds doesn't re-fetch the same category pool repeatedly. */
const poolCache = new Map<string, Promise<PoolEntry[]>>();

function cachedPool(id: string, fetcher: () => Promise<PoolEntry[]>): () => Promise<PoolEntry[]> {
  return () => {
    if (!poolCache.has(id)) {
      poolCache.set(id, fetcher().then(
        pool => {
          if (pool.length === 0) poolCache.delete(id);
          return rankClubPicks(id, pool);
        },
        error => {
          poolCache.delete(id);
          throw error;
        },
      ));
    }
    return poolCache.get(id)!;
  };
}

// ---------------------------------------------------------------------------
// Category pool queries
// ---------------------------------------------------------------------------
// Every query below was executed against flawuiqbvjobmkfkauhw before this
// file was written; verified row counts are noted per category. Prominence
// for every category (including Ballon d'Or) is peak market_value_usd from
// player_market_values, joined by normalized player name, so every category
// shares the exact same 0-100 scoring mechanism.

/**
 * Fetches a lookup of normalized-name -> peak market value across the whole
 * player_market_values table, ordered by value so the top 5000 rows cover
 * every player famous enough to plausibly be a Ballon d'Or winner. Matching
 * a small candidate list (e.g. 69 winner names) one by one via ilike would
 * mean dozens of round trips; pulling the prominence pool once and matching
 * client-side by normalized name (the same approach playerSearch.ts already
 * uses for accent-insensitive matching) is a single request instead.
 */
async function fetchProminenceMap(names: string[]): Promise<Map<string, number>> {
  /* ROUND 367: asks for the names it actually needs instead of pulling the top
     of the table and hoping they are in it. The old query asked for 5,000 rows
     and PostgREST returned 1,000, which resolved to 299 distinct names, so most
     winners missed and fell through to the synthetic recency value below,
     ranking real legends as though they had no market value at all. Peak per
     player comes from the view, so it is one row per name with no collapse. */
  const map = new Map<string, number>();
  if (names.length === 0) return map;
  const { data } = await supabase
    .from('player_peak_values' as never)
    .select('player_name, peak_value_usd')
    .in('player_name', names);
  for (const row of (data as { player_name: string; peak_value_usd: number }[] | null) ?? []) {
    const key = normalizeName(row.player_name);
    if (!key) continue;
    const val = Number(row.peak_value_usd) || 0;
    const existing = map.get(key);
    if (existing === undefined || val > existing) map.set(key, val);
  }
  return map;
}

/** Category 1: Ballon d'Or winners (Men), any year. Verified pool size: 69 rows (rank = 1, award_type = 'Men', 1956-2025). */
async function fetchBallonDorWinners(): Promise<PoolEntry[]> {
  const { data, error } = await supabase
    .from('ballon_dor')
    .select('player_name, year')
    .eq('rank', 1)
    .eq('award_type', 'Men');
  if (error || !data) return [];

  // Ballon d'Or winners don't carry a market value on the award row itself,
  // so prominence is looked up from player_market_values by name. A winner
  // not found in that table (rare, mostly pre-2004 legends since
  // player_market_values starts at 2004) falls back to a synthetic
  // prominence derived from recency, so older/rarer legends still rank low
  // (obscure to a modern audience) without being dropped from the pool.
  const prominenceMap = await fetchProminenceMap((data as { player_name: string }[]).map(r => r.player_name));

  const rows = (data as { player_name: string; year: number }[]).map(r => {
    const key = normalizeName(r.player_name);
    const looked = prominenceMap.get(key);
    // Fallback: recency-based synthetic prominence (older years score lower),
    // scaled well below the smallest real market value we ever see so it
    // never outranks a player who actually has value data.
    const fallback = Math.max(1, r.year - 1950);
    return { name: r.player_name, prominence: looked ?? fallback };
  });
  return rankPool(rows);
}

/** Category factory: "Name a player who has played for {club}". Verified pool sizes (distinct players, peak value): Real Madrid 168+, Arsenal 212, Chelsea 200, Barcelona 191, PSG 189, Man City 170. */
function fetchClubPool(club: string) {
  return async (): Promise<PoolEntry[]> => {
    /* ROUND 367: stays on player_market_values ON PURPOSE, unlike the pools
       above. This filter means "ever played for this club", and the peak view
       carries only a player's MOST RECENT club, so it would silently drop
       everyone who has since moved on. Measured today the club pools were the
       one set this bug never reached, the busiest being Arsenal at 660 rows
       against a 1,000 cap, but that is one busy transfer window from the
       cliff, so the ceiling goes now rather than being re-measured later. */
    const { data, error } = await fetchAllRows<{ player_name: string; market_value_usd: number }>(
      (from, to) => supabase
        .from('player_market_values')
        .select('player_name, market_value_usd')
        /* A season split between two clubs is one row whose club string is
           both names joined by " / " (Sime Vrsaljko's 2018-19 is "Atlético de
           Madrid / Inter Milan"), and a man whose only season at a club was
           such a loan carried no row with the bare string, so an eq pool
           refused him, the very defect the Round 463 note rejected Juventus
           for. The pool takes the bare string and both loan shapes. The "*"
           is the wildcard the API expects inside an or filter. */
        .or(`club.eq."${club}",club.like."${club} / *",club.like."* / ${club}"`)
        .order('market_value_usd', { ascending: false })
        .order('player_name', { ascending: true })
        .range(from, to),
    );
    if (error || !data) return [];
    const rows = (data as { player_name: string; market_value_usd: number }[]).map(r => ({
      name: r.player_name,
      prominence: r.market_value_usd,
    }));
    return rankPool(rows);
  };
}

/* The generated Supabase types are produced from the tables and views that
   existed when they were last generated, so a view added in this round is not
   in them. The repo's convention for that is a cast at the call site, as
   puckDetective and cbbGrid already do; it also sidesteps the instantiation
   depth limit that postgrest-js hits on wide selects (see the Round 55 note in
   useNascarDriver). */
/* ROUND 367: reads player_peak_values, one row per player, instead of the
   top 1,000 rows of an all-years table. The old query selected from
   player_market_values across every year with .limit(1000) ordered by value
   descending, so the window filled with a few hundred stars and rankPool then
   collapsed it: Brazil has 1,722 distinct players and 206 were reachable,
   Centre-Forward has 2,457 and 241 were. That number is not internal. It is
   shown to the player as the size of the field they are picking from, it feeds
   the score, and any answer outside the pool is refused outright, so the
   obscure answers this game exists to reward were exactly the ones being cut.
   The view reproduces the pool sizes this file's own comments already claimed,
   to within one, which is what says the aggregate is the intended shape rather
   than a new invention.
   ROUND 387: the nationality and position pools moved on to
   player_nationality_peaks and player_position_peaks, one row per player and
   TAG with the peak value under that tag. The dropdown for "Name a goalkeeper"
   filters player_market_values by position across every row a player has, so
   a man tagged a winger at his peak and a forward in another year is offered
   for "Name a forward"; a pool keyed to one row per player refused him. The
   pool now means what the dropdown means, "ever tagged", as the club pools
   already mean "ever played for". Measured: Goalkeeper 2,270 to 2,321,
   Centre-Forward 2,406 to 2,457, Brazil 1,687 to 1,722. player_peak_values
   keeps the value-only categories and the prominence map. */
/** Category factory: "Name a {nationality} international". Verified pool sizes (distinct players): Brazil 1680, Argentina 1546, Spain 1512, France 1265, England 1169. */
function fetchNationalityPool(nationality: string) {
  return async (): Promise<PoolEntry[]> => {
    const { data, error } = await fetchAllRows<{ player_name: string; peak_value_usd: number }>(
      (from, to) => supabase
        .from('player_nationality_peaks' as never)
        .select('player_name, peak_value_usd')
        .eq('nationality', nationality)
        .order('peak_value_usd', { ascending: false })
        .order('player_name', { ascending: true })
        .range(from, to),
    );
    if (error || !data) return [];
    const rows = data.map(r => ({ name: r.player_name, prominence: r.peak_value_usd }));
    return rankPool(rows);
  };
}

/**
 * Category factory: "Name a {position}". Verified pool sizes (distinct
 * players): Centre-Forward 2396, Goalkeeper 2268, Centre-Back 2381 at Round
 * 367. ROUND 387: the view's position is the one on the row that earned the
 * player's peak value, which is the row the search dropdown shows, rather
 * than his newest row. person_key is NULL on every row, so for a shared name
 * the newest row can be another man's: Claudio Bravo's pool entry carried the
 * Argentine left-back's position and "Name a goalkeeper" refused the Chilean
 * keeper the dropdown had just offered. simRarityAgreement holds the two
 * sides together.
 */
function fetchPositionPool(position: string) {
  return async (): Promise<PoolEntry[]> => {
    const { data, error } = await fetchAllRows<{ player_name: string; peak_value_usd: number }>(
      (from, to) => supabase
        .from('player_position_peaks' as never)
        .select('player_name, peak_value_usd')
        .eq('position', position)
        .order('peak_value_usd', { ascending: false })
        .order('player_name', { ascending: true })
        .range(from, to),
    );
    if (error || !data) return [];
    const rows = data.map(r => ({ name: r.player_name, prominence: r.peak_value_usd }));
    return rankPool(rows);
  };
}

// Add a verified historical record to both sides of a filtered question.
// A failed or empty archive must still offer a retry.
function withMarketRecord(
  id: string,
  field: 'position' | 'nationality' | 'club',
  record: { player_name: string; market_value_usd: number; club: string; nationality: string; position: string },
) {
  const query = { position: fetchPositionPool, nationality: fetchNationalityPool, club: fetchClubPool }[field](record[field]);
  const fetchPool = cachedPool(id, async () => {
    const pool = await query();
    if (!pool.length) return [];
    return rankPool([...pool, { name: record.player_name, prominence: record.market_value_usd }]);
  });
  const sourceConfig: PlayerSourceConfig = {
    ...SOCCER_MARKET_VALUE_SOURCE,
    filters: [{ column: field, op: 'eq', value: record[field] }],
    fallbackRows: [record],
  };
  return { id, fetchPool, sourceConfig };
}

// Dalglish played up front for Liverpool from 1977 to 1990, before the valuation archive.
const dalglish = { player_name: 'Kenny Dalglish', club: 'Liverpool FC', position: 'Centre-Forward', nationality: 'Scotland' };

// The verified Ballon d'Or ledger records Cruyff for the Netherlands in 1971, 1973 and 1974.
// RSSSF uses Cruijff. The transposed spelling is a search correction only.
// https://www.rsssf.org/miscellaneous/europa-poy.html
// https://www.espn.com/soccer/story/_/id/42055052/ballon-dor-winners-list-messi-ronaldo-ronaldinho-more
const cruyff = { player_name: 'Johan Cruyff', nationality: 'Netherlands' };
const cruyffAliases = {
  'johan cryuff': cruyff.player_name, cryuff: cruyff.player_name,
  'johan cruijff': cruyff.player_name, cruijff: cruyff.player_name,
};

// Score players predating the archive at the midpoint. Never display a made-up price
// or include their historical records in a money challenge.
function historicalPlayer<Field extends 'position' | 'club' | 'nationality'>(
  id: string, field: Field, row: { player_name: string } & Record<Field, string>,
  queryAliases?: PlayerSourceConfig['queryAliases'],
) {
  const value = row[field];
  const query = { position: fetchPositionPool, nationality: fetchNationalityPool, club: fetchClubPool }[field](value);
  return {
    id,
    fetchPool: cachedPool(id, async () => {
      const pool = await query();
      if (!pool.length || pool.some(entry => entry.key === normalizeName(row.player_name))) return pool;
      return rankPool([...pool, { name: row.player_name, prominence: pool[Math.floor(pool.length / 2)].prominence }]);
    }),
    sourceConfig: { ...SOCCER_MARKET_VALUE_SOURCE, filters: [{ column: field, op: 'eq', value }], fallbackRows: [row], queryAliases } satisfies PlayerSourceConfig,
    hint: 'Includes historic players. Players without recorded values start at the middle of the ranking.',
  };
}

// Search value rounds from the same ranked entries used to score them. A
// search of the whole market table offered players below the value floor.
function valueCategory(millions: 50 | 100): RarityCategory {
  const id = `elite-${millions}m`;
  const floor = millions * 1_000_000;
  const fetchPool = cachedPool(id, async () => {
    const { data, error } = await fetchAllRows<{ player_name: string; peak_value_usd: number }>(
      (from, to) => supabase
        .from('player_peak_values' as never)
        .select('player_name, peak_value_usd')
        .gte('peak_value_usd', floor)
        .order('peak_value_usd', { ascending: false })
        .order('player_name', { ascending: true })
        .range(from, to),
    );
    if (error || !data?.length) return [];
    const rows = data.map(r => ({ name: r.player_name, prominence: r.peak_value_usd }));
    for (const r of triviaMarketValues) {
      const prominence = r.peakUsd ?? r.usd;
      if (prominence >= floor) rows.push({ name: r.name, prominence });
    }
    return rankPool(rows);
  });
  return {
    id,
    prompt: `Name a player who has been worth $${millions}M or more`,
    hint: 'Use the highest recorded market value in US dollars. Transfer fees do not count.',
    fetchPool,
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      local: async () => {
        const entries = await fetchPool();
        return entries.length ? entries.map(p => ({ player_name: p.name, market_value_usd: p.prominence })) : null;
      },
    },
  };
}

// Cardoso Varela, player 1134201. Portugal player database (jpamies/wc-fantasy-draft
// f7f5f898) and Dinamo Zagreb 2025/26 squad (CrispyChicken2, 6a7a0e0d) agree
// on Portugal, left wing and €1M. His Dinamo team log records 25 appearances.
const varela = {
  player_name: 'Cardoso Varela', nationality: 'Portugal', position: 'Left Winger',
  club: 'GNK Dinamo Zagreb', market_value_usd: 1_080_000,
};

// ---------------------------------------------------------------------------
// Category catalog
// ---------------------------------------------------------------------------
// Adding a category later is data-only: add an entry here (or another
// factory call) with a verified pool query. No page/UI changes needed.

export const CATEGORIES: RarityCategory[] = [
  {
    id: 'ballon-dor',
    prompt: "Name a Ballon d'Or winner",
    hint: 'Any year, 1956 to 2025. Men\'s award.',
    fetchPool: cachedPool('ballon-dor', fetchBallonDorWinners),
    sourceConfig: {
      table: 'ballon_dor',
      queryAliases: cruyffAliases,
      nameColumn: 'player_name',
      filters: [
        { column: 'rank', op: 'eq', value: 1 },
        { column: 'award_type', op: 'eq', value: 'Men' },
      ],
      metaColumns: { club: 'club', nationality: 'nationality', year: 'year' },
      ilikeLimit: 100,
      prominenceLimit: 100,
    },
  },
  {
    id: 'club-real-madrid',
    prompt: 'Name a player who has played for Real Madrid',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-real-madrid', fetchClubPool('Real Madrid')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Real Madrid' }],
    },
  },
  {
    id: 'club-arsenal',
    prompt: 'Name a player who has played for Arsenal',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-arsenal', fetchClubPool('Arsenal FC')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Arsenal FC' }],
    },
  },
  {
    id: 'club-barcelona',
    prompt: 'Name a player who has played for Barcelona',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-barcelona', fetchClubPool('FC Barcelona')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'FC Barcelona' }],
    },
  },
  {
    id: 'nationality-brazil',
    prompt: 'Name a Brazilian footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-brazil', fetchNationalityPool('Brazil')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Brazil' }],
    },
  },
  {
    id: 'nationality-argentina',
    prompt: 'Name an Argentine footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-argentina', fetchNationalityPool('Argentina')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Argentina' }],
    },
  },
  {
    prompt: 'Name a centre-forward',
    ...historicalPlayer('position-forward', 'position', dalglish),
  },
  {
    id: 'position-goalkeeper',
    prompt: 'Name a goalkeeper',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-goalkeeper', fetchPositionPool('Goalkeeper')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Goalkeeper' }],
    },
  },
  valueCategory(100),
  valueCategory(50),
  {
    id: 'club-chelsea',
    prompt: 'Name a player who has played for Chelsea',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-chelsea', fetchClubPool('Chelsea FC')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Chelsea FC' }],
    },
  },
  {
    id: 'club-psg',
    prompt: 'Name a player who has played for Paris Saint-Germain',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-psg', fetchClubPool('Paris Saint-Germain')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Paris Saint-Germain' }],
    },
  },
  {
    id: 'club-man-city',
    prompt: 'Name a player who has played for Manchester City',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-man-city', fetchClubPool('Manchester City')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Manchester City' }],
    },
  },
  {
    id: 'nationality-germany',
    prompt: 'Name a German footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-germany', fetchNationalityPool('Germany')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Germany' }],
    },
  },
  {
    id: 'nationality-england',
    prompt: 'Name an English footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-england', fetchNationalityPool('England')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'England' }],
    },
  },
  {
    id: 'position-right-winger',
    prompt: 'Name a right winger',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-right-winger', fetchPositionPool('Right Winger')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Right Winger' }],
    },
  },
  // Round 463: the twenty below. See the ROUND 463 EXPANSION note at the top
  // of this file for the pool sizes measured on the day and what was rejected.
  {
    prompt: 'Name a player who has played for Liverpool',
    ...historicalPlayer('club-liverpool', 'club', dalglish),
  },
  {
    id: 'club-man-united',
    prompt: 'Name a player who has played for Manchester United',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-man-united', fetchClubPool('Manchester United')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Manchester United' }],
    },
  },
  {
    id: 'club-inter',
    prompt: 'Name a player who has played for Inter Milan',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-inter', fetchClubPool('Inter Milan')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Inter Milan' }],
    },
  },
  {
    prompt: 'Name a player who has played for AC Milan',
    hint: 'Any season in our records counts.',
    // The 2005/06 season ended at Monaco. The earlier Milan spell is in
    // transferPathPull/careers.txt, valued at €10M on July 28 2005
    // (salimt/football-datasets da9227e1, player 5797).
    ...withMarketRecord('club-ac-milan', 'club', {
      player_name: 'Christian Vieri', nationality: 'Italy', position: 'Centre-Forward',
      club: 'AC Milan', market_value_usd: 10_800_000,
    }),
  },
  {
    id: 'club-dortmund',
    prompt: 'Name a player who has played for Borussia Dortmund',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-dortmund', fetchClubPool('Borussia Dortmund')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Borussia Dortmund' }],
    },
  },
  {
    id: 'club-atletico',
    prompt: 'Name a player who has played for Atletico Madrid',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-atletico', fetchClubPool('Atlético de Madrid')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Atlético de Madrid' }],
    },
  },
  {
    id: 'club-tottenham',
    prompt: 'Name a player who has played for Tottenham Hotspur',
    hint: 'Any season in our records counts.',
    fetchPool: cachedPool('club-tottenham', fetchClubPool('Tottenham Hotspur')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'club', op: 'eq', value: 'Tottenham Hotspur' }],
    },
  },
  {
    id: 'nationality-spain',
    prompt: 'Name a Spanish footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-spain', fetchNationalityPool('Spain')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Spain' }],
    },
  },
  {
    id: 'nationality-france',
    prompt: 'Name a French footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-france', fetchNationalityPool('France')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'France' }],
    },
  },
  {
    id: 'nationality-italy',
    prompt: 'Name an Italian footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-italy', fetchNationalityPool('Italy')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Italy' }],
    },
  },
  {
    prompt: 'Name a Dutch footballer',
    ...historicalPlayer('nationality-netherlands', 'nationality', cruyff, cruyffAliases),
  },
  {
    prompt: 'Name a Portuguese footballer',
    hint: 'Current or former, any club.',
    ...withMarketRecord('nationality-portugal', 'nationality', varela),
  },
  {
    id: 'nationality-belgium',
    prompt: 'Name a Belgian footballer',
    hint: 'Current or former, any club.',
    fetchPool: cachedPool('nationality-belgium', fetchNationalityPool('Belgium')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'nationality', op: 'eq', value: 'Belgium' }],
    },
  },
  {
    id: 'position-centre-back',
    prompt: 'Name a centre-back',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-centre-back', fetchPositionPool('Centre-Back')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Centre-Back' }],
    },
  },
  {
    id: 'position-right-back',
    prompt: 'Name a right-back',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-right-back', fetchPositionPool('Right-Back')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Right-Back' }],
    },
  },
  {
    id: 'position-left-back',
    prompt: 'Name a left-back',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-left-back', fetchPositionPool('Left-Back')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Left-Back' }],
    },
  },
  {
    id: 'position-central-midfielder',
    prompt: 'Name a central midfielder',
    hint: 'Any club, any era in our records. The box to box kind, not the holder or the number ten.',
    fetchPool: cachedPool('position-central-midfielder', fetchPositionPool('Central Midfield')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Central Midfield' }],
    },
  },
  {
    id: 'position-defensive-midfielder',
    prompt: 'Name a defensive midfielder',
    hint: 'Any club, any era in our records.',
    fetchPool: cachedPool('position-defensive-midfielder', fetchPositionPool('Defensive Midfield')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Defensive Midfield' }],
    },
  },
  {
    id: 'position-attacking-midfielder',
    prompt: 'Name an attacking midfielder',
    hint: 'Any club, any era in our records. The number ten.',
    fetchPool: cachedPool('position-attacking-midfielder', fetchPositionPool('Attacking Midfield')),
    sourceConfig: {
      ...SOCCER_MARKET_VALUE_SOURCE,
      filters: [{ column: 'position', op: 'eq', value: 'Attacking Midfield' }],
    },
  },
  {
    prompt: 'Name a left winger',
    hint: 'Any club, any era in our records.',
    ...withMarketRecord('position-left-winger', 'position', varela),
  },
];

const ROUNDS_PER_RUN = 5;

// ---------------------------------------------------------------------------
// Round selection (daily seed + free play)
// ---------------------------------------------------------------------------

/** Deterministic shuffle: Fisher-Yates driven by a seeded PRNG so the same seed always produces the same order. */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const next = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Picks today's 5 categories, date-seeded (America/New_York) so every player
 * sees the same rotation on the same day, matching the sitewide daily-reset
 * convention in src/lib/dateUtils.ts. When categories.length <= ROUNDS_PER_RUN
 * every category is used (shuffled for order only).
 */
export function pickDailyCategories(categories: RarityCategory[] = CATEGORIES, day = getTodayET()): RarityCategory[] {
  /* Round 212: the HASHED date, not the raw one. A raw date seed makes a
     Lehmer generator's first draw a straight line in the date, which froze
     this puzzle for months at a time. See dailyPrngSeed in dateUtils. */
  const seed = dailyPrngSeed(day);
  const shuffled = seededShuffle(categories, seed);
  return shuffled.slice(0, Math.min(ROUNDS_PER_RUN, shuffled.length));
}

/** Picks 5 random categories for free-play mode (Math.random, different every run). */
export function pickRandomCategories(categories: RarityCategory[] = CATEGORIES): RarityCategory[] {
  const a = [...categories];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.min(ROUNDS_PER_RUN, a.length));
}

export { ROUNDS_PER_RUN };

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/**
 * Scores one round given the pool and the rank of the picked answer.
 *
 * Both modes measure ONE axis, how famous the pick is, and differ only in
 * which end of it wins. Both are really the same number, how many people would
 * have said your answer. Rarity wants that number low, Crowd Says wants it high.
 *
 *   fameScore: 100 at rank 1 (most famous) -> 0 at the last rank (most obscure)
 *   - 'rarity' (Rarity Round): LOWER is better. An obscure pick scores ~0.
 *   - 'crowd'  (Crowd Says):   HIGHER is better. A famous pick scores ~100.
 *
 * BUG FIX 2026-07-15, this was inverted for 'rarity' and it is almost
 * certainly why the game was retired on 2026-07-06 as "you guess one guy and
 * you're done". The old code scored rarity as ((rank-1)/(poolSize-1))*100,
 * which gives rank 1, the MOST FAMOUS player in the pool, a score of 0. With
 * the game's own "lower total is better, 0 is a perfect Goalless run" rule,
 * naming Messi was a perfect round, and buildEmojiGrid rendered it as five
 * green squares. The winning strategy was the exact opposite of the premise, so
 * of course it felt broken. 'crowd' was always correct and its numbers are
 * unchanged by this fix (its old crowdScore == this fameScore).
 *
 * poolSize of 1 (a degenerate category) always scores as a perfect pick, since
 * there is no obscurity spectrum to measure.
 */
export function scoreRound(rank: number, poolSize: number, mode: RarityMode): number {
  if (poolSize <= 1) return mode === 'rarity' ? 0 : 100;
  const fameScore = 100 - ((rank - 1) / (poolSize - 1)) * 100;
  return Math.round(Math.min(100, Math.max(0, fameScore)));
}

/** Sums a run's round points. */
export function totalScore(rounds: RoundResult[]): number {
  return rounds.reduce((sum, r) => sum + r.points, 0);
}

/**
 * Round 644: the number a finished run records, in both modes the thing that
 * mode rewards, higher is better, 100 a round at best. Crowd Says records its
 * total as it stands. Rarity records how far each pick sat from the famous end
 * of its pool, 100 minus the round's points, so a perfect Goalless run records
 * 500. Before this it recorded the raw points total, and the leaderboard counts
 * a higher number as better and a 0 as no score at all, so a perfect Rarity
 * run earned nothing and the most famous answers earned the most.
 */
export function recordedRunScore(rounds: RoundResult[], mode: RarityMode): number {
  const total = totalScore(rounds);
  return mode === 'rarity' ? rounds.length * 100 - total : total;
}

/**
 * The one line that says what you are actually trying to do, in the mode you
 * are actually in.
 *
 * Round 444, his note: "u should explain before even putting a guess that your
 * meant to guess the least chosen player and or the most popular player
 * depending on the game". Round 319 did put a goal line on the board, but it
 * was 12px grey-on-card prose under the category hint, one of five lines in
 * that card, and it never named the mode it was describing. Two modes share
 * one page and one title, so "which one am I in and which way do points run"
 * is the only question a first-timer has, and it was the smallest text on the
 * screen.
 *
 * It lives here rather than in the page so the board strip and the "?" say the
 * same words, and so scripts/simMissingXiLayout.mjs section 4 can
 * check that the words a player reads come from the same place the scoring
 * direction does. scoreRound is the authority on which way points run; if that
 * ever flips (it has once, the 2026-07-15 inversion), this line has to flip
 * with it or the game lies to the player before he types.
 */
export function objectiveLine(mode: RarityMode): string {
  return mode === 'rarity'
    ? 'Name the player the FEWEST people would think of. Fewer points is better.'
    : 'Name the player the MOST people would think of. More points is better.';
}

/** The mode's own name, spelt once so the toggle, the header and the result screen cannot disagree. */
export function modeName(mode: RarityMode): string {
  return mode === 'rarity' ? 'Rarity Round' : 'Crowd Says';
}

/**
 * The board reveal for a finished round: the answer the mode was chasing, plus
 * a handful of near-ideal alternatives. Pool is already ranked 1..n by fame, so
 * 'rarity' wants the tail and 'crowd' wants the head.
 *
 * Added 2026-07-15. Without this the game told you your score and nothing else
 *, no sense of the answer space, nothing learned, no "I should have said HIM".
 */
export function buildReveal(pool: PoolEntry[]): RoundReveal | null {
  if (pool.length === 0) return null;
  /* Pool is already ranked 1..n by fame, so the head IS the crowd's picks.
     The tail (the rare answers) deliberately never leaves this function. */
  return {
    topPicked: pool.slice(0, 5),
    poolSize: pool.length,
  };
}

/** Builds the emoji-bar share grid for a completed run, per R5 spec 3.6 (a styled block, never a bare one-liner). One bar per round, filled proportional to how good the round's points were for its mode. */
export function buildEmojiGrid(rounds: RoundResult[], mode: RarityMode): string {
  const bars = rounds.map(r => {
    // "Good" always renders more filled squares regardless of mode: for
    // rarity, good = low points, so invert; for crowd, good = high points.
    const goodness = mode === 'rarity' ? 100 - r.points : r.points;
    const filled = Math.min(5, Math.max(0, Math.round(goodness / 20)));
    return '🟩'.repeat(filled) + '⬜'.repeat(5 - filled);
  });
  const label = mode === 'rarity' ? 'Rarity Round' : 'Crowd Says';
  return [`${label}: ${totalScore(rounds)} pts`, ...bars].join('\n');
}

/** Human-readable per-round line for the result screen ("You found a 12 point answer"). */
export function roundSummaryLine(r: RoundResult, mode: RarityMode): string {
  const pointsWord = mode === 'rarity' ? 'point' : 'popularity point';
  return `${r.answerName}: a ${r.points} ${pointsWord}${r.points === 1 ? '' : 's'} answer (rank ${r.rank} of ${r.poolSize})`;
}
