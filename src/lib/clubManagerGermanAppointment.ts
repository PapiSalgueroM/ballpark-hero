import {
  CUP_LABELS, SAVE_CAPS, otherCupAtWeek, hiringRound, settleDatedFixtures, careerLeagueOf, checkPlayedLeagueScores, leagueRounds, sortedWorldTable,
  type CareerState, type CupRound, type PairLedger, type ResultLogEntry, type TableRow, type WorldLeague,
} from '@/lib/clubManager';
import { completeBackgroundBook, inheritLeagueBook, leavingLeagueBook, offeredScorer } from '@/lib/clubManagerGermanCredits';
import { englishDivisions, linkedDivisions, cupCreditsFit, openingLeagues, validOpeningCup, type AwayCup } from '@/lib/clubManagerLinkedCups';
import { coppaAwayGoals, coppaCalendar, coppaLegExtraTime, laterCoppaLegs, cupLegLabel, cupLegsPlayed, twoCoppaLegs, validCupResult, validCoppaClock } from './clubManagerItalianCup';
import { openingFields, openingNations, type OpeningNation } from './clubManagerOpeningCalendar';
import { editionHome, editionKey, orderEdition } from './clubManagerEditionDates';
import { coppaDay, extraCoppaNights, italianEntryDates, italianWindows, orderItalianDates, orderSpanishDates, appointmentDate, datedWindows, deadlineIndex, linkedLeague, clubRounds, datedLeague, gamesThrough, otherRounds, openingDay, waitingRound } from './clubManagerItalianSchedule';
import { plainCopy } from '@/lib/clubManagerWorldRoster';

type Results = PairLedger[string];
interface History {
  target: number;
  rounds: number;
  scores: Results;
  recorded?: CareerState['leagueBook'];
  table: TableRow[];
  league: string;
  cupLog: ResultLogEntry[];
  away?: AwayCup;
  // Different calendar lengths can make a replay advance another league
  // beyond the agreed date. Keep the exact handover state for those worlds.
  inheritedWorld?: Record<string, WorldLeague>;
}

function leaguesAtMove(state: CareerState, club: string) {
  // This field comes from the fixed opening schedule, not a promoted
  // division. Never infer an archive from an old generated draw.
  for (const nation of openingNations) {
    const { flag, background, prefix, cup } = openingFields[nation];
    if (state[flag] === 1 && state.leagueClubs.includes(club) && openingLeagues[nation].coverage(state)) {
      const id = prefix + state.startYear;
      const field = { nation, ids: [id], members: { [id]: state.leagueClubs }, name: cup, french: false };
      return { origin: field, destination: field, abroad: false as const };
    }
    if (state[background] === 1) {
      const field = openingLeagues[nation].field(state);
      if (field?.members[field.ids[0]].includes(club)) {
        return { origin: field, destination: field, abroad: false as const };
      }
    }
  }
  if (state.historicalItalianPyramid && state.season > 1 && state.leagueOverrides) {
    const ids = ['seriea2010', 'serieb2010'];
    const members = state.leagueOverrides;
    if (ids.some(id => members[id]?.includes(club)) && ids.some(id => members[id]?.includes(state.clubName))) {
      const field = { nation: 'italy' as const, ids, members, name: 'Coppa Italia', french: false };
      return { origin: field, destination: field, abroad: false as const };
    }
  }
  if (state.historicalGermanPyramid !== 1) return;
  const england = englishDivisions(state);
  if (england?.ids.some(id => england.members[id].includes(club))) {
    return { origin: england, destination: england, abroad: false as const };
  }
  const origin = linkedDivisions(state);
  const destination = linkedDivisions(state, club);
  if (!origin || !destination || !origin.ids.includes(careerLeagueOf(state).id)) return;
  const abroad = origin.nation !== destination.nation;
  if (abroad && state.historicalFrenchPlayoffs !== 1) return;
  return { origin, destination, abroad };
}

type Move = NonNullable<ReturnType<typeof leaguesAtMove>>;

const rounds: CupRound[] = ['R16', 'QF', 'SF', 'F'];

// The incoming cup may be a round ahead of the manager's old calendar.
function archived(nation: AwayCup['nation']): nation is OpeningNation {
  return nation === 'spain' || nation === 'italy';
}

