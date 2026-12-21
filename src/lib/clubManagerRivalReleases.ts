import type { CareerState, MarketPlayer, PosGroup } from '@/lib/clubManager';

export const MAX_RIVAL_RELEASES = 4;
export const MAX_WAITING_RELEASES = 12;
const COVER: Record<PosGroup, number> = { GK: 2, DEF: 7, MID: 6, ATT: 4 };

export function canModelReleases(career: CareerState): boolean {
  return !career.matchRules && !career.customClub && !career.retired && !career.sacked
    && !career.pendingSummary && !career.sandbox && career.leagueClubs?.length > 1;
}

export function changeRivalReleases(career: CareerState, enabled: boolean): CareerState | null {
  if (!canModelReleases(career)) return null;
  if (enabled) return { ...career, rivalReleases: true };
  const { rivalReleases, ...rest } = career;
  void rivalReleases;
  return rest;
}

// Model voluntary summer departures for senior depth players only. This says
// nothing about an actual club's contract dates. A listed price and the depth
// chart are both required, so the fallback for a thin market is no departure.
export function surplusPlayers(market: MarketPlayer[], clubs: Set<string>, blocked: Set<string>,
  group: (position: MarketPlayer['position']) => PosGroup): { player: MarketPlayer; ahead: number }[] {
  const teams = new Map<string, MarketPlayer[]>();
  for (const mp of market) {
    if (!clubs.has(mp.club)) continue;
    const team = teams.get(mp.club) ?? [];
    team.push(mp);
    teams.set(mp.club, team);
  }
  const choices: { player: MarketPlayer; ahead: number; priority: number }[] = [];
  for (const team of teams.values()) {
    if (team.length < 24) continue;
    const starter = team.map(p => p.rating).sort((a, b) => b - a)[10];
    for (const player of team) {
      if (blocked.has(player.name) || player.age < 27 || player.age > 35
        || !player.value || player.value > 8 || player.rating > starter - 5 || player.joinedThisSeason) continue;
      const role = group(player.position);
      const better = team.filter(other => group(other.position) === role && other.rating > player.rating);
      if (better.length < COVER[role] || !better.some(other => other.position === player.position)) continue;
      choices.push({ player, ahead: better.length, priority: (starter - player.rating) + (player.age - 27) + better.length - COVER[role] });
    }
  }
  return choices.sort((a, b) => b.priority - a.priority || a.player.name.localeCompare(b.player.name));
}
