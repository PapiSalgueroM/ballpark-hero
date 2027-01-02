import { copaMark, type CopaCalls, type CopaLegView, type CopaSheet } from './soccerCareerCopaLeg';
import archive from '@/data/spanishCareerCalendar.json';
import { archivedCopaField, copaOpensInDecember, copaOpeningDays, copaResult, type CopaDraw } from './soccerCareerCopaField';
import type { CupRun } from './soccerCareerCup';
import type { DomesticFinal } from './soccerCareerDomesticFinal';

// Completion slots checked against both archives by spanishCopaArchive.mjs.
// Four quarter-finals, then two semifinal first legs and two returns.
// In the older format each of the 12 earlier ties also has a return.
// Both lists follow the original first host, even when the order changed.
const openingReturns: Record<number, number[]> = {
  2005: [12, 11, 11, 11, 11, 11, 11, 18, 25, 25, 25, 1],
  2006: [17, 17, 17, 17, 17, 16, 17, 18, 28, 28, 28, 28],
  2007: [16, 16, 16, 16, 16, 15, 16, 16, 30, 30, 31, 31],
  2008: [14, 14, 14, 14, 14, 14, 14, 15, 29, 29, 28, 28],
  2009: [13, 12, 13, 13, 14, 13, 14, 13, 28, 27, 27, 28],
  2010: [5, 5, 6, 6, 6, 5, 6, 6, 18, 19, 19, 20],
  2011: [12, 11, 10, 10, 10, 12, 11, 11, 24, 25, 25, 26],
  2012: [8, 10, 9, 10, 9, 9, 10, 8, 23, 23, 24, 24],
  2013: [14, 15, 15, 16, 14, 16, 15, 15, 28, 30, 29, 29],
  2014: [14, 13, 14, 15, 14, 13, 14, 15, 29, 28, 29, 29],
  2015: [13, 12, 14, 12, 13, 14, 13, 13, 27, 27, 28, 28],
  2016: [12, 12, 11, 10, 11, 11, 12, 11, 24, 25, 25, 26],
  2017: [9, 10, 11, 9, 10, 11, 10, 11, 23, 24, 25, 24],
  2018: [15, 16, 15, 17, 16, 16, 17, 17, 29, 30, 30, 31],
};
export const copaSlots: Record<number, string> = {
  2005: '0118 0118 0119 0126 0208 0209 0214 0315',
  2006: '0131 0131 0131 0201 0418 0419 0510 0509',
  2007: '0123 0123 0124 0124 0227 0228 0320 0319',
  2008: '0121 0121 0122 0122 0204 0205 0304 0304',
  2009: '0120 0120 0121 0121 0203 0204 0210 0211',
  2010: '0112 0112 0113 0113 0126 0126 0202 0202',
  2011: '0117 0118 0118 0119 0131 0201 0207 0208',
  2012: '0115 0116 0116 0117 0130 0131 0226 0227',
  2013: '0121 0122 0122 0123 0205 0205 0211 0212',
  2014: '0121 0121 0121 0122 0211 0211 0304 0304',
  2015: '0120 0120 0121 0121 0203 0204 0210 0211',
  2016: '0118 0118 0119 0119 0201 0202 0207 0208',
  2017: '0117 0117 0117 0118 0131 0201 0207 0208',
  2018: '0122 0123 0124 0124 0206 0207 0227 0228',
  2019: '0204 0205 0206 0206 0212 0213 0304 0305',
  2020: '0202 0203 0203 0204 0210 0211 0303 0304',
  2021: '0202 0202 0203 0203 0209 0210 0302 0303',
  2022: '0125 0125 0126 0126 0301 0302 0404 0405',
  2023: '0123 0124 0124 0125 0206 0207 0227 0229',
  2024: '0204 0205 0206 0206 0225 0226 0401 0402',
  2025: '0203 0204 0204 0205 0211 0212 0303 0304',
};

export interface CopaProgress {
  v: 1;
  done: number;
  review?: true;
  final?: DomesticFinal;
  opening?: CopaSheet[];
  sheets?: CopaSheet[];
  active?: CopaCalls;
  suspended?: { fixture: string; played?: CopaCalls; notice?: true };
}

// Only a repeat of the original return fixture is interrupted. The score
// comes from the player's timeline, never the historical result.
export function copaInterruption(year: number, home: string, away: string) {
  if (year === 2005 && home === 'Valencia' && away === 'Deportivo') {
    return { minute: 44, resumes: '2006-02-01', venue: 'Valencia', closedDoors: true };
  }
  return year === 2006 && home === 'Real Betis' && away === 'Sevilla'
    ? { minute: 56, resumes: '2007-03-20', venue: 'Getafe' } : undefined;
}
type Break = NonNullable<ReturnType<typeof copaInterruption>>;

