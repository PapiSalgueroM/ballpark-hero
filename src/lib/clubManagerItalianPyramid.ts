import type { CareerState, CustomClubSpec } from './clubManager';
import { italianSecondFinish2010 } from './clubManagerItalianDivision';
import { italianFirstSummer2011 } from './clubManagerItalianIntake';
import { italianEntrants, italianFirstClubs, italianLowerClubs as lower } from './clubManagerItalianSlot';
import { italianSquad2010, validItalianSeed } from './clubManagerItalianRoster';
import { bestElevenAvg, italianDevelopmentSide, italianDivisionSquad, projectedRoster, projectedXIAvg } from './clubManagerEras';
import { squadRevision } from '@/data/clubManagerHistoricalSquads';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { italianMovement2010, italianSerieBOrder, italianTopOrder } from './clubManagerItalianMovement';
import { italianReserveField, resizeSerieB } from './clubManagerItalianSizes';
import { simulateSerieB } from './clubManagerItalianPlayoffs';
import { simulateSurvival, thirdTierPromotion, type SerieBSurvival } from './clubManagerItalianSurvival';
import { prima2011, entrants2012, entrants2013, primaArrivals, primaClubs } from './clubManagerPrimaClubs';
import { primaExchange, primaSeasonReport } from './clubManagerPrimaSeasons';
import { juventusReserve, lega2015Arrivals, lega2016Arrivals, lega2016Names, lega2017Arrivals, lega2017Names,
  lega2018Arrivals, lega2018Names, legaArrivals } from './clubManagerLegaClubs';
import { legaExchange, legaFormat, legaReport, type LegaReport } from './clubManagerLegaPro';
import { primaDivisione2011, type PrimaReport } from './clubManagerPrimaDivisione';
import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerInternational';

export const italianA = 'seriea2010', italianB = 'serieb2010';
export function italianLeague(id: string) {
  return id === italianA || id === italianB;
}

// Never assign disputed or jointly owned players to a sole owner. Only
// the non-loaned registrations can seed a side after the first summer.
// The four newcomers have dated team sheets, not July contracts.
export function italianReturningSide(seed: number, club: string, years: number, linked = false, merged = false,
  contraction = false, expanded = false, serieC = false, series2018 = false) {
  if (years < 1) return;
  if (series2018 && serieC && expanded && contraction && merged && linked && years >= 8) {
    if (club === juventusReserve) return italianDevelopmentSide(seed, club, years);
    if (lega2018Arrivals.includes(club)) return italianDivisionSquad(seed, lega2018Arrivals, club, years, true, () => [], 2018);
  }
  if (serieC && expanded && contraction && merged && linked && years >= 7 && lega2017Arrivals.includes(club)) {
    return italianDivisionSquad(seed, lega2017Arrivals, club, years, true, () => [], 2017);
  }
  if (expanded && contraction && merged && linked && years >= 6 && lega2016Arrivals.includes(club)) {
    return italianDivisionSquad(seed, lega2016Arrivals, club, years, true, () => [], 2016);
  }
  if (contraction && merged && linked && years >= 5 && lega2015Arrivals.includes(club)) {
    return italianDivisionSquad(seed, lega2015Arrivals, club, years, true, () => [], 2015);
  }
  if (merged && linked && years >= 5 && legaArrivals.includes(club)) {
    return italianDivisionSquad(seed, legaArrivals, club, years, true, () => [], 2014);
  }
  // Use one stable sequence for names across the entire linked field.
  if (prima2011.includes(club) || linked &&
    (years >= 3 && entrants2012.includes(club) || years >= 4 && entrants2013.includes(club))) {
    return italianDivisionSquad(seed, linked ? primaClubs : [...lower, ...prima2011], club, years, true, () => [], linked ? 2012 : undefined);
  }
  if (!lower.includes(club)) return;
  return italianDivisionSquad(seed, lower, club, years, italianEntrants.includes(club), () =>
    (italianSquad2010(club, seed, 43) ?? []).filter(p => p.registration === 'unlisted'));
}

// The ordinary world ratings cover the playable leagues. Use the same
// projected players a promoted club will bring with it, without adding
// inactive teams to the player market or advancing the career RNG.
type LegaWorld = Pick<CareerState, 'season' | 'worldSeed' | 'historicalRoster' | 'clubStrengths'
  | 'italianLega2015' | 'italianLega2016' | 'italianLega2017' | 'italianLega2018'>;
