import { keyedRng } from '@/lib/keyedRng';
import { simulateShootout } from '@/lib/soccerCareerCupMoments';
import { poissonGoals } from '@/lib/soccerInternational';

type Row = { club: string; pts: number; gf: number; ga: number };
export type GermanScores = Record<string, [number, number]>;
export interface GermanDecider {
  home: string; away: string; hg: number; ag: number;
  shootout?: readonly [number, number]; extraTime: boolean; winner: string;
}

export function neutralLeagueDecider(a: string, b: string, key: string): GermanDecider {
  const [home, away] = [a, b].sort();
  const random = keyedRng(JSON.stringify(['german-decider-v1', key, home, away]));
  let hg = poissonGoals(1.32, random), ag = poissonGoals(1.32, random);
  const extraTime = hg === ag;
  if (extraTime) {
    hg += poissonGoals(0.4, random);
    ag += poissonGoals(0.4, random);
  }
  const shootout = hg === ag ? simulateShootout(random).score : undefined;
  const homeWin = shootout ? shootout[0] > shootout[1] : hg > ag;
  return { home, away, hg, ag, extraTime, shootout, winner: homeWin ? home : away };
}

// Only the clubs still level on points, goal difference AND goals scored
// participate in the aggregate comparison. Require both games for every pair.
export function germanTableOrder<T extends Row>(
  rows: readonly T[], pairs: GermanScores, deciding?: { key: string; boundaries: readonly number[] },
) {
  const read = (h: string, a: string) => {
    const score = pairs[h + '|' + a];
    return Array.isArray(score) && score.length === 2 && score.every(n => Number.isSafeInteger(n) && n >= 0)
      ? score : undefined;
  };
  const byRecord = (a: Row, b: Row) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
  const table = [...rows].sort((a, b) => byRecord(a, b) || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0));
  const deciders: GermanDecider[] = [];
  const tied = new Set<number>();
  for (let start = 0; start < table.length;) {
    let end = start + 1;
    while (end < table.length && byRecord(table[start], table[end]) === 0) end++;
    if (end === start + 1) { start = end; continue; }
    const group = table.slice(start, end);
    const complete = group.every(t => group.every(o => t === o || !!read(t.club, o.club)));
    const seasonComplete = complete && group.every(t => rows.every(o => o === t || (!!read(o.club, t.club) && !!read(t.club, o.club))));
    const metrics = group.map(t => {
      let aggregate = 0, away = 0, total = 0;
      if (complete) for (const o of group) {
        if (t === o) continue;
        const homeGame = read(t.club, o.club)!;
        const awayGame = read(o.club, t.club)!;
        aggregate += homeGame[0] - homeGame[1] + awayGame[1] - awayGame[0];
        away += awayGame[1];
      }
      if (seasonComplete) for (const o of rows) if (t !== o) total += read(o.club, t.club)![1];
      return { t, aggregate, away, total };
    });
    const compare = (a: typeof metrics[number], b: typeof metrics[number]) =>
      b.aggregate - a.aggregate || b.away - a.away || b.total - a.total;
    metrics.sort(compare);
    for (let i = 0; i < metrics.length;) {
      let j = i + 1;
      while (j < metrics.length && !compare(metrics[i], metrics[j])) j++;
      const places = Array.from({ length: j - i - 1 }, (_, k) => start + i + k + 1);
      if (deciding && seasonComplete && j === i + 2 && places.some(n => deciding.boundaries.includes(n))) {
        const game = neutralLeagueDecider(metrics[i].t.club, metrics[i + 1].t.club, deciding.key);
        if (game.winner !== metrics[i].t.club) [metrics[i], metrics[i + 1]] = [metrics[i + 1], metrics[i]];
        deciders.push(game);
      } else for (const place of places) tied.add(place);
      i = j;
    }
    table.splice(start, group.length, ...metrics.map(m => m.t));
    start = end;
  }
  return { table, deciders, tied };
}
