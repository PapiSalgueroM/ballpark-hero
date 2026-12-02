import type { BaseballCareerPlayer } from '@/data/baseballCareerPlayers';
import type { HockeyCareerPlayer } from '@/data/hockeyCareerPlayers';
import type { NbaCareerPlayer } from '@/data/nbaCareerPlayers';
import type { NFLCareerPlayer } from '@/types/nflCareer';
import type { ScoutPlayer } from './careerShortlist';

export function baseballScout({ player }: { player: BaseballCareerPlayer }): ScoutPlayer {
  return { name: player.name, facts: [player.position, `${player.franchiseCount} through September 27, 2026`, player.firstTeam, player.draftInfo] };
}

export function basketballOrHockeyScout({ player }: { player: HockeyCareerPlayer | NbaCareerPlayer }): ScoutPlayer {
  return { name: player.name, facts: [player.position, player.country, player.teams[0], player.draftInfo] };
}

export function footballScout(player: NFLCareerPlayer): ScoutPlayer {
  const supplemental = player.name === 'Steve Young' || player.name === 'Reggie White';
  const round = `Round ${player.draftRound}${supplemental ? ' in the supplemental draft' : ''}`;
  return { name: player.name, facts: [round, String(player.draftYear), player.firstTeam, player.college] };
}
