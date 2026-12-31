import type { UCLKnockoutMatch, UCLResult } from './soccerCareerEngine';
import { playMatch, poissonGoals, UCL_BASE_LAMBDA, type GroupDay, type StageRow } from './soccerCareerContinental';
import { drawUclKnockout, nextRoundTie } from './uclLeaguePhase';
import { keyedRng } from './keyedRng';
import { clubTieOutcome, uclTieOutcome } from './uclTieRule';
import { simulateShootout } from './soccerCareerCupMoments';

const rounds = ['PO', 'R16', 'QF', 'SF', 'Final'] as const;
export type Round = typeof rounds[number];
type Score = [number, number];
export type Tie = { home: string; away: string; neutral?: true; suspended?: string };
type Path = Record<string, { opponent: string; firstHome: boolean; neutral?: true; noReturn?: true }>;

export interface EuropeanTie extends Tie {
  /** Both legs use first-leg home team first. The final is neutral. */
  scores: Score[];
  dates?: string[];
  nextSeed?: string;
  winner?: string;
  penalties?: Score;
  extraTime?: boolean;
  byAwayGoals?: true;
  suspended?: string;
}

export interface EuropeanRound {
  round: Round;
  groups?: StageRow[][];
  groupHistory?: GroupDay[][];
  dates: string[];
  venue?: string;
  /** A neutral single game before the final, as in Lisbon in August 2020. */
  neutral?: true;
  awayGoalsRule?: true;
  ties: EuropeanTie[];
}

export type Walk = (play: (round: Round, tie: Tie, nextSeed?: string) => string | undefined) => void;
export type LegWindow = (round: Round, tie: Tie) => { dates: string[]; count: number; split?: boolean };

// Both the projected route and the actual bracket must use the same ordered
// slots. A missing winner stops the walk before the following round is drawn.
function walk(table: StageRow[], seed: number, play: (round: Round, tie: Tie, nextSeed?: string) => string | undefined) {
  const draw = drawUclKnockout(table.map(row => row.club), seed);
  if (!draw) return;
  let ties = draw.playoffs;
  for (const round of rounds) {
    const winners: string[] = [];
    for (const [i, tie] of ties.entries()) {
      const winner = play(round, tie, round === 'PO' ? draw.seeds[i] : undefined);
      if (winner) winners.push(winner);
    }
    if (winners.length !== ties.length || round === 'Final') break;
    if (round === 'PO') ties = winners.map((home, i) => ({ home, away: draw.seeds[i] }));
    else if (round === 'SF') ties = [{ home: winners[0], away: winners[1] }];
    else ties = Array.from({ length: winners.length / 2 }, (_, i) => nextRoundTie(winners, i));
  }
}

type RivalResult = Pick<EuropeanTie, 'scores' | 'byAwayGoals' | 'extraTime' | 'penalties'> & { winner: string };

function rivalTies(table: StageRow[], seed: number, awayGoals: boolean) {
  const rating = new Map(table.map(row => [row.club, (row.pts - 12) / 12 + (row.gf - row.ga) / 32]));
  return (round: Round, { home, away, suspended, neutral }: Tie): RivalResult => {
    const rng = keyedRng(['league-tie', seed, round, home, away].join('|'));
    const a = rating.get(home)!, b = rating.get(away)!;
    const scores: Score[] = [];
    if (round === 'Final' || neutral) {
      // No home advantage or return leg at a neutral ground.
      const edge = (a - b) / 2;
      const goals = (d: number) => poissonGoals(Math.min(3.4, Math.max(0.25, UCL_BASE_LAMBDA + d)), rng);
      scores.push([goals(edge), goals(-edge)]);
    } else {
      const [h1, a1] = playMatch(a, b, rng);
      if (suspended) return { scores: [[h1, a1]] as Score[], winner: suspended === home ? away : home };
      const [a2, h2] = playMatch(b, a, rng);
      scores.push([h1, a1], [h2, a2]);
    }
    if (awayGoals) {
      // These scores already use the first host's perspective. Only the
      // second leg (or a one-off neutral final) can go to extra time.
      const first = scores.length === 2 ? { homeGoals: scores[0][0], awayGoals: scores[0][1] } : undefined;
      const last = scores[scores.length - 1];
      const verdict = () => uclTieOutcome({ leg1: first, leg2: { homeGoals: last[0], awayGoals: last[1] } }, !!first);
      let result = verdict();
      const extraTime = !result.winner;
      if (extraTime) {
        const edge = (a - b) / 8;
        last[0] += poissonGoals(Math.min(1.1, Math.max(0.05, 0.34 + edge)), rng);
        last[1] += poissonGoals(Math.min(1.1, Math.max(0.05, 0.34 - edge)), rng);
        result = verdict();
      }
      if (!result.winner) {
        const penalties = simulateShootout(rng).score;
        return { scores, penalties, extraTime: true, winner: penalties[0] > penalties[1] ? home : away };
      }
      return { scores, winner: result.winner === 'home' ? home : away,
        ...(extraTime && { extraTime }), ...(result.byAwayGoals && { byAwayGoals: true }) };
    }
    const margin = scores.reduce((n, [h, a]) => n + h - a, 0);
    // The original other-club simulation kept a tiebreak winner only.
    // Retain that draw without making up shootout scores.
    const winner = (margin === 0 ? rng() < 0.5 : margin > 0) ? home : away;
    return { scores, winner };
  };
}

