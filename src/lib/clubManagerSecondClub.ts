import type { CareerState, CMPlayer } from './clubManager';
import { keyedRng } from './keyedRng';
import { roundRobinRounds, standingsOf, type StandingRow } from './season/core';

export const SECOND_CLUB_PRICE = 90;
export const SECOND_CLUB_RESERVE = 12;
export const SECOND_CLUB_SQUAD_COST = 4;
export const SECOND_CLUB_FACILITIES = 12;
export const CIRCUIT_FINANCES = { operatingIncome: 5, runningCosts: 4, placeBonus: 0.5 };
export const SENIOR_CIRCUIT = ['Foundry Vale', 'Glassbank', 'Wrenford Town', 'Bramble Quay', 'Moorhaven Works', 'Harbour Fold', 'Cinderhill', 'Beacon Fen'];
export const CIRCUIT_DATES = 2 * (SENIOR_CIRCUIT.length - 1);
export const PROJECT_YEARS = 4;
export const PROJECT_STARTS = 10;
export const PROJECT_MINUTES = 900;
export const PROJECT_OVR_LIMIT = 85;
export const SENIOR_PROJECTS = {
  stand: { name: 'East stand lease', fee: 8, contribution: 1 },
  coaching: { name: 'Development partnership', fee: 6, contribution: 1 },
} as const;
export type SeniorProject = keyof typeof SENIOR_PROJECTS;
interface ProjectTerm { kind: SeniorProject; season: number; fee: number; contribution: number }
interface ProjectReport extends ProjectTerm { extraGates: number; extraFans: number }
export interface CircuitFixture {
  opponent: number; home: boolean; scored: number; conceded: number;
  started?: boolean; minutes: number; extraFans: number;
}
export type SeniorPlan = 'squad' | 'reserve';
interface SeasonOrder { season: number; plan: SeniorPlan; spend: number }
export interface SeniorAssignment {
  season: number; playerId: string; name: string; age: number; worldRosterKey?: string; openingRating: number; lastRating?: number;
}
interface CircuitMinutes { starts: number; subApps: number; minutes: number }
interface SeniorResult extends SeasonOrder {
  table: StandingRow[];
  opening: number;
  income: number;
  runningCosts: number;
  closing: number;
  project?: ProjectReport;
  player?: SeniorAssignment & CircuitMinutes;
}
export interface SeniorClub {
  parent: string;
  bought: number;
  price: number;
  seed: string;
  balance: number;
  project?: ProjectTerm;
  order?: SeasonOrder;
  assignment?: SeniorAssignment;
  appointment?: { season: number; leagueDates: number; circuitDates: number };
  history: SeniorResult[];
}

const amount = (n: unknown): boolean => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const validOrder = (o: SeasonOrder | undefined): boolean => !!o && Number.isInteger(o.season) &&
  (o.plan === 'squad' || o.plan === 'reserve') && amount(o.spend);
const rating = (n: unknown): boolean => Number.isInteger(n) && Number(n) >= 0 && Number(n) <= 99;
const validProject = (p: ProjectTerm): boolean => !!p && (p.kind === 'stand' || p.kind === 'coaching') &&
  Number.isSafeInteger(p.season) && p.season > 0 && amount(p.fee) && amount(p.contribution);
const inTerm = (p: ProjectTerm, season: number) => p.season <= season && season < p.season + PROJECT_YEARS;
const validAssignment = (a: SeniorAssignment): boolean => !!a && Number.isInteger(a.season) &&
  typeof a.playerId === 'string' && !!a.playerId && typeof a.name === 'string' && !!a.name &&
  Number.isInteger(a.age) && a.age > 0 && a.age <= 23 &&
  (a.worldRosterKey === undefined || typeof a.worldRosterKey === 'string') &&
  rating(a.openingRating) && (a.lastRating === undefined || rating(a.lastRating));

