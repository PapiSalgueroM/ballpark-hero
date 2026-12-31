import { recordWorldAttempts, type ClubWorldAttempts } from './soccerClubWorldAttempts';
import { keyedRng } from './keyedRng';
import { shootoutScore, simulateShootout } from './soccerCareerCupMoments';
import { shuffled } from './keyedShuffle';
import { playerMatchStats, poissonGoals, type PlayerForm } from './soccerInternational';
import { clubKeyOf } from '../data/clubRivalries';

// The final draw includes LAFC after the qualification playoff. Auckland City and Auckland FC are separate clubs.
// https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/teams-dates-venue-groups-draw-matches-tickets
// https://www.skysports.com/football/news/11095/13270883/club-world-cup-2025-fixtures-uk-kick-off-times-chelsea-man-city-schedule-and-final-date
export const CLUB_WORLD_CUP_2025_GROUPS = {
  A: ['Palmeiras', 'Porto', 'Al Ahly', 'Inter Miami'],
  B: ['PSG', 'Atletico Madrid', 'Botafogo', 'Seattle Sounders'],
  C: ['Bayern Munich', 'Auckland City', 'Boca Juniors', 'Benfica'],
  D: ['Flamengo', 'Esperance', 'Chelsea', 'LAFC'],
  E: ['River Plate', 'Urawa Red Diamonds', 'Monterrey', 'Inter Milan'],
  F: ['Fluminense', 'Dortmund', 'Ulsan HD', 'Mamelodi Sundowns'],
  G: ['Man City', 'Wydad Casablanca', 'Al Ain', 'Juventus'],
  H: ['Real Madrid', 'Al Hilal', 'Pachuca', 'Red Bull Salzburg'],
} as const;

type Group = keyof typeof CLUB_WORLD_CUP_2025_GROUPS;
export type ClubWorldCupDraw = Record<Group, readonly [string, string, string, string]>;
type Stage = 'Group' | 'Round of 16' | 'Quarterfinal' | 'Semifinal' | 'Final';
type Score = { homeGoals: number; awayGoals: number };
type GroupRow = { club: string; played: number; points: number; gf: number; ga: number };
type Match = Score & {
  home: string; away: string; stage: Stage; group?: Group; extraTime?: Score; penalties?: string; winner?: string;
  // 0 is the home team on the bracket. The player's club can be either side.
  shootout?: { first: 0 | 1; kicks: string };
  attempts?: ClubWorldAttempts;
};
type DecidedMatch = Match & { winner: string };
type PlayerMatch = ReturnType<typeof playerMatchStats> & { cleanSheet: boolean };
type SeasonStats = { apps: number; goals: number; assists: number; cleanSheets: number; rating: number };

export interface ClubWorldCupCampaign {
  edition: 2025;
  club: string;
  group: Group;
  table: GroupRow[];
  matches: (Match & { player?: PlayerMatch })[];
  result: Stage | 'Winner';
  champion: string;
  apps: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  annualRating?: number;
}

function groupTotals(clubs: readonly string[], matches: readonly Match[]) {
  const members = new Set(clubs);
  return new Map(clubs.map(club => {
    const row: GroupRow = { club, played: 0, points: 0, gf: 0, ga: 0 };
    for (const match of matches) {
      const isHome = match.home === club;
      if (!isHome && match.away !== club || !members.has(isHome ? match.away : match.home)) continue;
      const forGoals = isHome ? match.homeGoals : match.awayGoals;
      const against = isHome ? match.awayGoals : match.homeGoals;
      row.played++;
      row.points += forGoals > against ? 3 : forGoals === against ? 1 : 0;
      row.gf += forGoals;
      row.ga += against;
    }
    return [club, row];
  }));
}

const goalsOrder = (a: GroupRow, b: GroupRow) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
const tableOrder = (a: GroupRow, b: GroupRow) => b.points - a.points || goalsOrder(a, b);