function backgroundCup(previous: CareerState, field: Move['destination']) {
  if (field.ids.includes(careerLeagueOf(previous).id)) return;
  if (field.nation === 'england' || archived(field.nation)) return field.nation;
}

function previousCupRounds(previous: CareerState, returning?: 'england' | OpeningNation) {
  if (!returning) {
    if (previous.italianDates?.split && previous.historicalItalianCalendar)
      return rounds.filter(r => previous.cupBracket?.some(t => t.round === r) && !previous.cupBracket.some(t => t.round === r && !t.winner)).length;
    return previous.calendar.slice(0, previous.week).filter(e => e.type === 'cup' && e.cupLeg !== 1).length;
  }
  const cup = returning === 'england' ? previous.englishAwayCup : previous[openingFields[returning].awayCup];
  if (cup?.nation !== returning || cup.season !== previous.season || !Array.isArray(cup.bracket)) return -1;
  return rounds.filter(round => cup.bracket.some(t => t?.round === round && t.winner)
    && !cup.bracket.some(t => t?.round === round && !t.winner)).length;
}

// This is one tournament even if the manager changes dugout. Copy the
// bracket and credited scorers once. Do not put a club back in the draw
// after a loss, or grant a place to a club that never reached the last 16.
function cupAtMove(previous: CareerState, club: string, calendar: CareerState['calendar'], move: Move) {
  const returning = backgroundCup(previous, move.destination);
  if (returning && archived(returning) && !validOpeningCup(previous, returning)) return null;
  const past = previousCupRounds(previous, returning);
  const weeks = calendar.flatMap((e, i) => e.type === 'cup' && !e.coppaDate && e.cupLeg !== 1 ? [i] : []);
  if (weeks.length !== 4 || past < 0 || past > 4) return null;
  const divisions = move.destination;
  const split = divisions.nation === 'italy' && previous.italianDates?.split;
  const knockout = split ? previous.italianDates?.knockout : undefined;
  if (divisions.nation === 'italy' && !validCoppaClock(previous, CUP_LABELS)) return null;
  const incoming = returning && archived(returning) ? previous[openingFields[returning].awayCup]
    : returning === 'england' ? previous.englishAwayCup : move.abroad ? otherCupAtWeek(previous, past) : undefined;
  const bracket = returning || move.abroad ? incoming?.bracket : previous.cupBracket;
  const scorers = returning || move.abroad ? incoming?.scorers : previous.domesticCupScorers;
  if (!Array.isArray(bracket) || bracket.some(t => !t || ((move.abroad || returning) && t.mine))) return null;
  if (move.abroad && !cupAtMove(previous, previous.clubName, previous.calendar,
    { ...move, destination: move.origin, abroad: false })) return null;
  const entered = new Set(divisions.ids.flatMap(id => divisions.members[id]));
  const log: ResultLogEntry[] = [];
  const cup: Pick<CareerState, 'cupRound' | 'cupDraw' | 'cupExit'> & { cupBracket: NonNullable<CareerState['cupBracket']> } =
    { cupRound: 'out', cupExit: null, cupDraw: {}, cupBracket: [] };
  let field = entered;
  for (const [index, round] of rounds.entries()) {
    const ties = bracket.filter(t => t.round === round);
    if (ties.length !== (index <= past ? 8 >> index : 0)) return null;
    const next = new Set<string>();
    const slots = new Set<number>();
    for (const tie of ties) {
      const { home, away, slot, homeGoals: hg, awayGoals: ag, winner } = tie;
      if (!field.delete(home) || !field.delete(away) || !Number.isInteger(slot) || slot < 0
        || slot >= ties.length || slots.has(slot)) return null;
      if (index > 0) {
        const last = bracket.filter(t => t.round === rounds[index - 1]);
        if (last.find(t => t.slot === slot * 2)?.winner !== home
          || last.find(t => t.slot === slot * 2 + 1)?.winner !== away) return null;
      }
      slots.add(slot);
      const paired = divisions.nation === 'italy' && twoCoppaLegs(previous, round, returning);
      // The dated draw has already been checked slot by slot by validCoppaClock.
      if ((!(knockout || (split && !index)) && !!winner !== (index < past)) || !validCupResult(tie, paired, paired && coppaAwayGoals(previous), false, paired && !coppaLegExtraTime(previous))) return null;
      if (winner) next.add(winner);
      const mine = home === club || away === club;
      cup.cupBracket.push({ ...tie, mine });
      if (!mine) continue;
      const opp = home === club ? away : home;
      cup.cupDraw[round] = opp;
      if (!winner) cup.cupRound = round;
      else if (winner !== club) cup.cupExit = round;
      else if (round === 'F') cup.cupRound = 'won';
      if (paired) {
        for (const leg of [1, 2] as const) {
          const score = leg === 1 ? tie.leg1 : tie.leg2;
          if (!score) continue;
          const firstHost = club === home;
          const mine = firstHost ? score.homeGoals : score.awayGoals;
          const theirs = firstHost ? score.awayGoals : score.homeGoals;
          const week = calendar.findIndex(e => e.type === 'cup' && e.cupRound === round && e.cupLeg === leg);
          // Offer previews from another league don't have the destination dates yet.
          if (week < 0) continue;
          log.push({ week, competition: 'cup', comp: divisions.name + ' · ' + CUP_LABELS[round] + cupLegLabel(leg),
            opp, home: firstHost === (leg === 1), score: mine + '-' + theirs, res: mine === theirs ? 'D' : mine > theirs ? 'W' : 'L',
            ...(leg === 2 ? { tie: winner === club ? 'W' as const : 'L' as const } : {}) });
        }
      } else if (winner) {
        log.push({
          week: weeks[index], competition: 'cup', comp: divisions.name + ' · ' + CUP_LABELS[round], opp,
          home: round === 'F' ? null : home === club,
          score: home === club ? hg + '-' + ag : ag + '-' + hg, res: winner === club ? 'W' : 'L',
        });
      }
    }
    field = next;
  }
  const nights = past + (split ? extraCoppaNights(bracket, knockout) : 0);
  if (cup.cupBracket.length !== bracket.length || (scorers !== undefined && !cupCreditsFit(bracket, scorers, nights))) return null;
  const waiting = split && waitingRound(bracket, club, knockout);
  if (waiting) {
    cup.cupRound = waiting.next;
    if (waiting.opponent) cup.cupDraw[waiting.next] = waiting.opponent;
  }
  const dates = calendar.flatMap((e, i) => e.type === 'cup' && !e.coppaDate && (divisions.nation === 'italy' || e.cupLeg !== 1) ? [i] : []);
  const played = past + cupLegsPlayed(bracket);
  let min = played ? dates[played - 1] + 1 : 0, max = dates[played] ?? calendar.length;
  if (knockout && calendar.some(e => e.coppaDate)) {
    // A new club has its own match slot, but the same tournament nights.
    const days = calendar.flatMap((e, i) => e.type === 'cup' || (e.type === 'league' && openingDay({
      clubName: club, historicalItalianCalendar: 1, italianDates: previous.italianDates,
    }, e)) ? [i] : []);
    const settled = nights + cupLegsPlayed(bracket);
    min = settled ? days[settled - 1] + 1 : 0;
    max = days[settled] ?? calendar.length;
  } else if (split && calendar.some(e => e.coppaDate)) {
    // The 16 teams can be at different stages even though the tournament
    // has a single date. Bound the replay by actual results on each side.
    const days = calendar.flatMap((e, i) => e.coppaDate || e.cupRound === 'R16' ? [i] : []);
    const settled = new Set(bracket.filter(t => t.round === 'R16' && t.winner).map(t => coppaDay(t.slot))).size;
    if (!past) max = days[settled];
    if (played <= 1) min = settled ? days[settled - 1] + 1 : 0;
  }
  return { cup, scorers, reconstructed: move.abroad && !scorers && past > 0, min, max, log };
}

