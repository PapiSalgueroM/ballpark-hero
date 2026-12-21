import type { CareerState, ClubSeasonAward, TableRow } from '@/lib/clubManager';

export const WORLD_COACH_XP = 60;
export interface CoachLeague {
  id: string;
  name: string;
  rows: TableRow[];
}
export interface CoachCampaign {
  club: string;
  league: string;
  rank: number;
  position: number;
  points: number;
  matches: number;
  ucl?: 'winner' | 'finalist' | 'semi-finalist';
  score: number;
  coach?: string;
  mine?: true;
}
export interface WorldCoachAward {
  year: number;
  leagues: number;
  candidates: number;
  winners: CoachCampaign[];
  shortlist?: CoachCampaign[];
}

export const coachForm = (points: number, games: number) => Math.max(0, Math.min(30, Math.round(100 * points / games) / 10));
export const coachEurope = (stage: CoachCampaign['ucl']) =>
  stage === 'winner' ? 40 : stage === 'finalist' ? 22 : stage === 'semi-finalist' ? 10 : 0;

/** Only full, verified top flight tables reach here. Score every eligible
 * campaign with the same rules, then attach names where a full appointment
 * is evidenced. Changing the human seat cannot increase a club's points. */
export function worldCoachBallot(
  year: number, tables: CoachLeague[], clubs: ClubSeasonAward | undefined, state: CareerState,
): WorldCoachAward | undefined {
  const book = state.leagueCoachBook;
  if (!clubs || tables.length < 2 || !book || book.season !== state.season) return undefined;
  const candidates: CoachCampaign[] = [];
  for (const row of [clubs.winner, ...(clubs.runnersUp ?? [])]) {
    const table = tables.find(t => t.rows.some(r => r.club === row.club));
    if (!table) continue;
    const index = table.rows.findIndex(r => r.club === row.club);
    const record = table.rows[index];
    const matches = record.w + record.d + record.l;
    if (matches < 1 || !Number.isFinite(record.pts)) continue;
    const stage = row.evidence.find(e => e.kind !== 'league-winner');
    const ucl = stage && 'stage' in stage ? stage.stage : undefined;
    if (index > 0 && !ucl) continue;
    const score = Math.round(10 * ((index === 0 ? 30 : 0) + coachForm(record.pts, matches) + coachEurope(ucl))) / 10;
    const campaign: CoachCampaign = {
      club: row.club, league: table.name, rank: 0, position: index + 1, points: record.pts, matches,
      ...(ucl ? { ucl } : {}), score,
    };
    const log = book.league === table.id ? book.rows[row.club] : undefined;
    if (log && log[2] === record.w && log[3] === record.d && log[4] === record.l && log[5] === record.gf && log[6] === record.ga) {
      const chair = state.managers?.[row.club];
      if (row.club === state.clubName && log[1] === state.season) {
        campaign.mine = true;
        campaign.coach = state.manager?.name || 'Your manager';
      } else if (row.club !== state.clubName && chair && !chair.real && !chair.partial
        && chair.name === log[0] && chair.since === log[1]) campaign.coach = chair.name;
    }
    candidates.push(campaign);
  }
  if (candidates.length < 2) return undefined;
  candidates.sort((a, b) => b.score - a.score || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0));
  candidates.forEach((c, i) => {
    c.rank = i && c.score === candidates[i - 1].score ? candidates[i - 1].rank : i + 1;
  });
  return {
    year, leagues: tables.length, candidates: candidates.length,
    winners: candidates.filter(c => c.rank === 1),
    shortlist: candidates.filter(c => c.rank > 1 && (c.rank <= 5 || c.mine)),
  };
}

/** The prize follows the manager, without counting as another team trophy. */
export function worldCoachBonus(career: CareerState): number {
  const summary = career.pendingSummary;
  if (!summary || summary.season !== career.season || summary.club !== career.clubName) return 0;
  const award = summary.worldCoachAward;
  if (!award || !Array.isArray(award.winners)) return 0;
  return award.winners.some(row => row?.mine === true && row.club === career.clubName && row.rank === 1) ? WORLD_COACH_XP : 0;
}

export const worldCoachTitle = (year: number) => year >= 2024 ? 'Johan Cruyff Trophy' : 'World Coach of the Season';
