import { serieBMatchStream, type SerieBPeriod, type SerieBTie } from './clubManagerItalianPlayoffs';
import { orderItalianRows, sortItalianGroup } from './clubManagerItalianMovement';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { lega2014Groups, lega2015Arrivals, lega2015Groups } from './clubManagerLegaClubs';
import { primaSeason, primaTie, type PrimaTable } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// Three regional groups merged into a single promotion bracket in 2014/15.
// https://it.wikipedia.org/wiki/Lega_Pro_2014-2015#Play-off_intergirone
function validField(clubs: readonly string[], size: number) {
  return Array.isArray(clubs) && clubs.length === size && new Set(clubs).size === size
    && clubs.every(c => typeof c === 'string' && c.length > 0 && c.trim() === c && !c.includes('|'));
}

export function legaDraw(field: readonly string[], size: 18 | 20 = 20) {
  if ((size !== 18 && size !== 20) || !validField(field, 3 * size)) return null;
  const regions = size === 18 ? lega2015Groups : lega2014Groups;
  const groups = regions.map(region => region.filter(c => field.includes(c)));
  const placed = new Set(groups.flat());
  const rest = field.filter(c => !placed.has(c)).sort();
  for (const group of groups) {
    group.push(...rest.splice(0, size - group.length));
    group.sort();
  }
  return groups;
}

type Table = PrimaTable['table'];
type Ledgers = readonly PrimaTable['results'][];

// Lega Pro 159/DIV, 8 April 2016, pp. 389 and 392. Only the two final
// criteria need home and away records. Count an away win once for each side
// involved, as a win for the visitor and a home loss for the host.
function venueRecord(club: string, scores: Ledgers) {
  let awayWins = 0, homeLosses = 0;
  for (const ledger of scores) {
    for (const [pair, [home, away]] of Object.entries(ledger)) {
      if (home >= away) continue;
      if (pair.endsWith('|' + club)) awayWins++;
      if (pair.startsWith(club + '|')) homeLosses++;
    }
  }
  return { awayWins, homeLosses };
}

// Keep the rule and the explanation shown to a manager together.
export function lega2015Edge(a: Table[number], b: Table[number], scores: Ledgers) {
  const edge = (reason: string, x: number, y: number, fewer = false) => x === y ? null
    : { reason, values: [x, y], order: fewer ? x - y : y - x };
  const overall = edge('points', a.pts, b.pts)
    ?? edge('goal difference', a.gf - a.ga, b.gf - b.ga)
    ?? edge('goals scored', a.gf, b.gf)
    ?? edge('fewer goals conceded', a.ga, b.ga, true)
    ?? edge('wins', a.w, b.w) ?? edge('fewer losses', a.l, b.l, true);
  if (overall) return overall;
  const x = venueRecord(a.club, scores), y = venueRecord(b.club, scores);
  return edge('away wins', x.awayWins, y.awayWins) ?? edge('fewer home losses', x.homeLosses, y.homeLosses, true);
}

export function legaTable2015(table: LeagueFinish['table'], results: PrimaTable['results'], seed: number) {
  // Every earlier criterion, including the mini-table for all clubs level
  // on points, is shared with previous seasons. There are no unresolved
  // cutoffs when every complete tie has a seeded draw.
  return orderItalianRows({ table, results }, [], seed, (a, b) => lega2015Edge(a, b, [results])?.order ?? 0)!;
}

// Teams from different groups have no head-to-head mini-table. Preserve
// the shorter comparison for all earlier draws and 20-team seasons.
function comparePlaces(tables: readonly Table[], index: number, seed: number, scores: Ledgers) {
  const rows = tables.map(table => table[index]).sort((a, b) => a.club < b.club ? -1 : 1);
  const rng = keyedRng(JSON.stringify(['lega-pro-ranking', seed, index, rows.map(r => r.club)]));
  return shuffled(rows, rng).sort((a, b) => tables[0].length === 18 ? lega2015Edge(a, b, scores)?.order ?? 0
    : b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}

export function legaPromotion(tables: readonly Table[], seed: number, play: SerieBPeriod, scores: Ledgers = []) {
  const size = tables?.[0]?.length;
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || !Array.isArray(tables) || tables.length !== 3
    || (size !== 18 && size !== 20)
    || tables.some(t => !Array.isArray(t) || t.length !== size || t.some((row, i) => !row
      || ![row.pts, row.gf, row.ga].every(Number.isSafeInteger) || row.gf < 0 || row.ga < 0
      || i > 0 && row.pts > t[i - 1].pts))
    || !validField(tables.flatMap(t => t.map(row => row.club)), 3 * size)) return null;
  const seeds = [1, 2, 3].flatMap(i => comparePlaces(tables, i, seed, scores)).slice(0, 8).map(row => row.club);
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
  const size = order?.length;
  if ((size !== 18 && size !== 20) || !validField(order, size)) return null;
  // No extra time or away-goal rule. On aggregate equality the better
  // league finish wins the tie. Last goes down without a playoff.
  const ties = [primaTie(order, size - 5, size - 2, 'Survival playoff', play),
    primaTie(order, size - 4, size - 3, 'Survival playoff', play)];
  const out = [order[size - 1], ...ties.map(({ winner, games: [first] }) => first.home === winner ? first.away : first.home)];
  return { ties, out };
}