function splitTies(rows: GroupRow[], compare: (a: GroupRow, b: GroupRow) => number) {
  const ties: GroupRow[][] = [];
  for (const row of rows.sort(compare)) {
    const last = ties.at(-1);
    if (last && compare(last[0], row) === 0) last.push(row);
    else ties.push([row]);
  }
  return ties;
}

// The rules repeat head-to-head for any smaller tied subset. Fully level clubs draw lots here.
// https://www.fifa.com/en/articles/group-stage-who-will-qualify-permutations
function rankGroup(clubs: readonly string[], matches: readonly Match[], seed: string) {
  const rankTied = (rows: GroupRow[]): GroupRow[] => {
    if (rows.length < 2) return rows;
    const mini = groupTotals(rows.map(row => row.club), matches);
    const ties = splitTies(rows, (a, b) => tableOrder(mini.get(a.club)!, mini.get(b.club)!));
    if (ties.length > 1) return ties.flatMap(rankTied);
    return shuffled(rows, keyedRng(seed)).sort(goalsOrder);
  };
  return splitTies([...groupTotals(clubs, matches).values()], (a, b) => b.points - a.points).flatMap(rankTied);
}

// Slots 49 to 63 follow the published 2025 bracket.
// https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/knockout-stage-bracket-play-offs-match-schedule
const lastSixteen: [Group, Group][] = [['A', 'B'], ['C', 'D'], ['B', 'A'], ['D', 'C'], ['E', 'F'], ['G', 'H'], ['H', 'G'], ['F', 'E']];
export function simulateClubWorldCup2025(seed: string, tierOf: (club: string) => number) {
  return simulateClubWorldCup(2025, CLUB_WORLD_CUP_2025_GROUPS, seed, tierOf);
}

export function simulateClubWorldCup(year: number, groups: ClubWorldCupDraw, seed: string, tierOf: (club: string) => number) {
  const matches: Match[] = [];
  const play = (home: string, away: string, stage: Stage, group?: Group) => {
    const random = keyedRng(`club-world-cup|${year}|${seed}|${stage}|${home}|${away}`);
    const edge = (tierOf(away) - tierOf(home)) * 0.22;
    const score = (length: number) => ({
      homeGoals: poissonGoals(Math.max(0.2, 1.35 + edge) * length, random),
      awayGoals: poissonGoals(Math.max(0.2, 1.35 - edge) * length, random),
    });
    const match: Match = { home, away, stage, ...score(1) };
    if (group) match.group = group;
    if (stage !== 'Group') {
      let margin = match.homeGoals - match.awayGoals;
      if (margin === 0) {
        match.extraTime = score(1 / 3);
        margin = match.extraTime.homeGoals - match.extraTime.awayGoals;
      }
      if (margin === 0) match.penalties = random() < 0.5 ? home : away;
      match.winner = match.penalties ?? (margin > 0 ? home : away);
    }
    matches.push(match);
    return match;
  };
  const tables = {} as Record<Group, GroupRow[]>;
  for (const group of Object.keys(groups) as Group[]) {
    const clubs: readonly string[] = groups[group];
    const fixtures = clubs.flatMap((home, i) => clubs.slice(i + 1).map(away => play(home, away, 'Group', group)));
    tables[group] = rankGroup(clubs, fixtures, `club-world-cup|${year}|${seed}|${group}|lots`);
  }
  const winners = (pairs: [number, number][], preceding: DecidedMatch[], stage: Stage) => pairs.map(([a, b]) => (
    play(preceding[a].winner, preceding[b].winner, stage) as DecidedMatch
  ));
  const round16 = lastSixteen.map(([a, b]) => play(tables[a][0].club, tables[b][1].club, 'Round of 16') as DecidedMatch);
  const quarterfinals = winners([[4, 5], [0, 1], [2, 3], [6, 7]], round16, 'Quarterfinal');
  const semifinals = winners([[0, 1], [2, 3]], quarterfinals, 'Semifinal');
  const [final] = winners([[0, 1]], semifinals, 'Final');
  return { tables, matches, champion: final.winner };
}

