import { marketForScreen, transferApproach, type CareerState, type MarketPlayer } from './clubManager';
import { marketTerms, withinSixMonths, type MarketTerm } from './clubManagerContractWatch';
import { recruitmentOf, recruitmentKey, recruitmentTarget, resolveRecruitmentTarget,
  type RecruitmentCareer, type RecruitmentTarget } from './clubManagerRecruitment';
import { canPlanSummer } from './clubManagerSummerOffer';
import { entryDatesOf } from './clubManagerCalendar';
import { isoDate } from './calDate';

export interface SummerContact {
  buyer: string;
  playerKey: string;
  expires: string;
  asked: number;
  response: 'refused' | 'permission';
  notified?: number;
  // Keys of the alternatives the seller had when they gave permission.
  // Earlier saves have no list and use the current squad instead.
  cover?: string[];
}

// The other club answers first. This is an in-game decision about permission,
// separate from transfer bids and from the player's own willingness.
function coverKeys(c: CareerState, p: MarketPlayer, market: readonly MarketPlayer[], agreed?: readonly string[]) {
  const names = new Set<string>();
  const keys: string[] = [];
  for (const other of market) {
    if (other.club !== p.club || other.position !== p.position || other.name === p.name
      || names.has(other.name)) continue;
    // Judge quality when the club answers. A later rating change alone
    // must not cancel permission and then revive it a week later.
    if (!agreed && other.rating < p.rating - 10) continue;
    const alternative = recruitmentTarget(c, other);
    if (resolveRecruitmentTarget(c, alternative, market) !== other) continue;
    const key = recruitmentKey(alternative);
    if (agreed && !agreed.includes(key)) continue;
    names.add(other.name);
    keys.push(key);
  }
  return keys;
}

function matchesReport(c: CareerState, target: RecruitmentTarget, p: MarketPlayer, term: MarketTerm) {
  return term.source === 'opening' && term.reportEnd === '2027-06-30' && !term.option && !term.exactEnd
    && !!p.worldRosterKey && p.worldRosterKey === target.worldRosterKey && target.club === p.club
    && target.name === p.name && target.position === p.position && target.cohort === recruitmentTarget(c, p).cohort;
}

// Reading a report is not a contact. A stale review cannot turn a year-only
// opening term into permission or survive a change in the current registration.
export function reviewedTerm(c: CareerState, target: RecruitmentTarget, p: MarketPlayer, term: MarketTerm): MarketTerm {
  const review = target.expiryReview;
  if (!review || !matchesReport(c, target, p, term) || review.buyer !== c.clubName
    || review.expires !== term.reportEnd || review.playerKey !== recruitmentKey(target)
    || !Number.isInteger(review.week) || review.week < 0 || review.week > c.week) return term;
  const checked = entryDatesOf(c)[review.week];
  if (!checked || !withinSixMonths(isoDate(checked), review.expires)) return term;
  return { source: 'report', endYear: term.endYear, exactEnd: review.expires };
}

export function reviewExpiry(c: CareerState, target: RecruitmentTarget): CareerState | null {
  const list = recruitmentOf(c);
  if (!list?.targets.includes(target) || target.contact || !canPlanSummer(c)) return null;
  const market = marketForScreen(c);
  const p = resolveRecruitmentTarget(c, target, market);
  const term = p && marketTerms(c, market).get(p);
  if (!p || !term?.reportEnd || !matchesReport(c, target, p, term) || reviewedTerm(c, target, p, term).exactEnd) return null;
  const expiryReview = { buyer: c.clubName, playerKey: recruitmentKey(target), week: c.week, expires: term.reportEnd };
  return { ...c, recruitment: { ...list, targets: list.targets.map(t => t === target ? { ...t, expiryReview } : t) } } as RecruitmentCareer;
}

export function summerContact(c: CareerState, target: RecruitmentTarget, p: MarketPlayer, raw: MarketTerm,
  market?: readonly MarketPlayer[]) {
  const term = reviewedTerm(c, target, p, raw);
  if (p.worldRosterKey && (!matchesReport(c, target, p, raw) || !target.expiryReview
    || (target.contact && target.contact.asked < target.expiryReview.week))) return;
  if (term.source !== 'report' || !term.exactEnd || !canPlanSummer(c) || term.option || !c.calendar[c.week]) return;
  const dates = entryDatesOf(c);
  const today = dates[c.week] && isoDate(dates[c.week]);
  const key = recruitmentKey(recruitmentTarget(c, p));
  if (!today || key !== recruitmentKey(target) || !withinSixMonths(today, term.exactEnd)) return;
  const contact = target.contact;
  if (!contact) return { step: 'ask' as const, key };
  const validWeek = (w: number) => Number.isInteger(w) && w <= c.week && !!dates[w]
    && withinSixMonths(isoDate(dates[w]), term.exactEnd!);
  if (contact.buyer !== c.clubName || contact.playerKey !== key || contact.expires !== term.exactEnd
    || !validWeek(contact.asked)) return;
  const asked = isoDate(dates[contact.asked]);
  if (contact.response === 'refused') return { step: 'refused' as const, asked };
  if (contact.response !== 'permission') return;
  if (contact.notified !== undefined && (contact.notified < contact.asked || !validWeek(contact.notified))) return;
  const agreed = contact.cover;
  if (agreed !== undefined && (!Array.isArray(agreed) || !agreed.length
    || agreed.some(key => typeof key !== 'string' || !key) || new Set(agreed).size !== agreed.length)) return;
  // Both manager and AI moves change the saved market. Recheck it on read
  // and at commit, even after notice. Never turn a replacement signing into
  // a continuation of the previous permission.
  const remaining = coverKeys(c, p, market ?? marketForScreen(c), agreed).length;
  const date = contact.notified === undefined ? undefined : isoDate(dates[contact.notified]);
  if (!remaining) return { step: 'withdrawn' as const, asked, date };
  if (!date) return { step: 'notify' as const, asked, remaining };
  return { step: 'notified' as const, asked, date, remaining };
}

export function contactClub(c: CareerState, target: RecruitmentTarget, step: 'ask' | 'notify'): CareerState | null {
  const list = recruitmentOf(c);
  if (!list || !list.targets.includes(target) || !canPlanSummer(c)) return null;
  const market = marketForScreen(c);
  const p = resolveRecruitmentTarget(c, target, market);
  const raw = p && marketTerms(c, market).get(p);
  if (!p || !raw || p.joinedThisSeason) return null;
  const term = reviewedTerm(c, target, p, raw);
  if (!term.exactEnd) return null;
  const stage = summerContact(c, target, p, raw, market);
  if (stage?.step !== step) return null;
  let contact: SummerContact;
  if (stage.step === 'ask') {
    const cover = coverKeys(c, p, market);
    const refuse = p.rating >= 87 || !cover.length;
    contact = { buyer: c.clubName, playerKey: stage.key, expires: term.exactEnd, asked: c.week,
      response: refuse ? 'refused' : 'permission', ...(!refuse && { cover }) };
  } else {
    if (!target.contact || transferApproach(c, p).refusal) return null;
    contact = { ...target.contact, notified: c.week, cover: target.contact.cover ?? coverKeys(c, p, market) };
  }
  return { ...c, recruitment: { ...list, targets: list.targets.map(t => t === target ? { ...t, contact } : t) } } as RecruitmentCareer;
}
