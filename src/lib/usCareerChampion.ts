import { NBA_2025_DIVISIONS, NFL_2025_DIVISIONS, type UsDivision } from '@/data/usTeamDivisions';
import { MLB_DIVISIONS_2026 } from '@/data/usSeasonLedgerMlb';
import { NHL_ALIGNMENTS } from '@/data/usSeasonLedgerNhl';
import { keyedRng } from '@/lib/keyedRng';
import type { UsCareerCore, UsCareerSeason, UsCareerSport } from '@/lib/usCareerSport';

const results = {
  mlb: { championship: 'WON THE WORLD SERIES', runnerUp: 'Lost the World Series' },
  nba: { championship: 'WON THE NBA FINALS', runnerUp: 'Lost the NBA Finals' },
  nfl: { championship: 'WON THE SUPER BOWL', runnerUp: 'Lost the Super Bowl' },
  nhl: { championship: 'WON THE STANLEY CUP', runnerUp: 'Lost the Cup Final' },
} as const;

type Sport = UsCareerSport['slug'];
type SeasonIdentity = Pick<UsCareerCore, 'name' | 'pos' | 'eraId'>;
type ChampionSport = Pick<UsCareerSport, 'slug' | 'preDraft' | 'teamLabelOf'>;

function divisionsFor(sport: Sport, eraId: string | undefined, year: number): readonly UsDivision[] {
  if (sport === 'nhl') return NHL_ALIGNMENTS.find(alignment =>
    year >= alignment.from && (alignment.to === null || year <= alignment.to),
  )?.divisions ?? [];
  if (sport === 'mlb') return (eraId ?? 'now') === 'now' && year >= 2026 ? MLB_DIVISIONS_2026 : [];
  if ((eraId ?? 'now') !== 'now' || !(year >= 2025)) return [];
  return sport === 'nba' ? NBA_2025_DIVISIONS : NFL_2025_DIVISIONS;
}

function eligibleChampions(sport: Sport, eraId: string | undefined, season: UsCareerSeason, teamIds: readonly string[]): string[] {
  const others = teamIds.filter(team => team !== season.team);
  if (season.teamResult !== results[sport].runnerUp) return others;
  const divisions = divisionsFor(sport, eraId, season.year);
  const own = divisions.find(division => division.teams.includes(season.team));
  if (!own) return [];
  const opponents = new Set(divisions.filter(division => division.conf !== own.conf).flatMap(division => division.teams));
  return others.filter(team => opponents.has(team));
}

export function readUsCareerChampion(
  season: UsCareerSeason, sport: Sport, eraId: string | undefined, teamIds: readonly string[],
): string | null {
  if (!teamIds.includes(season.team) || season.teamResult === 'SUSPENDED') return null;
  if (season.teamResult === results[sport].championship) return season.team;
  const champion = season.championTeam;
  return champion && eligibleChampions(sport, eraId, season, teamIds).includes(champion) ? champion : null;
}

/** Settle the league's championship alongside the athlete's new season.
 * Older rows have no background draw. The player's own recorded titles still
 * identify a champion without changing those saves. */
export function settleUsCareerChampion(sport: ChampionSport, career: SeasonIdentity, season: UsCareerSeason): void {
  const eraId = career.eraId;
  const teams = sport.preDraft(eraId ?? 'now').teamIds();
  if (!teams.includes(season.team) || season.teamResult === 'SUSPENDED') return;
  const recorded = readUsCareerChampion(season, sport.slug, eraId, teams);
  if (recorded) { season.championTeam = recorded; return; }
  const eligible = eligibleChampions(sport.slug, eraId, season, teams);
  if (!eligible.length) return;
  const rng = keyedRng(`championship-v1|${sport.slug}|${eraId ?? 'now'}|${career.name}|${career.pos}|${season.year}|${season.team}|${season.teamResult}`);
  season.championTeam = eligible[Math.floor(rng() * eligible.length)];
}

export function usCareerChampionLabel(
  sport: ChampionSport, eraId: string | undefined, season: UsCareerSeason,
): string | null {
  const id = readUsCareerChampion(season, sport.slug, eraId, sport.preDraft(eraId ?? 'now').teamIds());
  return id === null ? null : sport.teamLabelOf(id, eraId);
}