function playedDivisions(previous: CareerState, move: Move) {
  const divisions = move.destination;
  const from = careerLeagueOf(previous).id;
  if (previous.live || !previous.world) return null;
  const rounds = previous.calendar.slice(0, previous.week).filter(e => e.type === 'league').length;
  if (rounds >= leagueRounds(previous.leagueClubs.length)) return null;
  const outgoing: WorldLeague = { round: rounds, table: previous.table, fixtureClubs: previous.leagueClubs };
  const field: Record<string, WorldLeague> = { ...previous.world, [from]: outgoing };
  const ids = move.abroad ? [...move.origin.ids, ...divisions.ids] : divisions.ids;
  // Supply the validated archive membership only to the score check.
  // Persisting this as an override would change the next summer's rules.
  const fixtureState = archived(divisions.nation)
    ? { ...previous, leagueOverrides: { ...previous.leagueOverrides, ...divisions.members } } : previous;
  for (const id of ids) {
    const row = field[id];
    // A 34-round league and a 38-round league finish on the same date.
    // Use the round actually played in each. A previous change of club can
    // have left an adjacent round ahead of the calendar by one week.
    if (!row || (!move.abroad && divisions.nation === 'germany' && row.round !== rounds)
      || !checkPlayedLeagueScores(fixtureState, id, row.fixtureClubs ?? divisions.members[id],
        row.round, row.table, previous.pairResults?.[id] ?? {})) return null;
    if (id !== from && archived(divisions.nation) && !completeBackgroundBook(id, row)) return null;
  }
  return { field, rounds };
}

