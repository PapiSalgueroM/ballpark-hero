import type { BallonDorNominee, BallonDorResult, CareerState, SeasonRecord } from './soccerCareerEngine';
import { calcBdorPoints } from './soccerBallonVote';

export type RecordedBallot = BallonDorResult & { rules: 1; vote: NonNullable<BallonDorResult['vote']> };

function score(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function validLine(line: BallonDorNominee | RecordedBallot['vote']) {
  return score(line.goals) && score(line.assists) && score(line.rolePoints)
    && Array.isArray(line.trophies) && line.trophies.every(t => typeof t === 'string');
}

function validCandidate(row: BallonDorNominee) {
  if (!row || !validLine(row) || !score(row.points) || typeof row.isPlayer !== 'boolean'
    || ![row.name, row.club, row.position, row.nationality].every(field => typeof field === 'string')) return false;
  const stats = row.performance;
  return (row.protection === undefined || row.protection === 'dominant' || row.protection === 'podium')
    && (stats === undefined || (stats && score(stats.apps) && score(stats.rating)
      && (stats.cleanSheets === undefined || score(stats.cleanSheets))));
}

/** Keep the rank when an old or damaged save has no trustworthy breakdown.
 * Never simulate an opponent again or use current club data to reconstruct a season. */
function matches(row: SeasonRecord, night?: BallonDorResult | null): night is BallonDorResult & Pick<RecordedBallot, 'vote'> {
  if (row.type !== 'playing' || !night?.vote || row.year !== night.year || row.ballonDorRank !== night.playerRank
    || row.ballonDor !== (night.playerRank === 1) || !score(night.playerPoints)
    || !Array.isArray(night.nominees) || night.nominees.length !== 10) return false;
  const { vote, nominees, playerRank } = night;
  if (!validLine(vote) || typeof vote.eligible !== 'boolean' || typeof vote.competitive !== 'boolean'
    || (playerRank !== null && (!Number.isInteger(playerRank) || playerRank < 1 || playerRank > 30))
    || night.playerNominated !== (playerRank !== null && playerRank <= 10)
    || (!vote.eligible && playerRank !== null)) return false;
  const own = calcBdorPoints(vote.goals, vote.assists, vote.trophies, vote.rolePoints);
  if (night.playerPoints !== (vote.eligible ? own : 0)) return false;
  return nominees.every((n, i) => {
    if (!validCandidate(n) || n.isPlayer !== (i + 1 === playerRank) || (i > 0 && nominees[i - 1].points < n.points)) return false;
    const raw = calcBdorPoints(n.goals, n.assists!, n.trophies, n.rolePoints);
    if (n.isPlayer && (n.goals !== vote.goals || n.assists !== vote.assists || n.rolePoints !== vote.rolePoints || raw !== own)) return false;
    return n.protection ? n.isPlayer && !vote.competitive && n.points > raw : n.points === raw;
  });
}

export function readBallonVote(row: SeasonRecord): RecordedBallot | null {
  const night = row.ballonVote;
  return night?.rules === 1 && matches(row, night) ? night : null;
}

/** Called on the new state, at the point where both ceremony paths dismiss
 * the pending night. Keep the comparison, leave out speech and generator data. */
export function archiveBallonVote(state: CareerState) {
  const row = state.seasons.at(-1);
  const night = state.pendingBallonDor;
  if (state.phase !== 'ballon_dor' || !row || !matches(row, night) || readBallonVote(row)) return;
  const { year, playerPoints, playerRank, playerNominated, vote } = night;
  const ballonVote: RecordedBallot = {
    rules: 1, year, playerRank, playerPoints, playerNominated,
    vote: { ...vote, trophies: [...vote.trophies] },
    nominees: night.nominees.map(n => ({
      name: n.name, nationality: n.nationality, club: n.club, position: n.position, isPlayer: n.isPlayer,
      goals: n.goals, assists: n.assists, rolePoints: n.rolePoints, points: n.points, trophies: [...n.trophies],
      ...(n.performance && { performance: { ...n.performance } }),
      ...(n.protection && { protection: n.protection }),
      ...(n.isCareerRival && { isCareerRival: true }),
    })),
  };
  state.seasons = [...state.seasons.slice(0, -1), { ...row, ballonVote }];
}
