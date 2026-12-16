import {
  careerLeagueOf, careerScopedLeagueId, clubAvailableInCareer, eraLeaguesFor, preseasonFriendlyScore,
  startLeaguesFor, strengthOf, worldSeedOf, type CareerState, type Mentality,
} from '@/lib/clubManager';
import { isHistoricEra } from '@/lib/clubManagerEras';
import { keyedRng } from '@/lib/keyedRng';

export const OFFSEASON_INVITATION_LIMIT = 4;

type Invite = { club: string; league: string };
export type FriendlyResult = Invite & { status: 'played'; homeGoals: number; awayGoals: number };
type FriendlyInvitation = (Invite & { status: 'accepted' | 'declined' }) | FriendlyResult;

export interface OffseasonFriendlies {
  afterSeason: number;
  host: string;
  invitations: FriendlyInvitation[];
}

export type FriendlyAction =
  | { type: 'invite'; club: string }
  | { type: 'play'; club: string; mentality: Mentality };

export function canArrangeOffseasonFriendlies(career: CareerState): boolean {
  return career.pendingSummary?.season === career.season && career.pendingSummary.club === career.clubName
    && career.week >= career.calendar.length && !career.live && !career.retired && !career.sacked
    && !career.wilderness && !career.jobHunt?.summerMove;
}

const validGoals = (goals: number) => Number.isInteger(goals) && goals >= 0 && goals <= 7;

/** Read the last recorded window. It remains available through the following season. */
export function offseasonFriendliesOf(career: CareerState): OffseasonFriendlies | null {
  const saved = career.offseasonFriendlies;
  if (!saved || !Number.isSafeInteger(saved.afterSeason) || saved.afterSeason < 1
    || saved.afterSeason < career.season - 1 || saved.afterSeason > career.season
    || typeof saved.host !== 'string' || !saved.host.length
    || !Array.isArray(saved.invitations) || saved.invitations.length > OFFSEASON_INVITATION_LIMIT
    || !saved.invitations.every(item => item && typeof item.club === 'string' && item.club.length
      && item.club !== saved.host && typeof item.league === 'string' && item.league.length
      && (item.status === 'accepted' || item.status === 'declined'
        || (item.status === 'played' && validGoals(item.homeGoals) && validGoals(item.awayGoals))))
    || new Set(saved.invitations.map(item => item.club)).size !== saved.invitations.length) return null;
  return saved;
}

export function friendlyOpponentLeagues(career: CareerState) {
  const historic = isHistoricEra(career.eraId);
  const leagues = historic ? eraLeaguesFor(career.eraId!) : startLeaguesFor(careerScopedLeagueId(career));
  const own = careerLeagueOf(career).id;
  const excluded = new Set([...career.leagueClubs, career.clubName, career.customClub?.replacedClub]);
  return leagues.filter(league => league.id !== own).map(league => {
    const listed = historic ? league.clubs : career.leagueOverrides?.[league.id] ?? league.clubs;
    const clubs = listed.filter(club => !excluded.has(club) && clubAvailableInCareer(career, club));
    return { id: league.id, name: league.name, clubs };
  }).filter(league => league.clubs.length);
}

export function actOnOffseasonFriendly(career: CareerState, action: FriendlyAction): CareerState | null {
  if (!canArrangeOffseasonFriendlies(career)) return null;
  const prior = offseasonFriendliesOf(career);
  const window = prior?.afterSeason === career.season && prior.host === career.clubName
    ? prior : { afterSeason: career.season, host: career.clubName, invitations: [] };
  const opponent = friendlyOpponentLeagues(career).find(league => league.clubs.includes(action.club));
  if (!opponent) return null;
  const invitations = window.invitations;
  const existing = invitations.find(item => item.club === action.club);
  const seed = `preseason-v1|${worldSeedOf(career) ?? career.eraId ?? 'legacy'}|${window.afterSeason}|${window.host}|${action.club}`;

  if (action.type === 'invite') {
    if (existing || invitations.length >= OFFSEASON_INVITATION_LIMIT) return null;
    const ratingGap = Math.abs(strengthOf(career, career.clubName) - strengthOf(career, action.club));
    const chance = Math.max(0.35, 0.85 - ratingGap * 0.025);
    const status = keyedRng(`${seed}|invitation`)() < chance ? 'accepted' : 'declined';
    return { ...career, offseasonFriendlies: { ...window, invitations: [...invitations, { club: action.club, league: opponent.name, status }] } };
  }
  if (existing?.status !== 'accepted' || !['defensive', 'balanced', 'attacking'].includes(action.mentality)) return null;
  const [homeGoals, awayGoals] = preseasonFriendlyScore(career, existing.club, action.mentality, keyedRng(`${seed}|match`));
  const played: FriendlyResult = { ...existing, status: 'played', homeGoals, awayGoals };
  return { ...career, offseasonFriendlies: { ...window, invitations: invitations.map(item => item === existing ? played : item) } };
}