export function seniorClubOf(c: CareerState): SeniorClub | null {
  const club = c.seniorClub;
  if (!club || typeof club.parent !== 'string' || !club.parent || !Number.isInteger(club.bought) ||
    !amount(club.price) || !amount(club.balance) || typeof club.seed !== 'string' ||
    (club.appointment !== undefined && (!club.appointment || !Number.isInteger(club.appointment.season) ||
      !Number.isInteger(club.appointment.leagueDates) || club.appointment.leagueDates < 0 ||
      !Number.isInteger(club.appointment.circuitDates) || club.appointment.circuitDates < 0 || club.appointment.circuitDates > CIRCUIT_DATES)) ||
    (club.project !== undefined && (!validProject(club.project) || club.project.season < club.bought)) ||
    (club.order !== undefined && !validOrder(club.order)) || (club.assignment !== undefined && !validAssignment(club.assignment)) || !Array.isArray(club.history) ||
    !club.history.every(r => validOrder(r) && [r.opening, r.income, r.runningCosts, r.closing].every(amount) &&
      (r.project === undefined || (validProject(r.project) && inTerm(r.project, r.season) &&
        amount(r.project.extraGates) && Number.isInteger(r.project.extraFans) && r.project.extraFans >= 0)) &&
      (r.player === undefined || (validAssignment(r.player) && r.player.season === r.season &&
        [r.player.starts, r.player.subApps, r.player.minutes].every(n => Number.isInteger(n) && n >= 0) &&
        r.player.starts + r.player.subApps <= CIRCUIT_DATES && r.player.minutes <= 90 * (r.player.starts + r.player.subApps))) &&
      Array.isArray(r.table) && r.table.length === SENIOR_CIRCUIT.length &&
      r.table.every(t => t && Number.isInteger(t.slot) && t.slot >= 0 && t.slot < SENIOR_CIRCUIT.length &&
        [t.w, t.d, t.l, t.pts, t.gf, t.ga].every(amount)) && new Set(r.table.map(t => t.slot)).size === SENIOR_CIRCUIT.length)) return null;
  return club;
}

export function seniorPreseason(c: CareerState): boolean {
  return !c.live && !c.pendingSummary && !c.retired && !c.sacked && !c.wilderness && c.week === 0;
}

export function buySeniorClub(c: CareerState, parent: string, season: number): CareerState | null {
  if (c.clubName !== parent || c.season !== season || c.seniorClub !== undefined || !seniorPreseason(c) ||
    (c.academy?.facilities ?? 0) < SECOND_CLUB_FACILITIES || !amount(c.budget) || c.budget < SECOND_CLUB_PRICE) return null;
  return { ...c, budget: Math.round((c.budget - SECOND_CLUB_PRICE) * 100) / 100,
    seniorClub: { parent, bought: season, price: SECOND_CLUB_PRICE, balance: SECOND_CLUB_RESERVE,
      seed: [parent, c.eraId ?? 'now', c.worldSeed ?? 'legacy', season].join('|'), history: [] } };
}

export function chooseSeniorPlan(c: CareerState, parent: string, season: number, plan: SeniorPlan): CareerState | null {
  const club = seniorClubOf(c);
  const spend = plan === 'squad' ? SECOND_CLUB_SQUAD_COST : 0;
  if (!club || c.clubName !== parent || club.parent !== parent || c.season !== season || !seniorPreseason(c) ||
    (plan !== 'reserve' && plan !== 'squad') || club.order?.season === season ||
    club.history.some(r => r.season === season) || club.balance < spend) return null;
  return { ...c, seniorClub: { ...club, balance: club.balance - spend, order: { season, plan, spend } } };
}

export function seniorClubSpend(c: CareerState): number {
  const club = seniorClubOf(c);
  return club?.parent === c.clubName && club.bought === c.season ? club.price : 0;
}

export function seniorProjectOf(club: SeniorClub, season: number) {
  return club.project && inTerm(club.project, season) ? club.project : undefined;
}

/** Both clubs approve the quoted balances. A later sale or squad order invalidates the quote. */
export function fundSeniorProject(c: CareerState, shown: CareerState, kind: SeniorProject): CareerState | null {
  const club = seniorClubOf(c), quoted = seniorClubOf(shown);
  if ((kind !== 'stand' && kind !== 'coaching') || !club || !quoted || club.seed !== quoted.seed ||
    c.clubName !== shown.clubName || c.clubName !== club.parent || c.season !== shown.season ||
    c.budget !== shown.budget || club.balance !== quoted.balance || !amount(c.budget) ||
    !seniorPreseason(c) || club.bought > c.season || club.history.some(r => r.season >= c.season) ||
    (club.project && c.season < club.project.season + PROJECT_YEARS)) return null;
  const { fee, contribution } = SENIOR_PROJECTS[kind];
  if (c.budget < fee || club.balance < contribution) return null;
  return { ...c, budget: Math.round((c.budget - fee) * 100) / 100, seniorClub: {
    ...club, balance: Math.round((club.balance - contribution) * 100) / 100,
    project: { kind, season: c.season, fee, contribution },
  } };
}

