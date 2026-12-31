import type { TableRow } from './clubManager';
import type { WorldCompView, WorldViewFixture } from './clubManagerWorldView';
import { sortedUclGroupTable, type UclGroupRule } from './clubManagerUclGroups';
import { sortedLeaguePhaseTable, UCL_LEAGUE } from './uclLeaguePhase';
import { addResult, byText, emptyRow, G8_SHAPE } from './worldCompetition';

export type ScenarioScore = [number, number];
export interface FinalNight {
  matches: Pick<WorldViewFixture, 'home' | 'away'>[];
  current: TableRow[];
  calculate: (scores: ScenarioScore[]) => TableRow[] | null;
}

const valid = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) <= 99;
const fields = ['w', 'd', 'l', 'gf', 'ga', 'pts'] as const;

// Build solely from already visible results. Never simulate a hidden
// fixture or call the game RNG. Unreadable old groups keep their table.
export function finalNight(view: WorldCompView, rule: UclGroupRule, letter?: string): FinalNight | null {
  const group = view.format === 'g8';
  if (group && view.firstKo !== 'R16') return null;
  const current = group ? view.groups?.find(g => g.letter === letter)?.rows : view.table;
  const total = group ? G8_SHAPE.games : UCL_LEAGUE.games;
  if (!current || current.length !== (group ? G8_SHAPE.groupSize : UCL_LEAGUE.clubs) || view.nightsDone !== total - 1) return null;
  const rows = new Map(current.map(row => [row.club, emptyRow(row.club)]));
  if (rows.size !== current.length || current.some(r => !r.club || r.club.includes('|'))) return null;
  const nights = view.nights.filter(n => n.stage === 'md');
  if (nights.length !== total) return null;
  const results: Record<string, ScenarioScore> = {};
  const pairs = new Set<string>();
  const homeGames = new Map<string, number>();
  const matches: FinalNight['matches'] = [];
  for (const [i, night] of nights.entries()) {
    const seen = new Set<string>();
    const played = i < total - 1;
    if (night.md !== i || night.played !== played) return null;
    for (const { home, away, homeGoals, awayGoals } of night.fixtures) {
      if (!rows.has(home) && !rows.has(away)) continue;
      if (!rows.has(home) || !rows.has(away) || home === away || seen.has(home) || seen.has(away)) return null;
      const pair = home + '|' + away;
      if (pairs.has(pair) || (!group && pairs.has(away + '|' + home))) return null;
      pairs.add(pair);
      seen.add(home);
      seen.add(away);
      homeGames.set(home, (homeGames.get(home) ?? 0) + 1);
      if (played) {
        if (!valid(homeGoals) || !valid(awayGoals)) return null;
        results[pair] = [homeGoals, awayGoals];
        addResult(rows, home, away, homeGoals, awayGoals);
      } else {
        if (homeGoals !== null || awayGoals !== null) return null;
        matches.push({ home, away });
      }
    }
    if (seen.size !== rows.size) return null;
  }
  for (const row of current) {
    const totalRow = rows.get(row.club)!;
    if (homeGames.get(row.club) !== total / 2 || fields.some(field => totalRow[field] !== row[field])) return null;
  }
  const calculate = (scores: ScenarioScore[]) => {
    if (!Array.isArray(scores) || matches.length !== scores.length) return null;
    const next = new Map(Array.from(rows, ([club, row]) => [club, { ...row }] as const));
    const ledger = { ...results };
    for (const [i, { home, away }] of matches.entries()) {
      const score = scores[i];
      if (!Array.isArray(score) || score.length !== 2 || !valid(score[0]) || !valid(score[1])) return null;
      ledger[home + '|' + away] = [...score];
      addResult(next, home, away, score[0], score[1]);
    }
    return group ? sortedUclGroupTable([...next.values()], rule, ledger, view.mode === 'watching' || view.textTiebreak ? byText : undefined)
      : sortedLeaguePhaseTable([...next.values()], ledger);
  };
  return { matches, current, calculate };
}