export function legaStrengths(state: LegaWorld,
  clubs: readonly string[]) {
  const seed = state.worldSeed!, years = state.season - 1;
  const strengths = { ...state.clubStrengths };
  for (const club of clubs) {
    if (strengths[club] != null) continue;
    const team = state.italianLega2018 && years === 7 && lega2018Arrivals.includes(club)
      ? italianDivisionSquad(seed, lega2018Arrivals, club, years, true, () => [], 2018)
      : state.italianLega2017 && years === 6 && lega2017Arrivals.includes(club)
      ? italianDivisionSquad(seed, lega2017Arrivals, club, years, true, () => [], 2017)
      : state.italianLega2016 && years === 5 && lega2016Arrivals.includes(club)
      ? italianDivisionSquad(seed, lega2016Arrivals, club, years, true, () => [], 2016)
      : state.italianLega2015 && years === 4 && lega2015Arrivals.includes(club)
      ? italianDivisionSquad(seed, lega2015Arrivals, club, years, true, () => [], 2015)
      : years === 4 && legaArrivals.includes(club)
      ? italianDivisionSquad(seed, legaArrivals, club, years, true, () => [], 2014)
      : italianReturningSide(seed, club, years, true, true, state.italianLega2015 === 1,
        state.italianLega2016 === 1, state.italianLega2017 === 1, state.italianLega2018 === 1);
    const rating = team ? bestElevenAvg(team) : projectedXIAvg(club, years, 'era2010', seed, squadRevision(state));
    if (rating !== null) strengths[club] = rating;
  }
  return strengths;
}

// The background league has scorelines but no minute-by-minute team sheets.
// Estimate the age of players used with a projected starting XI and one GK.
export function legaAges(state: LegaWorld, clubs: readonly string[]) {
  const seed = state.worldSeed!, years = state.season - 1;
  const ages: Record<string, number> = {};
  for (const club of clubs) {
    const players = italianReturningSide(seed, club, years, true, true, true, true)
      ?? projectedRoster(club, years, 'era2010', seed, squadRevision(state));
    const ranked = [...players].sort((a, b) => b.r - a.r);
    const keeper = ranked.find(p => p.p === 'GK');
    const outfield = ranked.filter(p => p.p !== 'GK').slice(0, 10);
    if (keeper && outfield.length === 10) ages[club] = (keeper.a + outfield.reduce((sum, p) => sum + p.a, 0)) / 11;
  }
  return ages;
}

function firstSlot(spec?: CustomClubSpec) {
  return spec && { ...spec, leagueId: italianA };
}