export function clubWorldCup2025TeamCampaign(
  club: string, seed: string, tierOf: (club: string) => number,
  record?: (tournament: ReturnType<typeof simulateClubWorldCup2025>) => void,
): Omit<ClubWorldCupCampaign, 'apps' | 'goals' | 'assists' | 'cleanSheets' | 'annualRating'> | undefined {
  const enteredClub = Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat().find(entrant => clubKeyOf(entrant) === clubKeyOf(club));
  if (!enteredClub) return;
  const group = (Object.keys(CLUB_WORLD_CUP_2025_GROUPS) as Group[]).find(key => (CLUB_WORLD_CUP_2025_GROUPS[key] as readonly string[]).includes(enteredClub));
  if (!group) return;
  const tournament = simulateClubWorldCup2025(seed, tierOf);
  record?.(tournament);
  const matches = tournament.matches.filter(match => match.home === enteredClub || match.away === enteredClub);
  return { edition: 2025, club: enteredClub, group, table: tournament.tables[group], matches, champion: tournament.champion,
    result: tournament.champion === enteredClub ? 'Winner' : matches.at(-1)!.stage };
}

// Generate only while settling this tournament. The existing bracket chooses
// the winner. Assign the two columns of an independent shootout to the teams
// so that both clubs keep that result, including when the away team wins.
function recordShootout(match: Match, seed: string): Match {
  if (!match.penalties) return match;
  const random = keyedRng(`club-world-cup|2025|${seed}|${match.stage}|${match.home}|${match.away}|shootout`);
  const { kicks, score } = simulateShootout(random);
  const homeFirst = (score[0] > score[1]) === (match.penalties === match.home);
  return { ...match, shootout: { first: homeFirst ? 0 : 1, kicks } };
}

// A missing or inconsistent optional replay cannot overturn an otherwise
// valid campaign or replace the winner saved by an earlier version.
export function clubWorldShootout(match: Match) {
  const record = match.shootout;
  const extra = match.extraTime;
  if (!record || !extra || match.stage === 'Group' || !match.penalties || match.winner !== match.penalties
    || match.homeGoals !== match.awayGoals || extra.homeGoals !== extra.awayGoals) return null;
  const result = shootoutScore(record.first, record.kicks);
  if (!result?.finished) return null;
  const [home, away] = result.score;
  if ((home > away ? match.home : match.away) !== match.penalties) return null;
  return { first: record.first, kicks: record.kicks, home, away };
}

export function clubWorldCup2025Campaign(club: string, seed: string, tierOf: (club: string) => number, form: PlayerForm | null,
  selectionChance: number, recording: boolean | 'events' = false): ClubWorldCupCampaign | undefined {
  const team = clubWorldCup2025TeamCampaign(club, seed, tierOf);
  if (!team) return;
  const random = keyedRng(`club-world-cup|2025|${seed}|${club}|player`);
  let apps = 0, goals = 0, assists = 0, cleanSheets = 0;
  const matches: ClubWorldCupCampaign['matches'] = team.matches.map(fixture => {
    const match = recording ? recordShootout(fixture, seed) : fixture;
    if (!form || random() >= selectionChance) return match;
    const home = match.home === team.club;
    const scoreHome = match.homeGoals + (match.extraTime?.homeGoals ?? 0);
    const scoreAway = match.awayGoals + (match.extraTime?.awayGoals ?? 0);
    const line = playerMatchStats(form, home ? scoreHome : scoreAway, random, true);
    const cleanSheet = ['GK', 'CB', 'LB', 'RB'].includes(form.position) && (home ? scoreAway : scoreHome) === 0;
    apps++;
    goals += line.goals;
    assists += line.assists;
    if (cleanSheet) cleanSheets++;
    return { ...match, player: { ...line, cleanSheet } };
  });
  // Keep the earlier kicks-only format available for compatibility checks.
  if (recording === 'events') {
    for (const match of matches) match.attempts = recordWorldAttempts(match, team.club, seed);
  }
  return { ...team, matches, apps, goals, assists, cleanSheets };
}

