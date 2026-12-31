import { keyedRng } from './keyedRng';
import type { ArchivedCup } from './soccerCareerCupArchive';
import type { CupRun, CupStage } from './soccerCareerCup';

type Side = 0 | 1; // career club, opponent
type Attempt = 'goal' | 'save' | 'wide' | 'block';
type Shot = [minute: number, side: Side, result: Attempt];
export type CupShot = Shot;
type Shootout = { first: Side; kicks: string };
export interface CupMoments {
  v: 1;
  year: number;
  club: string;
  cup: string;
  ties: { stage: CupStage; opponent: string; shots: Shot[]; extra?: true; shootout?: Shootout }[];
}

type Pair = [number, number];
type ShotTotals = { shots: Pair; onTarget: Pair; goals: Pair; saves: Pair };

export function countAttempt(totals: ShotTotals, side: Side, result: Attempt) {
  totals.shots[side]++;
  if (result === 'goal' || result === 'save') totals.onTarget[side]++;
  if (result === 'goal') totals.goals[side]++;
  if (result === 'save') totals.saves[1 - side]++;
}

// Keep the order of the supplied sheet. Live attempts are home first,
// saved attempts are club first. Kicks in a shootout are a separate record.
export function cupShotTotals(attempts: readonly Readonly<Shot>[], through = 120): ShotTotals {
  const totals: ShotTotals = { shots: [0, 0], onTarget: [0, 0], goals: [0, 0], saves: [0, 0] };
  for (const [minute, side, result] of attempts) {
    if (minute <= through) countAttempt(totals, side, result);
  }
  return totals;
}
type Tie = { stage: CupStage; opponent: string; goals: Pair; penalties?: Pair };

// The game models earlier rounds as single matches. Never turn a two-leg
// aggregate into an account of a single evening.
function tieAt(run: CupRun, index: number): Tie | undefined {
  const row = run.stages[index];
  if (!row || run.copa?.legs.some(leg => leg.stage === row.stage)) return;
  const score = row.stage === 'early' ? run.opening : row.stage === 'F' ? run.final : row;
  const opponent = row.stage === 'early' ? run.opening?.opp : row.opp;
  if (!score || score.for === undefined || score.against === undefined || !opponent) return;
  if (row.stage !== 'F') return { stage: row.stage, opponent, goals: [score.for, score.against],
    ...(row.pensFor !== undefined && row.pensAgainst !== undefined ? { penalties: [row.pensFor, row.pensAgainst] as Pair } : {}) };
  if (run.final?.legs !== 1) return;
  const { pensFor, pensAgainst } = run.final;
  return { stage: row.stage, opponent, goals: [score.for, score.against],
    ...(pensFor !== undefined && pensAgainst !== undefined ? { penalties: [pensFor, pensAgainst] as Pair } : {}) };
}

function over(goals: Pair, taken: Pair) {
  return goals[0] > goals[1] + 5 - taken[1] || goals[1] > goals[0] + 5 - taken[0];
}

// The first five pairs may end early. After that, both teams must
// take the same number of kicks. Stop at the first deciding kick.
export function shootoutScore(first: Side, kicks: string) {
  if ((first !== 0 && first !== 1) || typeof kicks !== 'string' || kicks.length > 60 || /[^01]/.test(kicks)) return null;
  const score: Pair = [0, 0], taken: Pair = [0, 0];
  let finished = false;
  for (let index = 0; index < kicks.length; index++) {
    if (finished) return null;
    const side = (first + index) % 2;
    taken[side]++;
    if (kicks[index] === '1') score[side]++;
    finished = index < 10 ? over(score, taken) : taken[0] === taken[1] && score[0] !== score[1];
  }
  return { score, finished };
}

export function simulateShootout(random: () => number) {
  let kicks = '';
  for (let i = 0; i < 60; i++) {
    // Cap a very long sudden death at 30 pairs, still giving both sides their last kick.
    kicks += i === 59 ? (kicks[58] === '0' ? '1' : '0') : random() < 0.76 ? '1' : '0';
    const score = shootoutScore(0, kicks);
    if (score?.finished) return { kicks, score: score.score };
  }
  throw new Error('Unsettled shootout');
}

// Automatic domestic tallies end inside five pairs. Enumerate
// legal paths once per tally. In particular a 5-3 cannot continue to kick ten.
const paths = new Map<string, Shootout[]>();
function legalKicks(target: Pair) {
  const key = target.join('-');
  const cached = paths.get(key);
  if (cached) return cached;
  const options: Shootout[] = [];
  function next(first: Side, kicks: string, score: Pair, taken: Pair) {
    if (score.some((n, i) => n > target[i] || target[i] - n > 5 - taken[i])) return;
    if (over(score, taken)) {
      if (score[0] === target[0] && score[1] === target[1]) options.push({ first, kicks });
      return;
    }
    if (kicks.length === 10) return;
    const side = (first + kicks.length) % 2;
    taken[side]++;
    next(first, kicks + '0', score, taken);
    score[side]++;
    next(first, kicks + '1', score, taken);
    score[side]--;
    taken[side]--;
  }
  for (const first of [0, 1] as const) next(first, '', [0, 0], [0, 0]);
  paths.set(key, options);
  return options;
}

function eligible(run: CupRun, year: number) {
  return Number.isSafeInteger(year) && (run.pokal
    ? (run.pokal.v === 1 || run.pokal.v === 2) && run.cup === 'DFB-Pokal' && year >= 2005 && year <= 2025
    : run.copa ? (run.copa.v === 1 || run.copa.v === 2) && run.copa.year === year && run.cup === 'Copa del Rey' : year >= 2026);
}

