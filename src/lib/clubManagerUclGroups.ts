/**
 * Round 478: a Champions League group table is sorted by the Champions
 * League's own rule, which is not the rule any league uses.
 *
 * WHAT WAS WRONG. Every group in this engine was ordered by overall goal
 * difference and then goals scored, the plain order sortedTable falls back
 * to with no context. The real group stage put the games between the level
 * clubs FIRST, so a club that beat its rival home and away sat above it
 * whatever the goal difference said. Since Round 462 the round of 16 is
 * seeded straight off that order (uclRoundOf16Field takes rows[0] and
 * rows[1] of every group), so a group named the wrong winner and the whole
 * bracket hung off it: the wrong club got the home leg, and the wrong club
 * was blocked from meeting its own country.
 *
 * THE RULE, and exactly which competition and which seasons it is. This
 * engine starts a career in one of four worlds, and they do not all order a
 * level table the same way, so the rule is read off the save rather than
 * assumed. Each order below was verified on 2026-09-06 against the season's
 * own record of the UEFA regulations.
 *
 *  h2hAway      The 2005-06 and 2010-11 worlds. Points in the matches
 *               between the level clubs, then goal difference in those
 *               matches, then goals scored AWAY FROM HOME in them, then
 *               overall goal difference, then overall goals scored (then
 *               the club and association coefficient over five seasons,
 *               which this engine does not model). Verified against both of
 *               those seasons' own pages, each quoting the regulations in
 *               force that year: Wikipedia, "2005-06 UEFA Champions League
 *               group stage" and "2010-11 UEFA Champions League group
 *               stage", which give the identical six step list. Note what
 *               is NOT in it: there is no goals scored step inside the head
 *               to head block, and no reapplication step, in either season.
 *               Both are read off the same publisher, so this order rests
 *               on two seasons agreeing rather than on two publishers, and
 *               it is written down here rather than glossed over.
 *
 *  h2hFull      The 2015-16 world. Points between the level clubs, then goal
 *               difference between them, then GOALS SCORED between them,
 *               then away goals between them, then those four criteria
 *               REAPPLIED to any smaller subset still level, then overall
 *               goal difference and overall goals scored (then away goals
 *               over the group, wins, away wins, disciplinary points and the
 *               club coefficient, none of which this engine keeps). Two
 *               sources for the full twelve step list, and the same caveat as
 *               above applies to them: they are two seasons on one publisher
 *               rather than two publishers, though the second names the
 *               primary document. Wikipedia, "2015-16 UEFA Champions League
 *               group stage", and Wikipedia, "2018-19 UEFA Champions League
 *               group stage", which cites it as Regulations article 17.01.
 *               A third, CBS Sports, "Champions
 *               League: How a rare tiebreaker cost PSG first in group and
 *               could result in a tougher knockout draw" (December 2022),
 *               walks the SHAPE down a real group rather than the whole
 *               list: Benfica and PSG were level on points, on their head to
 *               head, on overall goal difference and on goals scored, and
 *               away goals over the whole group gave Benfica first place.
 *               It is cited for the head to head block coming before the
 *               overall numbers and not for the away goals step inside that
 *               block, because by 2022-23 that step was gone (Wikipedia,
 *               "2022-23 UEFA Champions League group stage": head to head
 *               away goals "no longer applied as a tiebreaker starting from
 *               last season", while total away goals stayed).
 *
 *  leaguePhase  The modern (non era) save, which stands in for the 36 club
 *               league phase of 2024-25 onwards. NO head to head step at
 *               all, because a club plays eight of the other 35 and two
 *               level clubs may never have met: goal difference, then goals
 *               scored, then away goals, wins, away wins, then the
 *               opponents' collective points, goal difference and goals,
 *               then discipline and coefficient. Verified against Wikipedia,
 *               "2024-25 UEFA Champions League league phase", and World
 *               Soccer Talk, "Champions League: criteria for teams with
 *               equal points revealed". Its first two steps are exactly what
 *               this engine already did, so the modern save keeps the order
 *               it has always had and now keeps it for a reason that can be
 *               cited.
 *
 * RULE CHANGES. For new historical careers read the competition season.
 * UEFA Champions League Regulations, Article 7.06, changed after 2010-11.
 * In 2011-12 and 2012-13, goals in the mini-table came before away goals.
 * The first four criteria were reapplied only to a remaining pair. From
 * 2013-14 the rule was no longer restricted to a pair. The 2014-15 text
 * confirms this. See the archived regulations in docs/SOCCER-ACCEPTANCE.md.
 * The game still uses names in place of missing five-year coefficients.
 * Unmarked saves keep the original edition. From 2021-22, h2h2021 drops
 * away goals in direct meetings but keeps them across all six games after
 * total goals. A group fallback retains this last rule after 2023.
 * A run still exactly level after every step above falls to the club name,
 * the same last resort the league sort uses.
 *
 * WHEN THE HEAD TO HEAD IS READ. Only once every pair in the level run has
 * played BOTH its games, which is the convention Round 462 set for the
 * league tables and the way the official standings apply it: a four club
 * group meets twice by matchday 6, so the final table that seeds the round
 * of 16 always reads the full rule, and a mid group table falls back to goal
 * difference and says so in its footnote. Among three or more level clubs
 * the numbers are the mini league of every game between them.
 *
 * WHERE THE RESULTS COME FROM. Round 462's PairLedger, under one key for the
 * whole draw (UCL_GROUP_LEDGER). Club names are unique across the eight
 * groups (initUclWorld draws from a pool with every club already taken
 * removed), so one flat slice of "home|away" to [homeGoals, awayGoals]
 * covers all of them, and keeping the venue is what makes the away goals
 * step readable at all. A save from before this round has no such slice: the
 * results of the group nights it already played are gone, nothing is
 * reconstructed, the sort falls back to goal difference until the pairs meet
 * again, and the footnote says so. Same shape, same honesty, as the league
 * ledger it lives beside.
 *
 * scripts/simClubManagerEraUcl.mjs section 6 drives era careers through the
 * group stage and holds every level run against its own era's order, holds
 * the round of 16 field against the corrected order, and measures how often
 * the head to head reorders a group and changes who tops it. Control: uclgd.
 */
