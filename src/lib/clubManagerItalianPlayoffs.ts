import { keyedRng } from './keyedRng';
import { poissonGoals } from './soccerInternational';
import { simulateShootout } from './soccerCareerCupMoments';

// League positions are one-based. Season 4 of a 2010 start is 2013/14.
// The new format is opt-in. Earlier saves never change their playoff rules.
type Standing = { club: string; pts: number };
type Score = [number, number];
type Period = 'regulation' | 'extra' | 'penalties';
export type SerieBPeriod = (home: string, away: string, period: Period) => Score;
export type SerieBGame = { home: string; away: string; goals: Score; extra?: Score; penalties?: Score };
export type SerieBTie = {
  stage: 'First round' | 'Quarterfinal' | 'Semifinal' | 'Final' | 'Survival playoff';
  games: SerieBGame[];
  winner: string;
  decision: 'score' | 'seed' | 'penalties';
};
export type SerieBResult = {
  third: string;
  fourth: string;
  gap: number;
  lastPlace: number;
  promoted: string;
  ties: SerieBTie[];
};

export function serieBPlaces(year: number, table: readonly Standing[], complete: boolean) {
  const cutoff = year >= 2017 ? 15 : 10;
  const last = year >= 2013 ? 8 : 6;
  if (!complete || table.length < last) return { direct: 2, last };
  const points = table[2].pts;
  if (points - table[3].pts >= cutoff) return { direct: 3, last: undefined };
  if (year < 2013 || year >= 2017) return { direct: 2, last };
  // Through 2016/17 the field could shrink to just third and fourth.
  let place = last;
  while (place > 4 && points - table[place - 1].pts > 14) place--;
  return { direct: 2, last: place };
}

// Feed regulation, extra time and kicks separately. A higher seed hosts
// a one-off game or the return leg. No away goals in any of these rounds.
export function serieBPlayoffs(year: number, table: readonly Standing[], play: SerieBPeriod): SerieBResult | null {
  if (!Number.isSafeInteger(year) || year < 2013 || table.length < 8
    || table.some((r, i) => !r?.club || !Number.isSafeInteger(r.pts) || i > 0 && r.pts > table[i - 1].pts)
    || new Set(table.map(r => r.club)).size !== table.length) return null;
  const { last } = serieBPlaces(year, table, true);
  const third = table[2].club;
  const summary: SerieBResult = { third, fourth: table[3].club, gap: table[2].pts - table[3].pts,
    lastPlace: last ?? 3, promoted: third, ties: [] };
  if (!last) return summary;
  function tie(stage: SerieBTie['stage'], a: number, b: number) {
    const high = Math.min(a, b), low = Math.max(a, b);
    const upper = table[high - 1], lower = table[low - 1];
    const games: SerieBGame[] = [];
    const single = stage === 'First round';
    let diff = 0;
    if (!single) {
      const goals = play(lower.club, upper.club, 'regulation');
      games.push({ home: lower.club, away: upper.club, goals });
      diff += goals[1] - goals[0];
    }
    const home = upper.club, away = lower.club;
    const game: SerieBGame = { home, away, goals: play(home, away, 'regulation') };
    games.push(game);
    diff += game.goals[0] - game.goals[1];
    // From 2015/16 the final alone can go to kicks, and only if
    // league points and the aggregate score are both level.
    const levelFinal = stage === 'Final' && year >= 2015 && upper.pts === lower.pts;
    if (!diff && (single || levelFinal)) {
      game.extra = play(home, away, 'extra');
      diff += game.extra[0] - game.extra[1];
      if (!diff && levelFinal) {
        game.penalties = play(home, away, 'penalties');
        diff = game.penalties[0] - game.penalties[1];
      }
    }
    const winner = diff >= 0 ? high : low;
    summary.ties.push({ stage, games, winner: table[winner - 1].club,
      decision: game.penalties ? 'penalties' : diff === 0 ? 'seed' : 'score' });
    return winner;
  }
  const vsThird = last >= 7 ? tie('First round', 6, 7) : 6;
  const vsFourth = last === 8 ? tie('First round', 5, 8) : 5;
  const finalistA = last >= 6 ? tie('Semifinal', 3, vsThird) : 3;
  const finalistB = last >= 5 ? tie('Semifinal', 4, vsFourth) : 4;
  summary.promoted = table[tie('Final', finalistA, finalistB) - 1].club;
  return summary;
}

// Each pairing occurs once per draw. A separate keyed stream per period
// keeps the review, the budget forecast and the actual summer identical.
export function simulateSerieB(year: number, table: readonly Standing[], seed: number, strengths: Record<string, number>) {
  return serieBPlayoffs(year, table, serieBMatchStream(year, seed, strengths, 'serie-b-playoffs'));
}

export function serieBMatchStream(year: number, seed: number, strengths: Record<string, number>, competition: string,
  neutral = false): SerieBPeriod {
  return (home, away, period) => {
    const rng = keyedRng(JSON.stringify([competition, seed, year, home, away, period]));
    if (period === 'penalties') return simulateShootout(rng).score;
    const advantage = ((strengths[home] ?? 65) - (strengths[away] ?? 65)) / 30;
    const duration = period === 'extra' ? 1 / 3 : 1;
    if (neutral) return [poissonGoals(1.215 * duration * Math.exp(advantage), rng),
      poissonGoals(1.215 * duration * Math.exp(-advantage), rng)];
    return [poissonGoals(1.39 * duration * Math.exp(advantage), rng),
      poissonGoals(1.04 * duration * Math.exp(-advantage), rng)];
  };
}
