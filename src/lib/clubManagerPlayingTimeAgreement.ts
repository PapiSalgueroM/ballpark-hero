import type { CareerState } from '@/lib/clubManager';

type Outcome = 'started' | 'not-started' | 'injured' | 'suspended' | 'injured-and-suspended';
type Closure = 'review' | 'player-left' | 'club-changed' | 'season-ended' | 'dismissed';

export type PlayingTimeAgreementTerms = {
  startWeek: number;
  matchCount: 4 | 2;
  startTarget: 2 | 1;
  fixtures: { week: number; opponent: string; outcome: Outcome }[];
};

export type PlayingTimeAgreement = {
  id: string;
  club: string;
  season: number;
  playerId: string;
  playerName: string;
  status: 'active' | 'fulfilled' | 'broken' | 'excused';
  terms: PlayingTimeAgreementTerms;
  previousTerms?: PlayingTimeAgreementTerms;
  closed?: { week: number; reason: Closure; moraleChange: number };
};

export type PlayingTimeAgreementKickoff = { agreementId: string; outcome: Outcome };

export const PLAYING_TIME_AGREEMENT_HISTORY = 160;

const isWeek = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isName = (value: unknown): value is string => typeof value === 'string' && !!value.trim();
const isOutcome = (value: unknown): value is Outcome => value === 'started' || value === 'not-started'
  || value === 'injured' || value === 'suspended' || value === 'injured-and-suspended';
const missed = (outcome: Outcome) => outcome !== 'started' && outcome !== 'not-started';

function reviewStatus(terms: PlayingTimeAgreementTerms): 'fulfilled' | 'broken' | 'excused' {
  const target = playingTimeAgreementTarget(terms);
  if (target === 0) return 'excused';
  return terms.fixtures.filter(f => f.outcome === 'started').length >= target ? 'fulfilled' : 'broken';
}

function isTerms(value: unknown): value is PlayingTimeAgreementTerms {
  if (!value || typeof value !== 'object') return false;
  const t = value as PlayingTimeAgreementTerms;
  if (!isWeek(t.startWeek) || !((t.matchCount === 4 && t.startTarget === 2) || (t.matchCount === 2 && t.startTarget === 1))
    || !Array.isArray(t.fixtures) || t.fixtures.length > t.matchCount) return false;
  return t.fixtures.every((f, i) => f && isWeek(f.week) && f.week >= t.startWeek && isName(f.opponent)
    && isOutcome(f.outcome) && (i === 0 || t.fixtures[i - 1].week < f.week));
}

function isAgreement(value: unknown): value is PlayingTimeAgreement {
  if (!value || typeof value !== 'object') return false;
  const a = value as PlayingTimeAgreement;
  if (!isName(a.id) || !isName(a.club) || !isWeek(a.season) || !isName(a.playerId) || !isName(a.playerName) || !isTerms(a.terms)) return false;
  if (a.terms.matchCount === 2) {
    const previous = a.previousTerms;
    if (!isTerms(previous) || previous.matchCount !== 4 || previous.fixtures.length === 4
      || !previous.fixtures.some(f => missed(f.outcome)) || previous.fixtures.some(f => f.week >= a.terms.startWeek)) return false;
  } else if (a.previousTerms !== undefined) return false;
  if (a.status === 'active') return a.closed === undefined && a.terms.fixtures.length < a.terms.matchCount;
  const c = a.closed;
  const lastFixture = a.terms.fixtures.at(-1);
  if (!c || !isWeek(c.week) || c.week < (lastFixture?.week ?? a.terms.startWeek) || !Number.isFinite(c.moraleChange)) return false;
  if (c.reason !== 'review') {
    return (c.reason === 'player-left' || c.reason === 'club-changed' || c.reason === 'season-ended' || c.reason === 'dismissed')
      && a.status === 'excused' && c.moraleChange === 0 && a.terms.fixtures.length < a.terms.matchCount;
  }
  if (a.terms.fixtures.length !== a.terms.matchCount || c.week !== lastFixture?.week) return false;
  const status = reviewStatus(a.terms);
  return a.status === status && (status === 'fulfilled' ? c.moraleChange >= 0 && c.moraleChange <= 4
    : status === 'broken' ? c.moraleChange >= -6 && c.moraleChange <= 0 : c.moraleChange === 0);
}

