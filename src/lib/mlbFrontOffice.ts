/* Round 829: every club's real 26, generated in the repo from MLB's own Stats
   API record (scripts/genMlbFrontOfficeRoster.mjs). The 13 man file this used
   to read stays for the MLB gauntlet draft, which has its own measured bands. */
import { MLB_FO_ROSTERS_2026 } from '@/data/mlbFoRosters2026';
/* Round 211: no two men in one league share a name. */
import { leagueNames, uniqueName } from './foNames';
/* Round 531: the tax line comes from one sourced file, never a bare literal here. */
import { MLB_CBT_THRESHOLD_2026 } from './leagueCaps';
import { makeIdMinter, ensureLeagueEntityIds } from './entityIds';
/* Round 851: a booked, balanced schedule, shared with the NBA and the NHL. */
import { type FoSchedule, buildFoSchedule, foPlayRound } from './foSchedule';
import { FO_MAX_INJURY_ROUNDS, type FoRoundGameOutcome, type FoRoundInjury, type FoRoundInjuryReceipt } from './foRoundHistory';
import type { FoRegularCalendar } from './foRegularCalendar';
import type { MlbArchivedRoundSeason } from './mlbFoRoundArchive';
import type { MlbDraftEdition, MlbDraftSigning } from './mlbFoDraftArchive';
import { mlbSeasonRuns, settleMlbFixtureRuns, type MlbFixtureRuns, type MlbSeasonRuns } from './mlbFoRoundRuns';
import type { MlbOctoberScorebook } from './mlbFoOctoberRuns';
import { FRONT_OFFICE_COMPETITION_RULES } from './simulationCompetitionRules';
import { reviewFoRoundRatings, type FoGrowth } from './foRoundRating';
/* Round 631: dead money and the no way back rule, shared by the four GM sims. */
import { type CutLedger, cutPlayer, payrollWithDeadCap, rollDeadCap, rosterFullRefusal, signRefusal, tradeRefusal } from './frontOfficeCuts';

/**
 * MLB Front Office engine (2026-08-05). Baseball sibling of the NFL and NBA
 * GM engines. Since Round 829 a new league deals every club its real 26 from
 * MLB's own public StatsAPI, rated off real 2026 stats (see
 * src/data/mlbFoRosters2026.ts for the full derivation); a save from before
 * keeps the 13 man rosters and the 9 to 16 limits it was built on. Every
 * salary, contract and transaction the engine produces is explicitly fictional.
 *
 * Season model: 27 rounds of 6 games (162-game-shaped). Playoffs follow the
 * real MLB format per league: three division winners seeded 1-3 plus three
 * wild cards, byes for the top two, best-of-3 Wild Card round (3v6, 4v5),
 * best-of-5 Division Series, best-of-7 LCS and World Series.
 *
 * The budget line is modeled on the real CBA luxury tax threshold
 * ($244M for 2026); the game treats it as a hard payroll line.
 */

export const MLB_TAX_BASE = MLB_CBT_THRESHOLD_2026; // $M, the 2026 competitive balance tax line; the 3% rise per season in game is the game's own assumption, see leagueCaps.ts
export const MLB_ROUNDS = FRONT_OFFICE_COMPETITION_RULES.mlb.regularRounds;
export const MLB_GAMES_PER_ROUND = 6;

export const AL_EAST = ['BAL', 'BOS', 'NYY', 'TBR', 'TOR'];
export const AL_CENTRAL = ['CHW', 'CLE', 'DET', 'KCR', 'MIN'];
export const AL_WEST = ['ATH', 'HOU', 'LAA', 'SEA', 'TEX'];
export const NL_EAST = ['ATL', 'MIA', 'NYM', 'PHI', 'WSN'];
export const NL_CENTRAL = ['CHC', 'CIN', 'MIL', 'PIT', 'STL'];
export const NL_WEST = ['ARI', 'COL', 'LAD', 'SDP', 'SFG'];
export const AL = [...AL_EAST, ...AL_CENTRAL, ...AL_WEST];
export const NL = [...NL_EAST, ...NL_CENTRAL, ...NL_WEST];
export const MLB_DIVISIONS: { name: string; teams: string[] }[] = [
  { name: 'AL East', teams: AL_EAST },
  { name: 'AL Central', teams: AL_CENTRAL },
  { name: 'AL West', teams: AL_WEST },
  { name: 'NL East', teams: NL_EAST },
  { name: 'NL Central', teams: NL_CENTRAL },
  { name: 'NL West', teams: NL_WEST },
];

export type MlbPos = string; // C 1B 2B 3B SS LF CF RF OF DH SP RP CL
export const MLB_PLAYER_POSITIONS: readonly string[] = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'OF', 'DH', 'SP', 'RP', 'CL'];

export interface MlbGmPlayer {
  id: string;
  name: string;
  pos: MlbPos;
  age: number;
  ovr: number;
  salary: number;
  years: number;
  out: number; // rounds remaining on the injured list
  pot: number;
  /** Round 829: his opening rating rests on thin 2026 numbers. Optional, so older saves read as not. */
  partial?: boolean;
  /** Identifies an in-game draft pick and the club that holds his rookie rights. */
  draftedBy?: { team: string; season: number };
  farmAssignment?: MlbFarmAssignment;
}

interface MlbFarmAssignment {
  season: number;
  round: number;
  recalled?: {
    season: number;
    round: number;
    coverage?: { id: string; name: string; returnRound: number };
  };
}

/* Round 631: CutLedger is the optional deadCap and releasedThisSeason pair,
   so every league saved before this round keeps loading and reads as empty. */
export interface MlbGmTeam extends CutLedger {
  abbr: string;
  players: MlbGmPlayer[];
  wins: number;
  losses: number;
  picks: number[];
  /** Round 829: 26 on a club dealt its full roster. Absent on a save from
      before, which keeps the 13 man rules (mlbRosterMin and mlbRosterMax). */
  depth?: number;
}

export interface MlbLeague {
  inSeasonRatings?: true;
  season: number;
  cap: number; // luxury tax line
  teams: Record<string, MlbGmTeam>;
  freeAgents: MlbGmPlayer[];
  round: number; // 1..MLB_ROUNDS
  champions: { season: number; team: string }[];
  rotationPlan?: { team: string; season: number; round: number };
  bullpenCard?: { team: string; season: number; round: number; lead: string; partner: string; calls: MlbBullpenCall[] };
  octoberRotation?: { team: string; season: number; mode?: 'elimination' };
  developmentStart?: { team: string; season: number; round: number; playerId: string; replacedId: string };
  developmentStartUsed?: { team: string; season: number };
  /** Round 851: this season's fixtures, "HOME-AWAY" per round (foSchedule.ts).
      Optional: a league saved before the round finishes that season the old
      way and is booked at its next summer. */
  schedule?: FoSchedule;
  regularCalendar?: FoRegularCalendar;
  regularRngVersion?: 1;
  postseasonRngVersion?: 1;
  winterRngVersion?: 1;
  draftArchive?: MlbDraftEdition[];
  roundArchive?: MlbArchivedRoundSeason[];
  roundRuns?: MlbSeasonRuns;
  octoberScoring?: 1;
}

/* Round 568: this counter used to live at module scope, which restarts on
   every page load while the save does not, so a reload handed a new man an
   id a saved man already wore. See src/lib/entityIds.ts for the measurement
   and the rule. Call sites below are unchanged. */
const fid = makeIdMinter('m');

/** Round 568: repair a save written before the minter above. First holder
    keeps its id, every shadowed entity gets a fresh one, nobody is dropped.
    Loose lists (a draft class, a recruiting class, a portal) come from the
    same counter, so they are one id space with the rosters. */
export function ensureMlbLeagueIds(lg: MlbLeague, ...loose: (({ id: string }[]) | null | undefined)[]): number {
  return ensureLeagueEntityIds(fid, lg as never, ...loose);
}

export function isPitcher(p: { pos: string }): boolean {
  return p.pos === 'SP' || p.pos === 'RP' || p.pos === 'CL';
}

export function mlbSalaryFor(ovr: number): number {
  return Math.round(Math.max(0.7, (ovr - 70) * 0.84) * 10) / 10;
}

