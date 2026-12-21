import type { BallonDorResult } from './soccerCareerEngine';
import { BALLOT_HONOURS, calcBdorPoints, honourPoints } from './soccerBallonVote';

type ScoreLine = {
  goals: number;
  assists: number;
  rolePoints: number;
  trophies: string[];
  points: number;
};
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const whole = (value: unknown, maximum: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= maximum;
const score = (value: unknown): value is number => typeof value === 'number' && whole(value * 2, 2000);
const validRank = (value: unknown): value is number | null => value === null || (whole(value, 30) && value > 0);

function scoreLine(row: unknown): ScoreLine | null {
  if (!object(row) || !whole(row.goals, 500) || !whole(row.assists, 500)
      || !whole(row.rolePoints, 58) || !score(row.points) || !Array.isArray(row.trophies)
      || row.trophies.length > 20 || !row.trophies.every(t =>
        typeof t === 'string' && Object.prototype.hasOwnProperty.call(BALLOT_HONOURS, t))) return null;
  return { goals: row.goals, assists: row.assists, rolePoints: row.rolePoints,
    trophies: [...new Set<string>(row.trophies)], points: row.points };
}

function raw(line: ScoreLine) {
  return calcBdorPoints(line.goals, line.assists, line.trophies, line.rolePoints);
}

// Incoming reports can be old or malformed. Check both recorded scores before
// describing a dispute. The same allowlist strips all names on the way out.
function readComparison(value: unknown) {
  if (!object(value) || !whole(value.year, 9999) || value.year < 1800 ||
      typeof value.competitive !== 'boolean' || !whole(value.against, 10) || !value.against ||
      !validRank(value.rank) || value.rank === value.against) return null;
  const you = scoreLine(value.you);
  const rival = scoreLine(value.rival);
  if (!you || !rival || rival.points !== raw(rival)) return null;
  const bonus = you.points - raw(you);
  if (bonus < 0 || (bonus > 0 && (value.competitive || value.rank === null || value.rank > 3))) return null;
  const higher = value.rank !== null && value.rank < value.against;
  if (higher !== (you.points > rival.points)) return null;
  return { year: value.year, competitive: value.competitive, rank: value.rank, against: value.against, you, rival };
}

export function ballotComparison(night: BallonDorResult, against: number) {
  if (!night.vote?.eligible || !Array.isArray(night.nominees)) return null;
  const rival = night.nominees[against - 1];
  const own = night.nominees.find(n => n.isPlayer);
  if (!rival || rival.isPlayer) return null;
  const comparison = readComparison({
    year: night.year, competitive: night.vote.competitive, rank: night.playerRank, against,
    you: { ...night.vote, points: own?.points ?? night.playerPoints }, rival,
  });
  if (!comparison || raw(comparison.you) !== night.playerPoints ||
      (comparison.you.points !== night.playerPoints && !own?.protection)) return null;
  return comparison;
}

export function ballotSummary(value: unknown) {
  const card = readComparison(value);
  if (!card) return null;
  const line = (r: ScoreLine) => {
    const honours = honourPoints(r.trophies);
    const bonus = r.points - raw(r);
    return r.goals + ' goals, ' + r.assists + ' assists, ' + (raw(r) - honours) + ' performance + ' +
      honours + ' honours' + (bonus ? ' + ' + bonus + ' Standard bonus' : '') + ' = ' + r.points;
  };
  return ['Ballon d’Or ' + card.year, card.competitive ? 'Competitive' : 'Standard',
    'Player ' + (card.rank === null ? 'outside top 30' : '#' + card.rank), line(card.you),
    'Compared with #' + card.against, line(card.rival)].join(' · ');
}

// Count the smallest number of extra whole goals or assists to overtake
// the selected score. A position grade can outweigh attacking production.
export function scoringGap(you: ScoreLine, rivalPoints: number) {
  if (raw(you) > rivalPoints) return { goals: 0, assists: 0 };
  const attackNeeded = rivalPoints - honourPoints(you.trophies) - (you.goals + you.assists / 2);
  return { goals: Math.floor(attackNeeded) + 1, assists: Math.floor(attackNeeded * 2) + 1 };
}
