import { CLUB_MANAGER_START_LEAGUES, careerLeagueOf, careerLeagueWeeks, leagueRounds, LEAGUE_NATIONS, worldLeagueDefs, worldYear, type CareerState, type CMPlayer, type MarketPlayer } from './clubManager';
import { compactWorldRoster, worldRosterView } from './clubManagerWorldRoster';
import { entryDatesOf } from './clubManagerCalendar';
import { daysBetween, daysInMonth, isoDate, parseIsoDate } from './calDate';

// These are the game's season ages, never reconstructed birthdays.
type Opening = { year: number; club: string; association: string; first: string; scheduledLast?: string; rounds?: number };
type Season = Opening & { last: string };
type TrainingLoan = Opening & { borrower: string; from: string; returned?: string };
export type TrainingHistory = {
  v: 1;
  name: string;
  cohort: number;
  opening?: Opening;
  loan?: TrainingLoan;
  years: Season[];
};

const trackedWorld = (c: CareerState) => c.eraId === 'now' || c.historicalEuropeanLists === 1;

function associationOf(c: CareerState, club: string) {
  // Use this save's membership after promotion. A modern namesake is not
  // evidence that a club existed in the manager's starting year.
  if (c.historicalEuropeanLists === 1) {
    const matches = worldLeagueDefs(c).filter(league => league.clubs.includes(club));
    return matches.length === 1 ? LEAGUE_NATIONS[matches[0].id] ?? '' : '';
  }
  const member = c.customClub?.name === club ? c.customClub.replacedClub : club;
  const matches = CLUB_MANAGER_START_LEAGUES.filter(l => {
    const clubs = c.leagueOverrides?.[l.id] ?? l.clubs;
    return Array.isArray(clubs) && clubs.length === l.clubs.length && clubs.includes(member);
  });
  return matches.length === 1 ? LEAGUE_NATIONS[matches[0].id] : '';
}

function current(c: CareerState) {
  const club = c.clubName;
  return { year: worldYear(c), club, association: c.leagueClubs.includes(club) ? associationOf(c, club) : '' };
}

// Keep both ends of the original domestic schedule. Appending a cup final
// or playoff must never lengthen a training season.
function schedule(c: CareerState): string[] | null {
  const rounds = c.calendar.flatMap((e, i) => e?.type === 'league' ? [i] : []);
  if (!rounds.length || rounds.length !== careerLeagueWeeks(c, careerLeagueOf(c).id, c.leagueClubs.length)
    || rounds.some((index, round) => c.calendar[index].round !== round)) return null;
  const dates = entryDatesOf(c);
  const league = rounds.map(i => dates[i] && isoDate(dates[i]));
  return league.every((d, i) => d && (!i || d > league[i - 1])) ? league : null;
}

function span(dates: string[], rounds = dates.length) {
  // Same rounding as syncWorld. A shorter rival league can start later
  // or finish earlier than the managed one.
  const at = (target: number) => dates.find((_, i) => Math.round((i + 1) / dates.length * rounds) >= target)!;
  return { first: at(1), scheduledLast: at(rounds), rounds };
}

// Exact club, edition, name and 1 January age matches among players
// aged 21 or younger in the four historical roster files. Reconstructed
// from the existing birth ledgers by scripts/qa/clubManagerEraLists.mjs.
// A January snapshot age stays unchanged in the rest of the game.
export const historicalTrainingDates: readonly (readonly [number, string, string, number, string])[] = [
  [2015, 'Bayern Munich', 'Joshua Kimmich', 19, '1995-02-08'],
  [2015, 'Lazio', 'Danilo Cataldi', 20, '1994-08-06'],
  [2020, 'Arsenal', 'Bukayo Saka', 18, '2001-09-05'],
  [2020, 'Barcelona', 'Pedri', 17, '2002-11-25'],
  [2020, 'Bayern Munich', 'Jamal Musiala', 16, '2003-02-26'],
  [2020, 'Inter Milan', 'Alessandro Bastoni', 20, '1999-04-13'],
  [2020, 'Manchester City', 'Phil Foden', 19, '2000-05-28'],
  [2020, 'Real Madrid', 'Federico Valverde', 21, '1998-07-22'],
  [2020, 'Real Madrid', 'Vinicius Junior', 19, '2000-07-12'],
];

export function historicalTrainingBirth(c: CareerState, player: CMPlayer, year: number): string | undefined {
  if (c.historicalEuropeanLists !== 1 || player.generated || player.isYouth || player.academyGrad || player.onLoan
    || !c.startYear || c.eraId !== 'era' + c.startYear || year !== worldYear(c)) return;
  return historicalTrainingDates.find(([start, club, name, age]) => start === c.startYear && club === c.clubName
    && name === player.name && player.age === age + year - start)?.[4];
}

