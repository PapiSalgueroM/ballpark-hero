import type { CalendarEntry, CareerState, CupRound, CupTie } from './clubManager';
import { juventusReserve } from './clubManagerLegaClubs';
import { uclTieOutcome, type UclLegScore } from './uclTieRule';
import { coppaDraws, italianCupDraws } from './soccerCareerCoppaCalendar';
import { isCupScorerLedger } from './clubManagerCupScorers';
import { extraCoppaNights, openingDatesPlayed, validItalianDates, validItalianMarket, waitingRound } from './clubManagerItalianSchedule';
import { coppaRules } from './soccerCareerCoppaRules';

// Use the archived round lengths even when the field is simulated.
// Never treat the first night of a pair as a decider.
export function singleCoppaRound(year: number, round: CupRound): boolean {
  const draw = italianCupDraws[year] ?? coppaDraws[year];
  if (!draw) return false;
  switch (round) {
    case 'R16': return draw.last16.every(tie => tie.length === 3);
    case 'QF': return draw.quarters.every(dates => dates.length === 1);
    case 'SF': return draw.semis.every(dates => dates.length === 1);
    case 'F': return draw.final.length === 1;
    default: return false;
  }
}

export function coppaClockSeason(state: CareerState): boolean {
  return state.season === 1 && [2010, 2015, 2020].includes(state.startYear) && state.eraId === 'era' + state.startYear
    && (state.historicalItalianCalendar === 1 || state.historicalItalianWorld === 1);
}

// After the opening season a manager can leave Italy. Use the active
// division and the year the current season started, not the save year.
// Unmarked draws keep their original clock, even at a saved whistle.
export function laterCoppaYear(state: CareerState, nation?: string) {
  if (state.italianCupSeasons !== 1 || state.italianLeagueSizes !== 1 || state.historicalItalianPyramid !== 1
    || state.startYear !== 2010 || state.eraId !== 'era2010' || state.season <= 1) return;
  const year = state.startYear + state.season - 1;
  if (!(italianCupDraws[year] ?? coppaDraws[year])) return;
  const domestic = state.leagueOverrides?.seriea2010?.includes(state.clubName)
    || state.leagueOverrides?.serieb2010?.includes(state.clubName);
  if (nation ? nation === 'italy' : domestic) return year;
}

export function coppaExtraTime(state: CareerState, round: CupRound, label: string, nation?: string): boolean {
  const year = laterCoppaYear(state, nation);
  if (year !== undefined) return singleCoppaRound(year, round) && !coppaRules(year, label).straightToPenalties;
  if (state.italianCupClock !== 1 || !coppaClockSeason(state)) return false;
  const italian = nation ? nation === 'italy' && state.historicalItalianWorld === 1 : state.historicalItalianCalendar === 1;
  return italian && singleCoppaRound(state.startYear, round) && !coppaRules(state.startYear, label).straightToPenalties;
}

export function coppaLegSeason(s: CareerState) {
  return coppaClockSeason(s) && s.italianCupClock === 1
    || s.startYear === 2005 && s.season === 1 && s.eraId === 'era2005'
      && (s.historicalItalianCalendar === 1 || s.historicalItalianWorld === 1);
}

// New careers only. A draw already saved with a single semifinal must
// never gain an extra fixture, even if it has the later single-match rules.
export function laterCoppaLegs(s: CareerState) {
  return s.italianCupReturns === 1 && laterCoppaYear(s) !== undefined;
}

export function coppaLegExtraTime(s: CareerState) {
  return !laterCoppaLegs(s) || !coppaRules(laterCoppaYear(s)!, 'Semi-final').straightToPenalties;
}

export function twoCoppaLegs(s: CareerState, round: CupRound, nation?: string) {
  if (!nation && laterCoppaLegs(s)) return round === 'SF';
  return s.italianCupLegs === 1 && (nation ? nation === 'italy' && s.historicalItalianWorld === 1 : s.historicalItalianCalendar === 1)
    && !singleCoppaRound(s.startYear!, round);
}

