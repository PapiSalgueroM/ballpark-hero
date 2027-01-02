import { germanDivisionAt } from './clubManagerGermanDivision';
import { germanDivisionSquad } from './clubManagerGermanRoster';
import { GERMAN_OPENING_ROSTERS } from '@/data/clubManagerGermanOpening';
import type { GermanField } from './clubManagerGermanMovement';
import type { ProjectedPlayer } from './clubManagerEras';

// The source sometimes lists a line (e.g. midfield) but no exact position.
// Match the year and identity so a namesake or a replacement gets no label.
export function germanPositionNote(year: number, key: string | undefined) {
  if (!key || !key.startsWith('["era' + year + '",')) return;
  let row: unknown;
  try { row = JSON.parse(key); } catch { return; }
  if (!Array.isArray(row) || row.length !== 6 || row[5] !== 0) return;
  const [, club, name, pos, born] = row;
  const source = GERMAN_OPENING_ROSTERS[year]?.find(t => t.club === club)
    ?.players.find(p => p[0] === name && p[1] + 1 === born);
  if (!source || source[4] || source[2] === 'GK') return;
  const label = { MID: 'Midfielder', DEF: 'Defender', ATT: 'Forward' }[source[2]];
  return label + ' · ' + pos + ' is an estimate';
}

const squads = new Map<string, ProjectedPlayer[]>();
export function germanSide(year: number, seed: number, club: string, elapsed: number) {
  if (!GERMAN_OPENING_ROSTERS[year]?.some(t => t.club === club)) return undefined;
  const key = JSON.stringify([year, seed, club, elapsed]);
  let players = squads.get(key);
  if (!players) {
    players = germanDivisionSquad(year, seed, club, elapsed);
    if (!players.length) return;
    if (squads.size >= 144) squads.delete(squads.keys().next().value!);
    squads.set(key, players);
  }
  return players;
}

// Memoize immutable results for the first summer only. Later seasons use
// the same world tables and score records as the other domestic leagues.
const first = new Map<string, GermanField>();
export function germanOpeningFinish(year: number, seed: number): GermanField | undefined {
  const key = year + '|' + seed;
  const hit = first.get(key);
  if (hit) return hit;
  const end = germanDivisionAt(year, seed, 34);
  if (!end) return;
  const clubs = end.table.map(r => r.club).sort();
  const results: GermanField['results'] = {};
  for (const g of end.reports.flat()) results[g.home + '|' + g.away] = [g.hg, g.ag];
  const field = { clubs, results, table: end.table.map(({ club, w, d, l, gf, ga, pts }) => ({ club, w, d, l, gf, ga, pts })) };
  if (first.size >= 8) first.delete(first.keys().next().value!);
  first.set(key, field);
  return field;
}
