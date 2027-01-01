import { juventusReserve, lega2017Aliases, lega2018Groups } from './clubManagerLegaClubs';

export function serieCGroups2018(field: readonly string[]) {
  if (!Array.isArray(field) || field.length !== 59) return null;
  const normalized = new Map<string, string>();
  for (const name of field) {
    if (typeof name !== 'string' || !name.trim() || name !== name.trim() || name.includes('|')) return null;
    const id = lega2017Aliases.get(name) ?? name;
    if (normalized.has(id)) return null;
    normalized.set(id, name);
  }
  // In a career both clubs can still be active. Neither acquires the
  // other's players. The regional template can place only one in that slot.
  if (!normalized.has('Vicenza') && normalized.has('Bassano')) normalized.set('Vicenza', normalized.get('Bassano')!);
  const regions = lega2018Groups.map(group => group.flatMap(id => normalized.get(id) ?? []));
  const placed = new Set(regions.flat());
  const other = field.filter(c => !placed.has(c)).sort();
  return regions.map((region, i) => [...region, ...other.splice(0, lega2018Groups[i].length - region.length)].sort());
}

export type SerieCContext = {
  // Juventus must be in the incoming Serie A. The 2019 rule explicitly
  // applies again, even when the reserve side finished safely in Serie C.
  parentInA: boolean;
  reserveInB: boolean;
  fromB: string[];
  // In summer 2019 the fifth promotion takes the slot previously returned
  // to the highest of the waiting clubs. It joins the next qualifying draw.
  waiting?: string;
};

export type SerieCAdmission = {
  status: 'joined' | 'inactive' | 'registered' | 'parent' | 'relegated';
  places: number;
  drops: string[];
  promoted: string[];
  reprieve?: string;
  waiting?: string;
};

// 40 and 42 of 2018, 140/A and 141/A of 2019. The career never forces
// the real exclusions. A vacancy in B keeps the first eligible sporting
// loser in B, in playout then league order (121/A). A vacancy in C goes
// to the next qualifying club. Keep the original results in the report.
export function serieCAdmission(year: number, ctx: SerieCContext, field: readonly string[],
  promoted: readonly string[], relegated: readonly string[]): SerieCAdmission | null {
  const { parentInA, reserveInB, fromB, waiting } = ctx;
  const inC = field.includes(juventusReserve);
  if (year < 2017 || year === 2017 && (inC || reserveInB) || reserveInB && inC
    || fromB.length !== 4 || new Set(fromB).size !== 4 || fromB.some(c => field.includes(c))
    || !reserveInB && fromB.includes(juventusReserve) || (year === 2018) !== !!waiting
    || waiting && (field.includes(waiting) || fromB.includes(waiting) || waiting === juventusReserve)) return null;
  const status = year === 2017 ? parentInA ? 'joined' : 'parent'
    : !inC && !reserveInB ? 'inactive' : relegated.includes(juventusReserve) ? 'relegated'
    : parentInA ? 'registered' : 'parent';
  const withdrawn = status === 'parent';
  const losesBPlace = withdrawn && (promoted.includes(juventusReserve)
    || reserveInB && !fromB.includes(juventusReserve));
  const reprieve = losesBPlace ? fromB.find(c => c !== juventusReserve) : undefined;
  const drops = fromB.filter(c => c !== reprieve && !(withdrawn && c === juventusReserve));
  const admitted = promoted.filter(c => !withdrawn || c !== juventusReserve);
  const retained = field.filter(c => !promoted.includes(c) && !relegated.includes(c)
    && !(withdrawn && c === juventusReserve));
  const places = (year === 2017 ? 59 : 60) - retained.length - drops.length - Number(status === 'joined');
  return { status, places, drops, promoted: admitted, ...(reprieve && { reprieve }), ...(waiting && { waiting }) };
}