export function coppaAwayGoals(s: CareerState) {
  return coppaRules(laterCoppaYear(s) ?? s.startYear!).awayGoals;
}

export function cupLegLabel(leg?: 1 | 2) {
  return leg === 1 ? ' · first leg' : leg === 2 ? ' · second leg' : '';
}

// Keep the existing round date for the decider. Put the first leg in a
// free midweek before it, with a league match between the two dates.
export function coppaCalendar(s: CareerState): CalendarEntry[] {
  if (laterCoppaYear(s) === 2019 && laterCoppaLegs(s) && s.europeanKnockoutRules === 1) {
    // The semifinals straddle the suspension. The final was played before
    // the league resumed, with the last three European rounds in August.
    const result: CalendarEntry[] = [];
    const semi = s.calendar.find(e => e.type === 'cup' && e.cupRound === 'SF');
    const final = s.calendar.find(e => e.type === 'cup' && e.cupRound === 'F');
    if (semi && final) {
      for (const e of s.calendar) {
        if (e === semi || e === final) continue;
        result.push(e);
        if (e.type === 'league' && e.round === 23) result.push({ ...semi, cupLeg: 1 });
        if (e.type === 'league' && e.round === 25) result.push({ ...semi, cupLeg: 2 }, final);
      }
      return result;
    }
  }
  const dates: CalendarEntry[] = [];
  for (const e of s.calendar) {
    if (e.type !== 'cup' || !e.cupRound || !twoCoppaLegs(s, e.cupRound)) {
      dates.push(e);
      continue;
    }
    let before = dates.length - 1;
    while (before > 0 && dates[before].type !== 'league') before--;
    let place = before;
    for (let i = before; i > 0; i--) {
      if (dates[i].type === 'cup') break;
      if (dates[i].type === 'league' && dates[i - 1].type === 'league') { place = i; break; }
    }
    dates.splice(place, 0, { ...e, cupLeg: 1 });
    dates.push({ ...e, cupLeg: 2 });
  }
  return dates;
}

export function cupLegsPlayed(ties: CupTie[]): number {
  return new Set(ties.filter(t => t.leg1).map(t => t.round)).size;
}

export function cupGoals(t: CupTie) {
  const score = t.winner ? t : t.leg1;
  return (score?.homeGoals ?? 0) + (score?.awayGoals ?? 0);
}

function validScore(s: UclLegScore | undefined): s is UclLegScore {
  return !!s && Number.isSafeInteger(s.homeGoals) && s.homeGoals >= 0 && Number.isSafeInteger(s.awayGoals) && s.awayGoals >= 0;
}

// Read both legs in first-host order. A first-leg lead is never a winner.
// Call this on job previews too, before copying results into a new career.
export function validCupResult(t: CupTie, paired: boolean, awayGoals: boolean, extra = false, directKicks = false): boolean {
  if (directKicks && t.aet) return false;
  if (t.aet !== undefined && (t.aet !== true || !t.winner)) return false;
  if (t.pens !== undefined && t.pens !== true) return false;
  if (t.byAwayGoals !== undefined && t.byAwayGoals !== true) return false;
  if (!paired && (t.leg1 !== undefined || t.leg2 !== undefined || t.legs !== undefined || t.byAwayGoals)) return false;
  if (paired && (t.leg1 === undefined ? t.legs !== undefined : t.legs !== 2 || !validScore(t.leg1))) return false;
  if (t.winner === null) return t.leg2 === undefined && t.homeGoals === null && t.awayGoals === null && !t.pens && !t.byAwayGoals;
  if (t.winner !== t.home && t.winner !== t.away) return false;
  const { homeGoals: a, awayGoals: b } = t;
  if (a === null || b === null || !validScore({ homeGoals: a, awayGoals: b })) return false;
  if (paired) {
    if (!t.leg1 || !validScore(t.leg2)) return false;
    const out = uclTieOutcome(t, awayGoals);
    if (out.homeAgg !== a || out.awayAgg !== b || out.byAwayGoals !== !!t.byAwayGoals) return false;
    if (!out.winner) return !!t.pens && (directKicks || !!t.aet);
    return !t.pens && t.winner === t[out.winner];
  }
  return a === b ? !!t.pens && (!extra || !!t.aet) : !t.pens && t.winner === (a > b ? t.home : t.away);
}