function birthOf(c: CareerState, p: CMPlayer, year: number): string | undefined {
  if (c.historicalEuropeanLists === 1) return historicalTrainingBirth(c, p, year);
  const value = p.openingReserve?.birthDate;
  if (typeof value !== 'string') return;
  try {
    const day = parseIsoDate(value);
    if (year - day.y - Number(day.m > 8 || day.m === 8 && day.d > 1) === p.age) return value;
  } catch { return; }
}

function trackAge(age: number, birth?: string) {
  return age >= 15 && age <= 20 || !!birth && (age === 14 || age === 21 && birth.slice(5) >= '07-01');
}

function readable(c: CareerState, p: CMPlayer, year: number): TrainingHistory | null {
  const h = p.trainingHistory;
  if (!h || h.v !== 1 || h.name !== p.name || !Number.isSafeInteger(p.age) || h.cohort !== year - p.age
    || !Array.isArray(h.years) || h.years.length > 8) return null;
  const birth = birthOf(c, p, year);
  let prior = year - c.season;
  for (const row of h.years) {
    if (!row || !Number.isSafeInteger(row.year) || row.year <= prior || row.year >= year
      || row.year - h.cohort < (birth ? 14 : 15) || row.year - h.cohort > (birth ? 21 : 20)
      || typeof row.club !== 'string' || !row.club.trim() || typeof row.association !== 'string' || !row.association.trim()
      || typeof row.first !== 'string' || typeof row.last !== 'string') return null;
    try {
      const first = parseIsoDate(row.first), last = parseIsoDate(row.last);
      const length = daysBetween(first, last);
      const scheduled = row.rounds !== undefined || row.scheduledLast !== undefined;
      if (scheduled && (!Number.isSafeInteger(row.rounds) || row.rounds! < 2 || row.rounds! > 60
        || row.last !== row.scheduledLast || length < row.rounds! - 1)) return null;
      if (first.y !== row.year || (!scheduled && length < 180) || length > 366) return null;
    } catch { return null; }
    prior = row.year;
  }
  return h;
}

function interrupted(c: CareerState, p: CMPlayer) {
  return p.onLoan || p.loanOutSeason === c.season || !!p.openingLoan || !!p.openingReserve?.loan || !Array.isArray(c.seasonSignings)
    || c.seasonSignings.some(move => !move || move.name === p.name);
}

function anniversary(iso: string, years: number) {
  const date = parseIsoDate(iso);
  const y = date.y + years;
  return isoDate({ ...date, y, d: Math.min(date.d, daysInMonth(y, date.m)) });
}

function observedDay(c: CareerState): string | undefined {
  const days = entryDatesOf(c);
  const day = days[Math.min(c.week, days.length - 1)];
  return day && isoDate(day);
}

// A loan can bridge a youth spell. It never awards the parent a full
// season. Only the actual loan and return paths can record the dates.
export function startTrainingLoan(c: CareerState, p: CMPlayer, borrower: string): CMPlayer {
  const h = p.trainingHistory, open = h?.opening;
  if (!open || !trackedWorld(c) || c.sandbox || borrower === c.clubName || interrupted(c, p)
    || open.year !== worldYear(c) || open.club !== c.clubName || !open.association
    || open.association !== associationOf(c, borrower) || !readable(c, p, open.year)) return p;
  const from = observedDay(c);
  if (!from || from < open.first) return p;
  return { ...p, trainingHistory: { ...h, loan: { ...open, from, borrower } } };
}

export function endTrainingLoan(c: CareerState, p: CMPlayer, borrower: string): CMPlayer {
  const h = p.trainingHistory, loan = h?.loan;
  if (!loan || loan.returned || loan.borrower !== borrower || loan.club !== c.clubName
    || loan.year !== worldYear(c) || p.loanOutSeason !== c.season || !readable(c, p, loan.year)) return p;
  const returned = observedDay(c);
  if (!returned || returned < loan.from) return p;
  const trainingHistory = { ...h, loan: { ...loan, returned } };
  delete trainingHistory.opening;
  return { ...p, trainingHistory };
}

function begin(c: CareerState, p: CMPlayer, opening: Opening): CMPlayer {
  if (!trackAge(p.age, birthOf(c, p, opening.year)) || !Number.isSafeInteger(p.age) || interrupted(c, p)) return p;
  const h = readable(c, p, opening.year);
  if (p.trainingHistory !== undefined && !h) return p;
  return { ...p, trainingHistory: { v: 1, name: p.name, cohort: opening.year - p.age, opening, years: h?.years ?? [],
    ...(h?.loan?.returned && h.loan.year >= opening.year - 3 ? { loan: h.loan } : {}) } };
}

