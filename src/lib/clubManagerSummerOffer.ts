import type { CareerState, FreeAgent } from './clubManager';

/** A manager's conditional offer, not a signed player or an unpaid bill.
 * Only the ordinary signing transaction may register and charge for him. */
export interface SummerOffer {
  club: string;
  season: number;
  name: string;
  identity: string;
  years: number;
  wage: number;
  fee: number;
  extra?: number;
}

// Never round above the approved limit or spend the cushion automatically.
export function offerLimits(o: Pick<SummerOffer, 'wage' | 'fee' | 'extra'>) {
  const percent = 100 + (o.extra ?? 0);
  return {
    wage: Math.floor(o.wage * percent / 100),
    fee: Math.floor(Math.round(o.fee * 1_000_000) * percent / 100) / 1_000_000,
  };
}

export function offerIdentity(season: number, f: FreeAgent) {
  // Exclude mutable rating and value. Even a generated namesake must have
  // the right birth year, release cohort and position after rollover.
  return JSON.stringify([f.worldRosterKey ?? null, f.name, f.position, season - f.age,
    f.since, f.reason, !!f.generated, !!f.fromMyClub, f.rivalExit?.club ?? null]);
}

export function canPlanSummer(c: CareerState) {
  return !c.matchRules && !c.live && !c.sacked && !c.wilderness && !c.retired
    && !c.pendingSummary && !c.pendingMove && !c.jobHunt?.summerMove && c.week < c.calendar.length;
}

export function eligibleForSummer(c: CareerState, f: FreeAgent) {
  return !c.summerOffer && canPlanSummer(c)
    && !(f.generated && f.reason === 'unattached' && f.since < c.season);
}

export function offerTarget(c: CareerState, offer: SummerOffer) {
  const matches = c.freeAgents?.filter(row => row.name === offer.name);
  if (matches?.length !== 1 || offerIdentity(c.season, matches[0]) !== offer.identity) return;
  return matches[0];
}

export function currentSummerOffer(c: CareerState) {
  const o = c.summerOffer;
  if (o && o.season === c.season && o.club === c.clubName
    && (o.extra === undefined || o.extra === 10 || o.extra === 25)
    && Number.isSafeInteger(o.years) && o.years >= 2 && o.years <= 10
    && Number.isSafeInteger(o.wage) && o.wage > 0 && Number.isFinite(o.fee) && o.fee >= 0.5
    && offerTarget(c, o)) return o;
}

export function withdrawSummerOffer(c: CareerState, expected: SummerOffer): CareerState | null {
  if (!expected || c.live || c.sacked || c.retired || c.wilderness || c.pendingSummary
    || JSON.stringify(currentSummerOffer(c)) !== JSON.stringify(expected)) return null;
  const next = { ...c };
  delete next.summerOffer;
  return next;
}