// All 16 entrants in 2010/11 have a Serie A slot. Use the archived order,
// never the historical winners. A custom club inherits just its own slot.
export function openingCoppaField(s: CareerState): CupTie[] {
  const homeClub = s.historicalItalianCalendar === 1;
  const replace = (name: string) => homeClub && name === s.customClub?.replacedClub ? s.clubName : name;
  return italianCupDraws[2010]!.last16.map(([a, b], slot) => {
    const home = replace(a), away = replace(b);
    return { round: 'R16', slot, home, away, winner: null, homeGoals: null, awayGoals: null,
      mine: homeClub && (home === s.clubName || away === s.clubName) };
  });
}

export function outsideCoppaField(s: CareerState): boolean {
  return s.italianCupField === 1 && s.historicalItalianCalendar === 1
    && !s.cupBracket?.some(t => t.round === 'R16' && (t.home === s.clubName || t.away === s.clubName));
}

// Check every slot, including the side that hosts the next round. A legal
// score alone doesn't establish that either side qualified for this tie.
function validCoppaField(s: CareerState, bracket: CupTie[], away: boolean, rounds: CupRound[]): boolean {
  const opening = openingCoppaField(s);
  let field = opening.flatMap(t => [t.home, t.away]);
  for (const r of rounds) {
    const ties = bracket.filter(t => t.round === r).sort((a, b) => a.slot - b.slot);
    if (ties.length * 2 !== field.length) return false;
    const winners: string[] = [];
    for (const [i, t] of ties.entries()) {
      if (t.slot !== i || t.home !== field[2 * i] || t.away !== field[2 * i + 1]) return false;
      const mine = !away && (t.home === s.clubName || t.away === s.clubName);
      if (t.mine !== mine && !(s.sacked && mine && t.mine === false)) return false;
      if (t.winner) winners.push(t.winner);
    }
    field = (r === 'R16' ? s.italianDates?.split : s.italianDates?.knockout) && winners.length < ties.length ? [] : winners;
  }
  if (away) return true;
  if (s.cupByes?.length) return false;
  if (s.sacked || s.pendingSummary) return true;
  const mine = bracket.filter(t => t.mine);
  const current = mine.find(t => !t.winner);
  const loss = mine.find(t => t.winner && t.winner !== s.clubName);
  const won = mine.some(t => t.round === 'F' && t.winner === s.clubName);
  const waiting = s.italianDates?.split && !current && !loss ? waitingRound(bracket, s.clubName, s.italianDates.knockout) : undefined;
  return s.cupRound === (current?.round ?? waiting?.next ?? (won ? 'won' : 'out')) && (s.cupExit ?? null) === (loss?.round ?? null)
    && rounds.every(r => {
      if (waiting && r === waiting.next) return s.cupDraw[r] === waiting.opponent;
      const t = mine.find(t => t.round === r);
      return s.cupDraw[r] === (t?.home === s.clubName ? t.away : t?.home);
    });
}

