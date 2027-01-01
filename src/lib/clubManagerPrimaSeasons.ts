// Two final seasons of Prima Divisione before the 2014 reform.
// Historical membership guides regional allocation. Never impose a historical
// deduction, forced demotion or licence refusal on a simulated table.
// https://it.wikipedia.org/wiki/Lega_Pro_Prima_Divisione_2012-2013
// https://it.wikipedia.org/wiki/Lega_Pro_Prima_Divisione_2013-2014
import { entrants2012, entrants2013 } from './clubManagerPrimaClubs';
import { legaArrivals } from './clubManagerLegaClubs';
import { primaGroups, runPrima, primaSeason, type PrimaReport } from './clubManagerPrimaDivisione';
import { serieBMatchStream } from './clubManagerItalianPlayoffs';
import { sortItalianGroup } from './clubManagerItalianMovement';

const north12 = ['AlbinoLeffe', 'Carpi', 'Como', 'Cremonese', 'Cuneo', 'Feralpisalò', 'Lecce', 'Lumezzane',
  'Pavia', 'Portogruaro', 'Reggiana', 'San Marino', 'Südtirol', 'Trapani', 'Treviso', 'Tritium', 'Virtus Entella'];
const south12 = ['Andria BAT', 'Avellino', 'Barletta', 'Benevento', 'Carrarese', 'Catanzaro', 'Frosinone',
  'Gubbio', 'Latina', 'Nocerina', 'Paganese', 'Perugia', 'Pisa', 'Prato', 'Sorrento', 'Viareggio'];
const north13 = ['AlbinoLeffe', 'Carrarese', 'Como', 'Cremonese', 'Feralpisalò', 'Lumezzane', 'Pavia',
  'Pro Patria', 'Pro Vercelli', 'Reggiana', 'San Marino', 'Savona', 'Südtirol', 'Venezia', 'Vicenza', 'Virtus Entella'];
const south13 = ['Ascoli', 'Barletta', 'Benevento', 'Catanzaro', 'Frosinone', 'Grosseto', 'Gubbio', "L'Aquila",
  'Lecce', 'Nocerina', 'Paganese', 'Perugia', 'Pisa', 'Pontedera', 'Prato', 'Salernitana', 'Viareggio'];

// Assign the clubs with a known group first. Fill the remaining places
// from the saved field in a stable order independent of the UI or locale.
export function primaDraw(field: readonly string[], year: number) {
  if (year === 2011) return primaGroups(field);
  if ((year !== 2012 && year !== 2013) || !Array.isArray(field) || field.length !== 33
    || new Set(field).size !== 33 || !field.every(c => typeof c === 'string' && c.trim() && !c.includes('|'))) return null;
  const north = year === 2012 ? north12 : north13, south = year === 2012 ? south12 : south13;
  const a = north.filter(c => field.includes(c)), b = south.filter(c => field.includes(c));
  const rest = field.filter(c => !a.includes(c) && !b.includes(c)).sort();
  a.push(...rest.splice(0, north.length - a.length));
  b.push(...rest);
  return [a.sort(), b.sort()];
}

export function primaSeasonReport(year: number, field: readonly string[], seed: number, strengths: Record<string, number>) {
  const groups = primaDraw(field, year);
  return groups && runPrima(groups, seed, strengths, year, year < 2013);
}

// Keep all clubs that won survival. The real 2012 draw had four licence
// exclusions and seven entries. With no administrative removals there are
// three openings instead. Simulate a qualifying table for those places.
// Older saves keep their 2014 draw. In new saves, 23 new arrivals and
// four qualifiers fill all 27 extra places in the merged league.
export function primaExchange(report: PrimaReport, fromB: string[], lower: readonly string[],
  seed: number, strengths: Record<string, number>, merge = false) {
  const { year, groups, promoted } = report;
  const reform = merge && year === 2013;
  const relegated = groups.flatMap(g => g.survival?.out ?? []);
  const retained = groups.flatMap(g => g.table.map(r => r.club)).filter(c => !relegated.includes(c) && !promoted.includes(c));
  const candidates = year === 2011 ? entrants2012 : year === 2012 ? entrants2013 : [...lower].sort();
  const taken = reform ? 4 : year === 2012 ? 6 : 3;
  if (fromB.length !== 4 || lower.length !== (year === 2011 ? 0 : year === 2012 ? 10 : 16)) return null;
  let intake;
  if (candidates.length > taken) {
    const play = serieBMatchStream(year, seed, strengths, 'prima-intake');
    const ledger = primaSeason(candidates, (h, a) => play(h, a, 'regulation'));
    const table = sortItalianGroup(ledger, candidates.length, seed);
    if (!table) return null;
    intake = { table, results: ledger.results, places: taken };
  }
  const entries = intake ? intake.table.slice(0, taken).map(r => r.club) : [...candidates];
  if (reform) entries.push(...legaArrivals);
  const outside = [...retained, ...entries, ...fromB];
  const lowerPool = [...lower, ...relegated, ...(year === 2011 ? candidates : [])].filter(c => !entries.includes(c));
  const all = [...outside, ...lowerPool, ...promoted];
  if (outside.length !== (reform ? 60 : year === 2013 ? 36 : 33) || all.length !== new Set(all).size
    || reform && lowerPool.length !== 12) return null;
  const prima: PrimaReport = { ...report, entries, intake };
  if (reform) prima.legaNext = true;
  return { outside, lowerPool, prima };
}
