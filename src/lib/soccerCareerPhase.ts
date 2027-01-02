import type { CareerState } from './soccerCareerEngine';

const phases: Record<CareerState['phase'], string> = {
  youth: 'Academy', contract_offer: 'First contract', playing: 'Playing career',
  shield_kick: 'Opening cup penalty', continental_final: 'Continental final', played_league: 'League match',
  newspaper: 'Headlines', season_summary: 'Season review', transfer_window: 'Transfer window',
  random_events: 'Event choice', international_debut: 'International debut', world_cup: 'Tournament',
  rivalry_event: 'Rivalry', ballon_dor: 'Ballon d’Or', retirement_ceremony: 'Retirement ceremony',
  retirement_suggestion: 'Retirement decision', post_retirement: 'After retirement',
  manager_season: 'Manager', pundit_season: 'Pundit', agent_season: 'Agent', owner_season: 'Owner',
  social_media_action: 'Social media', moral_dilemma: 'Off-field decision',
  red_card_appeal_result: 'Appeal result', rehab_choice: 'Rehab decision', retired: 'Retired',
};

export function soccerCareerPhaseLabel(phase: unknown): string | null {
  return typeof phase === 'string' && Object.prototype.hasOwnProperty.call(phases, phase)
    ? phases[phase as CareerState['phase']] : null;
}