export type CopaAppointment = {
  interruption?: Break;
  index: number; date: string; movedFrom?: string; returnLeg?: true;
  a: string; b: string; round: string;
};

const dayNumber = (date: string) => Date.parse(date + 'T00:00:00Z') / 86400000;
const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
const shortDate = (start: number, mmdd: string) => (start + 1) + '-' + mmdd.slice(0, 2) + '-' + mmdd.slice(2, 4);
const leagues = new Map<number, Map<string, Set<number>>>();

function leagueDays(year: number) {
  const cached = leagues.get(year);
  if (cached) return cached;
  const { clubs, rounds } = archive[year];
  const days = new Map<string, Set<number>>(clubs.map(c => [c, new Set<number>()]));
  for (const round of rounds) for (const token of round.split(' ')) {
    const number = dayNumber(shortDate(Number(token.slice(0, 2)) > 7 ? year - 1 : year, token));
    for (const offset of [4, 5]) days.get(clubs[token.charCodeAt(offset) - 97])!.add(number);
  }
  leagues.set(year, days);
  return days;
}

// Leave the archived league intact. If a different winner is due in the
// league, move only their cup tie. Check both clubs, including the next
// league season for the delayed 2019/20 final. Never play on consecutive days.
export function copaCalendar(draw: CopaDraw, club: string, finalOpponent?: string): CopaAppointment[] {
  const { year, games } = draw;
  const field = archivedCopaField(year, club)!;
  const slots = copaSlots[year].split(' ').map(token => shortDate(year, token));
  const dates: CopaAppointment[] = [];
  const latest = new Map<string, number>();
  function book(index: number, target: string, round: string, returnLeg = false) {
    const game = games[index] ?? { a: club, b: finalOpponent! };
    const [a, b] = returnLeg ? [game.b, game.a] : [game.a, game.b];
    // December belongs to the starting year. A delayed spring final
    // may be in the following season's league calendar.
    const league = leagueDays(Number(target.slice(0, 4)) - (target.slice(5, 7) < '08' ? 1 : 0));
    const original = dayNumber(target);
    const available = (team: string, day: number) => {
      const matches = league.get(team);
      return day - (latest.get(team) ?? 0) >= 2 && !matches?.has(day) && !matches?.has(day - 1) && !matches?.has(day + 1);
    };
    for (let n = 0; n <= 14; n++) {
      const day = original + (n % 2 ? (n + 1) / 2 : -n / 2);
      if (!available(a, day) || !available(b, day)) continue;
      const interruption = returnLeg && index >= 8 && index < 12 && copaInterruption(year, a, b);
      const end = interruption ? dayNumber(interruption.resumes) : day;
      if (interruption && (!available(a, end) || !available(b, end))) throw Error('Copa restart overlaps La Liga');
      latest.set(a, end);
      latest.set(b, end);
      dates.push({ index, a, b, round, date: iso(day), ...(interruption && { interruption }), ...(n && { movedFrom: target }), ...(returnLeg && { returnLeg: true }) });
      return;
    }
    throw Error('No free Spanish cup date for ' + target);
  }
  const january = (day: number) => shortDate(year, '01' + String(day).padStart(2, '0'));
  const returns = openingReturns[year];
  const open = (start: number, targets: string[], name: string) => {
    const order = targets.map((_, i) => i);
    if (year === 2005 && start === 8) {
      // Atletico and Zaragoza finished on the day two quarter-finals
      // began. Keep both dates of the late slot with that tie's winner.
      const last = games[7];
      const quarter = games.slice(8, 12);
      const assign = (i: number, slot: number) => {
        if (i < 0) return;
        const other = order.indexOf(slot);
        [order[i], order[other]] = [slot, order[i]];
      };
      assign(quarter.findIndex(g => [last.a, last.b].some(c => c === g.a || c === g.b)), 3);
      assign(quarter.findIndex(g => g.a === 'Deportivo' && g.b === 'Valencia'), 2);
    }
    order.forEach((slot, i) => book(start + i, targets[slot], name + (returns ? ' · Leg 1' : '')));
    if (returns) order.forEach((slot, i) => {
      const day = returns[start + slot];
      const february = start === 8 && (year === 2006 || (year === 2005 && slot === 3));
      const date = february ? shortDate(year, '02' + String(day).padStart(2, '0')) : january(day);
      book(start + i, date, name + ' · Leg 2', true);
    });
  };
  const first = (day: number) => copaOpensInDecember(year)
    ? shortDate(year - 1, '12' + String(day).padStart(2, '0')) : january(day);
  open(0, field.fixtures.map(([day]) => first(day)), 'Round of 16');
  open(8, slots.slice(0, 4), 'Quarter-final');
  for (let i = 0; i < 2; i++) book(12 + i, slots[4 + i], 'Semi-final · Leg 1');
  for (let i = 0; i < 2; i++) book(12 + i, slots[6 + i], 'Semi-final · Leg 2', true);
  book(14, archive[year].final, 'Final');
  return dates;
}

