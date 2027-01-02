import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import { bakedToCMPlayer, renewalTerms, wageFor, type CMPlayer } from './clubManager';
import { italianLoanReturns2010, italianRestriction2010, italianSquad2010, validItalianSeed } from './clubManagerItalianRoster';
import {
  compactWorldRoster, readWorldRoster, recordWorldRosterTransfer, worldRosterClub, type WorldRosterContext, type WorldRosterState,
} from './clubManagerWorldRoster';

type Opening = WorldRosterContext & { worldSeed?: number; week: number };

// Build only the parent side of the opening ledger. It cannot represent
// two owners. Leave joint deals and unresolved records on the registration
// sheet instead of granting full rights to either club.
export function bookItalianLoans2010(source: Opening): WorldRosterState | null {
  const seed = source.worldSeed;
  if (source.eraId !== 'era2010' || source.startYear !== 2010 || source.season !== 1
    || source.week !== 0 || seed === undefined || !validItalianSeed(seed)) return null;
  const original = readWorldRoster(source);
  if (source.worldRoster !== undefined && !original) return null;
  const records = original?.records ?? [];
  const keys = new Set(records.map(r => r.key));
  let ledger: WorldRosterState | undefined = original ?? undefined;
  for (const { club } of ITALIAN_OPENING_2010) {
    const players = italianSquad2010(club, seed, 1);
    if (!players) return null;
    for (const row of players) {
      if (row.registration !== 'loan' || !row.loan) continue;
      // Never resurrect a sold or released player or replace an earlier
      // record. A collision cancels the entire proposal.
      if (keys.has(row.worldRosterKey) || records.some(r => r.origin.name === row.n
        && r.origin.birthYear === 2010 - row.a)) return null;
      const player = bakedToCMPlayer(row);
      player.contractYears = Math.max(2, renewalTerms(player).years);
      player.wage = wageFor(player);
      const next = recordWorldRosterTransfer({
        eraId: source.eraId, startYear: 2010, season: 1, clubName: club, squad: [], worldRoster: ledger,
      }, { from: club, to: row.loan.from, kind: 'permanent', player, since: 0 }, false);
      if (!next.worldRoster || next.worldRoster.records.length !== keys.size + 1) return null;
      ledger = next.worldRoster;
      keys.add(row.worldRosterKey);
    }
  }
  if (!ledger || !readWorldRoster({ ...source, worldRoster: ledger })) return null;
  return compactWorldRoster(ledger);
}

export interface ItalianBorrowing {
  key: string;
  parent: string;
  club: string;
  player: CMPlayer;
}

// Return only a loan still backed by its original contract. A move to
// a second borrower on the same day replaces the first registration.
// No loan charges the manager, overwrites a contract or creates a buy option.
export function italianBorrowings2010(source: WorldRosterContext & { worldSeed?: number }, date: string): ItalianBorrowing[] | null {
  if (source.eraId !== 'era2010' || source.startYear !== 2010 || source.season !== 1
    || source.worldSeed === undefined || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || date < '2010-09-01' || date > '2011-06-30') return null;
  const day = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) return null;
  const held = readWorldRoster(source);
  const schedule = italianLoanReturns2010(source.worldSeed);
  if (!held || !schedule) return null;
  const contracts = new Map(held.records.map(r => [r.key, r]));
  // Don't apply part of an opening proposal to a legacy ledger. Released,
  // retired and sold identities remain in the ledger and are checked below.
  if (schedule.some(spell => !spell.shared && !contracts.has(spell.key))) return null;
  const active: ItalianBorrowing[] = [];
  const seen = new Set<string>();
  for (const spell of schedule) {
    if (spell.shared || seen.has(spell.key) || date >= spell.date) continue;
    seen.add(spell.key);
    const record = contracts.get(spell.key);
    if (!record || record.status !== 'owned' || record.owner !== spell.to || record.year !== 2010
      || record.player.onLoan || record.acquiredSeason !== undefined) continue;
    active.push({ key: spell.key, parent: spell.to, club: spell.from, player: { ...record.player,
      onLoan: true, loanFrom: spell.to, openingLoan: { endDate: spell.date } } });
  }
  return active;
}

// The dated reports in scripts/qa/fixtures/italy2010/agreements.tsv conflict
// with the older loan list or leave a subsequent ownership change unclear.
// Describe the announcement without creating a new fee, contract or return.
function openingAgreement(club: string, name: string, born: number, other?: string) {
  if (club === 'Crotone' && name === 'Kévin Vinetot' && born === 1988 && other === 'Giulianova')
    return { id: 142910, reported: '2010-07-16', kind: 'permanent', from: other, years: 3 } as const;
  if (club === 'Portogruaro' && name === 'Cristian Altinier' && born === 1983 && other === 'Mantova')
    return { id: 89360, reported: '2010-06-25', kind: 'shareRenewal', with: other } as const;
}

/** Read a single market day. A parent keeps the contract, but can only
 * select its loaned player after the loan ends. Do not infer an outright
 * sale right from a registration. Standard transfer rules still apply. */
export function italianRegistrationDay2010(source: WorldRosterContext & { worldSeed?: number }, date: string) {
  const loans = italianBorrowings2010(source, date);
  if (!loans) return null;
  const holds = new Map<string, NonNullable<ReturnType<typeof italianRestriction2010>>>();
  const agreements = new Map<string, NonNullable<ReturnType<typeof openingAgreement>>>();
  const records = readWorldRoster(source)!.records;
  for (const t of ITALIAN_OPENING_2010) {
    const opening = italianSquad2010(t.club, source.worldSeed!, 1)!;
    for (const p of opening) {
      // A sole parent can trade again after its loan, while shares and
      // unresolved rights stay with the original identity across changes.
      if (p.registration === 'jointLoan' || p.registration === 'shared' || p.registration === 'review')
        holds.set(p.worldRosterKey, p.registration);
      if (p.registration !== 'review') continue;
      const report = openingAgreement(t.club, p.n, 2009 - p.a, p.counterparty);
      // The ledger's age anchor is one year above the actual birth year.
      // Even a release or a move under a new key supersedes the report.
      if (report && !records.some(r => r.key === p.worldRosterKey ||
          (r.origin.name === p.n && r.origin.birthYear === 2010 - p.a)))
        agreements.set(p.worldRosterKey, report);
    }
  }
  const loanByKey = new Map(loans.map(l => [l.key, l]));
  return {
    club(club: string, base: readonly CMPlayer[]) {
      const visible = worldRosterClub(source, club, base)
        .filter(p => !p.worldRosterKey || !loanByKey.has(p.worldRosterKey));
      const incoming = loans.filter(l => l.club === club).map(l => ({ ...l.player, openingLoan: { ...l.player.openingLoan! } }));
      return [...visible, ...incoming];
    },
    reportedAgreement(key: string) {
      const report = agreements.get(key);
      return report && { ...report };
    },
    transferHold(club: string, player: CMPlayer) {
      if (player.worldRosterKey && loanByKey.has(player.worldRosterKey)) return 'loan';
      if (player.onLoan) return 'loan';
      if (player.worldRosterKey) return holds.get(player.worldRosterKey) ?? null;
      const kind = italianRestriction2010(club, player.name, 2009 - player.age);
      return kind && kind !== 'unlisted' ? kind : null;
    },
  };
}