// Project the route conditional on winning. Simulation still plays each of
// the user's games separately and can stop at any round.
export function knockoutPath(table: StageRow[], club: string, seed: number): Path {
  return projectPath(table, club, seed, play => walk(table, seed, play));
}

export function projectPath(table: StageRow[], club: string, seed: number, draw: Walk, awayGoals = false): Path {
  const path: Path = {};
  const simulate = rivalTies(table, seed, awayGoals);
  draw((round, tie) => {
    if (club !== tie.home && club !== tie.away) return round === 'Final' ? undefined : simulate(round, tie).winner;
    const firstHome = round !== 'Final' && !tie.neutral && club === tie.home;
    path[round] = { opponent: club === tie.home ? tie.away : tie.home, firstHome, ...(tie.neutral && { neutral: true }), ...(tie.suspended && { noReturn: true }) };
    return club;
  });
  return path;
}

/** Rebuild a read-only view from a checked campaign. through counts completed
 * knockout dates. Never put an unrevealed score or winner on the live view. */
export function europeanDraw(run: UCLResult, club: string, seed: number, dates: string[], through: number): EuropeanRound[] {
  const table = run.firstStage?.stages[0]?.table;
  if (!table || table.length !== 36 || dates.length !== 9 || !Number.isInteger(through) || through < 0 || through > 9) return [];
  return revealDraw(table, run, club, seed, play => walk(table, seed, play), round => {
    const start = rounds.indexOf(round) * 2;
    const legs = round === 'Final' ? 1 : 2;
    return { dates: dates.slice(start, start + legs), count: Math.max(0, Math.min(legs, through - start)) };
  });
}

export function revealDraw(table: StageRow[], run: UCLResult, club: string, seed: number, draw: Walk, windowFor: LegWindow, awayGoals = false) {
  const simulate = rivalTies(table, seed, awayGoals);
  const board: EuropeanRound[] = [];
  let invalid = false;
  draw((round, tie, nextSeed) => {
    const { count, dates, split } = windowFor(round, tie);
    const legs = round === 'Final' || tie.neutral ? 1 : 2;
    if (board.at(-1)?.round !== round) board.push({ round, dates: split ? [] : dates, ties: [],
      ...(tie.neutral && { neutral: true }), ...(awayGoals && legs === 2 && { awayGoalsRule: true }) });
    // A future suspension must not appear in the December draw.
    const shown: EuropeanTie = { home: tie.home, away: tie.away, scores: [], ...(nextSeed && { nextSeed }), ...(split && { dates }) };
    board.at(-1)!.ties.push(shown);
    if (count === 0) return;
    if (tie.suspended && count === 2) {
      shown.suspended = tie.suspended;
      shown.dates = [dates[0], '28 Feb 2022'];
    }
    if (tie.home === club || tie.away === club) {
      const other = tie.home === club ? tie.away : tie.home;
      const games = run.matches.filter(g => g.round === round);
      const orient = (us: number, them: number): Score => tie.home === club ? [us, them] : [them, us];
      if (games.length !== (tie.suspended ? 1 : legs) || games.some(g => g.opponent !== other)) {
        invalid = true;
        return;
      }
      shown.scores = games.slice(0, count).map(game => orient(game.goalsFor, game.goalsAgainst));
      if (shown.suspended) {
        shown.winner = club;
      } else if (count === legs) {
        const last = games[legs - 1];
        shown.winner = last.won ? club : other;
        if (last.afterExtraTime) shown.extraTime = true;
        if (last.decidedBy === 'awayGoals') shown.byAwayGoals = true;
        if (last.decidedBy === 'penalties') shown.penalties = orient(last.pensFor!, last.pensAgainst!);
      }
    } else {
      const result = simulate(round, tie);
      shown.scores = result.scores.slice(0, count);
      if (count === legs) {
        shown.winner = result.winner;
        if (result.byAwayGoals) shown.byAwayGoals = true;
        if (result.extraTime) shown.extraTime = true;
        if (result.penalties) shown.penalties = result.penalties;
      }
    }
    return shown.winner;
  });
  return invalid ? [] : board;
}