export function italianMembership(state: CareerState) {
  const custom = state.customClub;
  if (state.eraId !== 'era2010' || state.startYear !== 2010 || !Number.isSafeInteger(state.season) || state.season < 1
    || state.worldSeed === undefined || !validItalianSeed(state.worldSeed)
    || custom && (custom.name !== state.clubName || !italianLeague(custom.leagueId) || state.sandbox !== true)) return null;
  const top = italianFirstClubs(firstSlot(custom));
  const reserve = italianReserveField(state);
  if (!top || !reserve) return null;
  const a = state.leagueOverrides?.[italianA], b = state.leagueOverrides?.[italianB];
  const linked = state.italianPrima2012 === 1;
  if (state.italianPrima2012 !== undefined && (!linked || state.italianPrima2011 !== 1
    || custom && primaArrivals.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  if (state.italianLega2014 !== undefined && (state.italianLega2014 !== 1 || !linked
    || custom && legaArrivals.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  const contraction = state.italianLega2015 === 1;
  if (state.italianLega2015 !== undefined && (!contraction || state.italianLega2014 !== 1
    || custom && lega2015Arrivals.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  const expanded = state.italianLega2016 === 1;
  if (state.italianLega2016 !== undefined && (!expanded || !contraction
    || custom && lega2016Names.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  const serieC = state.italianLega2017 === 1;
  if (state.italianLega2017 !== undefined && (!serieC || !expanded
    || custom && lega2017Names.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  const series2018 = state.italianLega2018 === 1;
  const invalidOffers = (offers?: { club: string }[]) => offers !== undefined
    && (!Array.isArray(offers) || offers.some(o => !o || o.club === juventusReserve));
  if (state.italianLega2018 !== undefined && (!series2018 || !serieC || state.clubName === juventusReserve
    || state.jobHunt?.summerMove?.club === juventusReserve || state.jobHunt?.open?.club === juventusReserve
    || state.approach?.club === juventusReserve || invalidOffers(state.wilderness?.offers)
    || invalidOffers(state.pendingSummary?.offers)
    || custom && lega2018Names.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  const exit = state.italianReserveExit;
  if (exit !== undefined && (!series2018 || !Number.isSafeInteger(exit) || exit < 2018 || exit > 2009 + state.season)) return null;
  const reserveActive = series2018 && state.season >= 9 && exit === undefined;
  const format = state.italianLega2014 === 1 && state.season >= 5
    ? legaFormat(2009 + state.season, contraction, expanded, serieC, series2018, reserveActive) : null;
  const lowerPool = state.italianLowerPool;
  const poolSize = !linked || state.season < 3 ? 0 : state.season === 3 ? 10 : state.season === 4 ? 16 : format?.lower ?? 13;
  if (poolSize ? !Array.isArray(lowerPool) || lowerPool.length !== poolSize : lowerPool !== undefined) return null;
  if (state.italianPrima2011 !== undefined && (state.italianPrima2011 !== 1 || state.italianSurvival !== 1)) return null;
  if (state.italianSurvival !== undefined && (state.italianSurvival !== 1 || state.italianCupReturns !== 1
    || custom && prima2011.some(c => c.toLowerCase() === custom.name.toLowerCase()))) return null;
  if (state.italianThirdTier !== undefined && (!state.italianSurvival || state.season === 1)) return null;
  if (state.season === 1) {
    if (a || b || (custom && custom.leagueId !== italianA)) return null;
    return { [italianA]: top };
  }
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 20 || b.length !== 22 - reserve.length) return null;
  const total = new Set([...a, ...b, ...reserve]);
  if (total.size !== 42 || custom && !state.leagueOverrides![custom.leagueId].includes(custom.name)) return null;
  if (state.italianSurvival && state.season > 1) {
    const outside = state.italianThirdTier;
    const expectedSize = series2018 && state.season === 9 ? 59
      : format ? format.size * 3 : linked && (state.season === 3 || state.season === 4) ? 33 : 36;
    if (!Array.isArray(outside) || outside.length !== expectedSize || outside.includes(state.clubName)) return null;
    const arrivals = !poolSize ? [] : state.season === 3 ? entrants2012 : format
      ? [...primaArrivals, ...legaArrivals, ...(contraction && state.season >= 6 ? lega2015Arrivals : []),
        ...(expanded && state.season >= 7 ? lega2016Arrivals : []),
        ...(serieC && state.season >= 8 ? lega2017Arrivals : []),
        ...(series2018 && state.season >= 9 ? lega2018Arrivals : []),
        ...(reserveActive ? [juventusReserve] : [])] : primaArrivals;
    const all = new Set([...total, ...outside, ...(lowerPool ?? [])]);
    if (all.size !== 78 + arrivals.length || [...top, ...lower, ...prima2011, ...arrivals].some(c => !all.has(c))) return null;
    if (state.season === 2 && !prima2011.every(c => outside.includes(c))) return null;
    if (linked && state.season === 3 && (entrants2012.filter(c => outside.includes(c)).length !== 3
      || entrants2012.some(c => total.has(c)))) return null;
    if (linked && state.season === 4 && !entrants2013.every(c => outside.includes(c))) return null;
    if (format && state.season === 5 && !legaArrivals.every(c => outside.includes(c))) return null;
    if (contraction && state.season === 6 && (lega2015Arrivals.some(c => total.has(c))
      || lega2015Arrivals.filter(c => outside.includes(c)).length > 3)) return null;
    // Only three 2015 qualifiers could have played for promotion so far.
    if (contraction && state.season === 7 && (lega2015Arrivals.some(c => a.includes(c))
      || lega2015Arrivals.filter(c => b.includes(c)).length > 3)) return null;
    if (expanded && state.season === 7 && lega2016Arrivals.some(c => total.has(c))) return null;
    if (expanded && state.season === 8 && (lega2016Arrivals.some(c => a.includes(c))
      || lega2016Arrivals.filter(c => b.includes(c)).length > 4)) return null;
    if (serieC && state.season === 8 && (lega2017Arrivals.some(c => total.has(c))
      || lega2017Arrivals.filter(c => outside.includes(c)).length > 6)) return null;
    // Newly promoted clubs cannot be among the three sidelined Serie B clubs.
    if (serieC && state.season === 9 && (lega2017Arrivals.some(c => a.includes(c) || reserve.includes(c))
      || lega2017Arrivals.filter(c => b.includes(c)).length > 4)) return null;
    if (reserveActive && (!a.includes('Juventus') || (!outside.includes(juventusReserve) && !b.includes(juventusReserve)))) return null;
    if (series2018 && state.season === 9 && (reserveActive !== a.includes('Juventus')
      || reserveActive && !outside.includes(juventusReserve) || lega2018Arrivals.some(c => total.has(c))
      || lega2018Arrivals.filter(c => outside.includes(c)).length > (reserveActive ? 7 : 8))) return null;
    if (series2018 && state.season === 10 && (lega2018Names.some(c => a.includes(c) || reserve.includes(c))
      || lega2018Names.filter(c => b.includes(c)).length > 5)) return null;
    const destination = state.jobHunt?.summerMove?.club;
    if (lowerPool?.includes(state.clubName) || destination &&
      (outside.includes(destination) || lowerPool?.includes(destination))) return null;
  }
  if ((!state.italianSurvival || state.season === 2) && ([...top, ...italianEntrants].some(c => !total.has(c))
    || [...total].some(c => !top.includes(c) && !lower.includes(c)))) return null;
  if (state.season === 2 && (a.filter(c => top.includes(c)).length !== 17
    || italianEntrants.some(c => !b.includes(c)))) return null;
  return { [italianA]: a, [italianB]: b };
}

function finish(state: CareerState, id: string, clubs: string[]): LeagueFinish | null {
  const results = state.pairResults?.[id];
  const table = clubs.includes(state.clubName) ? state.table : state.world?.[id]?.table;
  if (!results || !table) return null;
  const field = { clubs, table, results, season: state.season };
  return completeLeagueFinish(field, clubs.length) ? field : null;
}

// After 2010/11, both divisions play the career's own schedule. Resolve
// the two legs on a separate stream so opening a forecast cannot reroll
// a result or consume a transfer or training draw.
function originalPromotionWinner(state: CareerState, table: LeagueFinish['table']) {
  if (state.season > 3 || table[2].pts - table[3].pts >= 10) return 2;
  function tie(i: number, j: number) {
    const higher = Math.min(i, j), lower = Math.max(i, j);
    const home = table[higher].club, away = table[lower].club;
    const rng = keyedRng(JSON.stringify(['serie-b', state.worldSeed, state.season, home, away]));
    const advantage = ((state.clubStrengths[home] ?? 65) - (state.clubStrengths[away] ?? 65)) / 30;
    const goal = (atHome: boolean, lift: number) => poissonGoals((atHome ? 1.39 : 1.04) * Math.exp(lift), rng);
    const lowGoals = goal(true, -advantage) + goal(false, -advantage);
    const highGoals = goal(false, advantage) + goal(true, advantage);
    return highGoals >= lowGoals ? higher : lower;
  }
  return tie(tie(2, 5), tie(3, 4));
}

// A review, board forecast and rollover may all read the same 462 games.
// Only the independent opening division depends solely on the world seed.
// Never memoize the manager's results or the final exchange.
let last: { seed: number; draw: NonNullable<ReturnType<typeof italianSecondFinish2010>> } | undefined;
function openingDivision(seed: number) {
  if (last?.seed === seed) return last.draw;
  const draw = italianSecondFinish2010(seed);
  if (draw) last = { seed, draw };
  return draw;
}

type ItalianExchange = {
  up: string[]; down: string[]; top: string[]; second: string[];
  playoffs: ReturnType<typeof simulateSerieB>;
  waiting?: string[]; returning?: string;
  reserveReplacement?: string;
  survival?: SerieBSurvival;
  promotedToB?: string[];
  prima?: PrimaReport;
  lega?: LegaReport;
  outside?: string[];
  lowerPool?: string[];
};

export function italianChanges(state: CareerState): ItalianExchange | null {
  if (state.historicalItalianPyramid !== 1) return null;
  const members = italianMembership(state);
  if (!members) return null;
  const first = finish(state, italianA, members[italianA]);
  if (!first) return null;
  const seed = state.worldSeed!;
  if (state.season === 1) {
    const draw = openingDivision(seed);
    const moves = draw && italianMovement2010(first, draw.field, draw.ties, 'career', seed);
    const next = moves && italianFirstSummer2011(moves, state.customClub);
    if (!moves || !next) return null;
    const outside = state.italianSurvival ? [...prima2011, ...moves.out] : undefined;
    return { ...next, down: moves.down, up: moves.up, playoffs: null, ...(outside && { outside }) };
  }
  const second = finish(state, italianB, members[italianB]!);
  const a = italianTopOrder(first, seed), b = second && italianSerieBOrder(second, seed);
  if (!second || !a || !b) return null;
  const down = a.slice(-3).map(r => r.club);
  const expanded = state.expandedItalianPlayoffs === 1 && state.season >= 4;
  const playoffs = expanded ? simulateSerieB(state.startYear! + state.season - 1, b, seed, state.clubStrengths) : null;
  if (expanded && !playoffs) return null;
  const up = [b[0].club, b[1].club, playoffs?.promoted ?? b[originalPromotionWinner(state, b)].club];
  if (state.italianSurvival) {
    const year = state.startYear! + state.season - 1;
    const series2018 = state.italianLega2018 === 1 && year >= 2017;
    let reserveReplacement: string | undefined;
    if (series2018 && up.includes(juventusReserve)) {
      // A reserve can earn promotion to B but cannot enter A. Retain
      // the sporting result and advance the highest eligible club.
      const replacement = b.find(r => !up.includes(r.club));
      if (!replacement) return null;
      up[up.indexOf(juventusReserve)] = replacement.club;
      reserveReplacement = replacement.club;
    }
    const top = [...first.clubs.filter(c => !down.includes(c)), ...up];
    const survival = simulateSurvival(year, b, seed, state.clubStrengths);
    const field = state.italianThirdTier!;
    if (!survival) return null;
    const linked = state.italianPrima2012 === 1 && year <= 2013;
    const usePrima = state.italianPrima2011 === 1 && year === 2011;
    const report = linked ? primaSeasonReport(year, field, seed, state.clubStrengths)
      : usePrima ? primaDivisione2011(field, seed, state.clubStrengths) : null;
    const merged = state.italianLega2014 === 1 && year >= 2014;
    const contraction = state.italianLega2015 === 1;
    const expansion = state.italianLega2016 === 1;
    const serieC = state.italianLega2017 === 1;
    const pool = state.italianLowerPool ?? [];
    const registration = series2018 ? {
      parentInA: top.includes('Juventus'), reserveInB: second.clubs.includes(juventusReserve),
      fromB: survival.out, waiting: year === 2018 ? state.italianReserveClubs?.[0] : undefined,
    } : undefined;
    const strengths = state.italianLega2014 === 1 && year >= 2013
      ? legaStrengths(state, merged ? [...field, ...pool, ...legaFormat(year, contraction, expansion, serieC, series2018).newcomers] : pool) : state.clubStrengths;
    const primaMove = linked && report
      ? primaExchange(report, survival.out, pool, seed, strengths, state.italianLega2014 === 1) : null;
    const ages = expansion && year === 2016 ? legaAges(state, field) : undefined;
    const lega = merged ? legaReport(year, field, seed, strengths, pool, contraction, expansion, ages, serieC, registration) : null;
    const exchange = lega ? legaExchange(lega, survival.out) : primaMove;
    if ((linked || merged) && !exchange || usePrima && !report) return null;
    const prima = primaMove?.prima ?? report;
    const admission = lega?.admission;
    const promotedToB = admission?.promoted ?? lega?.promoted ?? prima?.promoted ?? thirdTierPromotion(field, seed, year, state.clubStrengths);
    if (!promotedToB) return null;
    if (admission) {
      // A club given a reprieve retains its job, players and B budget.
      // Preserve the two legs even if the registration outcome changes.
      survival.out = admission.drops;
    }
    const outside = exchange?.outside ?? [...field.filter(c => !promotedToB.includes(c)), ...survival.out];
    const staying = second.clubs.filter(c => !up.includes(c) && !survival.out.includes(c)
      && !(admission?.status === 'parent' && c === juventusReserve));
    const size = resizeSerieB(state, [...staying, ...down, ...promotedToB], b);
    if (series2018 && size?.second.length !== (year === 2017 ? 19 : 20)) return null;
    return size && { down, up, playoffs, top, ...(reserveReplacement && { reserveReplacement }),
      survival, promotedToB, ...(prima && { prima }), ...(lega && { lega }), outside, ...(exchange && { lowerPool: exchange.lowerPool }), ...size };
  }
  const next = resizeSerieB(state, [...second.clubs.filter(c => !up.includes(c)), ...down], b);
  return next && { down, up, playoffs, top: [...first.clubs.filter(c => !down.includes(c)), ...up], ...next };
}