import type { PairLedger, TableRow } from '@/lib/clubManager';

/** The PairLedger key holding this season's group stage results, all eight
 *  groups in one flat slice. Not a league id, and no league may take it. */
export const UCL_GROUP_LEDGER = 'uclGroups';

export type UclGroupRule = 'h2hAway' | 'h2hPair' | 'h2hFull' | 'h2h2021' | 'leaguePhase';

export const UEFA_AWAY_GOALS_LAST_SEASON = 2020;

/** The two seasons when Article 7.06(e) explicitly limited the reset to two clubs. */
export function historicalUclGroupOrder(year: number): UclGroupRule {
  if (year > UEFA_AWAY_GOALS_LAST_SEASON) return 'h2h2021';
  if (year >= 2013) return 'h2hFull';
  if (year >= 2011) return 'h2hPair';
  return 'h2hAway';
}

/** One club's line in the mini league of a run of level clubs: points, goal
 *  difference, goals scored and goals scored away from home, all counted
 *  over the games among that run only. */
interface H2hLine { pts: number; gd: number; gf: number; away: number }

/** Record one group stage result, either group of the draw. */
export function noteUclGroupResult(
  ledger: PairLedger, home: string, away: string, hg: number, ag: number,
): void {
  const pairs = ledger[UCL_GROUP_LEDGER] ?? (ledger[UCL_GROUP_LEDGER] = {});
  pairs[`${home}|${away}`] = [hg, ag];
}

/**
 * The mini league of every game among `run`, or null when a pair of them has
 * not met twice yet, which is when the rule is not readable.
 */
