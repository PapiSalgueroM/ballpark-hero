import type { CareerState } from '@/lib/clubManager';

/** Read the deciding method only when the saved match and bracket confirm each other. */
export function domesticCupShootoutAt(
  career: Pick<CareerState, 'week' | 'calendar' | 'resultLog' | 'clubName' | 'cupBracket' | 'cupDraw'>,
  week: number | null,
): boolean {
  if (week === null || week < 0 || week >= career.week) return false;
  const entry = career.calendar[week];
  const round = entry?.cupRound;
  if (entry?.type !== 'cup' || !round || !Array.isArray(career.resultLog) || !Array.isArray(career.cupBracket)) return false;
  const results = career.resultLog.filter(row => row?.week === week);
  const ties = career.cupBracket.filter(tie => tie?.round === round && tie.mine === true);
  if (results.length !== 1 || ties.length !== 1) return false;
  const [result] = results;
  const [tie] = ties;
  const opponent = tie.home === career.clubName ? tie.away : tie.away === career.clubName ? tie.home : undefined;
  const goals = tie.homeGoals;
  if (!opponent || opponent === career.clubName || result.opp !== opponent || career.cupDraw?.[round] !== opponent
    || (result.competition !== undefined && result.competition !== 'cup')
    || tie.pens !== true || goals === null || !Number.isSafeInteger(goals) || goals < 0
    || tie.awayGoals !== goals || result.score !== `${goals}-${goals}`) return false;
  return (tie.winner === career.clubName && result.res === 'W') || (tie.winner === opponent && result.res === 'L');
}