// Include the hiring club's already completed weekend game. Only bridge
// the current matchday, and only after checking the original score book.
export function atAppointment(career: CareerState, club: string): CareerState {
  const id = linkedLeague(career);
  if (!id || !career.world?.[id] || datedLeague(career, id)) return career;
  const date = appointmentDate(career);
  if (!date) return career;
  const due = clubRounds(id, club, date);
  if (!due || career.world[id].round + 1 !== due) return career;
  const move = leaguesAtMove(career, club);
  if (!move || !move.destination.ids.includes(id) || !playedDivisions(career, move)) return career;
  return hiringRound(career, id, due);
}

// The manager needs the current table, not the club's opening expectation.
export function germanOfferRecord(career: CareerState, club: string) {
  if (!career.startYear) return;
  const move = leaguesAtMove(career, club);
  if (!move) return;
  const divisions = move.destination;
  const league = divisions.ids.find(id => divisions.members[id].includes(club));
  if (!league) return;
  career = atAppointment(career, club);
  const history = playedDivisions(career, move);
  const raw = history?.field[league]?.table;
  const table = raw && sortedWorldTable(career, league, raw);
  const row = table?.find(t => t.club === club);
  const draw = cupAtMove(career, club, career.calendar, move);
  if (!history || !table || !row || !draw) return null;
  const player = offeredScorer(career, league, history.field[league], club);
  const place = table.findIndex(t => t.club === club) + 1;
  const ties = draw.cup.cupBracket.filter(t => t.mine);
  const current = ties.find(t => !t.winner);
  const lost = ties.find(t => t.winner && t.winner !== club);
  const restoredClub = archived(divisions.nation) ? career.customClub?.replacedClub : undefined;
  const opponent = current?.home === club ? current.away : current?.home;
  const first = current?.leg1;
  const score = first && (current.home === club ? first.homeGoals + '-' + first.awayGoals : first.awayGoals + '-' + first.homeGoals);
  const cup = current ? CUP_LABELS[current.round] + ' vs ' + (restoredClub && opponent === career.clubName ? restoredClub : opponent)
    + (score ? ' · ' + score + ' after the first leg' : '')
    : draw.cup.cupRound === 'QF' ? (draw.cup.cupDraw.QF ? 'Quarter-final vs ' + draw.cup.cupDraw.QF : 'Through to the quarter-finals')
    : lost ? 'Out in the ' + CUP_LABELS[lost.round].toLowerCase() + (lost.pens ? ' on penalties' : '')
      : ties.some(t => t.round === 'F' && t.winner === club) ? 'Winners' : 'Outside the last 16';
  const games = row.w + row.d + row.l;
  const label = league === 'serieb2010' ? 'Serie B' : archived(divisions.nation) ? openingFields[divisions.nation].label
    : divisions.nation === 'england' ? league === divisions.ids[0] ? 'Premier League' : 'Championship'
    : divisions.french ? ['Ligue 1', 'Ligue 2', 'National'][divisions.ids.indexOf(league)]
    : league === divisions.ids[0] ? 'Bundesliga' : '2. Bundesliga';
  return { league: label, place, points: row.pts, games, cup, player,
    ...(restoredClub ? { restoredClub } : {}), ...(divisions.nation !== 'germany' ? { cupName: divisions.name } : {}),
    ...(draw.reconstructed ? { reconstructed: true } : {}) };
}