function miniLeague(
  run: TableRow[], pairs: Record<string, [number, number]>,
): Map<string, H2hLine> | null {
  const line = new Map<string, H2hLine>();
  for (const r of run) {
    let pts = 0;
    let gd = 0;
    let gf = 0;
    let away = 0;
    for (const o of run) {
      if (o.club === r.club) continue;
      const atHome = pairs[`${r.club}|${o.club}`];
      const atTheirs = pairs[`${o.club}|${r.club}`];
      if (!atHome || !atTheirs) return null;
      pts += atHome[0] > atHome[1] ? 3 : atHome[0] === atHome[1] ? 1 : 0;
      pts += atTheirs[1] > atTheirs[0] ? 3 : atTheirs[0] === atTheirs[1] ? 1 : 0;
      gd += (atHome[0] - atHome[1]) + (atTheirs[1] - atTheirs[0]);
      gf += atHome[0] + atTheirs[1];
      away += atTheirs[1];
    }
    line.set(r.club, { pts, gd, gf, away });
  }
  return line;
}

/** How two names are put in order when nothing else splits them. */
type NameOrder = (a: string, b: string) => number;
const byLocale: NameOrder = (a, b) => a.localeCompare(b);

/** Overall goal difference, then overall goals scored, then the name. */
function byOverall(run: TableRow[], byName: NameOrder = byLocale): TableRow[] {
  return [...run].sort((a, b) =>
    (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || byName(a.club, b.club));
}

/**
 * One run of clubs level on points, in the head to head order of its era.
 * From 2011-12 the mini-table includes goals scored. In the first two
 * seasons only a remaining pair restarts the comparison. The
 * 2005-06 and 2010-11 order does neither, so a subset it has not separated
 * goes straight to the overall numbers.
 */
function orderHeadToHead(
  run: TableRow[], pairs: Record<string, [number, number]>, rule: UclGroupRule, byName: NameOrder = byLocale,
): TableRow[] {
  const line = miniLeague(run, pairs);
  if (!line) return byOverall(run, byName);
  const key = (r: TableRow): number[] => {
    const h = line.get(r.club)!;
    if (rule === 'h2h2021') return [h.pts, h.gd, h.gf];
    return rule === 'h2hAway' ? [h.pts, h.gd, h.away] : [h.pts, h.gd, h.gf, h.away];
  };
  const cmp = (a: TableRow, b: TableRow): number => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
    return byName(a.club, b.club);
  };
  const sorted = [...run].sort(cmp);
  const same = (a: TableRow, b: TableRow): boolean => {
    const ka = key(a);
    const kb = key(b);
    return ka.every((v, i) => v === kb[i]);
  };
  const out: TableRow[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && same(sorted[j], sorted[i])) j += 1;
    const sub = sorted.slice(i, j);
    if (sub.length === 1) out.push(sub[0]);
    else if (rule !== 'h2hAway' && sub.length < run.length && (rule !== 'h2hPair' || sub.length === 2)) {
      out.push(...orderHeadToHead(sub, pairs, rule, byName));
    }
    else if (rule === 'h2h2021') out.push(...groupTotals(sub, pairs, byName));
    else out.push(...byOverall(sub, byName));
    i = j;
  }
  return out;
}

