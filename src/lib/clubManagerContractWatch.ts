import { OPENING_CONTRACT_EDITION, freeAgentsAtCurrentRatings, worldYear,
  type CareerState, type MarketPlayer } from './clubManager';
import { worldRosterView } from './clubManagerWorldRoster';
import type { RecruitmentTarget } from './clubManagerRecruitment';
import { OPENING_2026_ARAUJO_LOAN, OPENING_CONTRACTS_2026 } from '../data/clubManagerOpeningContracts2026';
import { faPermitWindow } from './clubManagerPermit';
import { daysInMonth, isoDate } from './calDate';
import { entryDatesOf } from './clubManagerCalendar';

export interface MarketTerm {
  endYear: number;
  source: 'opening' | 'save' | 'report' | 'option';
  option?: number;
  exactEnd?: string;
  // A separate January report can be read without rewriting the opening contract.
  reportEnd?: string;
}

// January 2027 scouting reports. They describe the original terms, never
// create a player or replace an owner in the save. See clubManagerExpiry2027.py.
// The birthday check uses the game's opening age, not the real January age.
const reports = [
  ['Harry Kane', 'ST', 33, 'Bayern Munich'],
  ['Konrad Laimer', 'RB', 29, 'Bayern Munich'],
  ['Manuel Neuer', 'GK', 40, 'Bayern Munich'],
  // The April announcement includes a further year. Do not infer a free
  // transfer from the profile date. Fernandes has a later extension report.
  ['Harry Maguire', 'CB', 33, 'Manchester United', 1],
] as const;

// Use the owning record in this save, never a name, loan return or inferred June date.
// A seller's old opening contract ceases to apply on a transfer or paid renewal.
export function marketTerms(c: CareerState, market: readonly MarketPlayer[]) {
  const known = new Map<MarketPlayer, MarketTerm>();
  const records = worldRosterView(c)?.records;
  if (!records?.length) return known;
  const byKey = new Map(records.map(r => [r.key, r]));
  const year = worldYear(c);
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const p of market) if (p.worldRosterKey) {
    if (seen.has(p.worldRosterKey)) duplicates.add(p.worldRosterKey);
    seen.add(p.worldRosterKey);
  }
  for (const p of market) {
    if (!p.worldRosterKey || duplicates.has(p.worldRosterKey) || p.club === c.clubName) continue;
    const row = byKey.get(p.worldRosterKey);
    if (!row || row.status !== 'owned' || row.owner !== p.club || row.year !== year) continue;
    const person = row.player;
    if (person.onLoan || person.openingLoan || person.name !== p.name || person.age !== p.age
      || person.openingContract?.status === 'undisclosed') continue;
    const years = person.contractYears;
    if (!years || !Number.isSafeInteger(years) || years < 1 || years > 10) continue;
    if (!person.openingContract) {
      known.set(p, { endYear: year + years, source: 'save' });
      continue;
    }
    if (c.openingContractTerms !== OPENING_CONTRACT_EDITION || c.startYear !== 2026 || p.generated) continue;
    const recorded = person.openingContract;
    const original = person.id === OPENING_2026_ARAUJO_LOAN.playerId ? OPENING_2026_ARAUJO_LOAN
      : OPENING_CONTRACTS_2026[person.id];
    if (!original || original.ownerClub !== p.club || original.endSummerYear !== year + years
      || original.endSummerYear !== recorded.endSummerYear || original.exactEndDate !== recorded.exactEnd
      || ('reportedExtensionYears' in original ? original.reportedExtensionYears : undefined) !== recorded.reportedOptionYears) continue;
    if (original === OPENING_2026_ARAUJO_LOAN && c.season === 1) continue;
    known.set(p, { endYear: recorded.endSummerYear, source: 'opening',
      option: recorded.reportedOptionYears, exactEnd: recorded.exactEnd });
  }
  if (c.openingContractTerms === OPENING_CONTRACT_EDITION && c.eraId === 'now' && faPermitWindow(c)
    && isoDate(entryDatesOf(c)[c.week]) >= '2027-01-01') {
    // Foot Mercato and player-scores v679 agree on this date. Match the
    // original registration as well as the current owner. A summer, loan
    // return or another player's name alone is never an employment end date.
    for (const [p, term] of known) {
      if (term.source !== 'opening' || term.endYear !== 2027 || term.option || term.exactEnd
        || p.name !== 'Virgil van Dijk' || p.club !== 'Liverpool' || p.position !== 'CB' || p.age !== 35
        || !p.worldRosterKey || p.joinedThisSeason) continue;
      const row = byKey.get(p.worldRosterKey);
      if (!row || row.player.id !== 'p-virgil-van-dijk' || row.player.position !== p.position
        || row.player.openingContract?.status !== 'verified' || row.origin.club !== p.club
        || row.origin.birthYear !== 1991 || row.origin.since !== 0 || row.origin.name !== p.name
        || row.origin.position !== p.position || market.some(other => other !== p && other.name === p.name)
        || records.some(other => other !== row && (other.origin.name === p.name || other.player.name === p.name))
        || c.squad.some(other => other.name === p.name) || c.goneNames.includes(p.name)
        || c.freeAgents?.some(other => other.name === p.name)) continue;
      term.reportEnd = '2027-06-30';
    }
    for (const [name, position, age, seller, option] of reports) {
      const matches = market.filter(p => p.name === name);
      if (matches.length !== 1 || records.some(r => r.origin.name === name || r.player.name === name)
        || c.squad.some(p => p.name === name) || c.goneNames.includes(name)
        || c.freeAgents?.some(p => p.name === name)) continue;
      const p = matches[0];
      if (p.club === seller && seller !== c.clubName && p.position === position && p.age === age
        && !p.worldRosterKey && !p.generated && !p.joinedThisSeason) {
        known.set(p, option
          ? { source: 'option', endYear: 2027, option }
          : { source: 'report', endYear: 2027, exactEnd: '2027-06-30' });
      }
    }
  }
  return known;
}

