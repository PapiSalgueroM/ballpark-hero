import { serieBMatchStream, type SerieBPeriod, type SerieBTie } from './clubManagerItalianPlayoffs';
import { orderItalianRows, sortItalianGroup } from './clubManagerItalianMovement';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { lega2014Groups, lega2015Arrivals, lega2015Groups, lega2016Arrivals, lega2016Groups,
  juventusReserve, lega2017Aliases, lega2017Arrivals, lega2017Groups, lega2018Arrivals } from './clubManagerLegaClubs';
import { serieCAdmission, serieCGroups2018, type SerieCAdmission, type SerieCContext } from './clubManagerSerieCRegistration';
import { legaCup2018 } from './clubManagerLegaCup2018';
import { legaPromotion2018, legaSurvival2018, type Lega2018Promotion } from './clubManagerLegaPro2018';
import { legaCup2017 } from './clubManagerLegaCup2017';
import { legaPromotion2017, legaSurvival2017, type Lega2017Promotion } from './clubManagerLegaPro2017';
import { legaCup2016, type LegaCup2016 } from './clubManagerLegaCup2016';
import { legaPromotion2016, legaSurvival2016, type Lega2016Period, type Lega2016Promotion, type Lega2016Survival } from './clubManagerLegaPro2016';
import { primaSeason, primaTie, type PrimaTable } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// Three regional groups merged into a single promotion bracket in 2014/15.
// https://it.wikipedia.org/wiki/Lega_Pro_2014-2015#Play-off_intergirone
function validField(clubs: readonly string[], size: number) {
  return Array.isArray(clubs) && clubs.length === size && new Set(clubs).size === size
    && clubs.every(c => typeof c === 'string' && c.length > 0 && c.trim() === c && !c.includes('|'));
}

export function legaDraw(field: readonly string[], size: 18 | 19 | 20 = 20, expanded = false) {
  if (![18, 19, 20].includes(size) || !validField(field, 3 * size)) return null;
  const originalName = field.includes('Lupa Castelli Romani');
  if (expanded && (size !== 20 || originalName && field.includes('Racing Roma'))) return null;
  const registered = size === 19 ? new Map(field.map(c => [lega2017Aliases.get(c) ?? c, c])) : null;
  if (registered && registered.size !== field.length) return null;
  const regions = registered ? lega2017Groups.map(g => g.map(c => registered.get(c) ?? c))
    : expanded ? lega2016Groups.map(g => g.map(c => c === 'Racing Roma' && originalName ? 'Lupa Castelli Romani' : c))
    : size === 18 ? lega2015Groups : lega2014Groups;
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
  expanded?: true;
  serieC?: true;
  series2018?: true;
  admission?: SerieCAdmission;
  cross?: SerieBTie;
  ages?: Record<string, number>;
  cup?: LegaCup2016;
  groups: (PrimaTable & { survival: NonNullable<ReturnType<typeof legaSurvival>> | Lega2016Survival })[];
  promotion: NonNullable<ReturnType<typeof legaPromotion>> | Lega2016Promotion | Lega2017Promotion | (Lega2018Promotion & { winner?: never });
  promoted: string[];
  entries: string[];
  intake: PrimaTable & { places: number };
};