/* Round 829: the full rosters. A club dealt its real 26 carries this depth
   mark and the 22 to 28 limits; a save from before carries no mark and keeps
   9 to 16. 28 is the real September limit, so a signing or a draftee does
   not force a DFA first. */
export const MLB_DEPTH = 26;
export const MLB_LEGACY_ROSTER_MIN = 9;
export const MLB_LEGACY_ROSTER_MAX = 16;
/* Round 829: depth deals. Priced at the game's own scale, 26 real men put six
   clubs over the tax line on opening day (the Dodgers at $300.3M against
   $244M), so a club's 13 the sim reads sign at the scale and the other 13
   start on depth deals at the scale's floor. When a deal runs out he re-signs
   at his rating's price like anybody else. Measured: every opening payroll
   then sits between $120M and $230M. */
export const MLB_DEPTH_SALARY = 0.7;

export function initMlbLeague(rng: () => number = Math.random): MlbLeague {
  const teams: Record<string, MlbGmTeam> = {};
  for (const [abbr, seeds] of Object.entries(MLB_FO_ROSTERS_2026)) {
    const units = mlbStrengthUnits({ players: seeds.map((s, i) => ({ i, pos: s.pos, ovr: s.ovr, out: 0 })) });
    const core = new Set([...units.bats, ...units.rot, ...units.pen].map(u => u.i));
    const players: MlbGmPlayer[] = seeds.map((s, i) => ({
      id: fid(),
      name: s.name,
      pos: s.pos,
      age: s.age,
      ovr: s.ovr,
      salary: core.has(i) ? mlbSalaryFor(s.ovr) : MLB_DEPTH_SALARY,
      years: s.age <= 25 ? 4 : s.age <= 30 ? 3 : 2,
      out: 0,
      pot: s.age <= 24 ? Math.min(99, s.ovr + 3 + Math.floor(rng() * 6)) : s.ovr,
      ...(s.partial ? { partial: true } : {}),
    }));
    teams[abbr] = { abbr, players, wins: 0, losses: 0, picks: [1, 2], depth: MLB_DEPTH };
  }
  const league: MlbLeague = {
    season: 2026,
    cap: MLB_TAX_BASE,
    teams,
    /* Round 211: dealt against the names already on the rosters. */
    freeAgents: initialFaPool(rng, leagueNames({ teams, freeAgents: [] })),
    round: 1,
    champions: [],
  };
  league.schedule = mlbBookSeason(league, rng);
  return league;
}

/** Round 851: every club plays MLB_ROUNDS x MLB_GAMES_PER_ROUND games, half at home. */
export function mlbBookSeason(league: MlbLeague, rng: () => number): FoSchedule {
  return buildFoSchedule(Object.keys(league.teams), MLB_ROUNDS, MLB_GAMES_PER_ROUND, rng);
}

/* Round 211: widened from 10x10 to 28x28. A hundred possible people is
   not enough to deal a fourteen man free agent pool out of: the same man
   turned up twice in about a third of new leagues. Every pairing below is
   enumerated against the real-name wall by simInventedNames on each suite
   run, so nothing goes in here without that harness agreeing. */
const FA_FIRST = [
  'Luis', 'Marcus', 'Tanner', 'Yohan', 'Brooks', 'Dai', 'Ramon', 'Cole', 'Ezra', 'Trey',
  'Emilio', 'Wyatt', 'Hideki', 'Rafa', 'Deacon', 'Brandt', 'Nico', 'Sol', 'Bennett', 'Kip',
  'Ronan', 'Tavi', 'Marek', 'Osvaldo', 'Junior', 'Case', 'Wilmer', 'Tomas',
];
const FA_LAST = [
  'Villar', 'Hollis', 'Okada', 'Reyes', 'Calloway', 'Barrero', 'Whitfield', 'Nakamura', 'Prieto', 'Sandoval',
  'Escalante', 'Bingham', 'Ferraro', 'Achterberg', 'Delgadillo', 'Kestrel', 'Mabry', 'Novotny', 'Quintero', 'Rademacher',
  'Sturdivant', 'Tillery', 'Urrutia', 'Vandegrift', 'Wexler', 'Yamashiro', 'Zaragoza', 'Ballinger',
];
/**
 * Round 211: a name nobody in this league already has when a book is
 * passed. Optional so harnesses and any caller wanting a plausible string
 * still work; every caller inside the engine passes one.
 */
export function mlbGenName(rng: () => number, taken?: Set<string>): string {
  if (taken) return uniqueName(rng, FA_FIRST, FA_LAST, taken);
  return `${FA_FIRST[Math.floor(rng() * FA_FIRST.length)]} ${FA_LAST[Math.floor(rng() * FA_LAST.length)]}`;
}

function initialFaPool(rng: () => number, taken: Set<string>): MlbGmPlayer[] {
  const out: MlbGmPlayer[] = [];
  const POS = ['SP', 'RP', 'C', '1B', 'SS', 'OF', 'OF', '3B', 'SP', 'DH'];
  for (let i = 0; i < 10; i++) {
    const ovr = 72 + Math.floor(rng() * 10);
    out.push({
      id: fid(), name: mlbGenName(rng, taken), pos: POS[i % POS.length],
      age: 27 + Math.floor(rng() * 7), ovr, salary: mlbSalaryFor(ovr),
      years: 1 + Math.floor(rng() * 2), out: 0, pot: ovr,
    });
  }
  return out;
}

/** Payroll against the tax line, plus this season's dead money (Round 631). */
export function mlbCapUsed(t: MlbGmTeam): number {
  return payrollWithDeadCap(t.players, t);
}
export function mlbCapRoom(t: MlbGmTeam, cap: number): number {
  return Math.round((cap - mlbCapUsed(t)) * 10) / 10;
}

export const MLB_STRENGTH_SLOTS = { bats: 8, rot: 3, pen: 2 } as const;
export const MLB_REPLACEMENT_RATING = 62;

export function mlbIsInTripleA(p: Pick<MlbGmPlayer, 'farmAssignment' | 'draftedBy'>, team: string | undefined): boolean {
  const assignment = p.farmAssignment;
  return !!team && p.draftedBy?.team === team
    && assignment?.round === 1 && Number.isInteger(assignment.season) && !assignment.recalled;
}

export function mlbActivePlayers<T extends Pick<MlbGmPlayer, 'pos' | 'farmAssignment' | 'draftedBy'>>(team: { abbr?: string; players: T[] }): T[] {
  return team.players.filter(p => !mlbIsInTripleA(p, team.abbr));
}

function mlbStartingBatters<T extends { pos: string; ovr: number }>(available: T[]): T[] {
  return available.filter(p => !isPitcher(p)).sort((a, b) => b.ovr - a.ovr).slice(0, MLB_STRENGTH_SLOTS.bats);
}

/** Round 829: the men the strength reads, best healthy first: 8 bats, 3
    starters, 2 relievers. Lifted out of mlbStrength unchanged so the roster
    screen and the opening payroll read the same men the sim does. A bench
    man counts only when he is better than a starter or a starter is hurt. */
export function mlbStrengthUnits<T extends Pick<MlbGmPlayer, 'pos' | 'ovr' | 'out' | 'farmAssignment' | 'draftedBy'>>(t: { abbr?: string; players: T[] }, rotationSize: number = MLB_STRENGTH_SLOTS.rot): { bats: T[]; rot: T[]; pen: T[] } {
  const healthy = mlbActivePlayers(t).filter(p => p.out === 0);
  const bats = mlbStartingBatters(healthy);
  const rot = healthy.filter(p => p.pos === 'SP').sort((a, b) => b.ovr - a.ovr).slice(0, rotationSize);
  const pen = healthy.filter(p => p.pos === 'RP' || p.pos === 'CL').sort((a, b) => b.ovr - a.ovr).slice(0, MLB_STRENGTH_SLOTS.pen);
  return { bats, rot, pen };
}

/** Round 829: the ids of the men the sim plays right now. */
export function mlbSimReads(t: { abbr?: string; players: MlbGmPlayer[] }): string[] {
  const u = mlbStrengthUnits(t);
  return [...u.bats, ...u.rot, ...u.pen].map(p => p.id);
}