// Called at the original season draw only. Condition the shot log on the
// existing cup result and the actual extra-time branch. No global RNG calls.
export function recordCupMoments(run: CupRun | ArchivedCup, year: number, club: string, seed: string, finalET: boolean,
  recordedKicks?: Partial<Record<CupStage, Shootout>>,
): CupMoments | undefined {
  if ('roundsV1' in run || !run.cup || !eligible(run, year) || !club) return;
  const ties: CupMoments['ties'] = [];
  for (let i = 0; i < run.stages.length; i++) {
    const tie = tieAt(run, i);
    if (!tie || tie.opponent === club || tie.goals.some(n => !Number.isSafeInteger(n) || n < 0 || n > 30)) continue;
    const { stage, opponent, goals, penalties } = tie;
    // A dated single already has its exact shots and shootout. Do not
    // invent a second set of highlights for the same match.
    if (run.copa?.v === 2 && (stage === 'early' || stage === 'QF')
      && run.copa.games.some((g, n) => g.single && (stage === 'early' ? n < 8 : n >= 8 && n < 12))) continue;
    const regulation = (run.pokal || run.copa?.v === 2) && run.stages[i].regulation;
    const extra = !!regulation || (stage === 'F' && finalET);
    const rng = keyedRng([seed, 'cup-events-v1', stage, opponent].join('|'));
    const shots: Shot[] = [];
    const minutes = Array.from({ length: 90 }, (_, n) => n + 1);
    const drawMinute = (pool: number[]) => pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const reg = extra ? Math.min(...goals) : 0;
    for (const side of [0, 1] as const) {
      const count = regulation ? regulation[side] : extra ? reg : goals[side];
      for (let n = 0; n < count; n++) shots.push([drawMinute(minutes), side, 'goal']);
      const attempts = Math.floor(rng() * 6) + 5;
      for (let n = 0; n < attempts; n++) {
        const r = rng();
        shots.push([drawMinute(minutes), side, r < .35 ? 'save' : r < .72 ? 'wide' : 'block']);
      }
    }
    if (extra) {
      const et = Array.from({ length: 30 }, (_, n) => 91 + n);
      if (regulation) {
        for (const side of [0, 1] as const)
          for (let n = regulation[side]; n < goals[side]; n++) shots.push([drawMinute(et), side, 'goal']);
      } else if (goals[0] !== goals[1]) shots.push([drawMinute(et), goals[0] > goals[1] ? 0 : 1, 'goal']);
      for (let n = 0; n < 4; n++) shots.push([drawMinute(et), rng() < .5 ? 0 : 1, rng() < .5 ? 'save' : 'wide']);
    }
    shots.sort((a, b) => a[0] - b[0]);
    // The full tournament already resolved each kick, including sudden death.
    const recorded = run.pokal || run.copa?.v === 2;
    const paths = penalties && !recorded ? legalKicks(penalties) : [];
    const shootout = recorded ? recordedKicks?.[stage] : paths[Math.floor(rng() * paths.length)];
    if (penalties && !shootout) continue;
    ties.push({ stage, opponent, shots, ...(extra ? { extra: true } : {}), ...(shootout ? { shootout: { ...shootout } } : {}) });
  }
  return ties.length ? { v: 1, year, club, cup: run.cup, ties } : undefined;
}

// Optional rows never invalidate the core score. A bad or unrecognised
// recording falls back to the ordinary match report.
export function savedCupMoments(raw: CupMoments | undefined, run: CupRun | ArchivedCup, year: number, club: string, index: number) {
  if (!raw || raw.v !== 1 || 'roundsV1' in run || !run.cup || raw.year !== year || !eligible(run, year) || raw.club !== club || raw.cup !== run.cup
    || !Array.isArray(raw.ties) || raw.ties.length > run.stages.length) return;
  const tie = tieAt(run, index);
  if (!tie || tie.opponent === club) return;
  const matches = raw.ties.filter(t => t?.stage === tie.stage);
  const game = matches[0];
  if (matches.length !== 1 || game.opponent !== tie.opponent || !Array.isArray(game.shots)
    || !game.shots.length || game.shots.length > 90 || (game.extra !== undefined && game.extra !== true)
    || (run.pokal || (run.copa?.v === 2 && game.stage !== 'F') ? !!game.extra !== !!run.stages[index].regulation : game.extra && game.stage !== 'F')) return;
  const totals = cupShotTotals([]);
  const score = totals.goals;
  let previous = 0, levelAt90 = false;
  for (const attempt of game.shots) {
    if (!Array.isArray(attempt) || attempt.length !== 3) return;
    const [minute, side, kind] = attempt;
    if (!Number.isSafeInteger(minute) || minute <= previous || minute > (game.extra ? 120 : 90)
      || (side !== 0 && side !== 1) || !['goal', 'save', 'wide', 'block'].includes(kind)) return;
    if (minute > 90 && previous <= 90) {
      levelAt90 = score[0] === score[1];
      const regulation = run.stages[index].regulation;
      if (regulation && regulation.some((n, i) => score[i] !== n)) return;
    }
    previous = minute;
    countAttempt(totals, side, kind);
  }
  if (game.extra && (!levelAt90 || previous <= 90)) return;
  if (score.some((n, i) => n !== tie.goals[i])) return;
  if (tie.penalties) {
    const kicks = game.shootout;
    const tally = kicks && shootoutScore(kicks.first, kicks.kicks);
    if (!game.extra || !tally?.finished || tally.score.some((n, i) => n !== tie.penalties![i])) return;
  } else if (game.shootout !== undefined) return;
  return { game, ...totals, opponent: tie.opponent };
}