// A later season draws its own last 16 from both active divisions. Check
// the two semifinal nights separately, including after a change of job.
function validReturnDraw(s: CareerState, labels: Record<CupRound, string>) {
  const bracket = s.cupBracket;
  if (!Array.isArray(bracket) || !Array.isArray(s.calendar) || !s.cupDraw || s.cupByes?.length
    || s.italianCupLegs !== undefined || s.italianDates || s.italianCupField || s.italianCupClock) return false;
  const dates = s.calendar.filter(e => e?.type === 'cup');
  const order = ['R16', 'QF', 'SF1', 'SF2', 'F'];
  if (dates.length !== order.length || dates.some((e, i) => !e.cupRound || e.cupRound + (e.cupLeg ?? '') !== order[i]
    || (e.cupLeg !== undefined && e.cupLeg !== 1 && e.cupLeg !== 2))
    || s.calendar.some(e => !e || (e.type !== 'cup' && e.cupLeg !== undefined))) return false;
  const field = new Set([...(s.leagueOverrides?.seriea2010 ?? []), ...(s.leagueOverrides?.serieb2010 ?? [])]);
  if (s.italianLega2018) field.delete(juventusReserve);
  const members = new Set<string>();
  const played = s.calendar.slice(0, s.week).filter(e => e.type === 'cup').length;
  const closed = !!(s.sacked || s.pendingSummary);
  let slots = 8, count = 0, nights = 0;
  let previous: CupTie[] = [];
  for (const round of ['R16', 'QF', 'SF', 'F'] as const) {
    const ties = bracket.filter(t => t?.round === round).sort((a, b) => a.slot - b.slot);
    if (ties.length !== slots) return false;
    if (!slots) continue;
    const paired = round === 'SF';
    const direct = paired && !coppaLegExtraTime(s);
    const extra = coppaExtraTime(s, round, labels[round]);
    const finished = !!ties[0].winner, started = !!ties[0].leg1;
    for (const [i, t] of ties.entries()) {
      if (t.slot !== i || t.home === t.away || !!t.winner !== finished || !!t.leg1 !== started
        || !validCupResult(t, paired, coppaAwayGoals(s), extra, direct)
        || (!paired && t.aet && !extra)) return false;
      if (round === 'R16') {
        if (!field.delete(t.home) || !field.delete(t.away)) return false;
        members.add(t.home);
        members.add(t.away);
      } else if (previous[2 * i].winner !== t.home || previous[2 * i + 1].winner !== t.away) return false;
      const mine = t.home === s.clubName || t.away === s.clubName;
      if (!closed && (t.mine !== mine || (mine && s.cupDraw[round] !== (t.home === s.clubName ? t.away : t.home)))) return false;
    }
    count += ties.length;
    nights += Number(finished) + Number(started);
    slots = finished ? slots / 2 : 0;
    previous = ties;
  }
  const ledger = s.domesticCupScorers;
  if (count !== bracket.length || !isCupScorerLedger(ledger) || ledger.nights !== nights
    || ledger.players.some(row => !members.has(row[2]))
    || bracket.reduce((sum, t) => sum + cupGoals(t), 0) !== ledger.players.reduce((sum, row) => sum + row[3], ledger.ownGoals + ledger.unresolved)) return false;
  if (closed) return true;
  const mine = bracket.filter(t => t.mine), current = mine.find(t => !t.winner);
  const exit = mine.find(t => t.winner && t.winner !== s.clubName);
  const won = mine.some(t => t.round === 'F' && t.winner === s.clubName);
  return nights === played && s.cupRound === (current?.round ?? (won ? 'won' : 'out'))
    && (s.cupExit ?? null) === (exit?.round ?? null);
}