function finish(c: CareerState, p: CMPlayer, here: Opening & { scheduledLast: string }): CMPlayer {
  const h = readable(c, p, here.year), open = h?.opening;
  if (!h || !open || open.year !== here.year || open.club !== here.club || open.association !== here.association
    || open.first !== here.first || open.rounds !== here.rounds || open.scheduledLast !== here.scheduledLast
    || !trackAge(p.age, birthOf(c, p, here.year)) || interrupted(c, p)) return p;
  const trainingHistory = { ...h, years: [...h.years, { ...here, last: here.scheduledLast }] };
  delete trainingHistory.opening;
  return { ...p, trainingHistory };
}

// Rival leagues advance on the managed calendar. Check the actual tables
// saved in this slot, never the league override registered by another tab.
// The dates describe the observed season, not the player's appearances.
function rivalTraining(c: CareerState, dates: string[], closing: boolean): CareerState {
  const held = worldRosterView(c);
  if (!held?.records.length || !c.world || c.sandbox) return c;
  const here = current(c);
  const leagues = new Map<string, { association: string; rounds: number } | null>();
  const add = (club: string, association: string | null, rounds: number) => {
    leagues.set(club, !association || leagues.has(club) ? null : { association, rounds });
  };
  for (const club of c.leagueClubs) add(club, here.association, dates.length);
  for (const [league, data] of Object.entries(c.world)) {
    if (!Array.isArray(data?.table)) continue;
    const size = data.table.length;
    const games = closing ? 2 * (size - 1) : 0;
    const def = CLUB_MANAGER_START_LEAGUES.find(l => l.id === league);
    const entrants = def && (c.leagueOverrides?.[league] ?? def.clubs);
    const complete = def && size === def.clubs.length && Array.isArray(entrants) && entrants.length === size
      && data.round === (closing ? leagueRounds(size) : 0)
      && new Set(data.table.map(r => r?.club)).size === size
      && data.table.every(r => !!r?.club && entrants.includes(r.club) && [r.w, r.d, r.l].every(n => Number.isSafeInteger(n) && n >= 0)
        && r.w + r.d + r.l === games);
    for (const row of data.table) if (row?.club) add(row.club, complete ? LEAGUE_NATIONS[league] : null, leagueRounds(size));
  }
  const borrowed = new Set(c.squad.filter(p => p.onLoan).map(p => p.worldRosterKey));
  let changed = false;
  const records = held.records.map(record => {
    const { owner, player } = record;
    if (record.status !== 'owned' || !owner || owner === c.clubName || record.year !== here.year
      || !trackAge(player.age, birthOf(c, player, here.year)) || borrowed.has(record.key)) return record;
    const league = leagues.get(owner);
    if (!league) return record;
    const opening = { club: owner, year: here.year, association: league.association, ...span(dates, league.rounds) };
    const next = closing ? finish(c, player, opening) : begin(c, player, opening);
    if (next === player) return record;
    changed = true;
    return { ...record, player: next };
  });
  return changed ? { ...c, worldRoster: compactWorldRoster({ ...held, records }) } : c;
}

/** A transfer gives the player a new squad ID. Only his world record can
 * carry completed years across that change. Never carry the open season. */
export function trainingForSigning(c: CareerState, offer: MarketPlayer): TrainingHistory | undefined {
  if (!offer.worldRosterKey || c.eraId !== 'now') return;
  const record = worldRosterView(c)?.records.find(row => row.key === offer.worldRosterKey);
  if (!record?.player.trainingHistory || record.owner !== offer.club || record.status !== 'owned'
    || record.player.worldRosterKey !== offer.worldRosterKey || record.player.name !== offer.name
    || record.origin.name !== offer.name || record.origin.birthYear !== worldYear(c) - offer.age) return;
  const h = readable(c, { ...record.player, age: offer.age }, worldYear(c));
  if (!h?.years.length) return;
  return { v: 1, name: h.name, cohort: h.cohort, years: h.years.map(row => ({ ...row })) };
}

/** Called only at a real season opening, never by loadCareer or the desk. */
export function openTrainingYear(c: CareerState): CareerState {
  if (!trackedWorld(c) || c.week !== 0 || c.live || c.pendingSummary || c.sacked || c.wilderness || c.retired) return c;
  const here = current(c);
  if (!here.association) return c;
  const dates = schedule(c);
  if (!dates) return c;
  const opening = { ...here, ...span(dates) };
  const observed = c.eraId === 'now' ? rivalTraining(c, dates, false) : c;
  return { ...observed, squad: c.squad.map(p => begin(c, p, opening)) };
}

/** The engine calls this only after the actual domestic table is complete,
 * before ageing or registering promotion changes for the new season. */