export function termLabel(term: MarketTerm) {
  if (term.source === 'option') return 'June 2027 · One-year option';
  if (term.source === 'report') return 'January report · Ends 30 June 2027';
  return (term.source === 'opening' ? 'Opening deal' : 'Deal in this save') + ' · '
    + (term.exactEnd ?? 'Summer ' + term.endYear)
    + (term.option ? ' · Option reported' : '');
}

export function releasedTarget(c: CareerState, target: RecruitmentTarget) {
  // A player on his original club's list often has no ledger key until his
  // first move. Require the release event AND one matching original registration.
  const matches = (c.freeAgents ?? []).filter(p => p.name === target.name
    || (target.worldRosterKey && p.worldRosterKey === target.worldRosterKey));
  if (matches.length !== 1) return;
  const agent = matches[0];
  const key = agent.worldRosterKey;
  if (!key || agent.name !== target.name || worldYear(c) - agent.age !== target.cohort
    || c.squad.some(p => p.worldRosterKey === key || p.name === agent.name)) return;
  const records = worldRosterView(c)?.records;
  if (!records) return;
  const row = records.find(p => p.key === key);
  if (!row || row.status !== 'released' || row.owner !== null || row.player.name !== target.name) return;
  if (target.worldRosterKey) {
    if (key !== target.worldRosterKey) return;
  } else {
    const original = row.origin;
    if (agent.reason !== 'released' || agent.rivalExit?.club !== target.club || original.club !== target.club
      || original.name !== target.name || original.birthYear !== target.cohort || original.position !== target.position
      || original.since !== 0 || records.filter(r => r.origin.name === target.name).length !== 1) return;
  }
  return freeAgentsAtCurrentRatings(c).find(p => p.worldRosterKey === key);
}

// Regulations on the Status and Transfer of Players (RSTP), January 2027,
// art. 18(3). The six calendar months
// concern concluding a contract. They do not grant permission to approach.
export function withinSixMonths(today: string, expiry: string) {
  const parse = (s: string) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(s)) return;
    const [y, m, d] = s.split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)) return { y, m, d };
  };
  const date = parse(today);
  if (!date || !parse(expiry) || today < '2027-01-01' || expiry < today) return;
  const y = date.y + Number(date.m > 6), m = (date.m + 5) % 12 + 1;
  return expiry <= isoDate({ y, m, d: Math.min(date.d, daysInMonth(y, m)) });
}

export function timingCheck(c: CareerState, term: MarketTerm) {
  if (c.startYear !== 2026 || c.season !== 1 || !c.calendar?.[c.week]) return;
  const date = entryDatesOf(c)[c.week];
  if (!date) return;
  const today = isoDate(date);
  if (today < '2027-01-01' || today > '2027-05-31') return;
  if (term.endYear > 2027) return 'More than six months left. A pre-contract is too early.';
  if (term.source === 'option') return 'His deal could run to summer 2028. July talks are on hold until the option is settled.';
  if (term.option) return 'Check the extension option first. It could change when he leaves.';
  if (term.reportEnd && !term.exactEnd) return 'Your opening file only lists the summer. A new report has the exact end date.';
  if (!term.exactEnd) return 'Only the summer is confirmed. You need the exact end date to check the six-month rule.';
  const inside = withinSixMonths(today, term.exactEnd);
  if (inside === undefined) return;
  return inside ? 'Inside six months. Confirm permission and notify his club in writing before talks.'
    : 'More than six months left. A pre-contract is too early.';
}
