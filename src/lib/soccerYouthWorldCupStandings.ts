import type { YouthWorldCupGroupId, YouthWorldCupId } from '@/data/soccerYouthWorldCup2025';
import { findYouthWorldCupEdition, youthWorldCupGroupFixtures } from '@/lib/soccerYouthWorldCup';

export interface YouthWorldCupGroupResult {
  readonly id: string;
  readonly homeGoals: number;
  readonly awayGoals: number;
  readonly homeConduct: number;
  readonly awayConduct: number;
  readonly playerGoals?: number;
}

export interface YouthWorldCupStanding {
  readonly group: YouthWorldCupGroupId;
  readonly nation: string;
  readonly points: number;
  readonly wins: number;
  readonly draws: number;
  readonly losses: number;
  readonly goalsFor: number;
  readonly goalsAgainst: number;
  readonly goalDifference: number;
  readonly conduct: number;
}

type ScoredFixture = ReturnType<typeof youthWorldCupGroupFixtures>[number] & YouthWorldCupGroupResult;
type StandingComparison = (a: YouthWorldCupStanding, b: YouthWorldCupStanding) => number;
const byPoints: StandingComparison = (a, b) => b.points - a.points;
const byScoring: StandingComparison = (a, b) => b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor;
const byGroupScore: StandingComparison = (a, b) => byPoints(a, b) || byScoring(a, b);
const byPerformance: StandingComparison = (a, b) => byGroupScore(a, b) || a.conduct - b.conduct;
const wholeNonNegative = (value: number) => Number.isSafeInteger(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER / 3;

function tiedBlocks(rows: readonly YouthWorldCupStanding[], compare: StandingComparison) {
  const blocks: YouthWorldCupStanding[][] = [];
  for (const row of [...rows].sort(compare)) {
    const last = blocks.at(-1);
    if (last && compare(last[0], row) === 0) last.push(row);
    else blocks.push([row]);
  }
  return blocks;
}

function rank(
  rows: readonly YouthWorldCupStanding[],
  compare: StandingComparison,
  lots: ReadonlyMap<string, number>,
  count = rows.length,
  membershipOnly = false,
) {
  const ordered: YouthWorldCupStanding[] = [];
  for (const block of tiedBlocks(rows, compare)) {
    const remaining = count - ordered.length;
    if (remaining === 0) break;
    if (block.length > 1 && (!membershipOnly || block.length > remaining)) {
      if (!block.every(row => lots.has(row.nation))) return null;
      block.sort((a, b) => lots.get(a.nation)! - lots.get(b.nation)!);
    }
    ordered.push(...block.slice(0, remaining));
  }
  return ordered;
}

function tally(group: YouthWorldCupGroupId, nations: readonly string[], fixtures: readonly ScoredFixture[]) {
  const rows = new Map(nations.map(nation => [nation, {
    group, nation, points: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, conduct: 0,
  }]));
  for (const result of fixtures) {
    if (!rows.has(result.home) || !rows.has(result.away)) continue;
    for (const [nation, goalsFor, goalsAgainst, conduct] of [
      [result.home, result.homeGoals, result.awayGoals, result.homeConduct],
      [result.away, result.awayGoals, result.homeGoals, result.awayConduct],
    ] as const) {
      const row = rows.get(nation)!;
      const won = goalsFor > goalsAgainst;
      const drawn = goalsFor === goalsAgainst;
      row.points += won ? 3 : drawn ? 1 : 0;
      row.wins += Number(won);
      row.draws += Number(drawn);
      row.losses += Number(!won && !drawn);
      row.goalsFor += goalsFor;
      row.goalsAgainst += goalsAgainst;
      row.goalDifference += goalsFor - goalsAgainst;
      row.conduct += conduct;
    }
  }
  return rows;
}

/**
 * The Qatar U-17 editions and 2025 U-20 use the tied-sides mini-table before all-group scoring.
 * Earlier editions use overall goal difference and goals before the mini-table.
 * Both 2011 editions, both 2013 editions and the 2015 U-20 edition use lots without a conduct tiebreak.
 * U-17 also ranks each seed pool across groups.
 * FIFA U-20 World Cup regulations Art. 13 https://digitalhub.fifa.com/m/26983ccd3059721a/original/Regulations-for-the-FIFA-U20-World-Cup-Chile-2025_EN.pdf#page=22
 * FIFA U-17 World Cup regulations Art. 13 https://digitalhub.fifa.com/m/5c308779ec05eb77/original/FU17WC25-regulations_EN-1.pdf#page=25
 *
 * Give only complete fixture receipts. If a deciding tie needs lots, pass the
 * saved draw order by canonical nation, with the best draw first.
 */
export function settleYouthWorldCupGroups(
  editionId: YouthWorldCupId,
  results: readonly YouthWorldCupGroupResult[],
  lotOrder: readonly string[] = [],
) {
  const edition = findYouthWorldCupEdition(editionId);
  if (!edition) return null;
  const fixtures = youthWorldCupGroupFixtures(edition);
  const recorded = new Map(results.map(result => [result.id, result]));
  if (recorded.size !== fixtures.length || results.length !== fixtures.length) return null;
  const scored: ScoredFixture[] = [];
  for (const fixture of fixtures) {
    const result = recorded.get(fixture.id);
    if (!result || ![result.homeGoals, result.awayGoals, result.homeConduct, result.awayConduct].every(wholeNonNegative)) return null;
    const { homeGoals, awayGoals, homeConduct, awayConduct } = result;
    scored.push({ ...fixture, homeGoals, awayGoals, homeConduct, awayConduct });
  }
  const nations = new Set(edition.groups.flatMap(group => group.teams));
  const lots = new Map(lotOrder.map((nation, index) => [nation, index]));
  if (lots.size !== lotOrder.length || !lotOrder.every(nation => nations.has(nation))) return null;

  const tables: { group: YouthWorldCupGroupId; rows: YouthWorldCupStanding[] }[] = [];
  const groupTie = edition.year < 2025 ? byGroupScore : byPoints;
  const performance = edition.year === 2011 || edition.year === 2013 || editionId === 'u20-2015' ? byGroupScore : byPerformance;
  for (const group of edition.groups) {
    const matches = scored.filter(fixture => fixture.group === group.id);
    const rows = [...tally(group.id, group.teams, matches).values()];
    const ranked: YouthWorldCupStanding[] = [];
    for (const block of tiedBlocks(rows, groupTie)) {
      if (block.length === 1) {
        ranked.push(block[0]);
        continue;
      }
      const mini = tally(group.id, block.map(row => row.nation), matches);
      const resolved = rank(block, (a, b) => {
        const headA = mini.get(a.nation)!;
        const headB = mini.get(b.nation)!;
        return byGroupScore(headA, headB) || performance(a, b);
      }, lots);
      if (!resolved) return null;
      ranked.push(...resolved);
    }
    tables.push({ group: group.id, rows: ranked });
  }

  const groupFinishes = tables.map(({ group, rows }) => ({ group, teams: rows.map(row => row.nation) }));
  const rankedThirds = rank(tables.map(table => table.rows[2]), performance, lots,
    edition.bestThirdPlaces, edition.roundOf === 16);
  if (!rankedThirds) return null;
  const bestThirdGroups = rankedThirds.map(row => row.group);
  if (editionId !== 'u17-2025' && editionId !== 'u17-2026') return { editionId, tables, groupFinishes, bestThirdGroups };

  const rankedWinners = rank(tables.map(table => table.rows[0]), byPerformance, lots);
  const rankedRunnersUp = rank(tables.map(table => table.rows[1]), byPerformance, lots);
  return rankedWinners && rankedRunnersUp
    ? { editionId, tables, groupFinishes, bestThirdGroups, rankedWinners, rankedRunnersUp, rankedThirds }
    : null;
}