/** Strength: lineup 55%, rotation 33%, bullpen 12%. An empty slot uses the replacement rating. */
export function mlbStrength(t: MlbGmTeam, rotationSize: number = MLB_STRENGTH_SLOTS.rot, starter?: MlbGmPlayer, battingOverride?: MlbGmPlayer[], reliever?: MlbGmPlayer): number {
  const { bats, rot, pen } = mlbStrengthUnits(t, rotationSize);
  const average = (players: MlbGmPlayer[], counted: number) => {
    const slots = Math.max(counted, players.length, 1);
    const filled = players.reduce((total, player) => total + player.ovr, 0);
    return (filled + (slots - players.length) * MLB_REPLACEMENT_RATING) / slots;
  };
  return average(battingOverride ?? bats, MLB_STRENGTH_SLOTS.bats) * 0.55
    + (starter?.ovr ?? average(rot, rotationSize)) * 0.33
    + (reliever?.ovr ?? average(pen, MLB_STRENGTH_SLOTS.pen)) * 0.12;
}

export type MlbBullpenCall = 'auto' | 'first' | 'second';

export function mlbBullpenPreview(league: MlbLeague, team: string) {
  const club = league.teams[team];
  const fixtures = league.schedule?.[league.round - 1];
  if (!club || !Array.isArray(fixtures) || league.champions.some(row => row.season === league.season)) return null;
  const division = MLB_DIVISIONS.find(group => group.teams.includes(team));
  const games = [];
  for (const fixture of fixtures) {
    if (typeof fixture !== 'string') return null;
    const [home, away] = fixture.split('-');
    if (home !== team && away !== team) continue;
    const opponent = league.teams[home === team ? away : home];
    if (!opponent || home === away) return null;
    games.push({
      label: (home === team ? 'vs ' : 'at ') + opponent.abbr,
      record: opponent.wins + '-' + opponent.losses,
      divisionRival: division?.teams.includes(opponent.abbr) ?? false,
    });
  }
  if (games.length !== MLB_GAMES_PER_ROUND) return null;
  const [lead, partner] = mlbStrengthUnits(club).pen;
  if (!lead || !partner) return null;
  const card = league.bullpenCard;
  const booked = card?.team === team && card.season === league.season && card.round === league.round
    && card.lead === lead.id && card.partner === partner.id && Array.isArray(card.calls) && card.calls.length === games.length / 2
    && card.calls.every(call => call === 'auto' || call === 'first' || call === 'second');
  return { games, lead, partner, calls: booked ? [...card.calls] : Array<MlbBullpenCall>(MLB_GAMES_PER_ROUND / 2).fill('auto') };
}

export function setMlbBullpenCall(league: MlbLeague, team: string, pair: number, call: MlbBullpenCall): MlbLeague {
  const preview = mlbBullpenPreview(league, team);
  if (!preview || !Number.isInteger(pair) || pair < 0 || pair >= preview.calls.length || preview.calls[pair] === call) return league;
  const calls = preview.calls;
  calls[pair] = call;
  const next = { ...league };
  if (calls.every(value => value === 'auto')) delete next.bullpenCard;
  else next.bullpenCard = { team, season: league.season, round: league.round, lead: preview.lead.id, partner: preview.partner.id, calls };
  return next;
}

export function mlbDevelopmentUsed(league: MlbLeague, team: string): boolean {
  return league.developmentStartUsed?.team === team && league.developmentStartUsed.season === league.season;
}

export function mlbDevelopmentPlan(league: MlbLeague, team: string) {
  const plan = league.developmentStart;
  return plan?.team === team && plan.season === league.season && plan.round === league.round
    && !mlbDevelopmentUsed(league, team)
    && typeof plan.playerId === 'string' && plan.playerId.length > 0 && plan.playerId.length <= 128
    && typeof plan.replacedId === 'string' && plan.replacedId.length > 0 && plan.replacedId.length <= 128
    && plan.playerId !== plan.replacedId ? plan : null;
}

const ilRoundsAfterCountdown = (out: number) => out > 0 ? out - 1 : out;

export function mlbDevelopmentChoices(league: MlbLeague, team: string, afterInjuryPass = false) {
  const club = league.teams[team];
  if (!club || !league.inSeasonRatings || mlbDevelopmentUsed(league, team)
    || league.round < 1 || league.round > MLB_ROUNDS || league.champions.some(row => row.season === league.season)) return null;
  const available = mlbActivePlayers(club).filter(player => (afterInjuryPass ? player.out : ilRoundsAfterCountdown(player.out)) === 0);
  const bats = mlbStartingBatters(available);
  if (bats.length < 8) return null;
  const eligible = available.filter(player => player.age <= 24 && player.ovr < player.pot && !isPitcher(player) && !bats.includes(player));
  return { bats, replaced: bats[bats.length - 1], eligible };
}

export function setMlbDevelopmentStart(league: MlbLeague, team: string, playerId: string): MlbLeague {
  const booked = mlbDevelopmentPlan(league, team);
  if (!playerId) {
    if (!booked) return league;
    const next = { ...league };
    delete next.developmentStart;
    return next;
  }
  const choices = mlbDevelopmentChoices(league, team);
  if (!choices?.eligible.some(player => player.id === playerId)
    || (booked?.playerId === playerId && booked.replacedId === choices.replaced.id)) return league;
  return { ...league, developmentStart: { team, season: league.season, round: league.round, playerId, replacedId: choices.replaced.id } };
}

export function mlbDevelopmentPreview(league: MlbLeague, team: string, afterInjuryPass = false) {
  const plan = mlbDevelopmentPlan(league, team);
  if (!plan) return null;
  const choices = mlbDevelopmentChoices(league, team, afterInjuryPass);
  if (!choices || choices.replaced.id !== plan.replacedId) return null;
  const player = choices.eligible.find(row => row.id === plan.playerId);
  return player ? { player, replaced: choices.replaced, usualBats: choices.bats, bats: [...choices.bats.slice(0, -1), player] } : null;
}

export const MLB_PROTECTED_STARTERS = 5;
const DEFAULT_INJURY_RISK = 0.025;
export const MLB_ROTATION_RISK_REDUCTION = 40;
const PROTECTED_INJURY_RISK = DEFAULT_INJURY_RISK * (1 - MLB_ROTATION_RISK_REDUCTION / 100);

export function mlbRotationChoices(league: MlbLeague, team: string) {
  const club = league.teams[team];
  if (!club?.depth || league.champions.some(row => row.season === league.season)
    || mlbStrengthUnits(club, MLB_PROTECTED_STARTERS).rot.length < MLB_PROTECTED_STARTERS) return null;
  return { usual: mlbStrength(club), protected: mlbStrength(club, MLB_PROTECTED_STARTERS) };
}

export function mlbRotationPlanned(league: MlbLeague, team: string): boolean {
  const plan = league.rotationPlan;
  return plan?.team === team && plan.season === league.season && plan.round === league.round;
}

export function setMlbRotationPlan(league: MlbLeague, team: string, protect: boolean): MlbLeague {
  if (protect === mlbRotationPlanned(league, team) || (protect && !mlbRotationChoices(league, team))) return league;
  const next = { ...league };
  if (protect) next.rotationPlan = { team, season: league.season, round: league.round };
  else delete next.rotationPlan;
  return next;
}

function mlbWinProbFromStrength(a: number, b: number): number {
  return 1 / (1 + Math.pow(10, -(a - b) / 25));
}

/** Baseball is the high-variance sport: even great teams sit near .600.
    Round 1020: the two edges are strength points a GM desk adds (a staff's
    bounded edge, src/lib/mlbGmDesk.ts). Both default to nothing, so every
    caller that passes none plays exactly as before. */
export function mlbWinProb(a: MlbGmTeam, b: MlbGmTeam, edgeA = 0, edgeB = 0): number {
  return mlbWinProbFromStrength(mlbStrength(a) + edgeA, mlbStrength(b) + edgeB);
}

export type MlbRotationReceipt = { available: number } | { unavailable: true };
export type MlbDevelopmentReceipt = { player: string; replaced: string; before: number; after: number } | { unavailable: true };

