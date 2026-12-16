import { deadCapUsed } from './frontOfficeCuts';
import { nbaCapRoom, nbaCapUsed, nbaNextCap, type NbaLeague } from './nbaFrontOffice';
import type { NbaSharedSeasonArchive } from './nbaSharedSeason';

export interface NbaSharedPayrollReceipt {
  cap: number;
  payroll: number;
  deadMoney: number;
  taxHeld: number;
  capRoom: number;
}

export function nbaSharedPayroll(league: NbaLeague, team: string): NbaSharedPayrollReceipt | undefined {
  const club = league.teams[team];
  if (!club) return undefined;
  const receipt = {
    cap: league.cap, payroll: nbaCapUsed(club), deadMoney: deadCapUsed(club),
    taxHeld: club.taxDue ?? 0, capRoom: nbaCapRoom(club, league.cap),
  };
  return Object.values(receipt).every(Number.isFinite) ? receipt : undefined;
}

/** The next roster may change. Its accepted opening receipt keeps the prior assessment and cap rules. */
export function validNbaSharedOpeningPayroll(value: unknown, closed: NbaSharedSeasonArchive): value is NbaSharedPayrollReceipt {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const { cap, payroll, deadMoney, taxHeld, capRoom } = value as Partial<NbaSharedPayrollReceipt>;
  return cap === nbaNextCap(closed.league.cap)
    && typeof payroll === 'number' && Number.isFinite(payroll) && payroll >= 0
    && typeof deadMoney === 'number' && Number.isFinite(deadMoney) && deadMoney >= 0 && deadMoney <= payroll
    && typeof taxHeld === 'number' && Number.isFinite(taxHeld) && taxHeld >= 0
    && taxHeld === (closed.league.teams[closed.team].taxDue ?? 0)
    && capRoom === Math.round((cap - payroll - taxHeld) * 10) / 10;
}