export function validCoppaClock(state: CareerState, labels: Record<CupRound, string>): boolean {
  if (state.italianCupReturns !== undefined && (state.italianCupReturns !== 1 || state.italianCupSeasons !== 1)) return false;
  if (laterCoppaLegs(state)) return validReturnDraw(state, labels);
  if (state.italianCupSeasons !== undefined && (state.italianCupSeasons !== 1 || state.italianLeagueSizes !== 1)) return false;
  if (laterCoppaYear(state) !== undefined) {
    if (!Array.isArray(state.cupBracket) || !state.cupBracket.length || state.cupBracket.some(t => {
      if (!t || !Object.prototype.hasOwnProperty.call(labels, t.round)) return true;
      const extra = coppaExtraTime(state, t.round, labels[t.round]);
      return !validCupResult(t, false, false, extra) || (!!t.aet && !extra);
    })) return false;
  }
  if (state.italianCupClock !== undefined && (state.italianCupClock !== 1 || !coppaClockSeason(state))) return false;
  if (state.italianCupLegs !== undefined && (state.italianCupLegs !== 1 || !coppaLegSeason(state))) return false;
  if (state.italianCupField !== undefined && (state.italianCupField !== 1 || state.startYear !== 2010 || state.italianCupLegs !== 1)) return false;
  if (state.italianDates !== undefined && (state.italianCupField !== 1 || !Array.isArray(state.calendar) || !validItalianDates(state))) return false;
  if (!validItalianMarket(state)) return false;
  if (!state.italianCupClock && !state.italianCupLegs) return !Array.isArray(state.calendar) || !state.calendar.some(e => e?.cupLeg !== undefined);
  if (!Array.isArray(state.calendar)) return false;
  const away = state.historicalItalianWorld === 1;
  if ((away || !state.italianCupLegs) && state.calendar.some(e => e?.cupLeg !== undefined)) return false;
  const ties = away ? state.italianAwayCup?.bracket : state.cupBracket;
  if (!Array.isArray(ties) || ties.length < 8 || ties.some(t => !t || !Object.prototype.hasOwnProperty.call(labels, t.round))) return false;
  const nation = away ? 'italy' : undefined;
  const rounds = Object.keys(labels) as CupRound[];
  if (state.italianCupField && !validCoppaField(state, ties, away, rounds)) return false;
  if (!away && state.italianCupLegs) {
    const dates = state.calendar.filter(e => e?.type === 'cup' && !e.coppaDate);
    const expected = rounds.flatMap(r => twoCoppaLegs(state, r) ? [r + 1, r + 2] : [r]);
    if (dates.length !== expected.length || dates.some((e, i) => !e.cupRound || e.cupRound + (e.cupLeg ?? '') !== expected[i])) return false;
  }
  if (state.italianDates?.split) {
    if (!openingDatesPlayed(state, ties)) return false;
    const ledger = away ? state.italianAwayCup?.scorers : state.domesticCupScorers;
    if (ledger !== undefined) {
      const nights = rounds.filter(r => {
        const part = ties.filter(t => t.round === r);
        return part.length && part.every(t => t.winner);
      }).length + cupLegsPlayed(ties) + extraCoppaNights(ties, state.italianDates.knockout);
      if (!isCupScorerLedger(ledger) || ledger.nights !== nights ||
        ties.reduce((n, t) => n + cupGoals(t), 0) !== ledger.players.reduce((n, p) => n + p[3], ledger.ownGoals + ledger.unresolved)) return false;
    }
  }
  for (const r of rounds) {
    const stage = ties.filter(t => t.round === r);
    const paired = twoCoppaLegs(state, r, nation);
    const extra = coppaExtraTime(state, r, labels[r], nation);
    const split = r === 'R16' ? state.italianDates?.split : state.italianDates?.knockout;
    if (stage.some(t => (!split && (!!t.leg1 !== !!stage[0].leg1 || !!t.winner !== !!stage[0].winner))
      || !validCupResult(t, paired, coppaAwayGoals(state), extra) || t.aet && !extra && !paired)) return false;
    if (!away && paired && !split && !state.sacked && !state.pendingSummary) {
      const played = state.calendar.slice(0, state.week).filter(e => e.type === 'cup' && e.cupRound === r).length;
      if ((played >= 1) !== !!stage[0]?.leg1 || (played === 2) !== !!stage[0]?.leg2) return false;
    }
  }
  return true;
}