// Four go up and four come down. Nine sporting exits leave three
// places when the field shrinks by six, and fifteen when it grows back.
// The 2015 edition adds six contenders to the lower pool in summer 2015.
export function legaFormat(year: number, contraction: boolean, expanded = false, serieC = false,
  series2018 = false, reserveActive = false) {
  if (series2018 && year >= 2017) {
    if (year === 2017) return { size: 19, lower: 36, newcomers: lega2018Arrivals, places: 8 } as const;
    // Group C plays with 19 teams. The next season's field is 60 again.
    const lower = (year === 2018 ? 43 : 42) + Number(reserveActive);
    return { size: 20, lower, newcomers: [], places: 9 } as const;
  }
  // In 2017, three fewer places after nine sporting exits. In 2018,
  // six sporting exits and three places added for the continuation.
  if (serieC && year >= 2016) {
    if (year === 2016) return { size: 20, lower: 25, newcomers: lega2017Arrivals, places: 6 } as const;
    if (year === 2017) return { size: 19, lower: 36, newcomers: [], places: 9 } as const;
    return { size: 20, lower: 33, newcomers: [], places: 9 } as const;
  }
  const size = contraction && year === 2015 ? 18 : 20;
  const lower = !contraction || year === 2014 ? 12 : year === 2015 ? 24 : expanded ? 25 : 18;
  const newcomers = contraction && year === 2014 ? lega2015Arrivals : expanded && year === 2015 ? lega2016Arrivals : [];
  const places = !contraction ? 9 : year === 2014 ? 3 : year === 2015 ? 15 : 9;
  return { size, lower, newcomers, places } as const;
}

// Rebuild the season from the frozen memberships and independent match
// streams. Save only the two lists of clubs that enter the next season.
export function legaReport(year: number, field: readonly string[], seed: number,
  strengths: Record<string, number>, lower: readonly string[], contraction = false, expanded = false,
  ages?: Record<string, number>, serieC = false, registration?: SerieCContext): LegaReport | null {
  if (expanded && !contraction || serieC && !expanded || registration && (!serieC || year < 2017)) return null;
  const revised = expanded && year === 2016;
  const national = serieC && year === 2017;
  const dual = !!registration && year === 2018;
  const format = legaFormat(year, contraction, expanded, serieC, !!registration,
    registration && (registration.reserveInB || field.includes(juventusReserve)));
  const draw = dual ? serieCGroups2018(field) : legaDraw(field, format.size, revised);
  if (!draw || !Number.isSafeInteger(year) || year < 2014 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
    || !validField(lower, format.lower)) return null;
  const candidates = [...lower, ...format.newcomers].sort();
  if (registration && (candidates.includes(juventusReserve) || registration.fromB.some(c => candidates.includes(c))
    || registration.waiting && candidates.includes(registration.waiting))) return null;
  if (!validField([...field, ...candidates], field.length + candidates.length)) return null;
  if (serieC && new Set([...field, ...candidates].map(c => lega2017Aliases.get(c) ?? c)).size !== field.length + candidates.length) return null;
  if (revised && (!ages || Object.keys(ages).length !== field.length
    || field.some(c => !Number.isFinite(ages[c]) || ages[c] <= 0))) return null;
  const cup = dual ? legaCup2018(field, seed, serieBMatchStream(year, seed, strengths, 'lega-cup-2018'))
    : national ? legaCup2017(field, seed, serieBMatchStream(year, seed, strengths, 'lega-cup-2017'))
    : revised ? legaCup2016(field, seed, serieBMatchStream(year, seed, strengths, 'lega-cup-2016')) : undefined;
  if ((revised || national || dual) && !cup) return null;
  const extended = format.size === 18 || revised || national || dual;
  const league = serieBMatchStream(year, seed, strengths, 'lega-league');
  const playout = serieBMatchStream(year, seed, strengths, 'lega-survival');
  const played: PrimaTable[] = [];
  for (const clubs of draw) {
    const finish = primaSeason(clubs, (h, a) => league(h, a, 'regulation'));
    if (extended && !completeLeagueFinish(finish, clubs.length)) return null;
    const table = extended ? legaTable2015(finish.table, finish.results, seed)
      : sortItalianGroup(finish, format.size, seed);
    if (!table) return null;
    played.push({ table, results: finish.results });
  }
  const tables = played.map(g => g.table);
  const survivalDraw = dual ? legaSurvival2018(tables, seed, playout) : null;
  if (dual && !survivalDraw) return null;
  const groups: LegaReport['groups'] = [];
  for (const [i, group] of played.entries()) {
    const { table } = group;
    const survival = survivalDraw ? survivalDraw.groups[i] : national ? legaSurvival2017(table, playout)
      : revised ? legaSurvival2016(table, playout) : legaSurvival(table.map(t => t.club), playout);
    if (!survival) return null;
    groups.push({ ...group, survival });
  }
  const promotionPlay = serieBMatchStream(year, seed, strengths, 'lega-promotion');
  const neutral = serieBMatchStream(year, seed, strengths, 'lega-neutral', true);
  const play: Lega2016Period = (home, away, period, neutralVenue) =>
    (neutralVenue ? neutral : promotionPlay)(home, away, period);
  const promotion = dual && cup ? legaPromotion2018(tables, seed, play, cup)
    : national && cup ? legaPromotion2017(tables, seed, play, cup)
    : cup ? legaPromotion2016(tables, seed, play, cup, ages!)
    : legaPromotion(tables, seed, promotionPlay, groups.map(g => g.results));
  if (!promotion) return null;
  const promoted = [...groups.map(g => g.table[0].club), ...('winners' in promotion ? promotion.winners : [promotion.winner])];
  const admission = registration && serieCAdmission(year, registration, field, promoted, groups.flatMap(g => g.survival.out));
  if (registration && !admission) return null;
  const qualify = serieBMatchStream(year, seed, strengths, 'lega-intake');
  const finish = primaSeason(candidates, (h, a) => qualify(h, a, 'regulation'));
  const table = registration ? completeLeagueFinish(finish, candidates.length) && orderItalianRows(finish, [], seed)
    : sortItalianGroup(finish, candidates.length, seed);
  if (!table) return null;
  const places = admission?.places ?? format.places;
  const entries = table.slice(0, places).map(t => t.club);
  return { year, ...(contraction && { contraction: true }), ...(expanded && { expanded: true }),
    ...(serieC && year >= 2016 && { serieC: true }), ...(cup && { cup }), ...(revised && { ages }),
    ...(admission && { series2018: true, admission }), ...(survivalDraw && { cross: survivalDraw.cross }),
    groups, promotion, promoted, entries, intake: { table, results: finish.results, places } };
}

