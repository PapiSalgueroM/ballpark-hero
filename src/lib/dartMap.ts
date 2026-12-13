import { supabase } from '@/integrations/supabase/client';
import { GEO_COUNTRIES, CONTINENT_VIEWS, WORLD_W, WORLD_H, type Continent, type GeoCountry } from '@/data/worldMapGeo';
import { FORMATIONS, LEGENDS, POSITION_NORMALIZE, WC2026_NATIONS, normalizePosition, playerRating, type FormationSlot } from '@/lib/squadDeal';
import { getEnrichment } from '@/data/footleEnrichment';
import { fetchAllRows } from '@/lib/fetchAllRows';
import type { League, Player } from '@/types/game';

/**
 * DART DRAFT: WORLD MAP engine, v2.
 *
 * The "hit the country, pick a player" format, rebuilt on real
 * geography: Natural Earth country boundaries projected once at build time
 * (src/data/worldMapGeo.ts). You call a position, throw a timed dart, and
 * wherever it sticks, that nation hands you its best available players at
 * that position, pulled live from the market-value table. Bonus zones float
 * over open ocean. Continent rounds zoom the camera in for precision throws.
 */

/* ---------------- Views (camera boxes) ---------------- */
export type MapView = 'world' | Continent;

export interface ViewBox { x: number; y: number; w: number; h: number }

export const VIEW_LABEL: Record<MapView, string> = {
  world: 'World Map',
  europe: 'Europe',
  samerica: 'South America',
  namerica: 'North & Central America',
  africa: 'Africa',
  asia: 'Asia & Oceania',
};

export function viewBoxOf(view: MapView): ViewBox {
  if (view === 'world') return { x: 0, y: 0, w: WORLD_W, h: WORLD_H };
  return CONTINENT_VIEWS[view];
}

/** Camera per throw. Roughly half the rounds are precision continent rounds. */
export const ROUND_VIEWS: MapView[] = [
  'world', 'europe', 'samerica', 'world', 'africa',
  'namerica', 'world', 'europe', 'asia', 'samerica', 'world',
];

/* ---------------- Slots ---------------- */
/** 4-3-3, same slot semantics as Squad Deal (allowed positions per slot). */
export const DART_SLOTS: FormationSlot[] = FORMATIONS[0].slots;

/* ---------------- Country lookup ---------------- */
interface Bounds { minx: number; miny: number; maxx: number; maxy: number; area: number }

/**
 * Antimeridian repair. Russia and a few Pacific nations cross the 180th
 * meridian; the projection script stitched both halves of each such polygon
 * into ONE ring joined by full-width horizontal traverse edges. Drawn
 * naively that paints smear bars across the Arctic and Pacific (the owner's
 * "map looks weird" bug) and inflates bounding areas, wrecking accuracy
 * scoring. The fix: cut every ring at its seam jumps and close each side as
 * its own polygon. Each piece then lives at its correct map edge, the
 * traverse edges vanish, and hit-testing works on plain coordinates.
 */
const unwrappedCache = new Map<string, number[][][]>();

function splitAtSeam(ring: number[][]): number[][][] {
  const jumps: number[] = [];
  for (let i = 1; i < ring.length; i++) {
    if (Math.abs(ring[i][0] - ring[i - 1][0]) > WORLD_W / 2) jumps.push(i);
  }
  if (jumps.length === 0) return [ring];
  const starts = [0, ...jumps];
  const segs: number[][][] = [];
  for (let s = 0; s < starts.length; s++) {
    const from = starts[s];
    const to = s + 1 < starts.length ? starts[s + 1] : ring.length;
    segs.push(ring.slice(from, to));
  }
  // The ring is cyclic, so the last segment continues into the first: merge.
  if (segs.length > 1) {
    const last = segs.pop()!;
    segs[0] = [...last, ...segs[0]];
  }
  return segs.filter(s => s.length >= 3);
}