export function clubWorldCupSeasonStats(annual: SeasonStats, cup: ClubWorldCupCampaign): SeasonStats {
  const apps = annual.apps + cup.apps;
  const ratingPoints = cup.matches.reduce((sum, match) => sum + (match.player?.rating ?? 0), 0);
  const rating = apps ? Math.round((annual.rating * annual.apps + ratingPoints) * 10 / apps) / 10 : 0;
  return { apps, goals: annual.goals + cup.goals, assists: annual.assists + cup.assists, cleanSheets: annual.cleanSheets + cup.cleanSheets, rating };
}

/** A shootout settles a tie without adding a goal to either team. */
function validCupMatch(match: ClubWorldCupCampaign['matches'][number], club: string) {
  if (!match || (match.home === club) === (match.away === club)) return false;
  const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (!count(match.homeGoals) || !count(match.awayGoals)) return false;
  const extra = match.extraTime;
  if (extra !== undefined && (!extra || !count(extra.homeGoals) || !count(extra.awayGoals))) return false;
  const home = match.homeGoals + (extra?.homeGoals ?? 0);
  const away = match.awayGoals + (extra?.awayGoals ?? 0);
  if (match.stage === 'Group') {
    if (extra || match.penalties !== undefined || match.winner !== undefined) return false;
  } else {
    if (!!extra !== (match.homeGoals === match.awayGoals)) return false;
    if (home === away) {
      if (match.penalties !== match.home && match.penalties !== match.away) return false;
      if (match.winner !== match.penalties) return false;
    } else if (match.penalties !== undefined || match.winner !== (home > away ? match.home : match.away)) return false;
  }
  const line = match.player;
  if (line === undefined) return true;
  const scored = club === match.home ? home : away;
  const conceded = club === match.home ? away : home;
  return !!line && Number.isFinite(line.rating) && count(line.goals) && count(line.assists)
    && line.goals + line.assists <= scored && typeof line.cleanSheet === 'boolean' && (!line.cleanSheet || conceded === 0);
}

// The player save knows its three group games, plus everyone's final row.
// Check only the results we can establish without inventing the other games.
function groupFitsCampaign(cup: ClubWorldCupCampaign, clubs: readonly string[]) {
  const known = groupTotals(clubs, cup.matches.slice(0, 3));
  const place = cup.table.findIndex(row => row.club === cup.club);
  if ((place < 2) !== (cup.matches.length > 3)) return false;
  if (cup.table.slice(2).some(row => row.club === cup.champion)) return false;
  let gf = 0, ga = 0, remainingPoints = 0;
  for (const [index, row] of cup.table.entries()) {
    if (row.played !== 3 || ![row.points, row.gf, row.ga].every(n => Number.isSafeInteger(n) && n >= 0)
      || (index && cup.table[index - 1].points < row.points)) return false;
    const played = known.get(row.club)!;
    const scored = row.gf - played.gf, conceded = row.ga - played.ga, earned = row.points - played.points;
    if (row.club === cup.club) {
      if (scored || conceded || earned) return false;
    } else {
      // Two remaining fixtures can give 0, 1, 2, 3, 4 or 6 points.
      if (scored < 0 || conceded < 0 || ![0, 1, 2, 3, 4, 6].includes(earned)) return false;
      if (earned === 2 && scored !== conceded) return false;
      if (earned >= 4 && scored - conceded < (earned === 6 ? 2 : 1)) return false;
      if (earned <= 1 && conceded - scored < (earned === 0 ? 2 : 1)) return false;
      if (earned === 3 && (!scored || !conceded)) return false;
      remainingPoints += earned;
    }
    gf += row.gf;
    ga += row.ga;
  }
  if (!Number.isSafeInteger(gf) || gf !== ga || remainingPoints < 6 || remainingPoints > 9) return false;
  const next = cup.matches[3];
  if (!next) return true;
  const pair = lastSixteen.find(groups => groups[place] === cup.group)!;
  const otherGroup: readonly string[] = CLUB_WORLD_CUP_2025_GROUPS[pair[1 - place]];
  return (place === 0 ? next.home : next.away) === cup.club
    && otherGroup.includes(place === 0 ? next.away : next.home);
}