export function copaDayText(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  return [day, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'][month - 1], year].join(' ');
}

type Match = {
  interruption?: Break;
  round: string; opponent: string; ground: 'Home' | 'Away' | 'Neutral';
  fixture: string; date: string; movedFrom?: string; afterLeague: number; firstLeg?: string;
};
type Result = Match & { mark?: ReturnType<typeof copaMark>; score: string; decision?: string; aggregate?: string; outcome: string };
export type CopaView = {
  pause?: { score: string; played: boolean; notice: boolean };
  done: Result[]; next?: Match; due: boolean; review?: true; canPlayLeg?: true; live?: CopaLegView };

export function calendarView(run: CupRun, club: string, edition: string, progress: CopaProgress,
  rounds: number, played?: { won: boolean; final: NonNullable<CupRun['final']> }): CopaView | null {
  if (run.copa?.v !== 2 || progress?.v !== 1 || !Number.isInteger(progress.done) || progress.done < 0
    || (progress.review !== undefined && progress.review !== true)) return null;
  const { year, games } = run.copa;
  const league = leagueDays(year).get(club)!;
  const all = copaCalendar(run.copa, club, run.stages[3]?.opp);
  const own = all.filter(m => m.a === club || m.b === club);
  const count = progress.done;
  const pause = progress.suspended;
  if (pause !== undefined && (!pause || progress.review || !own[count]?.interruption || !progress.opening
    || (pause.notice !== undefined && pause.notice !== true))) return null;
  if (count > own.length || (progress.review && !count)
    || (played && (count !== own.length || own[count - 1]?.index !== 14))) return null;
  const done: Result[] = [];
  for (const [step, day] of own.entries()) {
    const { index, round, date, movedFrom, returnLeg } = day;
    const opponent = day.a === club ? day.b : day.a;
    const interruption = day.interruption;
    const resumed = interruption && (step < count || (step === count && pause && !pause.notice));
    const before = (when: string) => Array.from(league).filter(d => d < dayNumber(when)).length;
    const afterLeague = before(resumed ? interruption.resumes : date);
    const match: Match = {
      fixture: edition + '|copa|' + step + '|' + date, date, round, opponent, afterLeague,
      ...(interruption && { interruption }),
      ground: index === 14 ? 'Neutral' : day.a === club ? 'Home' : 'Away',
      ...(movedFrom && { movedFrom }), ...(returnLeg && { firstLeg: done[step - 1].score }),
    };
    if (step === count) {
      if (rounds > afterLeague || (pause && (pause.fixture !== match.fixture || rounds < before(date)))) return null;
      return { done, next: match, due: !!progress.review || rounds === afterLeague, ...(progress.review && { review: true }) };
    }
    if (rounds < afterLeague || (progress.review && step === count - 1 && rounds !== afterLeague)) return null;
    if (index === 14) {
      const final = played?.final ?? run.final!;
      const won = played?.won ?? run.stages[3].won;
      done.push({ ...match, score: final.for + '-' + final.against, outcome: won ? 'Cup winners' : 'Runners-up',
        ...(final.decidedBy && { decision: final.pensFor + '-' + final.pensAgainst + ' on penalties' }) });
      continue;
    }
    const game = games[index];
    const opening = copaOpeningDays(year);
    const sheet = step < opening ? progress.opening?.[step] : progress.sheets?.[step - opening];
    const mark = sheet && copaMark(sheet);
    const score = (pair: [number, number]) => (game.a === club ? pair : [pair[1], pair[0]]).join('-');
    if (game.second && !returnLeg) {
      done.push({ ...match, score: score(game.first), ...(mark && { mark }), outcome: 'First leg' });
      continue;
    }
    const result = copaResult(year, game)!;
    const leg = game.second ? score([result.goals[0] - game.first[0], result.goals[1] - game.first[1]]) : undefined;
    const decision = result.pens ? score(result.pens) + ' on penalties'
      : result.awayGoals ? 'Away goals' : game.extra ? 'After extra time' : undefined;
    done.push({ ...match, score: leg ?? score(result.goals), ...(mark && { mark }), ...(leg && { aggregate: score(result.goals) }),
      outcome: result.winner === club ? 'Through' : 'Out', ...(decision && { decision }) });
  }
  return { done, due: !!progress.review, ...(progress.review && { review: true }) };
}
