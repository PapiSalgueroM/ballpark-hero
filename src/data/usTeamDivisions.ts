// Only the final opponent's conference is needed when settling a career
// season. Keep the team IDs shared with the full schedule, without loading
// the schedule formulas, scoring data or playoff rules on board entry.
// Sources and season windows are documented in usLeagueShape.ts.
export interface UsDivision { conf: string; name: string; teams: readonly string[] }

export const NBA_2025_DIVISIONS: readonly UsDivision[] = [
  { conf: 'East', name: 'Atlantic', teams: ['BOS', 'BKN', 'NYK', 'PHI', 'TOR'] },
  { conf: 'East', name: 'Central', teams: ['CHI', 'CLE', 'DET', 'IND', 'MIL'] },
  { conf: 'East', name: 'Southeast', teams: ['ATL', 'CHA', 'MIA', 'ORL', 'WAS'] },
  { conf: 'West', name: 'Northwest', teams: ['DEN', 'MIN', 'OKC', 'POR', 'UTA'] },
  { conf: 'West', name: 'Pacific', teams: ['GSW', 'LAC', 'LAL', 'PHX', 'SAC'] },
  { conf: 'West', name: 'Southwest', teams: ['DAL', 'HOU', 'MEM', 'NOP', 'SAS'] },
];

export const NFL_2025_DIVISIONS: readonly UsDivision[] = [
  { conf: 'AFC', name: 'AFC East', teams: ['BUF', 'MIA', 'NE', 'NYJ'] },
  { conf: 'AFC', name: 'AFC North', teams: ['BAL', 'CIN', 'CLE', 'PIT'] },
  { conf: 'AFC', name: 'AFC South', teams: ['HOU', 'IND', 'JAX', 'TEN'] },
  { conf: 'AFC', name: 'AFC West', teams: ['DEN', 'KC', 'LAC', 'LV'] },
  { conf: 'NFC', name: 'NFC East', teams: ['DAL', 'NYG', 'PHI', 'WAS'] },
  { conf: 'NFC', name: 'NFC North', teams: ['CHI', 'DET', 'GB', 'MIN'] },
  { conf: 'NFC', name: 'NFC South', teams: ['ATL', 'CAR', 'NO', 'TB'] },
  { conf: 'NFC', name: 'NFC West', teams: ['ARI', 'LA', 'SEA', 'SF'] },
];