function keepRecent(agreements: PlayingTimeAgreement[]): PlayingTimeAgreement[] {
  let closed = 0;
  return agreements.filter(a => a.status === 'active' || closed++ < PLAYING_TIME_AGREEMENT_HISTORY);
}

export function listPlayingTimeAgreements(career: Pick<CareerState, 'playingTimeAgreements'>): PlayingTimeAgreement[] {
  if (!Array.isArray(career.playingTimeAgreements)) return [];
  const ids = new Set<string>();
  const people = new Set<string>();
  return keepRecent(career.playingTimeAgreements.filter(a => {
    if (!isAgreement(a) || ids.has(a.id)) return false;
    const person = a.status === 'active' ? JSON.stringify([a.club, a.season, a.playerId]) : null;
    if (person !== null && people.has(person)) return false;
    ids.add(a.id);
    if (person !== null) people.add(person);
    return true;
  }));
}

export function playingTimeAgreementTarget(terms: PlayingTimeAgreementTerms): number {
  const unavailable = terms.fixtures.filter(f => missed(f.outcome)).length;
  return Math.ceil(terms.startTarget * (terms.matchCount - unavailable) / terms.matchCount);
}

export function activePlayingTimeAgreements(career: CareerState): PlayingTimeAgreement[] {
  return listPlayingTimeAgreements(career).filter(a => a.status === 'active' && a.club === career.clubName && a.season === career.season);
}

export function closePlayingTimeAgreements(career: CareerState, reason: Exclude<Closure, 'review'>, playerId?: string): PlayingTimeAgreement[] | undefined {
  if (!Array.isArray(career.playingTimeAgreements)) return undefined;
  return keepRecent(listPlayingTimeAgreements(career).map(a => a.status === 'active' && a.club === career.clubName && a.season === career.season
    && (playerId === undefined || a.playerId === playerId)
    ? { ...a, status: 'excused', closed: { week: career.week, reason, moraleChange: 0 } }
    : a));
}

export function playingTimeAgreementKickoff(career: CareerState, starters: readonly string[]): PlayingTimeAgreementKickoff[] {
  return activePlayingTimeAgreements(career).flatMap(agreement => {
    const player = career.squad.find(p => p.id === agreement.playerId && !p.onLoan);
    if (!player || agreement.terms.startWeek > career.week) return [];
    const injured = player.injuryWeeks > 0;
    const suspended = player.suspendedMatches > 0;
    const outcome = injured ? suspended ? 'injured-and-suspended' : 'injured'
      : suspended ? 'suspended' : starters.includes(player.id) ? 'started' : 'not-started';
    return [{ agreementId: agreement.id, outcome }];
  });
}

export function settlePlayingTimeAgreements(career: CareerState, kickoff: unknown, week: number, opponent: string): PlayingTimeAgreement[] {
  if (!Array.isArray(kickoff) || kickoff.length === 0) return [];
  const reviewed: PlayingTimeAgreement[] = [];
  let changed = false;
  const agreements = listPlayingTimeAgreements(career).map(a => {
    if (a.status !== 'active' || a.club !== career.clubName || a.season !== career.season
      || week < a.terms.startWeek || (a.terms.fixtures.at(-1)?.week ?? -1) >= week) return a;
    const observation = kickoff.find(x => x && x.agreementId === a.id && isOutcome(x.outcome));
    const player = career.squad.find(p => p.id === a.playerId && !p.onLoan);
    if (!observation || !player) return a;
    changed = true;
    const fixtures = [...a.terms.fixtures, { week, opponent, outcome: observation.outcome as Outcome }];
    const terms = { ...a.terms, fixtures };
    if (fixtures.length < terms.matchCount) return { ...a, terms };

    const status = reviewStatus(terms);
    let moraleChange = 0;
    if (status !== 'excused') {
      const morale = Math.min(99, Math.max(5, player.morale + (status === 'fulfilled' ? 4 : -6)));
      moraleChange = Math.round((morale - player.morale) * 100) / 100;
      player.morale = morale;
    }
    const result: PlayingTimeAgreement = { ...a, status, terms, closed: { week, reason: 'review', moraleChange } };
    reviewed.push(result);
    return result;
  });
  if (changed) career.playingTimeAgreements = keepRecent(agreements);
  return reviewed;
}