// The French 38-game schedule puts the quarter-final after round 15.
// The German 34-game one puts it after round 14. At the same instant only
// 13 German rounds may be on the books. Move the cup across that adjacent
// league date, never replay a tie or insert a made-up league result.
function alignCupWeek(past: number, fresh: CareerState, played: number) {
  const dates = [...fresh.calendar];
  const league = dates.flatMap((e, i) => e.type === 'league' ? [i] : []);
  const cup = dates.flatMap((e, i) => e.type === 'cup' ? [i] : []);
  const last = cup[past - 1], next = cup[past];
  if (last > league[played] && last < (league[played + 1] ?? dates.length)) {
    const [tie] = dates.splice(last, 1);
    dates.splice(league[played], 0, tie);
  } else if (next < league[played - 1] && next > (league[played - 2] ?? -1)) {
    const [tie] = dates.splice(next, 1);
    dates.splice(league[played - 1], 0, tie);
  }
  fresh.calendar = dates;
}

// Carry the outgoing club's shuffled list when its league goes into the
// background. League membership and fixture order are separate save data.
export function inheritGermanLeague(previous: CareerState, fresh: CareerState, target: number): History | null | undefined {
  if (!previous.startYear) return;
  const move = leaguesAtMove(previous, fresh.clubName);
  if (!move) return;
  const divisions = move.destination;
  const from = careerLeagueOf(previous).id, league = careerLeagueOf(fresh).id;
  if (!divisions.ids.includes(league)) return null;
  if (archived(divisions.nation) && !(divisions.nation === 'italy' && previous.historicalItalianPyramid && previous.season > 1)
    && !openingLeagues[divisions.nation].coverage(fresh)) return null;
  const history = playedDivisions(previous, move);
  if (!history) return null;
  const { field } = history;
  field[from].recordedBook = leavingLeagueBook(previous, from);
  const incoming = field[league];
  const cut = appointmentDate(previous);
  const rounds = cut && datedLeague(previous, league) ? gamesThrough(league, fresh.clubName, cut) : incoming.round;
  delete field[league];
  if (divisions.nation !== 'germany' || move.abroad) {
    const returning = backgroundCup(previous, divisions);
    const returns = divisions.nation === 'italy' && laterCoppaLegs(previous);
    const italian = divisions.nation === 'italy' && (previous.italianCupLegs === 1 || returns);
    // Use the incoming league's own calendar, carrying the same number
    // of completed cup nights even when the two leagues differ in size.
    if (returns) fresh.calendar = coppaCalendar({ ...previous, calendar: fresh.calendar });
    const ties = returning === 'italy' ? previous.italianAwayCup?.bracket : previous.cupBracket;
    const nights = previousCupRounds(previous, returning) + (italian ? cupLegsPlayed(ties ?? []) : 0);
    if (previous.editionDates && archived(divisions.nation)) {
      if (!orderEdition(fresh, previous.editionDates.year)) return null;
    } else if (italian && previous.italianDates) {
      if (!orderItalianDates(fresh, previous.italianDates, rounds, nights)) return null;
    } else if (divisions.nation === 'spain' && previous.italianDates?.linked) {
      if (!orderSpanishDates(fresh, previous.italianDates)) return null;
    } else alignCupWeek(nights, fresh, rounds);
    if (fresh.worldRatingSeason === fresh.season) fresh.worldRatingSeason = previous.season;
    fresh.season = previous.season;
    fresh.leagueOverrides = previous.leagueOverrides;
  }
  const slots = fresh.calendar.flatMap((e, i) => e.type === 'league' ? [i] : []);
  if (slots.length !== leagueRounds(divisions.members[league].length)) return null;
  fresh.world = plainCopy(field);
  fresh.leagueClubs = [...(incoming.fixtureClubs ?? previous.leagueOverrides[league])];
  fresh.pairResults = plainCopy(previous.pairResults ?? {});
  delete fresh.pairResults[league];
  const cup = cupAtMove(previous, fresh.clubName, fresh.calendar, move);
  if (!cup) return null;
  Object.assign(fresh, cup.cup);
  delete fresh.cupByes;
  if (cup.scorers) fresh.domesticCupScorers = plainCopy(cup.scorers);
  else delete fresh.domesticCupScorers;
  const date = appointmentDate(previous);
  if (editionHome(fresh)) {
    target = fresh.calendar.filter(e => editionKey(fresh, e) <= (date ?? 0)).length;
  } else if (date && datedWindows(fresh)) {
    target = italianEntryDates(fresh).filter(d => d.y * 10000 + d.m * 100 + d.d <= date).length;
  } else if (italianWindows(previous) && italianWindows(fresh)) {
    // A deadline belongs to the whole league. Crossing to another club
    // on either side of it must not charge it twice or reopen the market.
    const last = italianEntryDates(previous)[previous.week - 1];
    if (last) {
      const key = (d: typeof last) => d.y * 10000 + d.m * 100 + d.d;
      target = italianEntryDates(fresh).filter(d => key(d) <= key(last)).length;
    }
  }
  const resume = previous.italianDates?.resume;
  if (resume && resume.step === previous.week && italianWindows(fresh)) {
    target = italianEntryDates(fresh).filter(d => d.y * 10000 + d.m * 100 + d.d <= resume.date).length;
  }
  // Paid weeks alone cannot distinguish deadline day from the next morning.
  // Carry the last Italian close through any appointments abroad.
  const closed = previous.italianDates?.closed;
  const floor = closed && datedWindows(fresh) ? deadlineIndex(fresh, closed) + 1 : 0;
  const lo = Math.max(floor, cup.min, rounds ? slots[rounds - 1] + 1 : 0);
  const hi = Math.min(cup.max, slots[rounds]);
  if (lo > hi) return null;
  return {
    league, rounds, recorded: incoming.recordedBook, table: incoming.table, scores: previous.pairResults?.[league] ?? {},
    target: Math.max(lo, Math.min(target, hi)), cupLog: cup.log,
    ...(divisions.nation !== 'germany' || move.abroad ? { inheritedWorld: field } : {}),
    away: move.abroad ? {
      nation: move.origin.nation, season: previous.season,
      bracket: previous.cupBracket!.map(t => ({ ...t, mine: false })), scorers: previous.domesticCupScorers,
    } : divisions.nation === 'england' ? undefined : previous.otherDomesticCup,
  };
}