export function seniorProjectSpend(c: CareerState): number {
  const club = seniorClubOf(c);
  return club?.parent === c.clubName && club.project?.season === c.season ? club.project.fee : 0;
}

/** One summer point for the actual returning loanee. Never bypass age, registration or potential. */
export function seniorCoachingPoint(c: CareerState, player: CMPlayer, host: string): boolean {
  if (host !== SENIOR_CIRCUIT[0] || !c.seniorClub?.project || player.age > 23 ||
    !(player.rating < Math.min(PROJECT_OVR_LIMIT, player.potential ?? PROJECT_OVR_LIMIT))) return false;
  const club = seniorClubOf(c);
  if (!club || club.parent !== c.clubName || seniorProjectOf(club, c.season)?.kind !== 'coaching') return false;
  const result = club.history.find(r => r.season === c.season);
  const a = result?.player;
  return result?.project?.kind === 'coaching' && !!a && a.playerId === player.id && a.name === player.name &&
    a.age === player.age && a.worldRosterKey === player.worldRosterKey && a.starts >= PROJECT_STARTS && a.minutes >= PROJECT_MINUTES;
}

export function seniorMatchdays(c: CareerState): number {
  const total = c.calendar.filter(f => f.type === 'league').length;
  const played = c.calendar.slice(0, c.week).filter(f => f.type === 'league').length;
  const anchor = c.seniorClub?.appointment;
  const start = anchor?.season === c.season ? anchor : { leagueDates: 0, circuitDates: 0 };
  const remaining = total - start.leagueDates;
  return remaining > 0 ? start.circuitDates + Math.floor((CIRCUIT_DATES - start.circuitDates) *
    Math.max(0, played - start.leagueDates) / remaining) : start.circuitDates;
}

export function carrySeniorClub(from: CareerState, joined: CareerState): void {
  const club = seniorClubOf(from);
  if (!club) {
    if (from.seniorClub !== undefined) joined.seniorClub = from.seniorClub;
    return;
  }
  const assignment = club.assignment, lastRating = seniorLoanRating(from, club);
  joined.seniorClub = { ...club, ...(assignment && lastRating !== undefined ? { assignment: { ...assignment, lastRating } } : {}),
    appointment: { season: joined.season, circuitDates: seniorMatchdays(from),
    leagueDates: joined.calendar.slice(0, joined.week).filter(f => f.type === 'league').length } };
}

export function seniorLoanRating(c: CareerState, club: SeniorClub): number | undefined {
  const a = club.assignment;
  if (a?.season !== c.season) return undefined;
  const loan = club.parent === c.clubName && c.loanedOut?.find(l => l.season === a.season && l.club === SENIOR_CIRCUIT[0] &&
    l.player.id === a.playerId && l.player.name === a.name);
  return loan ? loan.player.rating : a.lastRating;
}

export function returnedSeniorPlayer(c: CareerState, club: SeniorClub, a?: SeniorAssignment) {
  if (!a || c.season !== a.season + 1 || c.clubName !== club.parent) return undefined;
  // A new signing can claim the old squad ID while the player is away.
  const matches = c.squad.filter(p => p.name === a.name && (a.worldRosterKey && p.worldRosterKey
    ? p.worldRosterKey === a.worldRosterKey : p.age === a.age + 1));
  return matches.length === 1 ? matches[0] : matches.find(p => p.id === a.playerId);
}