export function readMlbDevelopmentReceipt(value: unknown): MlbDevelopmentReceipt | undefined {
  if (!value || typeof value !== 'object') return;
  if ('unavailable' in value && value.unavailable === true) return { unavailable: true };
  const result = value as Partial<Extract<MlbDevelopmentReceipt, { player: string }>>;
  const { player, replaced, before, after } = result;
  if (typeof player === 'string' && player.length > 0 && player.length <= 160
    && typeof replaced === 'string' && replaced.length > 0 && replaced.length <= 160 && replaced !== player
    && Number.isInteger(before) && Number.isInteger(after) && before >= 1 && after <= 99 && after === before + 1) {
    return { player, replaced, before, after };
  }
}

export interface MlbRoundReport {
  myWins: number;
  myLosses: number;
  notes: string[];
  rotation?: MlbRotationReceipt;
  development?: MlbDevelopmentReceipt;
  bullpen?: string;
  gameOutcomes?: FoRoundGameOutcome[];
  injuryReport?: FoRoundInjuryReceipt;
}

/** Round 1020: what a GM desk may hand a round. Absent, the round plays exactly as it always has. */
export interface MlbRoundOptions {
  growth?: FoGrowth<MlbGmPlayer>;
  recordGameOutcomes?: true;
  recordInjuries?: true;
  /** Strength points added to a club, by abbreviation. */
  edges?: Record<string, number>;
  /** The rounds a man is really out, given the rounds the engine drew. Draws nothing from rng. */
  injuryRounds?: (abbr: string, p: MlbGmPlayer, rounds: number) => number;
}

/** Round 1020: what a GM desk may hand the offseason. Absent, it runs exactly as it always has. */
export interface MlbOffseasonOptions {
  /** The rating points a young man really gains, given the points the engine drew. Draws nothing from rng. */
  growth?: (abbr: string, p: MlbGmPlayer, gain: number) => number;
  mintReserveId?: () => string;
}

/* Round 829: a number in [0, 1) from a round's draw, a man's name and a salt,
   so his injury roll is his own. murmur3's finaliser on an FNV style mix.
   The name and not the id: an id carries a random per page load stamp
   (entityIds.ts), so the same seed would roll different injuries on every
   load, and a name is already one to a man in a league (Round 211). */