export function closeTrainingYear(c: CareerState): CMPlayer[] {
  if (!trackedWorld(c) || c.pendingSummary?.season !== c.season || c.pendingSummary.club !== c.clubName
    || !c.squad.some(p => p.trainingHistory?.opening)) return c.squad;
  const here = current(c), dates = schedule(c);
  if (!dates || !here.association) return c.squad;
  const opening = { ...here, ...span(dates) };
  return c.squad.map(p => finish(c, p, opening));
}

export function settleTrainingYear(c: CareerState): CareerState {
  if (!trackedWorld(c) || c.pendingSummary?.season !== c.season || c.pendingSummary.club !== c.clubName) return c;
  let next = c;
  if (c.eraId === 'now' && worldRosterView(c)?.records.some(row => row.owner !== c.clubName && row.player.trainingHistory?.opening)) {
    const dates = schedule(c);
    if (dates) next = rivalTraining(c, dates, true);
  }
  const squad = closeTrainingYear(c);
  return squad === c.squad ? next : { ...next, squad };
}

function youthRoute(c: CareerState, p: CMPlayer, h: TrainingHistory, club: Season[], birth?: string) {
  const here = current(c);
  if (!here.association || interrupted(c, p) || club.length < 2) return;
  if (p.openingReserve && !birth) return;
  if (birth ? birth < `${here.year - 21}-01-01` : p.age >= 21) return;
  const lastTwo = club.at(-1)?.year === here.year - 1 && club.at(-2)?.year === here.year - 2;
  if (!birth && lastTwo) return 'Two club seasons';
  const day = observedDay(c);
  if (!day) return;
  if (birth && lastTwo) {
    let begin = club.length - 2;
    // A later opening weekend two seasons ago cannot erase an earlier
    // consecutive spell. Stop at the first year missed or played elsewhere.
    if (c.historicalEuropeanLists === 1) {
      while (begin > 0 && club[begin - 1].year === club[begin].year - 1) begin--;
    }
    const start = club[begin].first;
    const sixteen = anniversary(birth, 16) <= day && day < anniversary(birth, 17);
    const from = sixteen || start >= anniversary(birth, 15) ? start : anniversary(birth, 15);
    if (anniversary(from, 2) <= day) return sixteen ? 'Two years at age 16' : 'Two club years';
  }
  const loan = h.loan;
  if (!loan?.returned || loan.club !== here.club || loan.association !== here.association
    || !Number.isSafeInteger(loan.year) || loan.year < here.year - 3 || loan.year >= here.year || loan.year <= here.year - c.season
    || typeof loan.borrower !== 'string' || loan.borrower === here.club || associationOf(c, loan.borrower) !== here.association
    || h.years.some(row => row.year === loan.year) || ![loan.first, loan.from, loan.returned].every(d => typeof d === 'string')) return;
  try {
    if (parseIsoDate(loan.first).y !== loan.year || parseIsoDate(loan.returned).y > loan.year + 1
      || loan.first > loan.from || loan.returned < loan.from || loan.returned > day || loan.returned > anniversary(loan.from, 1)) return;
    const spell = [3, 2, 1].map(n => here.year - n === loan.year ? loan : club.find(row => row.year === here.year - n));
    if (!spell.every(Boolean) || loan.returned > (spell.find(row => row!.year === loan.year + 1)?.first ?? day)) return;
    const first = spell[0]!.first;
    if (birth ? first < anniversary(birth, 15) : p.age < 18) return;
    if (anniversary(first, 3) <= day) return 'Three years with one local loan';
  } catch { return; }
}

export function trainingStatus(c: CareerState, p: CMPlayer) {
  if (!p.trainingHistory || !trackedWorld(c)) {
    return { years: [] as Season[], club: 0, association: 0, youth: false, route: undefined, trained: null };
  }
  const here = current(c);
  const h = readable(c, p, here.year);
  const birth = birthOf(c, p, here.year);
  const recorded = h?.years ?? [];
  const route = h && youthRoute(c, p, h, recorded.filter(r => r.club === here.club && r.association === here.association), birth);
  // Winter championship age boundaries. A season before the 15th
  // birthday counts only when the player turns 15 by 30 June.
  const years = birth ? recorded.filter(row => anniversary(birth, 15) <= `${row.year + 1}-06-30`
    && anniversary(birth, 21) >= `${row.year}-07-01`) : recorded;
  const local = years.filter(row => row.association === here.association && associationOf(c, row.club) === here.association);
  const club = local.filter(row => row.club === here.club);
  return { years, club: club.length, association: local.length, youth: !!route, route,
    trained: club.length >= 3 ? 'Club trained' : local.length >= 3 ? 'Association trained' : null };
}