export function seniorCircuit(club: SeniorClub, season: number, dates: number) {
  const calendar = roundRobinRounds(SENIOR_CIRCUIT.length);
  const rng = keyedRng(club.seed + '|' + season);
  const funded = club.order?.season === season && club.order.plan === 'squad';
  const a = club.assignment?.season === season ? club.assignment : undefined;
  const minutesRng = keyedRng(club.seed + '|minutes|' + season);
  const playingTime: CircuitMinutes = { starts: 0, subApps: 0, minutes: 0 };
  const fixtures: CircuitFixture[] = [];
  const project = seniorProjectOf(club, season);
  const coaching = project?.kind === 'coaching';
  function goals(team: number, opponent: number, home: boolean, contribution: number) {
    const chance = (home ? 0.34 : 0.29) + (team === 0 ? (funded ? 0.10 : 0) + contribution : 0)
      - (opponent === 0 ? (funded ? 0.04 : 0) + contribution / 2 : 0);
    let score = 0;
    for (let attempt = 0; attempt < 4; attempt++) if (rng() < chance) score++;
    return score;
  }
  const rounds = calendar.slice(0, dates).map(round => round.map(([h, away]): [number, number, number, number] => {
    let contribution = 0, minutes = 0;
    let started: boolean | undefined;
    if (a && (h === 0 || away === 0)) {
      // Preserve the same draw count on both plans. Four substitute
      // appearances use up the development partner's rotation allowance.
      started = minutesRng() < Math.min(0.95, Math.max(0.25, 0.65 + (a.openingRating - 68) / 60)) ||
        (coaching && playingTime.subApps >= CIRCUIT_DATES - PROJECT_STARTS);
      const floor = coaching ? 70 : 65;
      minutes = started ? floor + Math.floor(minutesRng() * (91 - floor)) : 12 + Math.floor(minutesRng() * 19);
      if (started) playingTime.starts++; else playingTime.subApps++;
      playingTime.minutes += minutes;
      contribution = Math.max(-0.04, Math.min(0.06, (a.openingRating - 68) / 200)) * minutes / 90;
    }
    const hg = goals(h, away, true, contribution), ag = goals(away, h, false, contribution);
    if (h === 0 || away === 0) {
      const last = fixtures.at(-1);
      const extraFans = h !== 0 || project?.kind !== 'stand' ? 0 :
        !last || last.scored === last.conceded ? 6000 : last.scored > last.conceded ? 8000 : 4000;
      fixtures.push({ home: h === 0, opponent: h === 0 ? away : h, scored: h === 0 ? hg : ag,
        conceded: h === 0 ? ag : hg, minutes, started, extraFans });
    }
    return [h, away, hg, ag];
  }));
  const extraFans = fixtures.reduce((sum, f) => sum + f.extraFans, 0);
  return { table: standingsOf(rounds, SENIOR_CIRCUIT.length, { win: 3, draw: 1, loss: 0 }, dates), playingTime, fixtures,
    project: project && { ...project, extraFans, extraGates: extraFans * 50 / 1_000_000 } };
}

export function seniorStandings(club: SeniorClub, season: number, dates: number): StandingRow[] {
  return seniorCircuit(club, season, dates).table;
}

/** Close the second club's own accounts on the engine's copy of the completed season. */
export function closeSeniorSeason(c: CareerState): void {
  const club = seniorClubOf(c);
  if (!club || club.bought > c.season || club.history.some(r => r.season === c.season)) return;
  const { table, playingTime, project } = seniorCircuit(club, c.season, CIRCUIT_DATES);
  const place = table.findIndex(t => t.slot === 0) + 1;
  const order = club.order?.season === c.season ? club.order : { season: c.season, plan: 'reserve' as const, spend: 0 };
  const { operatingIncome, runningCosts, placeBonus } = CIRCUIT_FINANCES;
  const income = operatingIncome + (SENIOR_CIRCUIT.length - place) * placeBonus + (project?.extraGates ?? 0);
  const closing = Math.round((club.balance + income - runningCosts) * 100) / 100;
  const paid = project?.season === c.season ? project.contribution : 0;
  const result: SeniorResult = { ...order, opening: club.balance + order.spend + paid, income, runningCosts, closing, table,
    ...(project ? { project } : {}) };
  if (club.assignment?.season === c.season) {
    result.player = { ...club.assignment, lastRating: seniorLoanRating(c, club), ...playingTime };
  }
  c.seniorClub = { ...club, balance: closing, history: [...club.history, result] };
}