export function legaExchange(report: LegaReport, fromB: string[]) {
  const relegated = report.groups.flatMap(g => g.survival.out);
  const leaving = new Set([...relegated, ...report.promoted]);
  const retained = report.groups.flatMap(g => g.table.map(r => r.club)).filter(c => !leaving.has(c));
  if (report.admission) {
    const { status, drops, waiting, promoted, reprieve } = report.admission;
    const allowed = (club: string) => club !== juventusReserve || status === 'registered';
    if (!validField(fromB, 4) || fromB.filter(c => allowed(c) && c !== reprieve).join('|') !== drops.join('|')) return null;
    const outside = [...retained.filter(allowed), ...report.entries, ...(status === 'joined' ? [juventusReserve] : []), ...drops];
    const lowerPool = [...report.intake.table.slice(report.intake.places).map(t => t.club),
      ...relegated.filter(c => c !== juventusReserve), ...(waiting ? [waiting] : [])];
    const size = report.year === 2017 ? 59 : 60;
    const lower = (report.year === 2017 ? 43 : 42) + Number(status === 'registered' || status === 'joined');
    if (outside.length !== size || lowerPool.length !== lower ||
      !validField([...outside, ...lowerPool, ...promoted], size + lower + promoted.length)) return null;
    return { outside, lowerPool };
  }
  const outside = [...retained, ...report.entries, ...fromB];
  const lowerPool = [...report.intake.table.slice(report.intake.places).map(t => t.club), ...relegated];
  const next = legaFormat(report.year + 1, !!report.contraction, !!report.expanded, !!report.serieC);
  if (!validField(fromB, 4) || outside.length !== 3 * next.size || lowerPool.length !== next.lower
    || !validField([...outside, ...lowerPool, ...report.promoted], 3 * next.size + next.lower + 4)) return null;
  return { outside, lowerPool };
}