export type LegaReport = {
  year: number;
  contraction?: true;
  groups: (PrimaTable & { survival: NonNullable<ReturnType<typeof legaSurvival>> })[];
  promotion: NonNullable<ReturnType<typeof legaPromotion>>;
  promoted: string[];
  entries: string[];
  intake: PrimaTable & { places: number };
};

// Four go up and four come down. Nine sporting exits leave three
// places when the field shrinks by six, and fifteen when it grows back.
// The 2015 edition adds six contenders to the lower pool in summer 2015.
export function legaFormat(year: number, contraction: boolean) {
  const size = contraction && year === 2015 ? 18 : 20;
  const lower = !contraction || year === 2014 ? 12 : year === 2015 ? 24 : 18;
  const newcomers = contraction && year === 2014 ? lega2015Arrivals : [];
  const places = !contraction ? 9 : year === 2014 ? 3 : year === 2015 ? 15 : 9;
  return { size, lower, newcomers, places } as const;
}

// Rebuild the season from the frozen memberships and independent match
// streams. Save only the two lists of clubs that enter the next season.
export function legaReport(year: number, field: readonly string[], seed: number,
  strengths: Record<string, number>, lower: readonly string[], contraction = false): LegaReport | null {
  const format = legaFormat(year, contraction);
  const draw = legaDraw(field, format.size);
  if (!draw || !Number.isSafeInteger(year) || year < 2014 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
    || !validField(lower, format.lower)) return null;
  const candidates = [...lower, ...format.newcomers].sort();
  if (!validField([...field, ...candidates], field.length + candidates.length)) return null;
  const league = serieBMatchStream(year, seed, strengths, 'lega-league');
  const playout = serieBMatchStream(year, seed, strengths, 'lega-survival');
  const groups: LegaReport['groups'] = [];
  for (const clubs of draw) {
    const finish = primaSeason(clubs, (h, a) => league(h, a, 'regulation'));
    if (format.size === 18 && !completeLeagueFinish(finish, format.size)) return null;
    const table = format.size === 18 ? legaTable2015(finish.table, finish.results, seed)
      : sortItalianGroup(finish, format.size, seed);
    if (!table) return null;
    const survival = legaSurvival(table.map(t => t.club), playout);
    if (!survival) return null;
    groups.push({ table, results: finish.results, survival });
  }
  const promotion = legaPromotion(groups.map(g => g.table), seed, serieBMatchStream(year, seed, strengths, 'lega-promotion'),
    groups.map(g => g.results));
  if (!promotion) return null;
  const promoted = [...groups.map(g => g.table[0].club), promotion.winner];
  const qualify = serieBMatchStream(year, seed, strengths, 'lega-intake');
  const finish = primaSeason(candidates, (h, a) => qualify(h, a, 'regulation'));
  const table = sortItalianGroup(finish, candidates.length, seed);
  if (!table) return null;
  const { places } = format;
  const entries = table.slice(0, places).map(t => t.club);
  return { year, ...(contraction && { contraction: true }), groups, promotion, promoted, entries, intake: { table, results: finish.results, places } };
}

export function legaExchange(report: LegaReport, fromB: string[]) {
  const relegated = report.groups.flatMap(g => g.survival.out);
  const leaving = new Set([...relegated, ...report.promoted]);
  const retained = report.groups.flatMap(g => g.table.map(r => r.club)).filter(c => !leaving.has(c));
  const outside = [...retained, ...report.entries, ...fromB];
  const lowerPool = [...report.intake.table.slice(report.intake.places).map(t => t.club), ...relegated];
  const next = legaFormat(report.year + 1, !!report.contraction);
  if (!validField(fromB, 4) || outside.length !== 3 * next.size || lowerPool.length !== next.lower
    || !validField([...outside, ...lowerPool, ...report.promoted], 3 * next.size + next.lower + 4)) return null;
  return { outside, lowerPool };
}