function unwrappedRings(c: GeoCountry): number[][][] {
  let r = unwrappedCache.get(c.iso);
  if (r) return r;
  r = c.rings
    .flatMap(splitAtSeam)
    .filter(ring => {
      // Belt and braces: drop any near-flat ultra-wide ribbon that still
      // slips through (projection garbage, never real geography).
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (const [x, y] of ring) {
        if (x < minx) minx = x;
        if (x > maxx) maxx = x;
        if (y < miny) miny = y;
        if (y > maxy) maxy = y;
      }
      return !(maxx - minx > 150 && maxy - miny < 12);
    });
  unwrappedCache.set(c.iso, r);
  return r;
}

const boundsCache = new Map<string, Bounds>();

function boundsOf(c: GeoCountry): Bounds {
  let b = boundsCache.get(c.iso);
  if (b) return b;
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (const ring of unwrappedRings(c)) {
    for (const [x, y] of ring) {
      if (x < minx) minx = x;
      if (x > maxx) maxx = x;
      if (y < miny) miny = y;
      if (y > maxy) maxy = y;
    }
  }
  b = { minx, miny, maxx, maxy, area: (maxx - minx) * (maxy - miny) };
  boundsCache.set(c.iso, b);
  return b;
}

function inRing(x: number, y: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function countryAt(x: number, y: number): GeoCountry | null {
  // Small countries first so enclaves (Lesotho inside South Africa) win.
  let best: GeoCountry | null = null;
  let bestArea = Infinity;
  for (const c of GEO_COUNTRIES) {
    const b = boundsOf(c);
    if (b.area >= bestArea) continue;
    if (y < b.miny || y > b.maxy) continue;
    const rings = unwrappedRings(c);
    let hit = false;
    // Test the raw point plus both wrapped copies, so a dart in the Bering
    // Strait side of the seam still lands in the right country.
    for (const cx of [x, x + WORLD_W, x - WORLD_W]) {
      if (cx < b.minx || cx > b.maxx) continue;
      for (const ring of rings) {
        if (inRing(cx, y, ring)) { hit = true; break; }
      }
      if (hit) break;
    }
    if (hit) { best = c; bestArea = b.area; }
  }
  return best;
}

const pathCache = new Map<string, string>();

export function pathOf(c: GeoCountry): string {
  let p = pathCache.get(c.iso);
  if (p) return p;
  const rings = unwrappedRings(c);
  const b = boundsOf(c);
  const draw = (dx: number) =>
    rings
      .map(ring => 'M' + ring.map(pt => `${Math.round((pt[0] + dx) * 10) / 10},${pt[1]}`).join('L') + 'Z')
      .join('');
  p = draw(0);
  if (b.maxx > WORLD_W) p += draw(-WORLD_W);
  if (b.minx < 0) p += draw(WORLD_W);
  pathCache.set(c.iso, p);
  return p;
}

/* ---------------- DB nationality names per country ---------------- */
/** Spellings used by player_market_values.nationality where they differ from map names. */
const ISO_DB_NAMES: Record<string, string[]> = {
  gb: ['England', 'Scotland', 'Wales', 'Northern Ireland'],
  cz: ['Czech Republic', 'Czechia'],
  tr: ['Türkiye', 'Turkey'],
  ci: ["Cote d'Ivoire", 'Ivory Coast'],
  ba: ['Bosnia-Herzegovina', 'Bosnia & Herzegovina'],
  kr: ['Korea, South', 'South Korea'],
  kp: ['Korea, North'],
  us: ['United States'],
  gm: ['The Gambia', 'Gambia'],
  cd: ['DR Congo'],
  cg: ['Congo'],
  mk: ['North Macedonia'],
  ae: ['United Arab Emirates'],
  ie: ['Ireland'],
  nl: ['Netherlands'],
  ch: ['Switzerland'],
  za: ['South Africa'],
  sa: ['Saudi Arabia'],
  nz: ['New Zealand'],
  cv: ['Cape Verde'],
  cw: ['Curacao'],
  gw: ['Guinea-Bissau'],
  bf: ['Burkina Faso'],
  sl: ['Sierra Leone'],
  sv: ['El Salvador'],
  do: ['Dominican Republic'],
  tt: ['Trinidad and Tobago'],
  gq: ['Equatorial Guinea'],
};

export function dbNamesFor(c: GeoCountry): string[] {
  return ISO_DB_NAMES[c.iso] ?? [c.name];
}

export function isWcNation(c: GeoCountry): boolean {
  return dbNamesFor(c).some(n => WC2026_NATIONS.has(n));
}

/* ---------------- Topics ---------------- */
export type MapTopic = 'current' | 'wc2026' | 'alltime';

export const MAP_TOPICS: { id: MapTopic; label: string; emoji: string; desc: string }[] = [
  { id: 'current', label: 'Current Stars', emoji: '🌍', desc: 'Every nation is live. Hit anywhere with pros and draft them.' },
  { id: 'wc2026', label: 'World Cup 2026', emoji: '🏆', desc: 'Only the 48 qualified nations count. Everywhere else is a wasted dart.' },
  { id: 'alltime', label: 'All-Time', emoji: '🏛️', desc: 'Legends join every squad. Hit Brazil and Pele himself might answer.' },
];

/* ---------------- Bonus and hazard zones ---------------- */
export type ZoneKind = 'legend' | 'wonderkid' | 'wildcard' | 'mystery' | 'shark' | 'storm';

export interface Zone {
  kind: ZoneKind;
  x: number;
  y: number;
  r: number;
  label: string;
  emoji: string;
  bad?: boolean;
}

const ZONE_META: Record<ZoneKind, { label: string; emoji: string; bad?: boolean }> = {
  legend: { label: 'LEGEND', emoji: '👑' },
  wonderkid: { label: 'WONDERKID', emoji: '💎' },
  wildcard: { label: 'WILDCARD', emoji: '🃏' },
  mystery: { label: 'MYSTERY', emoji: '🎁' },
  shark: { label: 'SHARK', emoji: '🦈', bad: true },
  storm: { label: 'STORM', emoji: '🌪️', bad: true },
};

/** Which zones float on each throw (index 0-10). Gold pays out, red punishes. */
const ZONE_SCHEDULE: ZoneKind[][] = [
  [], ['legend'], ['shark'], ['wonderkid'], ['storm'],
  ['legend', 'shark'], ['wildcard'], ['mystery'], ['wonderkid', 'storm'],
  ['legend', 'mystery'], ['wildcard', 'shark'],
];

/** Fold elapsed travel back onto the board, even after several edges pass between frames. */
export function dartSweepProgress(distance: number): number {
  const lap = Math.max(0, distance) % 2;
  return lap <= 1 ? lap : 2 - lap;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Place this throw's bonus zones over open water inside the camera box. */
export function rollZones(view: MapView, throwIndex: number, seed: number): Zone[] {
  const kinds = ZONE_SCHEDULE[throwIndex % ZONE_SCHEDULE.length];
  if (kinds.length === 0) return [];
  const box = viewBoxOf(view);
  const rnd = mulberry(seed * 7919 + throwIndex * 131);
  const r = Math.max(11, Math.min(26, box.w * 0.04));
  const zones: Zone[] = [];
  for (const kind of kinds) {
    let placed = false;
    for (let tries = 0; tries < 40 && !placed; tries++) {
      const x = box.x + box.w * (0.08 + 0.84 * rnd());
      const y = box.y + box.h * (0.08 + 0.84 * rnd());
      if (countryAt(x, y) !== null) continue;
      if (zones.some(z => Math.hypot(z.x - x, z.y - y) < r * 2.6)) continue;
      zones.push({ kind, x, y, r, ...ZONE_META[kind] });
      placed = true;
    }
  }
  return zones;
}

/* ---------------- Throw resolution ---------------- */
export type MapHit =
  | { kind: 'zone'; zone: Zone }
  | { kind: 'country'; country: GeoCountry }
  | { kind: 'ocean' };

export function resolveMapThrow(x: number, y: number, zones: Zone[]): MapHit {
  for (const z of zones) {
    if (Math.hypot(z.x - x, z.y - y) <= z.r) return { kind: 'zone', zone: z };
  }
  const country = countryAt(x, y);
  if (country) return { kind: 'country', country };
  return { kind: 'ocean' };
}

/** Smaller targets pay more. Range roughly 12 (Russia) to 55 (tiny nations). */
export function accuracyPoints(hit: MapHit): number {
  if (hit.kind === 'zone') return hit.zone.bad ? 0 : 40;
  if (hit.kind === 'ocean') return 0;
  const b = boundsOf(hit.country);
  return Math.max(12, Math.min(55, Math.round(9000 / Math.sqrt(b.area + 60))));
}

/* ---------------- Draft choices ---------------- */
export interface DraftChoice {
  player: Player;
  outOfPosition: boolean;
}

interface MarketRow {
  player_name: string;
  position: string | null;
  age: number | null;
  nationality: string;
  club: string | null;
  market_value_usd: number | null;
  goals: number | null;
  assists: number | null;
}

function rowToPlayer(row: MarketRow): Player | null {
  const pos = normalizePosition(row.position ?? '');
  if (!pos || !row.player_name) return null;
  return {
    name: row.player_name,
    club: row.club ?? 'Unknown',
    nationality: row.nationality,
    league: getEnrichment(row.player_name, row.club ?? '').league,
    goals: row.goals ?? 0,
    assists: row.assists ?? 0,
    position: pos,
    kitNumber: 0,
    age: row.age ?? 0,
    marketValue: Math.max(1, Math.round((row.market_value_usd ?? 1_000_000) / 1_000_000)),
    difficulty: 'easy',
  };
}

const countryPoolCache = new Map<string, Player[]>();

/** Every 2026-valued pro of a nation, best first. Cached per country per session. */
export async function fetchCountryPool(country: GeoCountry): Promise<Player[]> {
  const cached = countryPoolCache.get(country.iso);
  if (cached) return cached;
  try {
    const names = dbNamesFor(country);
    const { data, error } = await fetchAllRows<MarketRow>((from, to) => supabase
      .from('player_market_values')
      .select('player_name, position, age, nationality, club, market_value_usd, goals, assists')
      .eq('year', 2026)
      .in('nationality', names)
      .order('market_value_usd', { ascending: false })
      .order('player_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to));
    if (error || !data) return [];
    const seen = new Set<string>();
    const pool: Player[] = [];
    for (const row of data as MarketRow[]) {
      const p = rowToPlayer(row);
      if (!p || seen.has(p.name)) continue;
      seen.add(p.name);
      pool.push(p);
    }
    countryPoolCache.set(country.iso, pool);
    return pool;
  } catch {
    return [];
  }
}

const fitsSlot = (p: Player, slot: FormationSlot) => slot.allowed.includes(p.position);

/** Keep the strongest three, then offer five different eligible players. */
export function variedChoices(pool: Player[], slot: FormationSlot, usedNames: Set<string>): DraftChoice[] {
  const used = new Set([...usedNames].map(name => name.toLowerCase()));
  const seen = new Set<string>();
  const eligible = pool.filter(player => {
    const key = player.name.toLowerCase();
    if (!fitsSlot(player, slot) || used.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => playerRating(b) - playerRating(a));
  const picks = eligible.slice(0, 3);
  const remaining = eligible.slice(3);
  const drawn: Player[] = [];
  while (picks.length + drawn.length < 8 && remaining.length > 0) {
    const index = Math.floor(Math.random() * remaining.length);
    drawn.push(...remaining.splice(index, 1));
  }
  /* Release AT: the five drawn tiles go out best first, the way a country hit shows its tiles. They used
     to go out in the order they were drawn (a wildcard read 90, 90, 89, 73, 89, 74, 74, 73). Who is drawn
     does not change. */
  drawn.sort((a, b) => playerRating(b) - playerRating(a));
  return [...picks, ...drawn].map(player => ({ player, outOfPosition: false }));
}

/** Raw DB position strings that normalize into this slot's allowed positions. */
function rawPositionsFor(slot: FormationSlot): string[] {
  return Object.keys(POSITION_NORMALIZE).filter(k => slot.allowed.includes(POSITION_NORMALIZE[k]));
}

/* ---------------- Generated fillers (honest fakes, clearly labeled) ---------------- */
const FILLER_LEAGUE = 'MLS' as League; // never shown; excluded from chemistry by fixedOverall

const filler = (name: string, nationality: string, slot: FormationSlot, overall: number): Player => ({
  name,
  club: 'Youth Academy',
  nationality,
  league: FILLER_LEAGUE,
  goals: 0,
  assists: 0,
  position: slot.allowed[0],
  kitNumber: 0,
  age: 18,
  marketValue: 1,
  difficulty: 'easy',
  fixedOverall: overall,
});

const SLOT_ROLE: Partial<Record<string, string>> = {
  GK: 'Keeper', CB: 'Defender', RB: 'Right Back', LB: 'Left Back',
  CM: 'Midfielder', CDM: 'Midfielder', CAM: 'Playmaker',
  RW: 'Winger', LW: 'Winger', RM: 'Winger', LM: 'Winger', RWB: 'Wing Back', LWB: 'Wing Back',
  ST: 'Striker', CF: 'Striker',
};

/** Ocean and shark consolation: a flat 40 overall trialist, no exceptions. */
export function oceanTrialist(slot: FormationSlot, source: 'ocean' | 'shark' | 'blocked' = 'ocean'): Player {
  const role = SLOT_ROLE[slot.allowed[0]] ?? 'Player';
  const name =
    source === 'shark' ? `Shark Bait ${role}` :
    source === 'blocked' ? `Wasted Dart ${role}` :
    `Open Trials ${role}`;
  return filler(name, source === 'shark' ? '🦈' : '🌊', slot, 40);
}

/**
 * A nation with pros but nobody at your position still fields a full squad:
 * you get its academy prospect at the slot, rated 40 to 52 by how deep the
 * country's pro pool runs. Never a fake real-person, always labeled Academy.
 */
export function academyProspect(country: GeoCountry, slot: FormationSlot, poolSize: number): Player {
  const role = SLOT_ROLE[slot.allowed[0]] ?? 'Player';
  const overall = 40 + Math.min(12, Math.floor(poolSize / 8));
  return filler(`${country.name} Academy ${role}`, dbNamesFor(country)[0], slot, overall);
}

const positionQueryCache = new Map<string, Player[]>();

/** Targeted per-position fetch so deep countries never hide their keepers. */
async function fetchCountryAtPosition(country: GeoCountry, slot: FormationSlot): Promise<Player[]> {
  const key = `${country.iso}:${slot.allowed.join('/')}`;
  const cached = positionQueryCache.get(key);
  if (cached) return cached;
  try {
    const { data, error } = await fetchAllRows<MarketRow>((from, to) => supabase
      .from('player_market_values')
      .select('player_name, position, age, nationality, club, market_value_usd, goals, assists')
      .eq('year', 2026)
      .in('nationality', dbNamesFor(country))
      .in('position', rawPositionsFor(slot))
      .order('market_value_usd', { ascending: false })
      .order('player_name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to));
    if (error || !data) return [];
    const seen = new Set<string>();
    const pool: Player[] = [];
    for (const row of data as MarketRow[]) {
      const p = rowToPlayer(row);
      if (!p || seen.has(p.name)) continue;
      seen.add(p.name);
      pool.push(p);
    }
    positionQueryCache.set(key, pool);
    return pool;
  } catch {
    return [];
  }
}

/** All-time topic: the country's legends who play the slot, best first. */
function countryLegends(country: GeoCountry, slot: FormationSlot, usedNames: Set<string>): Player[] {
  const names = new Set(dbNamesFor(country));
  if (country.iso === 'ru') names.add('Soviet Union');
  if (country.iso === 'cz') names.add('Czechoslovakia');
  const used = new Set([...usedNames].map(name => name.toLowerCase()));
  return LEGENDS
    .filter(p => names.has(p.nationality) && fitsSlot(p, slot) && !used.has(p.name.toLowerCase()))
    .sort((a, b) => playerRating(b) - playerRating(a));
}

/* Round 1145, a player's report asking for more variety: a country hit used to show the eight
   best it had at the slot, so the same dart always showed the same eight names however deep the
   country ran. It still shows eight. The best COUNTRY_KEEP_BEST are always among them, so the
   strongest pick a country can give is exactly what it was; the other tiles are drawn from
   everyone else the country has at the slot. A country with eight or fewer shows them all, as
   before. `ranked` arrives best first and the tiles go back out best first. */
export const COUNTRY_TILES = 8;
export const COUNTRY_KEEP_BEST = 4;

export function countryTiles(ranked: Player[], keepBest = COUNTRY_KEEP_BEST, random: () => number = Math.random): Player[] {
  if (ranked.length <= COUNTRY_TILES) return ranked;
  const kept = ranked.slice(0, keepBest);
  const rest = ranked.slice(keepBest);
  while (kept.length < COUNTRY_TILES) kept.push(rest.splice(Math.floor(random() * rest.length), 1)[0]);
  return kept.sort((a, b) => playerRating(b) - playerRating(a));
}

/**
 * What the hit country offers for the called position. Real players at the
 * position always surface (general pool first, then a targeted position
 * query). A nation with pros but nobody at the slot hands you its academy
 * prospect plus its best players out of position. A nation with no pros at
 * all still gives you the academy kid. Choices are never empty.
 */
export async function countryChoices(
  country: GeoCountry,
  slot: FormationSlot,
  usedNames: Set<string>,
  /* keepBest is how many of the best at the slot are always among the tiles. The page never sets
     it; scripts/simDartDraftPool.mjs passes COUNTRY_TILES to measure the old "best eight" rule. */
  opts: { alltime?: boolean; keepBest?: number; wc2026?: boolean } = {},
): Promise<DraftChoice[]> {
  // A map region can cover several football nations, such as the United Kingdom.
  const eligibleInTopic = (player: Player) => !opts.wc2026 || WC2026_NATIONS.has(player.nationality);
  const pool = (await fetchCountryPool(country)).filter(eligibleInTopic);
  const used = new Set([...usedNames].map(name => name.toLowerCase()));
  const fresh = pool.filter(p => !used.has(p.name.toLowerCase()));
  const legends = opts.alltime ? countryLegends(country, slot, usedNames) : [];
  let atPos = fresh.filter(p => fitsSlot(p, slot));
  if (atPos.length === 0) {
    const targeted = await fetchCountryAtPosition(country, slot);
    atPos = targeted.filter(p => eligibleInTopic(p) && !used.has(p.name.toLowerCase()));
  }
  if (legends.length > 0 || atPos.length > 0) {
    /* Release AT: two rounds answered the same report here. Round 1145's rule decides the tiles (the
       best COUNTRY_KEEP_BEST always, the rest drawn, best first, a shallow country unchanged), and
       Round 1182's promise that one name is never offered twice is kept in front of it: a legend
       and the same man's current row are one tile, the legend's. */
    const offered = new Set<string>();
    const ranked = [...legends, ...atPos]
      .filter(p => { const key = p.name.toLowerCase(); if (offered.has(key)) return false; offered.add(key); return true; })
      .sort((a, b) => playerRating(b) - playerRating(a));
    return countryTiles(ranked, opts.keepBest).map(player => ({ player, outOfPosition: false }));
  }
  const prospect: DraftChoice = { player: academyProspect(country, slot, pool.length), outOfPosition: false };
  const backups = fresh.slice(0, 4).map(player => ({ player, outOfPosition: true }));
  return [prospect, ...backups];
}

export function legendChoices(slot: FormationSlot, usedNames: Set<string>): DraftChoice[] {
  return variedChoices(LEGENDS, slot, usedNames);
}

export function wonderkidChoices(prefetch: Player[], slot: FormationSlot, usedNames: Set<string>): DraftChoice[] {
  return variedChoices(prefetch.filter(p => p.age > 0 && p.age <= 21), slot, usedNames);
}

export function wildcardChoices(prefetch: Player[], slot: FormationSlot, usedNames: Set<string>): DraftChoice[] {
  return variedChoices(prefetch, slot, usedNames);
}

/** Storm zone: blown into the bargain bin. Five picks from the cheap end of the pool.
 *  Round 1145: the pool went from 900 rows to 2,000, and its cheap end went with it. The storm
 *  is a punishment that was sized against the old pool, so it stops at minValue (the pool's
 *  stormFloor, what the 900th row is worth): nobody it offers is worth less than that. */
export function stormChoices(prefetch: Player[], slot: FormationSlot, usedNames: Set<string>, minValue = 0): DraftChoice[] {
  const fits = prefetch.filter(p => !usedNames.has(p.name) && fitsSlot(p, slot) && p.marketValue >= minValue);
  if (fits.length === 0) return [];
  const bin = fits.slice(-Math.min(20, fits.length));
  const step = Math.max(1, Math.floor(bin.length / 5));
  const picks: Player[] = [];
  for (let i = bin.length - 1; i >= 0 && picks.length < 5; i -= step) picks.push(bin[i]);
  return picks.map(player => ({ player, outOfPosition: false }));
}

/** Mystery zone: three random fitting players. Could be anyone.
 *  Round 1145: the pool went from 900 rows to 2,000. Three at random from all of it paid less than
 *  three from the old 900 did (the best of the three fell about two rating points on the saved
 *  table), and a gold zone must not pay less because the roster grew. So the three still come from
 *  the old pool's range, the men worth at least minValue (the pool's stormFloor, what the 900th row
 *  is worth), and the deeper pool shows as a fourth tile: one long shot from below that line. The
 *  best tile is never worse than it was and every mystery hit shows a name the old pool never held.
 *  With no floor (a pool that is not 900 deep) it is the three from anywhere it always was. */
export const MYSTERY_TILES = 3;
export function mysteryChoices(prefetch: Player[], slot: FormationSlot, usedNames: Set<string>, minValue = 0): DraftChoice[] {
  const fits = prefetch.filter(p => !usedNames.has(p.name) && fitsSlot(p, slot));
  if (fits.length === 0) return [];
  const top = fits.filter(p => p.marketValue >= minValue);
  const deep = fits.filter(p => p.marketValue < minValue);
  // Nobody left above the line at this slot: the gamble is whoever is left, as before.
  const main = top.length > 0 ? top : fits;
  const picks = new Set<number>();
  while (picks.size < Math.min(MYSTERY_TILES, main.length)) picks.add(Math.floor(Math.random() * main.length));
  const tiles = [...picks].map(i => ({ player: main[i], outOfPosition: false }));
  if (top.length > 0 && deep.length > 0) tiles.push({ player: deep[Math.floor(Math.random() * deep.length)], outOfPosition: false });
  return tiles;
}

/** The Machine drafts its XI from the same prefetch pool, tier-random. */
export function machineMapDraft(prefetch: Player[]): (Player | null)[] {
  const used = new Set<string>();
  return DART_SLOTS.map(slot => {
    const fits = prefetch.filter(p => !used.has(p.name) && fitsSlot(p, slot));
    if (fits.length === 0) return null;
    const cut = Math.max(1, Math.min(40, Math.floor(fits.length * 0.5)));
    const pick = fits[Math.floor(Math.random() * cut)];
    used.add(pick.name);
    return pick;
  });
}

/* ---------------- Country display colors ---------------- */
const CONT_HUE: Record<Continent, number> = {
  europe: 213, samerica: 152, namerica: 268, africa: 32, asia: 348,
};

function isoHash(iso: string): number {
  let h = 0;
  for (let i = 0; i < iso.length; i++) h = (h * 31 + iso.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function countryFill(c: GeoCountry, opts: { locked?: boolean; drafted?: boolean } = {}): string {
  if (opts.locked) return 'hsl(222 12% 15%)';
  const hue = CONT_HUE[c.continent];
  const light = 28 + (isoHash(c.iso) % 7);
  if (opts.drafted) return `hsl(${hue} 16% ${Math.max(16, light - 11)}%)`;
  return `hsl(${hue} 38% ${light}%)`;
}
