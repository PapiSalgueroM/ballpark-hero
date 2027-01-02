import { worldYear, type CareerState } from './clubManager';
import { globalCups, globalClubKey as clubKeyOf } from './clubManagerGlobalCups';

export type GlobalPlan = 'balanced' | 'press' | 'rotate' | 'off';
type PlayPlan = Exclude<GlobalPlan, 'off'>;

// Only the draw inputs and the tiers used by that edition need to travel
// with the save. Later transfers and promotions must not rewrite a final.
export interface CupEntry {
  year: number;
  club: string;
  plan: PlayPlan;
  seed: string;
  europe: string[];
  tiers: [string, number][];
}
export interface CupSeries {
  plan: GlobalPlan;
  winners: [number, string][];
  latest?: CupEntry;
  lastWorld?: CupEntry;
}

export const globalYear = (career: CareerState) => worldYear(career) + 1;
const validPlan = (plan: string) => ['balanced', 'press', 'rotate'].includes(plan);
export function updateGlobalPlan(c: CareerState, plan: GlobalPlan): CareerState | null {
  if (globalYear(c) < 2026 || c.live || c.pendingSummary || c.retired || c.sacked || c.wilderness ||
    c.week >= c.calendar.length || c.cupSeries?.latest?.year === globalYear(c) || (plan !== 'off' && !validPlan(plan)) || (c.cupSeries?.plan ?? 'off') === plan) return null;
  return { ...c, cupSeries: { winners: [], ...c.cupSeries, plan } };
}

function run(entry: CupEntry, tier: (name: string) => number) {
  const {year, seed, club, plan, europe} = entry;
  const rating = (target: PlayPlan) => (name: string) => tier(name) +
    (clubKeyOf(name) !== clubKeyOf(club) || plan === 'balanced' ? 0 : plan === target ? -0.6 : 0.4);
  return globalCups(year, seed, europe, rating('press'), rating('rotate'));
}

export function replayCup(entry?: CupEntry) {
  if (!entry || !Number.isInteger(entry.year) || entry.year < 2026 || typeof entry.club !== 'string'
    || !validPlan(entry.plan) || typeof entry.seed !== 'string' || !Array.isArray(entry.europe)
    || !entry.europe.length || entry.europe.length > 12 || !entry.europe.every(n => typeof n === 'string' && n.trim())
    || !Array.isArray(entry.tiers) || entry.tiers.length > 48
    || !entry.tiers.every(r => Array.isArray(r) && typeof r[0] === 'string' && Number.isFinite(r[1]))) return null;
  const tiers = new Map(entry.tiers);
  const played = run(entry, name => tiers.get(name) ?? NaN);
  return played.annual.length === 5 && [...played.annual, ...played.world?.matches ?? []].every(
    m => tiers.has(m.home) && tiers.has(m.away)) ? played : null;
}

export function closeGlobalCups(c: CareerState, holder: string | null, tables: {clubs: string[]}[], seed: string,
  strength: (name: string) => number, tier: (name: string) => number) {
  const series = c.cupSeries;
  const year = globalYear(c);
  if (!series || series.plan === 'off' || !validPlan(series.plan) || !holder || year < 2026 || c.live ||
    c.pendingSummary || c.sacked || c.retired || c.wilderness || c.week < c.calendar.length || series.latest?.year === year) return;
  const old = Array.isArray(series.winners) ? series.winners.filter(row => Array.isArray(row) &&
    Number.isInteger(row[0]) && row[0] > year - 4 && row[0] < year && typeof row[1] === 'string' && row[1].length > 0) : [];
  const winners: CupSeries['winners'] = [[year, holder], ...old.slice(0, 3)];
  const entries = new Map<string, string>();
  const mine = clubKeyOf(c.clubName);
  function add(name: string) {
    const key = clubKeyOf(name);
    if (key && !entries.has(key) && entries.size < 12) entries.set(key, key === mine ? c.clubName : name);
  }
  add(holder);
  if ((year - 2025) % 4 === 0) {
    for (const [, club] of winners) add(club);
    // Invite domestic champions before runners-up. Strength separates teams
    // on the same finishing position, without inventing a coefficient table.
    const ranked = tables.flatMap(table => table.clubs.slice(0, 12).map((name, i) => ({name, i, rating: strength(name)})));
    ranked.sort((a, b) => a.i - b.i || b.rating - a.rating || (a.name < b.name ? -1 : a.name === b.name ? 0 : 1));
    for (const row of ranked) add(row.name);
  }
  const entry: CupEntry = {year, club: c.clubName, plan: series.plan, europe: [...entries.values()], seed, tiers: []};
  const tiers = new Map<string, number>();
  const result = run(entry, name => {
    if (!tiers.has(name)) tiers.set(name, tier(name));
    return tiers.get(name)!;
  });
  entry.tiers = [...tiers];
  const annual = result.annual.at(-1);
  if (!annual) return;
  const lastWorld = series.latest && (series.latest.year - 2025) % 4 === 0 && series.latest.europe?.length === 12
    ? series.latest : series.lastWorld;
  c.cupSeries = { plan: series.plan, winners, latest: entry, ...(lastWorld && !result.world ? {lastWorld} : {}) };
  function award(name: string, winner?: string) {
    if (winner && clubKeyOf(winner) === mine && !c.trophies.some(t => t.name === name && t.season === c.season)) {
      c.trophies.push({ name, emoji: '🌐', season: c.season, minor: true });
    }
  }
  award('Intercontinental Cup', annual.winner);
  award('Club World Cup', result.world?.champion);
}