// A second job abroad must not create a new draw or skip played dates.
export function carryOpeningSeasons(previous: CareerState, next: CareerState): boolean {
  if (previous.editionDates) {
    const date = appointmentDate(previous);
    next.editionDates = { version: 1, year: previous.editionDates.year };
    if (date) next.editionDates.resume = { step: next.week, date };
  }
  return openingNations.every(nation => carrySeason(previous, next, nation));
}

function carrySeason(previous: CareerState, next: CareerState, nation: OpeningNation): boolean {
  const { flag, background, awayCup } = openingFields[nation];
  if (!previous[background] && !previous[flag]) return true;
  if (nation === 'italy' && previous.italianCupClock === 1) next.italianCupClock = 1;
  if (nation === 'italy' && previous.italianCupLegs === 1) next.italianCupLegs = 1;
  if (nation === 'italy' && previous.italianCupField === 1) next.italianCupField = 1;
  const field = openingLeagues[nation].field(previous);
  if (!field || !next.world) return false;
  const id = field.ids[0];
  if (careerLeagueOf(next).id === id) return next[flag] === 1;
  if (nation === 'italy' && previous.italianDates) {
    next.italianDates = { ...previous.italianDates };
    if (next.italianDates.split) {
      // A same-day detour abroad must not spend a deadline or play a cup day.
      const last = italianWindows(previous) && italianEntryDates(previous)[previous.week - 1];
      const resume = previous.italianDates.resume;
      const date = appointmentDate(previous) ?? (last ? last.y * 10000 + last.m * 100 + last.d : resume?.step === previous.week ? resume.date : undefined);
      if (date) next.italianDates.resume = { step: next.week, date };
      else delete next.italianDates.resume;
    }
    if (datedWindows(previous)) {
      for (const e of previous.calendar.slice(0, previous.week)) {
        if (e.marketClose) next.italianDates.closed = e.marketClose;
      }
    }
  }
  const left = previous[flag] === 1;
  const row: WorldLeague | undefined = left ? {
    round: previous.calendar.slice(0, previous.week).filter(e => e.type === 'league').length,
    table: previous.table, fixtureClubs: previous.leagueClubs, recordedBook: leavingLeagueBook(previous, id),
  } : previous.world?.[id];
  const scores = previous.pairResults?.[id] ?? {};
  const check = { ...previous, leagueOverrides: { ...previous.leagueOverrides, ...field.members } };
  if (!row?.fixtureClubs || !checkPlayedLeagueScores(check, id, row.fixtureClubs, row.round, row.table, scores, true)) return false;
  const cup: AwayCup | undefined = left && previous.cupBracket ? {
    nation, season: previous.season, scorers: previous.domesticCupScorers,
    bracket: previous.cupBracket.map(t => ({ ...t, mine: false })),
  } : previous[awayCup];
  if (!cup) return false;
  next[background] = 1;
  next.world[id] = plainCopy(row);
  if (left && datedLeague(previous, id)) {
    next.world[id].round = otherRounds(id, appointmentDate(previous) ?? 0);
  }
  next.pairResults ??= {};
  next.pairResults[id] = plainCopy(scores);
  next[awayCup] = plainCopy(cup);
  return validOpeningCup(next, nation);
}

