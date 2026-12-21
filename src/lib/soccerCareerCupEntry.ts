import type { CareerState, ClubData, SeasonRecord } from './soccerCareerEngine';
import { clubCupFor } from './soccerCareerContinental';
import { clubKeyOf, PYRAMIDS, readLeagueWorldSeason } from './soccerCareerLeagueWorld';
import { readCareerPlayedLeague } from './soccerCareerClubGoals';
import { playedLeagueFinalOrder } from './soccerCareerPlayedLeague';
import { savedClubCampaign } from './soccerSeasonCompetitions';
import { verifiedContinentalFinalKick } from './soccerCareerContinentalShootout';
import { periodFor } from './uclFormatHistory';

type Club = Pick<ClubData, 'name' | 'league' | 'tier' | 'country'>;
type History = Pick<CareerState, 'seasons' | 'lastUCLResult'>;
type Entry = {
  status: 'in' | 'out' | 'draw';
  reason: 'holders' | 'champions' | 'table' | 'absent' | 'tier' | 'draw' | 'unavailable';
  rank?: number;
  league?: string;
};

// Only the club that won this final carries the berth, even if the player
// signs for the other finalist. Never infer a winner from a trophy count.
function europeanWinner(history: History, row: SeasonRecord): string | undefined {
  if (row.type !== 'playing' || typeof row.club !== 'string' || !row.club.trim()) return;
  const run = savedClubCampaign(history, row);
  if (run?.cup !== 'ucl' || run.qualified !== true || run.competition !== periodFor(row.year).name
    || run.matches.filter(game => game.round === 'Final').length !== 1) return;
  const final = run.matches.at(-1);
  if (!final || final.round !== 'Final' || final.leg !== 1 || final.home !== false
    || !final.opponent.trim() || final.opponent === 'Unknown FC' || clubKeyOf(final.opponent) === clubKeyOf(row.club)
    || final.aggFor !== final.goalsFor || final.aggAgainst !== final.goalsAgainst
    || final.won !== row.championsLeague || run.result !== (final.won ? 'Winner' : 'Final')) return;
  if (final.decidedBy === 'penalties') {
    const { pensFor: scored, pensAgainst: conceded } = final;
    if (final.goalsFor !== final.goalsAgainst || scored === undefined || conceded === undefined
      || !Number.isSafeInteger(scored) || !Number.isSafeInteger(conceded) || Math.min(scored, conceded) < 0
      || scored === conceded || final.won !== (scored > conceded)
      || (run.finalKick !== undefined && !verifiedContinentalFinalKick(run, row.year, row.club))) return;
  } else if ((final.decidedBy !== 'aggregate' && final.decidedBy !== 'extraTime')
    || final.goalsFor === final.goalsAgainst || final.won !== (final.goalsFor > final.goalsAgainst)) return;
  return final.won ? row.club : final.opponent;
}

function europeanEntry(history: History, year: number, club: Club): Entry | undefined {
  const prior = history.seasons.at(-1);
  if (!prior || prior.year !== year - 1 || prior.type !== 'playing'
    || typeof prior.club !== 'string' || typeof club.name !== 'string' || !club.name.trim()) return;
  const own = clubKeyOf(club.name);
  const winner = europeanWinner(history, prior);
  if (winner && clubKeyOf(winner) === own) return { status: 'in', reason: 'holders' };
  if (prior.playedLeague) {
    const league = readCareerPlayedLeague(prior);
    const order = league?.league === 'Premier League' && playedLeagueFinalOrder(league);
    if (!order) return;
    const index = order.findIndex(name => clubKeyOf(name) === own);
    if (index >= 0) return { status: index < 4 ? 'in' : 'out', reason: 'table', rank: index + 1 };
    if (club.league === 'Premier League' || club.league === 'Championship') return { status: 'out', reason: 'absent' };
    return;
  }
  // The quick annual simulation stores the champion but no complete
  // finishing order. Member order must never be interpreted as a table.
  const world = readLeagueWorldSeason(prior);
  if (world && PYRAMIDS.some(pair => pair.upper === world.league) && clubKeyOf(world.champion) === own
    && (clubKeyOf(prior.club) !== own || (prior.leagueTitle === true && prior.leagueFinish === 1))) {
    return { status: 'in', reason: 'champions', league: world.league };
  }
}

export function currentCupClub(career: CareerState): Club {
  return { name: career.currentClub, country: career.currentClubCountry, tier: career.currentClubTier, league: career.currentLeague };
}

/** One decision for the transfer market, press room, playable final and simulation.
 * A draw still uses the engine's existing tier and stage probabilities. */
export function clubCupEntry(history: History, year: number, club: Club) {
  const cup = clubCupFor(club.country ?? '', year);
  const competition = cup?.cup === 'ucl' ? periodFor(year).name : cup?.period?.name;
  let entry: Entry;
  if (!cup) entry = { status: 'out', reason: 'unavailable' };
  else {
    const earned = cup.cup === 'ucl' ? europeanEntry(history, year, club) : undefined;
    entry = earned ?? (club.tier > 2 ? { status: 'out', reason: 'tier' } : { status: 'draw', reason: 'draw' });
  }
  return { ...entry, cup, competition };
}

export function canEnterEuropeanCup(career: CareerState, year: number): boolean {
  const entry = clubCupEntry(career, year, currentCupClub(career));
  return entry.cup?.cup === 'ucl' && entry.status !== 'out';
}

export function playedLeagueChampionsLeagueEntry(state: CareerState, year: number): boolean | null {
  if (!state.seasons.at(-1)?.playedLeague) return null;
  const entry = europeanEntry(state, year, currentCupClub(state));
  return entry ? entry.status === 'in' : null;
}

export function entryReason(entry: Entry, tier: number) {
  switch (entry.reason) {
    case 'holders': return 'Defending champions';
    case 'champions': return `${entry.league} champions`;
    case 'table': return `Premier League finish · ${entry.rank} of 20 · Top four qualify`;
    case 'absent': return 'Outside the previous Premier League field';
    case 'tier': return `Tier ${tier} · No automatic place or qualifying draw`;
    case 'draw': return `Tier ${tier} · Qualification simulated during the season`;
    case 'unavailable': return 'No competition is simulated here this season';
  }
}