export function readClubWorldCup(row: { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }): ClubWorldCupCampaign | undefined {
  const cup = row.clubWorldCup;
  if (row.year !== 2024 || typeof row.club !== 'string' || cup?.edition !== 2025 || typeof cup.club !== 'string' || clubKeyOf(cup.club) !== clubKeyOf(row.club)
    || !Array.isArray(cup.table) || cup.table.length !== 4 || !Array.isArray(cup.matches) || cup.matches.length < 3 || cup.matches.length > 7) return;
  const group = CLUB_WORLD_CUP_2025_GROUPS[cup.group] as readonly string[] | undefined;
  if (!Array.isArray(group) || !group.includes(cup.club) || Array.from(cup.table).some(team => !team || !group.includes(team.club))
    || new Set(cup.table.map(team => team.club)).size !== 4) return;
  const stages = ['Group', 'Group', 'Group', 'Round of 16', 'Quarterfinal', 'Semifinal', 'Final'];
  const entrants: string[] = Object.values(CLUB_WORLD_CUP_2025_GROUPS).flat();
  if (!entrants.includes(cup.champion) || Array.from(cup.matches).some((match, i) =>
    !validCupMatch(match, cup.club) || match.stage !== stages[i] || !entrants.includes(match.home) || !entrants.includes(match.away)
    || (i < 3 ? match.group !== cup.group || !group.includes(match.home) || !group.includes(match.away)
      : match.group !== undefined || (i < cup.matches.length - 1 && match.winner !== cup.club)))) return;
  const opponents = new Set(cup.matches.slice(0, 3).map(m => m.home === cup.club ? m.away : m.home));
  const last = cup.matches.at(-1)!;
  if (opponents.size !== 3 || !groupFitsCampaign(cup, group) || (last.stage === 'Final' ? last.winner !== cup.champion
    : last.winner === cup.club || cup.champion === cup.club)
    || cup.result !== (cup.champion === cup.club ? 'Winner' : last.stage)) return;
  const appearances = cup.matches.flatMap(match => match.player ? [match.player] : []);
  if (cup.apps !== appearances.length
    || cup.goals !== appearances.reduce((sum, player) => sum + player.goals, 0)
    || cup.assists !== appearances.reduce((sum, player) => sum + player.assists, 0)
    || cup.cleanSheets !== appearances.filter(player => player.cleanSheet).length) return;
  return cup;
}

export function clubWorldCupAnnualStats(row: SeasonStats & { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }): SeasonStats | null {
  const stats = { apps: row.apps, goals: row.goals, assists: row.assists, cleanSheets: row.cleanSheets, rating: row.rating };
  if (row.clubWorldCup === undefined) return stats;
  const cup = readClubWorldCup(row);
  if (!cup) return null;
  if (cup.apps === 0) return stats;
  if (typeof cup.annualRating !== 'number' || !Number.isFinite(cup.annualRating)) return null;
  const annual = { apps: row.apps - cup.apps, goals: row.goals - cup.goals, assists: row.assists - cup.assists,
    cleanSheets: row.cleanSheets - cup.cleanSheets, rating: cup.annualRating };
  if (Object.values(annual).some(stat => !Number.isFinite(stat) || stat < 0)) return null;
  const merged = clubWorldCupSeasonStats(annual, cup);
  return (['apps', 'goals', 'assists', 'cleanSheets', 'rating'] as const).every(stat => merged[stat] === stats[stat]) ? annual : null;
}

export function wonClubWorldCup(row: { year: number; club: string; clubWorldCup?: ClubWorldCupCampaign }) {
  const cup = readClubWorldCup(row);
  return cup?.result === 'Winner' && cup.champion === cup.club && cup.matches.some(match => match.player)
    && cup.matches.at(-1)?.stage === 'Final' && cup.matches.at(-1)?.winner === cup.club;
}