function unitHash(seed: number, key: string, salt: number): number {
  let h = (seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < key.length; i += 1) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* Round 829: the injury pass for a league dealt full rosters. The old pass
   drew from the shared stream once per man, so thirteen extra bench men
   shifted every roll after them and every game after that: adding a man
   who never plays changed results. Here the round takes one draw, and each
   man's roll comes from that draw and his own name. Same odds as before
   (2.5 percent a round, out 1 to 4 rounds). Saves from before this round
   keep the old pass, so they play exactly as they did. */
function rollDepthInjuries(league: MlbLeague, myTeam: string, rng: () => number, reportInjury: (player: MlbGmPlayer) => void,
  opts?: MlbRoundOptions, protectedIds?: Set<string>): void {
  const roundSeed = Math.floor(rng() * 4294967296);
  for (const t of Object.values(league.teams)) {
    for (const p of mlbActivePlayers(t)) {
      if (p.out > 0) { p.out = ilRoundsAfterCountdown(p.out); continue; }
      const risk = t.abbr === myTeam && protectedIds?.has(p.id) ? PROTECTED_INJURY_RISK : DEFAULT_INJURY_RISK;
      if (unitHash(roundSeed, p.name, 1) < risk) {
        p.out = 1 + Math.floor(unitHash(roundSeed, p.name, 2) * FO_MAX_INJURY_ROUNDS.mlb);
        if (opts?.injuryRounds) p.out = opts.injuryRounds(t.abbr, p, p.out);
        if (t.abbr === myTeam) reportInjury(p);
      }
    }
  }
}

export function simMlbRound(league: MlbLeague, myTeam: string, rng: () => number, opts?: MlbRoundOptions): MlbRoundReport {
  const abbrs = Object.keys(league.teams);
  const notes: string[] = [];
  const injuries: FoRoundInjury[] = [];
  const reportInjury = (player: MlbGmPlayer) => {
    notes.push(`🚑 ${player.name} hits the IL for ${player.out} round${player.out === 1 ? '' : 's'}.`);
    if (opts?.recordInjuries) injuries.push([player.id, player.name, player.out]);
  };
  let myW = 0, myL = 0;
  const deep = Object.values(league.teams).some(t => !!t.depth);
  const planned = mlbRotationPlanned(league, myTeam);
  const developmentPlan = mlbDevelopmentPlan(league, myTeam);
  const protect = planned && mlbRotationChoices(league, myTeam);
  const protectedIds = protect ? new Set(mlbStrengthUnits(league.teams[myTeam], MLB_PROTECTED_STARTERS).rot.map(p => p.id)) : undefined;
  if (league.rotationPlan) delete league.rotationPlan;
  if (deep) rollDepthInjuries(league, myTeam, rng, reportInjury, opts, protectedIds);
  else {
    for (const t of Object.values(league.teams)) {
      for (const p of mlbActivePlayers(t)) {
        if (p.out > 0) p.out = ilRoundsAfterCountdown(p.out);
        else if (rng() < DEFAULT_INJURY_RISK) {
          p.out = 1 + Math.floor(rng() * FO_MAX_INJURY_ROUNDS.mlb);
          if (opts?.injuryRounds) p.out = opts.injuryRounds(t.abbr, p, p.out);
          if (t.abbr === myTeam) reportInjury(p);
        }
      }
    }
  }
  // Known returns were included when booking. A new injury can still change the pair.
  const batting = developmentPlan ? mlbDevelopmentPreview(league, myTeam, true) : null;
  if (league.developmentStart) delete league.developmentStart;
  const openingRating = batting?.player.ovr;
  const bookedPen = league.bullpenCard;
  const pen = bookedPen ? mlbBullpenPreview(league, myTeam) : null;
  delete league.bullpenCard;
  const assigned = pen?.calls.some(call => call !== 'auto') ? pen : null;
  const reliefLog: string[][] = [[], []];
  const gameOutcomes: FoRoundGameOutcome[] = [];
  const scores = mlbSeasonRuns(league.roundRuns, league.season, myTeam);
  const ownRuns: MlbSeasonRuns['rounds'][number]['games'] = [];
  const plannedStrength = protectedIds || batting
    ? mlbStrength(league.teams[myTeam], protectedIds ? MLB_PROTECTED_STARTERS : 3, undefined, batting?.bats)
    : undefined;
  const roundStrength = (team: MlbGmTeam, reliever: MlbGmPlayer | null) => {
    if (team.abbr !== myTeam) return mlbStrength(team);
    if (reliever) return mlbStrength(team, protectedIds ? MLB_PROTECTED_STARTERS : 3, undefined, batting?.bats, reliever);
    return plannedStrength ?? mlbStrength(team);
  };
  /* Round 851: the round's booked games (foSchedule.ts); a league saved mid
     season before the round finishes that season the old way. */
  foPlayRound(league, abbrs, MLB_GAMES_PER_ROUND, rng, (abbr, opp, fixtureIndex) => {
    const me = league.teams[abbr];
    const them = league.teams[opp];
    const involved = abbr === myTeam || opp === myTeam;
    const game = myW + myL;
    const call = involved ? assigned?.calls[Math.floor(game / 2)] : undefined;
    const arm = assigned && call && call !== 'auto'
      ? ((game % 2 === 0) === (call === 'first') ? assigned.lead : assigned.partner) : null;
    const p = mlbWinProbFromStrength(
      roundStrength(me, arm) + (opts?.edges?.[abbr] ?? 0),
      roundStrength(them, arm) + (opts?.edges?.[opp] ?? 0),
    );
    const draw = rng();
    const homeWon = draw < p;
    if (involved && league.schedule?.[league.round - 1] && (opts?.recordGameOutcomes || scores)) {
      const fixture = { fixtureIndex, home: abbr, away: opp, winner: homeWon ? abbr : opp };
      if (opts?.recordGameOutcomes) gameOutcomes.push(fixture);
      if (scores) ownRuns.push(settleMlbFixtureRuns(league.season, league.round, fixture, draw));
    }
    if (arm && assigned) {
      const won = homeWon === (abbr === myTeam);
      reliefLog[arm === assigned.lead ? 0 : 1].push(`G${game + 1} ${assigned.games[game].label} ${won ? 'W' : 'L'}`);
    }
    if (homeWon) { me.wins += 1; them.losses += 1; if (abbr === myTeam) myW += 1; if (opp === myTeam) myL += 1; }
    else { me.losses += 1; them.wins += 1; if (abbr === myTeam) myL += 1; if (opp === myTeam) myW += 1; }
  }, () => mlbBookSeason(league, rng));
  if (scores && scores.rounds.length < MLB_ROUNDS && ownRuns.length === MLB_GAMES_PER_ROUND
    && !scores.rounds.some(row => row?.round === league.round)) {
    scores.rounds.push({ round: league.round, games: ownRuns });
  }
  if (league.inSeasonRatings) reviewFoRoundRatings(league, {
    sport: 'mlb', rounds: MLB_ROUNDS, youngThrough: 25, declineFrom: 33,
    acceleratedFrom: 37, marketDeclineFrom: 33, floor: 63,
  }, myTeam, notes, opts?.growth);
  let development: MlbDevelopmentReceipt | undefined;
  if (batting && openingRating !== undefined && myW + myL > 0) {
    const { player, replaced } = batting;
    if (player.ovr === openingRating) player.ovr = Math.min(player.pot, openingRating + 1);
    league.developmentStartUsed = { team: myTeam, season: league.season };
    development = { player: player.name, replaced: replaced.name, before: openingRating, after: player.ovr };
  } else if (developmentPlan) development = { unavailable: true };
  const rotation: MlbRotationReceipt | undefined = protectedIds ? {
    available: league.teams[myTeam].players.filter(p => protectedIds.has(p.id) && p.out === 0).length,
  } : planned ? { unavailable: true } : undefined;
  const bullpen = assigned ? `Bullpen card. ${assigned.lead.name}: ${reliefLog[0].join(', ')}. ${assigned.partner.name}: ${reliefLog[1].join(', ')}.`
    : bookedPen?.season === league.season && bookedPen.round === league.round && bookedPen.team === myTeam
      ? 'Bullpen card unavailable. The usual relief unit covered this round.' : undefined;
  return { myWins: myW, myLosses: myL, notes, ...(rotation ? { rotation } : {}), ...(development ? { development } : {}),
    ...(bullpen ? { bullpen } : {}), ...(gameOutcomes.length ? { gameOutcomes } : {}),
    ...(injuries.length ? { injuryReport: { v: 1, entries: injuries } } : {}) };
}

export function mlbStandings(league: MlbLeague, group?: string[]): MlbGmTeam[] {
  const pool = Object.values(league.teams).filter(t => !group || group.includes(t.abbr));
  return pool.sort((a, b) => b.wins - a.wins || a.losses - b.losses || mlbStrength(b) - mlbStrength(a));
}

/** Real MLB seeding per league: division winners 1-3, wild cards 4-6. */
export function mlbLeagueSeeds(league: MlbLeague, al: boolean): string[] {
  const divs = al ? [AL_EAST, AL_CENTRAL, AL_WEST] : [NL_EAST, NL_CENTRAL, NL_WEST];
  const winners = divs
    .map(d => mlbStandings(league, d)[0])
    .sort((a, b) => b.wins - a.wins || a.losses - b.losses);
  const winnerIds = new Set(winners.map(t => t.abbr));
  const wildcards = mlbStandings(league, al ? AL : NL)
    .filter(t => !winnerIds.has(t.abbr))
    .slice(0, 3);
  return [...winners, ...wildcards].map(t => t.abbr);
}

export function mlbOctoberPlanMode(league: MlbLeague, team: string): 'ace' | 'elimination' | null {
  const plan = league.octoberRotation;
  if (!plan || plan.team !== team || plan.season !== league.season || league.round !== MLB_ROUNDS
    || !league.teams[team]?.depth || league.champions.some(row => row.season === league.season)) return null;
  return plan.mode === undefined ? 'ace' : plan.mode === 'elimination' ? 'elimination' : null;
}

export function mlbOctoberRotationPlanned(league: MlbLeague, team: string): boolean {
  return mlbOctoberPlanMode(league, team) !== null;
}

export function setMlbOctoberRotation(league: MlbLeague, team: string, choice: boolean | 'elimination'): MlbLeague {
  const mode = choice === true ? 'ace' : choice === 'elimination' ? choice : null;
  if (mode === mlbOctoberPlanMode(league, team)) return league;
  const next = { ...league };
  if (mode) {
    const club = league.teams[team];
    if (!club?.depth || league.round !== MLB_ROUNDS || league.champions.some(row => row.season === league.season)
      || mlbStrengthUnits(club).rot.length !== 3) return league;
    next.octoberRotation = { team, season: league.season, ...(mode === 'elimination' ? { mode } : {}) };
  } else delete next.octoberRotation;
  return next;
}

export const MLB_OCTOBER_REST_GAMES = 2;
const MLB_OCTOBER_SHORT_REST_PENALTY = 6;
export const mlbOctoberShortRestRating = (rating: number): number => Math.max(1, rating - MLB_OCTOBER_SHORT_REST_PENALTY);

type OctoberGame = { pitcher: string; rating: number; won: boolean; shortRest?: true; aceOverride?: true };
export type MlbOctoberReceipt = { team: string; games: OctoberGame[]; mode?: 'elimination' };

export interface MlbSeriesResult {
  name: string;
  home: string;
  away: string;
  homeWins: number;
  awayWins: number;
  winner: string;
  october?: MlbOctoberReceipt;
  runScores?: MlbOctoberScorebook;
}

export function readMlbOctoberReceipt(series: MlbSeriesResult, team: string): MlbOctoberReceipt | null {
  const receipt = series.october;
  if (!receipt || receipt.team !== team || (series.home !== team && series.away !== team)
    || (receipt.mode !== undefined && receipt.mode !== 'elimination')
    || !Array.isArray(receipt.games) || receipt.games.length < 2 || receipt.games.length > 7
    || receipt.games.length !== series.homeWins + series.awayWins) return null;
  if (!receipt.games.every(row => row && typeof row.pitcher === 'string' && row.pitcher.trim().length > 0
    && row.pitcher.length <= 120 && Number.isInteger(row.rating) && row.rating >= 1 && row.rating <= 99
    && (row.shortRest === undefined || (receipt.mode === 'elimination' && row.shortRest === true))
    && (row.aceOverride === undefined || (receipt.mode === 'elimination' && row.aceOverride === true))
    && typeof row.won === 'boolean')) return null;
  const wins = receipt.games.filter(row => row.won).length;
  return wins === (series.home === team ? series.homeWins : series.awayWins)
    && receipt.games.at(-1)?.won === (series.winner === team) ? receipt : null;
}

type OctoberRotation = {
  team: string;
  starters: MlbGmPlayer[];
  strengths: number[];
  shortRest?: { gamesSinceAce: number; rating: number; strength: number };
};

function playMlbSeries(
  name: string, home: MlbGmTeam, away: MlbGmTeam, rng: () => number, toWins: number,
  edges?: Record<string, number>, rotation?: OctoberRotation, scoreScope?: { season: number; round: number },
): MlbSeriesResult {
  const homeEdge = edges?.[home.abbr] ?? 0, awayEdge = edges?.[away.abbr] ?? 0;
  const myHome = rotation?.team === home.abbr;
  const active = rotation && (myHome || rotation.team === away.abbr) ? rotation : undefined;
  const other = active ? mlbStrength(myHome ? away : home) : 0;
  const odds = (strength: number) => myHome
    ? mlbWinProbFromStrength(strength + homeEdge, other + awayEdge)
    : mlbWinProbFromStrength(other + homeEdge, strength + awayEdge);
  const chances = active ? active.strengths.map(odds) : [mlbWinProb(home, away, homeEdge, awayEdge)];
  const rest = active?.shortRest;
  const shortRestChance = rest ? odds(rest.strength) : 0;
  const games: OctoberGame[] = [];
  const runScores: MlbFixtureRuns[] = [];
  let hw = 0, aw = 0;
  while (hw < toWins && aw < toWins) {
    const scheduled = (hw + aw) % chances.length;
    let index = scheduled;
    let shortRest = false;
    if (rest && active) {
      const aceTired = rest.gamesSinceAce < MLB_OCTOBER_REST_GAMES;
      const aceRating = aceTired ? rest.rating : active.starters[0].ovr;
      const mustWin = (myHome ? aw : hw) === toWins - 1;
      if (mustWin && aceRating > active.starters[scheduled].ovr) index = 0;
      shortRest = index === 0 && aceTired;
    }
    const draw = rng();
    const homeWon = draw < (shortRest ? shortRestChance : chances[index]);
    if (scoreScope) runScores.push(settleMlbFixtureRuns(scoreScope.season, scoreScope.round, {
      fixtureIndex: hw + aw, home: home.abbr, away: away.abbr, winner: homeWon ? home.abbr : away.abbr,
    }, draw, null));
    if (homeWon) hw += 1; else aw += 1;
    if (active) {
      const pitcher = active.starters[index];
      games.push({ pitcher: pitcher.name, rating: shortRest && rest ? rest.rating : pitcher.ovr, won: myHome ? homeWon : !homeWon,
        ...(shortRest ? { shortRest: true } : {}), ...(index !== scheduled ? { aceOverride: true } : {}) });
      if (rest) rest.gamesSinceAce = index === 0 ? 0 : rest.gamesSinceAce + 1;
    }
  }
  return {
    name, home: home.abbr, away: away.abbr, homeWins: hw, awayWins: aw, winner: hw === toWins ? home.abbr : away.abbr,
    ...(active ? { october: { team: active.team, games, ...(rest ? { mode: 'elimination' } : {}) } } : {}),
    ...(scoreScope ? { runScores: { v: 1, season: scoreScope.season, round: scoreScope.round, games: runScores } } : {}),
  };
}

/** Wild Card (Bo3) with byes for 1-2, LDS (Bo5), LCS (Bo7), World Series (Bo7).
    Round 1020: `edges` as simMlbRound's; absent, every series plays as before. */
export function runMlbPlayoffs(league: MlbLeague, rng: () => number, edges?: Record<string, number>, myTeam?: string): { series: MlbSeriesResult[]; champion: string } {
  const series: MlbSeriesResult[] = [];
  const pennants: string[] = [];
  const mode = myTeam ? mlbOctoberPlanMode(league, myTeam) : null;
  const club = mode && myTeam ? league.teams[myTeam] : null;
  const starters = club ? mlbStrengthUnits(club).rot : [];
  const rotation: OctoberRotation | undefined = club && starters.length === 3
    ? { team: club.abbr, starters, strengths: starters.map(p => mlbStrength(club, 3, p)) } : undefined;
  if (rotation && club && mode === 'elimination') {
    const rating = mlbOctoberShortRestRating(starters[0].ovr);
    rotation.shortRest = { gamesSinceAce: MLB_OCTOBER_REST_GAMES, rating, strength: mlbStrength(club, 3, { ...starters[0], ovr: rating }) };
  }
  if (league.octoberRotation) delete league.octoberRotation;
  const play = (name: string, home: MlbGmTeam, away: MlbGmTeam, toWins: number) => {
    const scoreScope = league.octoberScoring === 1 ? { season: league.season, round: MLB_ROUNDS + series.length + 1 } : undefined;
    const result = playMlbSeries(name, home, away, rng, toWins, edges, rotation, scoreScope);
    series.push(result);
    return result;
  };
  for (const al of [true, false]) {
    const tag = al ? 'AL' : 'NL';
    const s = mlbLeagueSeeds(league, al);
    const T = (i: number) => league.teams[s[i]];
    const wc1 = play(`${tag} Wild Card 3v6`, T(2), T(5), 2);
    const wc2 = play(`${tag} Wild Card 4v5`, T(3), T(4), 2);
    const lds1 = play(`${tag}DS`, T(0), league.teams[wc2.winner], 3);
    const lds2 = play(`${tag}DS`, T(1), league.teams[wc1.winner], 3);
    const lcs = play(`${tag}CS`, league.teams[lds1.winner], league.teams[lds2.winner], 4);
    pennants.push(lcs.winner);
  }
  const ws = play('World Series', league.teams[pennants[0]], league.teams[pennants[1]], 4);
  return { series, champion: ws.winner };
}

// ---- GM moves ----
/* Round 631: a DFA is not free. Half his salary stays on this season's
   payroll as dead money, a quarter on next season's if he had years left, and
   this club cannot sign him back until the offseason. The rule lives in
   src/lib/frontOfficeCuts.ts, once, for all four GM sims; measured before it,
   Corbin Carroll at 21.8M with four years left took the room from 75.3 to
   97.1 and straight back to 75.3 on a one year deal. */
/** Round 631: the roster floor and ceiling. The board greys DFA and Sign at them.
    Round 829: these are a full roster club's; a club from an older save keeps
    MLB_LEGACY_ROSTER_MIN and MLB_LEGACY_ROSTER_MAX. Read them through
    mlbRosterMin and mlbRosterMax, which know which club is which. */
export const MLB_ROSTER_MIN = 22;
export const MLB_ROSTER_MAX = 28;
export const mlbRosterMin = (t: { depth?: number }): number => (t.depth ? MLB_ROSTER_MIN : MLB_LEGACY_ROSTER_MIN);
export const mlbRosterMax = (t: { depth?: number }): number => (t.depth ? MLB_ROSTER_MAX : MLB_LEGACY_ROSTER_MAX);

const mlbRosterRole = (player: MlbGmPlayer) => player.pos === 'SP' ? 'starter' : isPitcher(player) ? 'bullpen' : 'position';

export function mlbFarmChoice(league: MlbLeague, team: string, player: MlbGmPlayer) {
  const club = league.teams[team];
  const drafted = player.draftedBy;
  if (!club?.depth || drafted?.team !== team || !Number.isInteger(drafted.season)) return null;
  const active = mlbActivePlayers(club);
  const closed = league.champions.some(row => row.season === league.season);
  const assignment = player.farmAssignment;
  if (assignment && mlbIsInTripleA(player, team)) {
    const readyRound = assignment.round + (isPitcher(player) ? 3 : 2);
    const waiting = assignment.season === league.season && league.round < readyRound;
    // One early recall covers one injury until the player is due back.
    const injured = waiting ? active.find(p => p.out > 1 && mlbRosterRole(p) === mlbRosterRole(player)
      && !club.players.some(man => {
        const recall = man.farmAssignment?.recalled;
        return recall?.season === league.season && recall.coverage?.id === p.id
          && recall.coverage.returnRound === league.round + p.out;
      })) : undefined;
    const reason = closed ? 'Recalls reopen before Round 1 next season.'
      : active.length >= mlbRosterMax(club) ? 'Open an active roster spot before recalling him.'
      : waiting && !injured ? `Recall from Round ${readyRound}, or sooner for an injured player in his role.` : null;
    return { move: 'recall' as const, reason, injured };
  }

  if (league.season <= drafted.season || league.season > drafted.season + 3) return null;
  const reason = closed || league.round !== 1 ? 'Triple-A options are available before Round 1.'
    : assignment?.season === league.season ? 'He has already used his Triple-A assignment this season.'
    : player.out > 0 ? 'Wait until he is healthy to option him.'
    : active.length <= mlbRosterMin(club) ? `Keep at least ${mlbRosterMin(club)} active players.` : null;
  return { move: 'option' as const, reason };
}

export function mlbMoveFarmPlayer(league: MlbLeague, team: string, playerId: string, move: 'option' | 'recall'): boolean {
  const player = league.teams[team]?.players.find(p => p.id === playerId);
  if (!player) return false;
  const choice = mlbFarmChoice(league, team, player);
  if (!choice || choice.move !== move || choice.reason) return false;
  if (choice.move === 'option') {
    player.farmAssignment = { season: league.season, round: league.round };
  } else if (player.farmAssignment) {
    const injured = choice.injured;
    player.farmAssignment.recalled = {
      season: league.season,
      round: league.round,
      ...(injured ? { coverage: { id: injured.id, name: injured.name, returnRound: league.round + injured.out } } : {}),
    };
  }
  return true;
}

export function mlbRelease(t: MlbGmTeam, fas: MlbGmPlayer[], id: string): boolean {
  const active = mlbActivePlayers(t);
  if (active.length <= mlbRosterMin(t) || !active.some(p => p.id === id)) return false;
  return cutPlayer(t, fas, id, mlbRosterMin(t));
}

export function mlbSign(t: MlbGmTeam, fas: MlbGmPlayer[], id: string, cap: number): boolean {
  const i = fas.findIndex(p => p.id === id);
  if (i < 0 || rosterFullRefusal({ players: mlbActivePlayers(t) }, mlbRosterMax(t))) return false;
  /* Round 631: the same refusal the board shows beside the greyed button. */
  if (signRefusal(t, id)) return false;
  const p = fas[i];
  if (mlbCapRoom(t, cap) < p.salary) return false;
  fas.splice(i, 1);
  delete p.draftedBy;
  delete p.farmAssignment;
  t.players.push(p);
  return true;
}

export function mlbTradeValue(p: MlbGmPlayer): number {
  const posW = p.pos === 'SP' ? 1.25 : p.pos === 'CL' ? 1.05 : p.pos === 'C' || p.pos === 'SS' ? 1.1 : 1;
  const ageW = Math.max(0.5, 1.3 - Math.max(0, p.age - 26) * 0.055);
  return p.ovr * posW * ageW;
}

export function mlbTrade(
  my: MlbGmTeam, their: MlbGmTeam, myId: string, theirId: string, sweeten: boolean, cap: number,
): 'accepted' | 'rejected' | 'invalid' {
  const myActive = mlbActivePlayers(my), theirActive = mlbActivePlayers(their);
  const mine = myActive.find(p => p.id === myId);
  const theirs = theirActive.find(p => p.id === theirId);
  if (!mine || !theirs || myActive.length <= mlbRosterMin(my) || theirActive.length <= mlbRosterMin(their)) return 'invalid';
  /* Round 631: nobody comes back the season he was cut, by trade either. */
  if (tradeRefusal(my, theirId) || tradeRefusal(their, myId)) return 'invalid';
  // Round 82: salary matching so payroll-heavy teams can still swap contracts
  const fitsMe = mlbCapRoom(my, cap) + mine.salary >= theirs.salary || theirs.salary <= mine.salary * 1.5 + 5;
  const fitsThem = mlbCapRoom(their, cap) + theirs.salary >= mine.salary || mine.salary <= theirs.salary * 1.5 + 5;
  if (!fitsMe || !fitsThem) return 'invalid';
  const pickV = sweeten && my.picks.length ? 13 : 0;
  if (mlbTradeValue(mine) + pickV < mlbTradeValue(theirs) * 1.07) return 'rejected';
  my.players = my.players.filter(p => p.id !== myId);
  their.players = their.players.filter(p => p.id !== theirId);
  my.players.push(theirs);
  their.players.push(mine);
  if (sweeten && my.picks.length) { their.picks.push(my.picks.pop()!); }
  return 'accepted';
}

/* Round 190: execute a deal the trade TALKS agreed. The negotiation
   already settled the value question, so this enforces only the hard
   rules, roster floor and salary matching, exactly mlbTrade's, and
   moves the agreed pick when the package includes one. */
export function mlbExecuteTalksTrade(
  my: MlbGmTeam, their: MlbGmTeam, myId: string, theirId: string, addPick: boolean, cap: number,
): 'done' | 'invalid' {
  const myActive = mlbActivePlayers(my), theirActive = mlbActivePlayers(their);
  const mine = myActive.find(p => p.id === myId);
  const theirs = theirActive.find(p => p.id === theirId);
  if (!mine || !theirs || myActive.length <= mlbRosterMin(my) || theirActive.length <= mlbRosterMin(their)) return 'invalid';
  /* Round 631: nobody comes back the season he was cut, by trade either. */
  if (tradeRefusal(my, theirId) || tradeRefusal(their, myId)) return 'invalid';
  if (addPick && !my.picks.length) return 'invalid';
  const fitsMe = mlbCapRoom(my, cap) + mine.salary >= theirs.salary || theirs.salary <= mine.salary * 1.5 + 5;
  const fitsThem = mlbCapRoom(their, cap) + theirs.salary >= mine.salary || mine.salary <= theirs.salary * 1.5 + 5;
  if (!fitsMe || !fitsThem) return 'invalid';
  my.players = my.players.filter(p => p.id !== myId);
  their.players = their.players.filter(p => p.id !== theirId);
  my.players.push(theirs);
  their.players.push(mine);
  if (addPick) { their.picks.push(my.picks.pop()!); }
  return 'done';
}

export interface MlbProspect { id: string; name: string; pos: MlbPos; age: number; grade: number; trueOvr: number }

export function mlbDraftClass(rng: () => number, size = 24, taken: Set<string> = new Set(), mintId = fid): MlbProspect[] {
  const POS = ['SP', 'SP', 'RP', 'C', '1B', '2B', '3B', 'SS', 'OF', 'OF'];
  const out: MlbProspect[] = [];
  for (let i = 0; i < size; i++) {
    const trueOvr = 69 + Math.floor(rng() * 18);
    out.push({
      id: mintId(), name: mlbGenName(rng, taken), pos: POS[Math.floor(rng() * POS.length)],
      age: 18 + Math.floor(rng() * 4),
      grade: Math.max(65, Math.min(93, trueOvr + Math.floor(rng() * 9) - 4)),
      trueOvr,
    });
  }
  return out.sort((a, b) => b.grade - a.grade);
}

export function mlbProspectToPlayer(pr: MlbProspect, rng: () => number, playerId?: string): MlbGmPlayer {
  return {
    id: playerId ?? fid(), name: pr.name, pos: pr.pos, age: pr.age, ovr: pr.trueOvr,
    salary: Math.max(0.8, Math.round((pr.trueOvr - 66) * 0.25 * 10) / 10),
    years: 4, out: 0,
    pot: Math.min(99, pr.trueOvr + 4 + Math.floor(rng() * 9)),
  };
}

/** Current draft rights are round tokens, without future seasons or origin teams. */
export function mlbDraftCapital(t: Pick<MlbGmTeam, 'picks'>): number | null {
  return Array.isArray(t.picks) && t.picks.length <= (AL.length + NL.length) * 2
    && Array.from(t.picks).every(pick => pick === 1 || pick === 2) ? t.picks.length : null;
}

export function mlbConsumeDraftPick(t: Pick<MlbGmTeam, 'picks'>): boolean {
  const capital = mlbDraftCapital(t);
  if (capital == null || capital === 0) return false;
  t.picks.shift();
  return true;
}

/** The existing abbreviated league draft uses at most five eligible rivals per batch. */
export function mlbAiDraftPicks(league: MlbLeague, remaining: MlbProspect[], order: string[], rng: () => number,
  sign?: (prospect: MlbProspect) => MlbGmPlayer, signings?: MlbDraftSigning[]) {
  const rest = remaining.slice();
  const picks: { team: string; playerName: string; pos: string; grade: number }[] = [];
  const seen = new Set<string>();
  for (const abbr of order) {
    if (picks.length >= 5 || rest.length === 0) break;
    const team = league.teams[abbr];
    if (seen.has(abbr) || !team) continue;
    seen.add(abbr);
    const rightRound = team.picks?.[0];
    if (!mlbConsumeDraftPick(team)) continue;
    const prospect = rest.shift()!;
    const player = sign ? sign(prospect) : mlbProspectToPlayer(prospect, rng);
    team.players.push(player);
    signings?.push({ team: abbr, prospectId: prospect.id, playerId: player.id, name: player.name, position: player.pos, rightRound });
    picks.push({ team: abbr, playerName: prospect.name, pos: String(prospect.pos), grade: prospect.grade });
  }
  return { remaining: rest, picks };
}

/* Round 829 review: THE CUT DOWN TO 28, the shape Round 828 gave the NFL's
   53. A full roster club the draft took over MLB_ROSTER_MAX releases, before
   the season starts, its lowest rated men the sim does not play until it is
   at 28. A real cut, through cutPlayer like every other: the man goes to the
   pool, half his salary stays on the line as dead money, and he cannot come
   back this season. The side carrying more than its 13 (hitters or pitchers)
   gives a man up before the other loses any, and the cut never takes a club
   below two catchers, nine hitters, five starters or five relievers. A save
   from before this round has no depth mark and is never cut. */
const MLB_SIDE_SHARE = 13;
export function mlbCutDownToMax(t: MlbGmTeam, freeAgents: MlbGmPlayer[]): { team: string; player: string; pos: string }[] {
  const out: { team: string; player: string; pos: string }[] = [];
  if (!t.depth) return out;
  while (mlbOverLimit(t) > 0) {
    const roster = mlbActivePlayers(t);
    const reads = new Set(mlbSimReads(t));
    const n = (f: (p: MlbGmPlayer) => boolean) => roster.reduce((s, p) => s + (f(p) ? 1 : 0), 0);
    const isRp = (p: MlbGmPlayer) => p.pos === 'RP' || p.pos === 'CL';
    const counts = { c: n(p => p.pos === 'C'), bats: n(p => !isPitcher(p)), sp: n(p => p.pos === 'SP'), pen: n(isRp) };
    const keepsSpine = (p: MlbGmPlayer) =>
      !(p.pos === 'C' && counts.c <= 2) && !(!isPitcher(p) && counts.bats <= 9)
      && !(p.pos === 'SP' && counts.sp <= 5) && !(isRp(p) && counts.pen <= 5);
    const spare = roster.filter(p => !reads.has(p.id) && keepsSpine(p));
    const pitchersOver = roster.length - counts.bats > MLB_SIDE_SHARE;
    const hittersOver = counts.bats > MLB_SIDE_SHARE;
    const crowded = spare.filter(p => (isPitcher(p) ? pitchersOver : hittersOver));
    const down = (crowded.length ? crowded : spare)
      .sort((a, b) => a.ovr - b.ovr || b.age - a.age || a.name.localeCompare(b.name))[0];
    if (!down || !cutPlayer(t, freeAgents, down.id, mlbRosterMin(t))) break;
    out.push({ team: t.abbr, player: down.name, pos: down.pos });
  }
  return out;
}

/** How many active roster spots a full roster club has to clear before it plays. */
export function mlbOverLimit(t: MlbGmTeam): number {
  return t.depth ? Math.max(0, mlbActivePlayers(t).length - mlbRosterMax(t)) : 0;
}

/* userTeam: the club whose cut-down decisions the player makes before Round 1. */
/* Round 1020: opts carries a GM desk's farm director (src/lib/mlbGmDesk.ts).
   It reads the points the engine drew and draws nothing itself, so without
   it, or with it, the stream of draws is the same. */
export function mlbOffseason(league: MlbLeague, rng: () => number, userTeam?: string, opts?: MlbOffseasonOptions): string[] {
  const openingMarket = league.inSeasonRatings ? new Set(league.freeAgents) : null;
  const notes: string[] = [];
  /* Round 211: one name book for the whole offseason, so the men who
     arrive to fill rosters cannot duplicate each other or anybody left. */
  const taken = leagueNames(league);
  for (const t of Object.values(league.teams)) {
    const keep: MlbGmPlayer[] = [];
    for (const p of t.players) {
      p.age += 1;
      p.out = 0;
      if (p.age <= 25 && p.ovr < p.pot) {
        const gain = 1 + Math.floor(rng() * 3);
        if (!league.inSeasonRatings) p.ovr = Math.min(p.pot, p.ovr + (opts?.growth ? opts.growth(t.abbr, p, gain) : gain));
      } else if (p.age >= 33) {
        const drop = 1 + Math.floor(rng() * 2) + (p.age >= 37 ? 2 : 0);
        if (!league.inSeasonRatings) p.ovr = Math.max(63, p.ovr - drop);
      }
      if (p.age >= 38 && (p.ovr <= 74 || rng() < 0.4)) { notes.push(`👋 ${p.name} retires.`); continue; }
      p.years -= 1;
      if (p.years <= 0) {
        p.years = p.age <= 27 ? 4 : p.age <= 31 ? 3 : 2;
        p.salary = mlbSalaryFor(p.ovr);
        if (p.ovr < 80 && rng() < 0.45) { league.freeAgents.push({ ...p, years: 1 }); continue; }
      }
      keep.push(p);
    }
    t.players = keep;
    t.wins = 0; t.losses = 0; t.picks = [1, 2];
    rollDeadCap(t);
    replenishMlbRoster(t, rng, taken, opts?.mintReserveId);
  }
  /* Round 829 review: the cut down to 28, last, once the draft, the
     departures and the refill have all landed. The pool is trimmed after it,
     so the men cut compete for its 30 places like everybody else. */
  for (const t of Object.values(league.teams)) if (t.abbr !== userTeam) mlbCutDownToMax(t, league.freeAgents);
  league.freeAgents = league.freeAgents.sort((a, b) => b.ovr - a.ovr).slice(0, 30);
  for (const fa of league.freeAgents) {
    if (!openingMarket || openingMarket.has(fa)) {
      fa.age += 1;
      if (openingMarket) fa.out = 0;
    }
    if (!league.inSeasonRatings && fa.age >= 33) fa.ovr = Math.max(63, fa.ovr - 1);
  }
  league.cap = Math.round(league.cap * 1.03);
  league.season += 1;
  league.round = 1;
  delete league.developmentStart;
  delete league.developmentStartUsed;
  /* Round 851: the new season's fixtures, for an old save too. */
  league.schedule = mlbBookSeason(league, rng);
  return notes;
}

/** Keep every club playable: at least 6 bats, 3 SP, 2 relievers, 11 players.
    Round 829: a full roster club keeps a real one's spine instead: nine bats,
    a five man rotation, a pen of five, and the 22 man floor. */
export function replenishMlbRoster(t: MlbGmTeam, rng: () => number, taken: Set<string> = new Set(), mintId = fid): void {
  const add = (pos: string) => {
    const ovr = 69 + Math.floor(rng() * 7);
    t.players.push({
      id: mintId(), name: mlbGenName(rng, taken), pos,
      age: 24 + Math.floor(rng() * 8), ovr, salary: mlbSalaryFor(ovr),
      years: 1 + Math.floor(rng() * 2), out: 0, pot: ovr,
    });
  };
  const [bats, starters, pen, floor] = t.depth ? [9, 5, 5, MLB_ROSTER_MIN] : [6, 3, 2, 11];
  /* Round 829 review: a full roster club carries two catchers, as it was
     dealt. Measured before this line, 30 franchises by 10 seasons: 808 of
     9,000 club seasons opened with no catcher at all and 3,158 with one. */
  if (t.depth) while (mlbActivePlayers(t).filter(p => p.pos === 'C').length < 2) add('C');
  while (mlbActivePlayers(t).filter(p => !isPitcher(p)).length < bats) add(['C', '1B', 'SS', 'OF'][Math.floor(rng() * 4)]);
  while (mlbActivePlayers(t).filter(p => p.pos === 'SP').length < starters) add('SP');
  while (mlbActivePlayers(t).filter(p => p.pos === 'RP' || p.pos === 'CL').length < pen) add('RP');
  while (mlbActivePlayers(t).length < floor) add(rng() < 0.5 ? 'OF' : 'RP');
}

/** Light AI roster churn for the 29 CPU clubs. */
export function mlbAiMoves(league: MlbLeague, myTeam: string, rng: () => number): void {
  const cpu = Object.values(league.teams).filter(t => t.abbr !== myTeam);
  for (const t of cpu) {
    if (rng() > 0.25 || !league.freeAgents.length) continue;
    const best = [...league.freeAgents].sort((a, b) => b.ovr - a.ovr)[0];
    if (best && mlbCapRoom(t, league.cap) >= best.salary && mlbActivePlayers(t).length < mlbRosterMax(t)) {
      mlbSign(t, league.freeAgents, best.id, league.cap);
    }
  }
}
