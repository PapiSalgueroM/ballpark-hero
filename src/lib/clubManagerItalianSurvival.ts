import { keyedRng } from './keyedRng';
import { serieBMatchStream, type SerieBGame, type SerieBPeriod } from './clubManagerItalianPlayoffs';
import { serieBSize } from './clubManagerItalianSizes';

export { prima2011 } from './clubManagerPrimaClubs';

type Row = { club: string; pts: number };
export interface SerieBSurvival {
  upper: string;
  lower: string;
  gap: number;
  games: SerieBGame[];
  stayed: string;
  out: string[];
  decision: 'gap' | 'score' | 'seed' | 'penalties';
}

// From 2011/12, use the two positions just above the bottom three.
// https://it.wikipedia.org/wiki/Serie_B_2012-2013
// https://it.wikipedia.org/wiki/Serie_B_2015-2016
// https://it.wikipedia.org/wiki/Serie_B_2018-2019
// https://it.wikipedia.org/wiki/Serie_B_2025-2026
export function serieBSurvival(year: number, table: readonly Row[], play: SerieBPeriod): SerieBSurvival | null {
  if (!Number.isSafeInteger(year) || year < 2011 || table.length !== serieBSize(year - 2009)
    || table.some((r, i) => !r?.club || !Number.isSafeInteger(r.pts) || i > 0 && r.pts > table[i - 1].pts)
    || new Set(table.map(r => r.club)).size !== table.length) return null;
  const hi = table[table.length - 5], lo = table[table.length - 4];
  const upper = hi.club, lower = lo.club, gap = hi.pts - lo.pts;
  const games: SerieBGame[] = [];
  let stayed = upper;
  let decision: SerieBSurvival['decision'] = 'gap';
  if (gap < 5) {
    const first: SerieBGame = { home: lower, away: upper, goals: play(lower, upper, 'regulation') };
    const last: SerieBGame = { home: upper, away: lower, goals: play(upper, lower, 'regulation') };
    games.push(first, last);
    let diff = first.goals[1] - first.goals[0] + last.goals[0] - last.goals[1];
    if (!diff && !gap && year >= 2015) {
      last.extra = play(upper, lower, 'extra');
      diff = last.extra[0] - last.extra[1];
      if (!diff) {
        last.penalties = play(upper, lower, 'penalties');
        diff = last.penalties[0] - last.penalties[1];
      }
    }
    if (diff < 0) stayed = lower;
    decision = last.penalties ? 'penalties' : diff === 0 ? 'seed' : 'score';
  }
  const out = [stayed === lower ? upper : lower, ...table.slice(-3).map(r => r.club)];
  return { upper, lower, gap, games, stayed, out, decision };
}

export function simulateSurvival(year: number, table: readonly Row[], seed: number, strengths: Record<string, number>) {
  return serieBSurvival(year, table, serieBMatchStream(year, seed, strengths, 'serie-b-survival'));
}

// A simulated qualifying field, not a playable third division. Only
// outside clubs compete. Relegated clubs have to wait until next year.
// Draw four groups of nine, each playing home and away. Top club goes up.
// Keep the streams separate from the active leagues, contracts and cup.
export function thirdTierPromotion(field: readonly string[], seed: number, year: number, strengths: Record<string, number>) {
  if (field.length !== 36 || new Set(field).size !== 36) return null;
  const entries = field.map(club => ({
    club, pts: 0, gd: 0, gf: 0,
    draw: keyedRng(JSON.stringify(['italy-qualifiers', seed, year, club]))(),
  })).sort((a, b) => a.draw - b.draw || (a.club < b.club ? -1 : 1));
  const play = serieBMatchStream(year, seed, strengths, 'italian-third');
  const winners = [];
  for (let i = 0; i < entries.length; i += 9) {
    const group = entries.slice(i, i + 9);
    for (const home of group) for (const away of group) {
      if (home === away) continue;
      const [a, b] = play(home.club, away.club, 'regulation');
      home.gf += a;
      away.gf += b;
      home.gd += a - b;
      away.gd += b - a;
      home.pts += a > b ? 3 : a === b ? 1 : 0;
      away.pts += b > a ? 3 : b === a ? 1 : 0;
    }
    group.sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || a.draw - b.draw);
    winners.push(group[0].club);
  }
  return winners;
}