// Count only games in the supplied group ledger. The earlier mini-table
// deliberately excludes matches against clubs outside the tied set.
function groupTotals(rows: TableRow[], pairs: Record<string, [number, number]>, byName: NameOrder): TableRow[] {
  const away = new Map(rows.map(row => [row.club, { goals: 0, wins: 0 }]));
  for (const [fixture, [homeGoals, awayGoals]] of Object.entries(pairs)) {
    const line = away.get(fixture.slice(fixture.lastIndexOf('|') + 1));
    if (!line) continue;
    line.goals += awayGoals;
    if (awayGoals > homeGoals) line.wins++;
  }
  return [...rows].sort((a, b) =>
    (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf ||
    away.get(b.club)!.goals - away.get(a.club)!.goals || b.w - a.w ||
    away.get(b.club)!.wins - away.get(a.club)!.wins || byName(a.club, b.club));
}

/**
 * One group table: points first, then each run of level clubs in the order
 * that world uses. Pure, and a pure function of the rows and the results
 * handed in, so a harness can put a crafted table through it.
 *
 * Round 1347: `byName` is how two clubs level on everything are listed. It is
 * the device's own order (localeCompare) unless a caller hands in another, and
 * every caller before that round hands in nothing. The world's Champions League
 * (src/lib/worldCompetition.ts) hands in plain text order, because its tables
 * are derived on every read and must order the same on every device, the way
 * Release AV made the league phase table (uclLeaguePhase.ts, byText).
 */
export function sortedUclGroupTable(
  rows: TableRow[], rule: UclGroupRule, pairs?: Record<string, [number, number]>, byName: NameOrder = byLocale,
): TableRow[] {
  const byPts = [...rows].sort((a, b) => b.pts - a.pts || byName(a.club, b.club));
  const out: TableRow[] = [];
  let i = 0;
  while (i < byPts.length) {
    let j = i + 1;
    while (j < byPts.length && byPts[j].pts === byPts[i].pts) j += 1;
    const run = byPts.slice(i, j);
    if (run.length === 1) out.push(run[0]);
    else if (rule === 'leaguePhase') out.push(...byOverall(run, byName));
    else out.push(...orderHeadToHead(run, pairs ?? {}, rule, byName));
    i = j;
  }
  return out;
}

/**
 * Round 518: how many LEVEL RUNS are still waiting on a game between them.
 *
 * Shared by this file's group footnote and clubManager's league table footnote,
 * because both had the same defect independently and a third copy would drift
 * the same way. Both sorters demand that EVERY game inside a level run has been
 * played before they will read head to head (miniLeague here returns null on a
 * single missing fixture, orderLevel there sets complete to false), so counting
 * neighbouring rows understated it: three clubs level with only the OUTER pair
 * unplayed reported nothing waiting while the table beside it had already
 * fallen back to goal difference. The footnote then described a rule that was
 * not being applied, which is the Round 294 shape and worse than saying nothing.
 */
export function countWaitingLevelRuns(
  sorted: TableRow[], pairs?: Record<string, [number, number]>,
): number {
  let waiting = 0;
  for (let i = 0; i < sorted.length;) {
    let j = i + 1;
    while (j < sorted.length && sorted[j].pts === sorted[i].pts) j += 1;
    const run = sorted.slice(i, j);
    if (run.length > 1) {
      let complete = true;
      for (let a = 0; a < run.length && complete; a += 1) {
        for (let b = a + 1; b < run.length; b += 1) {
          const x = run[a].club;
          const y = run[b].club;
          if (!pairs?.[`${x}|${y}`] || !pairs?.[`${y}|${x}`]) { complete = false; break; }
        }
      }
      if (!complete) waiting += 1;
    }
    i = j;
  }
  return waiting;
}

/**
 * The line under a group table saying how level points were split, and how many
 * level GROUPS are still waiting on a game between them.
 *
 * Round 519: this block had been orphaned onto countWaitingLevelRuns when that
 * helper was inserted above the function it documents, and it still said
 * "pairs", which is the count Round 518 replaced.
 */
export function uclGroupFootnote(
  rows: TableRow[], rule: UclGroupRule, pairs?: Record<string, [number, number]>,
): string {
  if (rule === 'leaguePhase') {
    return 'Level on points splits on goal difference, then goals scored.';
  }
  const sorted = sortedUclGroupTable(rows, rule, pairs);
  const waiting = countWaitingLevelRuns(sorted, pairs);
  const pending = waiting === 0 ? ''
    : ` ${waiting} level ${waiting === 1 ? 'group has games' : 'groups have games'} still to play between them, so ${waiting === 1 ? 'it splits' : 'they split'} on goal difference for now.`;
  if (rule === 'h2h2021') return 'Tied on points? Check points, goal difference and goals in the games between those clubs. If they’re still level, check group goal difference, goals, away goals, wins and away wins. A complete tie goes by club name.' + pending;
  if (rule === 'h2hPair') return 'Tied on points? Check points, goal difference, goals and away goals between those clubs. If that leaves just two clubs tied, compare those two again. Then check group goal difference and goals. A complete tie goes by name.' + pending;
  const steps = rule === 'h2hFull'
    ? 'points, then goal difference, then goals, then away goals'
    : 'points, then goal difference, then away goals';
  return `Level on points splits on the games between the level clubs first (${steps}) once they have met twice, then overall goal difference, then goals scored.${pending}`;
}
