import { FRANCE_2010 } from '@/data/clubManagerFrance2010';
import { italianOpeningField } from './clubManagerItalianSlot';
import { leaguePosition, type CareerState, type LoanOut } from './clubManager';
import { completeLeagueFinish } from './clubManagerLeagueFinish';
import { bookItalianLoans2010, italianBorrowings2010, italianRegistrationDay2010 } from './clubManagerItalianLoans';
import { validItalianSeed } from './clubManagerItalianRoster';
import { compactWorldRoster, plainCopy, readWorldRoster, type WorldRosterRecord } from './clubManagerWorldRoster';

// Stage the parent contracts only after all Serie A scores are settled.
// During the season the players remain with the borrowers. Rebuild the
// terms from the opening data to avoid storing a second roster.
export interface ItalianLoanSeason {
  readonly version: 1;
  readonly seed: number;
  readonly club: string;
}

function supported(state: CareerState) {
  return state.eraId === 'era2010' && state.startYear === 2010 && state.season === 1
    && state.historicalRoster === FRANCE_2010 && italianOpeningField(state.leagueClubs, state.customClub)
    && (state.customClub ? state.customClub.name === state.clubName && state.sandbox === true
      : state.leagueClubs.includes(state.clubName));
}

function combined(state: CareerState, plan: ItalianLoanSeason) {
  if (!plan || plan.version !== 1 || !validItalianSeed(plan.seed) || plan.seed !== state.worldSeed
    || plan.club !== state.clubName || !supported(state)) return null;
  const held = readWorldRoster(state);
  if (!held || !Array.isArray(state.squad) || !Array.isArray(state.loanedOut ?? [])
    || !Array.isArray(state.freeAgents ?? []) || !Array.isArray(state.retiredNames ?? [])) return null;
  const proposals = bookItalianLoans2010({
    eraId: 'era2010', startYear: 2010, season: 1, week: 0, worldSeed: plan.seed,
  });
  if (!proposals) return null;
  // The live career is authoritative. Even an unkeyed free agent, a sale
  // to another club or a packed retirement makes a fresh import unsafe.
  const keys = new Set(held.records.map(r => r.key));
  const names = new Set(held.records.map(r => r.origin.name));
  const ids = new Set<string>();
  for (const player of [...state.squad, ...(state.loanedOut ?? []).map(l => l?.player), ...(state.freeAgents ?? [])]) {
    if (!player?.name) return null;
    if (player.worldRosterKey) keys.add(player.worldRosterKey);
    if ('id' in player && typeof player.id === 'string') ids.add(player.id);
    names.add(player.name);
  }
  for (const name of state.retiredNames ?? []) names.add(name);
  for (const r of proposals.records) {
    if (keys.has(r.key) || names.has(r.origin.name) || ids.has(r.player.id)) return null;
    keys.add(r.key);
    names.add(r.origin.name);
    ids.add(r.player.id);
  }
  const ledger = { ...held, records: [...held.records, ...proposals.records] };
  const view = { ...state, worldRoster: ledger };
  return readWorldRoster(view) && { view, added: proposals.records };
}

export function openItalianLoanSeason2010(state: CareerState): ItalianLoanSeason | null {
  if (state.week !== 0 || state.pendingSummary || state.live || state.worldSeed === undefined) return null;
  const plan: ItalianLoanSeason = { version: 1, seed: state.worldSeed, club: state.clubName };
  return combined(state, plan) ? plan : null;
}

export function italianPlayingDay2010(state: CareerState, plan: ItalianLoanSeason, date: string) {
  const joined = combined(state, plan);
  return joined ? italianRegistrationDay2010(joined.view, date) : null;
}

function finished(state: CareerState, rehired: boolean) {
  const summary = state.pendingSummary;
  // A dismissal has no manager's review. The vacancy path settles the
  // remaining fixtures without moving the former manager's clock.
  if (rehired && !summary && state.historicalItalianPyramid === 1
    && state.wilderness?.formerClub === state.clubName && !state.live) {
    return completeLeagueFinish({ clubs: state.leagueClubs, season: 1, table: state.table,
      results: state.pairResults?.seriea2010 }, 20);
  }
  if (!summary || summary.season !== 1 || summary.club !== state.clubName || state.live
    || !Array.isArray(state.calendar) || !state.calendar.length || state.week !== state.calendar.length
    || !completeLeagueFinish({ clubs: state.leagueClubs, season: 1, table: state.table,
      results: state.pairResults?.seriea2010 }, 20)) return false;
  const row = state.table.find(t => t.club === state.clubName);
  return !!row && summary.position === leaguePosition(state) && summary.points === row.pts
    && summary.wins === row.w && summary.draws === row.d && summary.losses === row.l
    && summary.gf === row.gf && summary.ga === row.ga;
}

function homeLoan(record: WorldRosterRecord, club: string): LoanOut {
  return { player: { ...record.player, openingLoan: { endDate: '2011-06-30' }, loanOutSeason: 1 },
    club, season: 1, fee: 0 };
}

// Stage the last registered borrower for the existing summer return code.
// This makes the manager's returnees available before academy and emergency
// signings. The normal rollover alone ages players and decrements contracts.
export function prepareItalianReturns2010(state: CareerState, plan: ItalianLoanSeason, rehired = false): CareerState | null {
  if (!supported(state) || !finished(state, rehired)) return null;
  const joined = combined(state, plan);
  if (!joined) return null;
  const loans = italianBorrowings2010(joined.view, '2011-06-29');
  if (!loans) return null;
  const last = new Map(loans.map(l => [l.key, l]));
  const squad = [...state.squad];
  const loanedOut = [...(state.loanedOut ?? [])];
  for (const r of joined.added) {
    if (r.owner !== state.clubName) continue;
    const active = last.get(r.key);
    if (active) loanedOut.push(homeLoan(r, active.club));
    // A loan that already ended in January has no June borrower. The
    // parent carries the player straight into the normal summer review.
    else squad.push(plainCopy(r.player));
  }
  const worldRoster = compactWorldRoster(joined.view.worldRoster);
  return { ...state, squad, loanedOut, worldRoster };
}
