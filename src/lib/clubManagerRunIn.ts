import { careerRoundPairs, leagueRounds, leagueRulesOf, type CareerState, type TableRow } from './clubManager';
import { isHistoricEra } from './clubManagerEras';
import { sameLeagueMembers } from './clubManagerMembership';

const outcomes = [
  { result: 'Win', own: 3, other: 0 },
  { result: 'Draw', own: 1, other: 1 },
  { result: 'Loss', own: 0, other: 3 },
] as const;

export const gamesPlayed = (row: TableRow) => row.w + row.d + row.l;

function finalDayScenarios(club: string, points: number, places: number, rows: TableRow[], fixtures: [string, string][]) {
  const scores = new Map(rows.map(row => [row.club, row.pts]));
  const clubs = fixtures.flat();
  if (clubs.length !== rows.length || new Set(clubs).size !== rows.length || !clubs.every(name => scores.has(name))) return null;
  const own = fixtures.find(pair => pair.includes(club));
  if (!own) return null;
  const opponent = own[0] === club ? own[1] : own[0];
  const scenarios = outcomes.map(({ result, own: earned, other }) => {
    const target = points + earned;
    const opponentPoints = scores.get(opponent)! + other;
    let above = Number(opponentPoints > target);
    let levelOrAbove = Number(opponentPoints >= target);
    const watch: string[] = [];
    for (const pair of fixtures) {
      if (pair === own) continue;
      const [home, away] = pair;
      const finishes = outcomes.map(outcome => [scores.get(home)! + outcome.own, scores.get(away)! + outcome.other]);
      // Both clubs share one match. They cannot both earn three points.
      const leastAhead = Math.min(...finishes.map(finish => finish.filter(p => p > target).length));
      const mostLevelOrAhead = Math.max(...finishes.map(finish => finish.filter(p => p >= target).length));
      above += leastAhead;
      levelOrAbove += mostLevelOrAhead;
      if (leastAhead !== mostLevelOrAhead) watch.push(`${home} v ${away}`);
    }
    const verdict = levelOrAbove < places ? 'above' as const : above >= places ? 'below' as const : 'open' as const;
    return { result, points: target, verdict, watch: verdict === 'open' ? watch : [] };
  });
  return { opponent, scenarios };
}

/** Read the managed club's sorted table. Nothing here changes a fixture or a save. */
export function premierRunIn(career: CareerState, rows: TableRow[], leagueId: string) {
  if (rows.length !== 20 || career.leagueClubs.length !== rows.length) return null;
  if (isHistoricEra(career.eraId)) {
    // Older single-division careers do not drop clubs. Only the two
    // divisions in the actual save can put the managed club at risk.
    const top = career.leagueOverrides?.[leagueId];
    const lower = career.leagueOverrides?.['championship' + career.startYear];
    if (career.historicalEnglishPyramid !== 1 || leagueId !== 'premier' + career.startYear
      || career.eraId !== 'era' + career.startYear || !top || lower?.length !== 24
      || new Set([...top, ...lower]).size !== 44 || !sameLeagueMembers(top, career.leagueClubs)
      || !sameLeagueMembers(rows.map(r => r.club), top)) return null;
  } else if (leagueId !== 'premier') return null;
  const index = rows.findIndex(row => row.club === career.clubName);
  if (index < 0) return null;
  const total = leagueRounds(rows.length);
  const leftFor = (row: TableRow) => total - gamesPlayed(row);
  if (rows.some(row => leftFor(row) < 0 || leftFor(row) > 5)) return null;
  const mine = rows[index];
  const left = leftFor(mine);
  const places = rows.length - leagueRulesOf('premier').drop;
  const rivals = rows.filter(row => row.club !== mine.club);
  const ceiling = (row: TableRow) => row.pts + leftFor(row) * 3;
  const finished = rows.every(row => leftFor(row) === 0);
  const aboveLine = index < places;
  const status: 'finishedAbove' | 'finishedBelow' | 'secured' | 'out' | 'above' | 'below' = finished ? (aboveLine ? 'finishedAbove' : 'finishedBelow')
    : rivals.filter(row => ceiling(row) >= mine.pts).length < places ? 'secured'
    : rivals.filter(row => row.pts > ceiling(mine)).length >= places ? 'out'
    : aboveLine ? 'above' : 'below';
  if (index < places - 3 && (status === 'secured' || status === 'finishedAbove')) return null;
  const open = status === 'above' || status === 'below';
  const watched = open ? (aboveLine
    ? rows.slice(places).filter(row => ceiling(row) >= mine.pts).sort((a, b) => ceiling(b) - ceiling(a))[0]
    : rows[places - 1]) ?? null : null;
  const boundary = aboveLine ? rows[places] : rows[places - 1];
  const gap = open ? { club: boundary.club, position: aboveLine ? places + 1 : places, points: mine.pts - boundary.pts } : null;
  const otherSide = index === places ? rows[places - 1] : index === places - 1 ? rows[places] : null;
  let tiebreak = '';
  if (finished && otherSide?.pts === mine.pts) {
    const higher = aboveLine ? mine : otherSide;
    const lower = aboveLine ? otherSide : mine;
    const higherDifference = higher.gf - higher.ga;
    const lowerDifference = lower.gf - lower.ga;
    if (higherDifference !== lowerDifference) {
      tiebreak = `Goal difference put ${higher.club} above ${lower.club} (${higherDifference} to ${lowerDifference}).`;
    } else if (higher.gf !== lower.gf) {
      tiebreak = `${higher.club} finished ahead of ${lower.club} on goals scored (${higher.gf} to ${lower.gf}).`;
    }
  }
  const remaining = career.calendar.slice(career.week).filter(entry => entry.type === 'league');
  const lastRound = remaining[0];
  const finalDay = open && remaining.length === 1 && lastRound.round === total - 1 && rows.every(row => leftFor(row) === 1)
    ? finalDayScenarios(mine.club, mine.pts, places, rows, careerRoundPairs(career, lastRound.round, career.leagueClubs, leagueId))
    : null;
  return { position: index + 1, points: mine.pts, left, status, watched, gap, tiebreak, opponent: finalDay?.opponent ?? null, scenarios: finalDay?.scenarios ?? [] };
}
