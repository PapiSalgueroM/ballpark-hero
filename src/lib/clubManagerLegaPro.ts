import { serieBMatchStream, type SerieBPeriod, type SerieBTie } from './clubManagerItalianPlayoffs';
import { sortItalianGroup } from './clubManagerItalianMovement';
import { lega2014Groups } from './clubManagerLegaClubs';
import { primaSeason, primaTie, type PrimaTable } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// Three regional groups merged into a single promotion bracket in 2014/15.
// https://it.wikipedia.org/wiki/Lega_Pro_2014-2015#Play-off_intergirone
function validField(clubs: readonly string[], size: number) {
  return Array.isArray(clubs) && clubs.length === size && new Set(clubs).size === size
    && clubs.every(c => typeof c === 'string' && c.length > 0 && c.trim() === c && !c.includes('|'));
}

export function legaDraw(field: readonly string[]) {
  if (!validField(field, 60)) return null;
  const groups = lega2014Groups.map(region => region.filter(c => field.includes(c)));
  const placed = new Set(groups.flat());
  const rest = field.filter(c => !placed.has(c)).sort();
  for (const group of groups) {
    group.push(...rest.splice(0, 20 - group.length));
    group.sort();
  }
  return groups;
}

type Table = PrimaTable['table'];

// Compare like finishing places. Only the top two fourth-place clubs
// qualify. For an exact tie on points and goal difference in a simulated
// season, use goals scored and a reproducible draw, never a club's name.
function comparePlaces(tables: readonly Table[], index: number, seed: number) {
  const rows = tables.map(table => table[index]).sort((a, b) => a.club < b.club ? -1 : 1);
  const rng = keyedRng(JSON.stringify(['lega-pro-ranking', seed, index, rows.map(r => r.club)]));
  return shuffled(rows, rng).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

export function legaPromotion(tables: readonly Table[], seed: number, play: SerieBPeriod) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Array.isArray(tables) || tables.length !== 3
    || tables.some(t => !Array.isArray(t) || t.length !== 20 || t.some((row, i) => !row
      || ![row.pts, row.gf, row.ga].every(Number.isSafeInteger) || row.gf < 0 || row.ga < 0
      || i > 0 && row.pts > t[i - 1].pts))
    || !validField(tables.flatMap(t => t.map(row => row.club)), 60)) return null;
  const seeds = [1, 2, 3].flatMap(i => comparePlaces(tables, i, seed)).slice(0, 8).map(row => row.club);
  const ties: SerieBTie[] = [];
  const round = (a: number, b: number, stage: SerieBTie['stage']) => {
    const tie = primaTie(seeds, a, b, stage, play, true);
    ties.push(tie);
    return seeds.indexOf(tie.winner);
  };
  const winners = [0, 1, 2, 3].map(i => round(i, 7 - i, 'Quarterfinal'));
  const left = round(winners[0], winners[3], 'Semifinal');
  const right = round(winners[1], winners[2], 'Semifinal');
  const winner = seeds[round(left, right, 'Final')];
  return { seeds, ties, winner };
}

export function legaSurvival(order: readonly string[], play: SerieBPeriod) {
  if (!validField(order, 20)) return null;
  // No extra time or away-goal rule. On aggregate equality the better
  // league finish wins the tie. Twentieth goes down without a playoff.
  const ties = [primaTie(order, 15, 18, 'Survival playoff', play),
    primaTie(order, 16, 17, 'Survival playoff', play)];
  const out = [order[19], ...ties.map(({ winner, games: [first] }) => first.home === winner ? first.away : first.home)];
  return { ties, out };
}

export type LegaReport = {
  year: number;
  groups: (PrimaTable & { survival: NonNullable<ReturnType<typeof legaSurvival>> })[];
  promotion: NonNullable<ReturnType<typeof legaPromotion>>;
  promoted: string[];
  entries: string[];
  intake: PrimaTable & { places: number };
};

// Rebuild the season from the frozen memberships and independent match
// streams. Save only the two lists of clubs that enter the next season.
// Later seasons currently reuse this format as a simulated continuation.
export function legaReport(year: number, field: readonly string[], seed: number,
  strengths: Record<string, number>, lower: readonly string[]): LegaReport | null {
  const draw = legaDraw(field);
  if (!draw || !Number.isSafeInteger(year) || year < 2014 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
    || !validField(lower, 12) || lower.some(c => field.includes(c))) return null;
  const league = serieBMatchStream(year, seed, strengths, 'lega-league');
  const playout = serieBMatchStream(year, seed, strengths, 'lega-survival');
  const groups: LegaReport['groups'] = [];
  for (const clubs of draw) {
    const finish = primaSeason(clubs, (h, a) => league(h, a, 'regulation'));
    const table = sortItalianGroup(finish, 20, seed);
    if (!table) return null;
    const survival = legaSurvival(table.map(t => t.club), playout);
    if (!survival) return null;
    groups.push({ table, results: finish.results, survival });
  }
  const promotion = legaPromotion(groups.map(g => g.table), seed, serieBMatchStream(year, seed, strengths, 'lega-promotion'));
  if (!promotion) return null;
  const promoted = [...groups.map(g => g.table[0].club), promotion.winner];
  const qualify = serieBMatchStream(year, seed, strengths, 'lega-intake');
  const finish = primaSeason([...lower].sort(), (h, a) => qualify(h, a, 'regulation'));
  const table = sortItalianGroup(finish, 12, seed);
  if (!table) return null;
  const entries = table.slice(0, 9).map(t => t.club);
  return { year, groups, promotion, promoted, entries, intake: { table, results: finish.results, places: 9 } };
}

export function legaExchange(report: LegaReport, fromB: string[]) {
  const relegated = report.groups.flatMap(g => g.survival.out);
  const leaving = new Set([...relegated, ...report.promoted]);
  const retained = report.groups.flatMap(g => g.table.map(r => r.club)).filter(c => !leaving.has(c));
  const outside = [...retained, ...report.entries, ...fromB];
  const lowerPool = [...report.intake.table.slice(report.intake.places).map(t => t.club), ...relegated];
  if (!validField(fromB, 4) || outside.length !== 60 || lowerPool.length !== 12
    || !validField([...outside, ...lowerPool, ...report.promoted], 76)) return null;
  return { outside, lowerPool };
}
