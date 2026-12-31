import { tableOrder } from './leagueCore';

type SpanishLine = { pts: number; gf: number; ga: number };
type Score = readonly [number, number];
export type SpanishResults = Readonly<Record<string, Score>>;
export type SpanishStep<T> = {
  lines: { team: T; points: number; difference: number }[];
  decidedBy: 'pending' | 'points' | 'difference' | 'overall';
};

// Apply to clubs already level on points. After a partial split, the next
// comparison uses only the matches within each remaining group. A completed
// group that cannot be split stays together for any subsequent playoff.
export function spanishHeadToHead<T extends SpanishLine>(
  group: readonly T[], result: (home: T, away: T) => Score | undefined, steps?: SpanishStep<T>[],
): T[][] {
  if (group.length < 2) return [group.slice()];
  const lines = group.map(team => ({ team, points: 0, difference: 0 }));
  let complete = true;
  for (const home of lines) for (const away of lines) {
    if (home === away) continue;
    const score = result(home.team, away.team);
    if (!Array.isArray(score) || score.length !== 2 || score.some(n => !Number.isSafeInteger(n) || n < 0)) {
      complete = false;
      continue;
    }
    const margin = score[0] - score[1];
    home.points += margin > 0 ? 3 : margin === 0 ? 1 : 0;
    away.points += margin < 0 ? 3 : margin === 0 ? 1 : 0;
    home.difference += margin;
    away.difference -= margin;
  }
  if (complete) {
    for (const metric of ['points', 'difference'] as const) {
      const scores = [...new Set(lines.map(line => line[metric]))].sort((a, b) => b - a);
      if (scores.length < 2) continue;
      steps?.push({ lines, decidedBy: metric });
      return scores.flatMap(score => spanishHeadToHead(
        lines.filter(line => line[metric] === score).map(line => line.team), result, steps,
      ));
    }
  }
  steps?.push({ lines, decidedBy: complete ? 'overall' : 'pending' });
  const out: T[][] = [];
  for (const team of group.slice().sort(tableOrder)) {
    const last = out[out.length - 1];
    if (last && tableOrder(last[0], team) === 0) last.push(team);
    else out.push([team]);
  }
  return out;
}

export function spanishLevels<T extends SpanishLine & { club: string }>(rows: readonly T[]): T[][] {
  const levels = new Map<number, T[]>();
  for (const team of rows) {
    const group = levels.get(team.pts);
    if (group) group.push(team);
    else levels.set(team.pts, [team]);
  }
  return [...levels.values()].sort((a, b) => b[0].pts - a[0].pts);
}

export function spanishTable<T extends SpanishLine & { club: string }>(rows: readonly T[], pairs: SpanishResults): T[] {
  const clubs = rows.slice().sort((a, b) => a.club.localeCompare(b.club));
  return spanishLevels(clubs).flatMap(group => group.length === 1 ? group
    : spanishHeadToHead(group, (a, b) => pairs[a.club + '|' + b.club]).flat());
}