const count = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= 99;

// Replay both decisions so an altered archive cannot invent extra time
// after a team already won on away goals at the end of normal time.
export function validKnockoutScore(game: UCLKnockoutMatch, first?: UCLKnockoutMatch, awayGoals = false, neutral = false) {
  if (!count(game.goalsFor) || !count(game.goalsAgainst) || !count(game.playerGoals)
    || game.playerGoals > game.goalsFor || typeof game.won !== 'boolean') return false;
  const noPens = game.pensFor === undefined && game.pensAgainst === undefined;
  const noExtra = game.afterExtraTime === undefined && game.etFor === undefined && game.etAgainst === undefined;
  if (neutral && (first || game.home || game.leg !== 1)) return false;
  if (!neutral && game.round !== 'Final' && game.leg === 1) return noPens && noExtra && !game.won
    && game.aggFor === undefined && game.aggAgainst === undefined && game.decidedBy === undefined;
  const us = (first?.goalsFor ?? 0) + game.goalsFor;
  const them = (first?.goalsAgainst ?? 0) + game.goalsAgainst;
  if (game.aggFor !== us || game.aggAgainst !== them) return false;
  const result = clubTieOutcome(first, game, awayGoals);
  if (noExtra) return noPens && result.won === game.won && game.decidedBy === (result.byAwayGoals ? 'awayGoals' : 'aggregate');
  if (game.afterExtraTime !== true || !count(game.etFor) || !count(game.etAgainst)
    || game.etFor > game.goalsFor || game.etAgainst > game.goalsAgainst) return false;
  const at90 = { goalsFor: game.goalsFor - game.etFor, goalsAgainst: game.goalsAgainst - game.etAgainst };
  if (clubTieOutcome(first, at90, awayGoals).won !== null) return false;
  if (result.won !== null) return noPens && result.won === game.won && game.decidedBy === (result.byAwayGoals ? 'awayGoals' : 'extraTime');
  return game.decidedBy === 'penalties' && count(game.pensFor) && count(game.pensAgainst)
    && game.pensFor !== game.pensAgainst && game.won === (game.pensFor > game.pensAgainst);
}

export function validKnockoutRoute(run: UCLResult, path: Path, playoff: boolean, awayGoals = false) {
  const exits = { PO: 'Play-off', R16: 'R16', QF: 'Quarter-final', SF: 'Semi-final', Final: 'Final' };
  let index = 0;
  for (const round of ['PO', 'R16', 'QF', 'SF', 'Final'] as const) {
    if (round === 'PO' && !playoff) continue;
    const tie = path[round];
    if (!tie) return false;
    const legs = round === 'Final' || tie.neutral || tie.noReturn ? 1 : 2;
    for (let leg = 1; leg <= legs; leg++) {
      const game = run.matches[index++];
      if (game?.round !== round || game.opponent !== tie.opponent || game.leg !== leg
        || game.home !== (leg === 1 ? tie.firstHome : !tie.firstHome)) return false;
      if (!validKnockoutScore(game, leg === 2 ? run.matches[index - 2] : undefined, awayGoals, tie.neutral)) return false;
      if (game.returnCancelled !== tie.noReturn) return false;
      if (tie.noReturn) continue;
      if (leg === legs && !game.won) return index === run.matches.length && run.result === exits[round];
    }
  }
  return index === run.matches.length && run.result === 'Winner';
}
