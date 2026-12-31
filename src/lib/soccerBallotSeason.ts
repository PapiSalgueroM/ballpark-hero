import type { BallonDorResult, SeasonRecord } from './soccerCareerEngine';
import { clubKeyOf } from '@/data/clubRivalries';
import { readCareerPlayedLeague } from './soccerCareerClubGoals';
import { playedLeagueOwnResults, playedLeagueRates } from './soccerCareerPlayedLeague';

const label = (date: string) => new Date(date + 'T00:00Z').toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

// Only read the schedule from this season and its validated saved format.
// Years in the ballot are season identifiers, not ceremony timestamps.
export function ballotSchedule(row: SeasonRecord) {
  const datedFrench = row.playedLeague?.league === 'Ligue 1'
    && (row.year === 2019 || row.playedLeague.frenchCalendar === 'ligue-1-v1');
  if (!row.playedLeague?.book && !datedFrench) return;
  const book = readCareerPlayedLeague(row);
  if (!book || (!book.book && !datedFrench)) return;
  const games = playedLeagueOwnResults(book);
  if (games.length !== book.player.appearances.length || games.some(g => !g.date)) return;
  const appearances = games.filter(g => g.appearance);
  if (row.leagueApps !== appearances.length || !(row.apps >= appearances.length)) return;
  return {
    league: book.league, start: label(games[0].date!), end: label(games.at(-1)!.date!), apps: appearances.length,
    ...(appearances.length ? { first: label(appearances[0].date!), last: label(appearances.at(-1)!.date!) } : {}),
  };
}

/** Explain a close finish from the final scores, including any Standard bonus. */
export function fourthPlaceReview(night: BallonDorResult) {
  const [winner, , third, player] = night.nominees;
  const vote = night.vote;
  if (night.playerRank !== 4 || !vote?.eligible || !player?.isPlayer || !third || !winner
    || ![winner.assists, winner.rolePoints, winner.points, third.points, third.assists, third.rolePoints, player.points].every(Number.isFinite)
    || !Array.isArray(winner.trophies) || third.points < player.points || winner.points < third.points) return;
  const lead = winner.points - player.points;
  const positionGain = Math.max(0, winner.rolePoints! - winner.goals - winner.assists! / 2);
  const more = vote.goals > winner.goals && vote.assists > winner.assists!
    && new Set(vote.trophies).size > new Set(winner.trophies).size;
  const podium = third.points - player.points;
  const points = (n: number) => n + (n === 1 ? ' point' : ' points');
  return {
    lead: lead ? winner.name + ' won with ' + winner.points + ' points, ' + points(lead) + ' ahead of you.'
      : 'You matched the winning score of ' + player.points + '.',
    totals: more ? 'You had more goals, assists and trophies than ' + winner.name + '.' : undefined,
    role: positionGain ? 'The ' + winner.position + ' position score gave ' + winner.name + ' ' + points(positionGain)
      + ' more than goals and assists alone.' : undefined,
    podium: podium ? third.name + ' took third by ' + points(podium) + '.'
      : 'You and ' + third.name + ' both scored ' + player.points + '. On a tie, the player already on the list keeps third.',
  };
}

/** Same saved opponents and neutral match rates as a league tiebreak.
 * Compare every club against each of its opponents once. Never substitute
 * today's ratings into the score of a historical season. */
export function ballotLeague(row: SeasonRecord) {
  if (!row.playedLeague) return;
  const league = readCareerPlayedLeague(row);
  if (!league) return;
  const { members } = league;
  const count = members.length - 1;
  const teams = members.map(({ club }) => ({ club, scored: 0, allowed: 0 }));
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j <= count; j++) {
      const [a, b] = playedLeagueRates(league, [i, j], true);
      teams[i].scored += a;
      teams[i].allowed += b;
      teams[j].scored += b;
      teams[j].allowed += a;
    }
  }
  const rows = teams.map(t => ({ club: t.club, scored: t.scored / count, allowed: t.allowed / count,
    net: Math.round(100 * (t.scored - t.allowed) / count) }));
  const clubs = rows.map(t => ({ ...t, rank: 1 + rows.filter(r => r.net > t.net).length }));
  const own = clubs.find(t => t.club === row.club);
  if (!own) return;
  return { name: league.league, own, clubs, mean: clubs.reduce((sum, t) => sum + t.scored, 0) / members.length };
}

// A finalist's club is the one saved at the ceremony, even after a transfer.
// The game records scores, not individual jurors or a finite pool of votes.
export function ballotField(night: BallonDorResult, season?: SeasonRecord) {
  const rows = night.nominees;
  const player = rows.find(n => n.isPlayer);
  const key = (club?: string) => typeof club === 'string' && !Object.prototype.hasOwnProperty.call(Object.prototype, club) && clubKeyOf(club);
  const matches = season?.type === 'playing' && season.year === night.year && key(season.club)
    && (!player || key(player.club) === key(season.club));
  const seasonRow = matches ? season : undefined;
  const club = player?.club || seasonRow?.club;
  const keepers = rows.filter(n => n.position === 'GK');
  const team = key(club) ? rows.filter(n => key(n.club) === key(club)) : [];
  const total = team.reduce((sum, n) => sum + n.points, 0);
  return { seasonRow, club, team, keepers, total };
}