// The destination replay creates fresh opposition results. Restore the
// English season from the actual appointment date, even on a second move
// abroad, so a later return cannot replace scores or restore a cup loser.
export function carryEnglishSeason(previous: CareerState, next: CareerState): boolean {
  const england = englishDivisions(previous);
  if (!england || england.ids.includes(careerLeagueOf(next).id)) return true;
  if (!next.world || !previous.world) return false;
  const from = careerLeagueOf(previous).id;
  const left = england.ids.includes(from);
  const past = previousCupRounds(previous, left ? undefined : 'england');
  if (past < 0 || !cupAtMove(previous, previous.clubName, previous.calendar,
    { origin: england, destination: england, abroad: false })) return false;
  const cup: AwayCup = left ? {
    nation: 'england', season: previous.season,
    bracket: previous.cupBracket!.map(t => ({ ...t, mine: false })), scorers: previous.domesticCupScorers,
  } : previous.englishAwayCup!;
  next.englishAwayCup = plainCopy(cup);
  next.pairResults ??= {};
  for (const id of england.ids) {
    const row: WorldLeague = id === from ? {
      round: previous.calendar.slice(0, previous.week).filter(e => e.type === 'league').length,
      table: previous.table, fixtureClubs: previous.leagueClubs, recordedBook: leavingLeagueBook(previous, id),
    } : previous.world[id];
    const scores = previous.pairResults?.[id] ?? {};
    if (!row || !checkPlayedLeagueScores(previous, id, row.fixtureClubs ?? england.members[id],
      row.round, row.table, scores)) return false;
    next.world[id] = plainCopy(row);
    next.pairResults[id] = plainCopy(scores);
  }
  return true;
}

// Rebuild match details only where no individual record was stored. The
// run-in must produce the same scores before it can replace the old slot.
export function finishGermanAppointment(history: History, previous: CareerState, state: CareerState): boolean {
  const plan = state.editionDates ?? state.italianDates;
  if (plan && datedLeague(state, history.league)) {
    // Other fixtures may have kicked off since this club's last appearance.
    // Retain the precise cutoff for another move before its next kickoff.
    const date = appointmentDate(previous);
    if (date) {
      plan.resume = { step: state.week, date };
      settleDatedFixtures(state, history.league, date, history.scores);
    }
  }
  const actual = state.pairResults?.[history.league] ?? {};
  if (state.week !== history.target || Object.keys(actual).length !== Object.keys(history.scores).length
    || state.calendar.slice(0, state.week).filter(e => e.type === 'league').length !== history.rounds) return false;
  for (const [key, score] of Object.entries(history.scores)) {
    if (!actual[key] || actual[key][0] !== score[0] || actual[key][1] !== score[1]) return false;
  }
  if (history.inheritedWorld) {
    state.world = plainCopy(history.inheritedWorld);
    state.pairResults = plainCopy(previous.pairResults ?? {});
  }
  if (history.away) state.otherDomesticCup = plainCopy(history.away);
  else delete state.otherDomesticCup;
  state.table = plainCopy(history.table);
  inheritLeagueBook(state, history.league, state.table, history.recorded);
  if (history.cupLog.length) {
    state.resultLog = [...(state.resultLog ?? []), ...history.cupLog].sort((a, b) => a.week - b.week).slice(-SAVE_CAPS.resultLog);
    state.form = state.resultLog.slice(-5).map(row => row.res);
  }
  if (previous.clubForm) state.clubForm = plainCopy(previous.clubForm);
  return true;
}
