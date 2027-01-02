import {
  careerLeagueOf, careerScopedLeagueId, clubAvailableInCareer, worldLeagueDefs, preseasonFriendlyScore,
  startLeaguesFor, strengthOf, worldSeedOf, type CareerState, type Mentality,
  effectiveXIWithSlots, oppRosterFor, oppStrengthVsMe, preseasonNeutralScore, runShootout,
  shootoutOrderOf, shootoutRosterSide, shootoutSides, xiAverageRating,
} from '@/lib/clubManager';
import {
  summerCupDraw, validSummerCup, type CupTie, type SummerCup, type SummerCupId,
} from './clubManagerSummerCup';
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
  cup?: SummerCup;
}

export type FriendlyAction =
  | { type: 'cup'; id: SummerCupId; round: 'semi' | 'decider'; mentality: Mentality }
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
  // Damage to an optional bracket should never hide existing friendly results.
  if (saved.cup !== undefined && !validSummerCup(saved.host, saved.cup)) return { ...saved, cup: undefined };
  return saved;
}

export function friendlyOpponentLeagues(career: CareerState) {
  const historic = isHistoricEra(career.eraId);
  const leagues = historic ? worldLeagueDefs(career) : startLeaguesFor(careerScopedLeagueId(career));
  const own = careerLeagueOf(career).id;
  const excluded = new Set([...career.leagueClubs, career.clubName, career.customClub?.replacedClub]);
  return leagues.filter(league => league.id !== own).map(league => {
    const listed = career.leagueOverrides?.[league.id] ?? league.clubs;
    const clubs = listed.filter(club => !excluded.has(club) && clubAvailableInCareer(career, club));
    return { id: league.id, name: league.name, clubs };
  }).filter(league => league.clubs.length);
}

function drawKey(career: CareerState) {
  return `summer-cup-v1|${worldSeedOf(career) ?? career.eraId ?? 'legacy'}|${career.season}|${career.clubName}`;
}

type Invitation = Pick<SummerCup, 'id' | 'opponents'>;

/** Sample a touring field, then invite a close match or the strongest three.
 * Bound roster lookups even in a world with several hundred clubs. */
export function summerCupOffers(career: CareerState): Invitation[] {
  if (!canArrangeOffseasonFriendlies(career)) return [];
  const clubs = [...new Set(friendlyOpponentLeagues(career).flatMap(group => group.clubs))].sort();
  if (clubs.length < 3) return [];
  const rng = keyedRng(drawKey(career));
  const pool = Array.from({ length: Math.min(48, clubs.length) }, () => {
    const [club] = clubs.splice(Math.floor(rng() * clubs.length), 1);
    return { club, strength: strengthOf(career, club) };
  });
  const level = xiAverageRating(career);
  const field = (id: SummerCupId): Invitation => {
    const [first, second, third] = pool.splice(0, 3);
    return { id, opponents: [first.club, second.club, third.club] };
  };
  pool.sort((a, b) => b.strength - a.strength);
  const summit = pool.length >= 6 ? field('summit') : null;
  pool.sort((a, b) => Math.abs(a.strength - level) - Math.abs(b.strength - level));
  return [field('harbour'), ...(summit ? [summit] : [])];
}

function playCupTie(career: CareerState, left: string, right: string, mentality: Mentality, key: string): CupTie {
  const goals = preseasonNeutralScore(career, left, right, mentality, keyedRng(key));
  if (goals[0] !== goals[1]) return { goals };
  const managed = left === career.clubName;
  const finished = managed ? effectiveXIWithSlots(career) : [];
  const order = managed ? shootoutOrderOf(career) ?? finished.map(slot => slot.p)
    .filter(p => p.position !== 'GK').sort((a, b) => b.rating - a.rating).map(p => p.id) : [];
  const opponentSide = (club: string) => {
    const rating = managed ? oppStrengthVsMe(career, club) : strengthOf(career, club);
    const roster = shootoutRosterSide(oppRosterFor(career, club), rating);
    return shootoutSides(career, order, finished, roster, rating);
  };
  const sides = opponentSide(right);
  const mine = managed ? sides.mine : opponentSide(left).theirs;
  const rng = keyedRng(key + '|penalties');
  const kicks = runShootout({ mine, theirs: sides.theirs, myFirst: rng() < 0.5 }, rng);
  return { goals, penalties: [kicks.mine, kicks.theirs] };
}

function playCup(career: CareerState, current: SummerCup | undefined, action: Extract<FriendlyAction, { type: 'cup' }>): SummerCup | null {
  const { mentality, id, round } = action;
  if (!['defensive', 'balanced', 'attacking'].includes(mentality) || current?.decider
    || round !== (current ? 'decider' : 'semi')) return null;
  const field = current ?? summerCupOffers(career).find(offer => offer.id === id);
  if (!field || field.id !== id) return null;
  const [opponent, left, right] = field.opponents;
  const draw = current ? summerCupDraw(current) : { opponent, other: [left, right] };
  const key = `${drawKey(career)}|${id}|${round}`;
  const result = {
    mentality,
    mine: playCupTie(career, career.clubName, draw.opponent, mentality, key + '|mine'),
    other: playCupTie(career, draw.other[0], draw.other[1], 'balanced', key + '|other'),
  };
  return current ? { ...current, decider: result } : { ...field, semi: result };
}

export function actOnOffseasonFriendly(career: CareerState, action: FriendlyAction): CareerState | null {
  if (!canArrangeOffseasonFriendlies(career)) return null;
  const prior = offseasonFriendliesOf(career);
  const window: OffseasonFriendlies = prior?.afterSeason === career.season && prior.host === career.clubName
    ? prior : { afterSeason: career.season, host: career.clubName, invitations: [] };
  if (action.type === 'cup') {
    const cup = playCup(career, window.cup, action);
    return cup ? { ...career, offseasonFriendlies: { ...window, cup } } : null;
  }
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
