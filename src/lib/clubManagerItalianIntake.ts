import { ITALIAN_ENTRANTS_2011, type IncomingRegistration } from '@/data/clubManagerItalianEntrants2011';
import { ITALIAN_OPENING_2010 } from '@/data/clubManagerItalianOpening';
import type { CustomClubSpec } from './clubManager';
import { italianFirstClubs } from './clubManagerItalianSlot';
import { italianFields2011, type italianMovement2010 } from './clubManagerItalianMovement';
import { plainCopy, readWorldRoster, worldRosterKey, type WorldRosterContext, type WorldRosterPlayer, type WorldRosterRecord } from './clubManagerWorldRoster';

type Changes = NonNullable<ReturnType<typeof italianMovement2010>>;
const entrants = ITALIAN_ENTRANTS_2011.map(t => t.club);
const priorSecond = new Set(ITALIAN_OPENING_2010.map(t => t.club));

// Only use the inaugural set of entrants with the 2010 field. A later
// promotion must come from the career's own season.
export function italianFirstSummer2011(moves: Changes, custom?: CustomClubSpec) {
  const first = italianFirstClubs(custom);
  if (!first || !moves || ![moves.top, moves.retainedSecond, moves.out, moves.up, moves.down].every(Array.isArray)
    || moves.up.length !== 3 || moves.down.length !== 3 || new Set(moves.up).size !== 3 || new Set(moves.down).size !== 3
    || moves.up.some(c => !priorSecond.has(c) || !moves.top.includes(c))
    || moves.down.some(c => !first.includes(c) || !moves.retainedSecond.includes(c))
    || moves.out.some(c => !priorSecond.has(c))
    || moves.top.some(c => !first.includes(c) && !moves.up.includes(c))
    || moves.retainedSecond.some(c => !priorSecond.has(c) && !moves.down.includes(c))) return null;
  return italianFields2011(moves, entrants);
}

function fold(name: string) {
  return name.normalize('NFD').toLowerCase().replace(/[^a-z]/g, '');
}

function matches(record: WorldRosterRecord, row: IncomingRegistration) {
  const [id, name, born] = row;
  // Two defenders named Luca Ceccarelli were born four days apart. The
  // Cesena record belongs to the other one, even if he changed teams.
  if (id === 14135 && record.origin.club === 'Cesena') return false;
  // The 2010 roster uses ages on January 1. Its stored anchor is one
  // higher than the calendar birth year in the historical team sheets.
  return record.origin.birthYear === born + 1 && fold(record.origin.name) === fold(name);
}

// Later evidence for the autumn sheets only. The original intake is a
// frozen comparison. A share of a sale never authorizes a sole-owner
// registration, a recall or an automatic transfer. See shares-2011.tsv.
const interests = [
  [45403, 'Gubbio', 'Gabriele Paonessa', 1987, 'Parma', 'Bologna'],
  [114548, 'Gubbio', 'Simone Benedetti', 1992, 'Inter Milan', 'Torino'],
  [152043, 'Hellas Verona', 'Felice Natalino', 1992, 'Inter Milan', 'Genoa'],
  [99489, 'Nocerina', 'Salvatore Caturano', 1990, 'Empoli', 'Nocerina'],
] as const;

function reportedShares(club: string, row: IncomingRegistration) {
  const [id, name, born, , , , evidence, other] = row;
  if (evidence !== 'review') return;
  const entry = interests.find(([athlete, team, fullName, year, counterparty]) =>
    id === athlete && team === club && name === fullName && born === year && other === counterparty);
  if (entry) return { clubs: [entry[4], entry[5]], borrowed: club !== entry[5] };
}

// A published loan announcement can identify the lender without
// resolving a disputed registration or supplying contractual terms.
// See loan-reports-2011.tsv for the dated reports and team sheets.
function reportedLoan(club: string, row: IncomingRegistration) {
  const [id, name, born, , , origin, evidence, other] = row;
  if (evidence !== 'review') return;
  if (id === 125027 && name === 'Francesco Di Tacchio' && born === 1990 && club === 'Juve Stabia'
    && origin === 'Frosinone' && other === 'Fiorentina') return { from: other, reported: '2011-07-11' };
  if (id === 142664 && name === 'Niccolò Giannetti' && born === 1991 && club === 'Gubbio'
    && origin === null && other === 'Siena') return { from: other, reported: '2011-07-28' };
}

function assess(club: string, row: IncomingRegistration, records: WorldRosterRecord[]) {
  const [, , , , , origin, evidence, other] = row;
  if (records.length > 1) return 'ambiguous';
  const held = records[0];
  if (held) {
    if (held.status !== 'owned') return held.status;
    if (held.owner === club) return held.year === 2011 ? 'registered' : 'awaitingUpdate';
    if (held.owner !== other || evidence !== 'loan' || held.acquiredSeason !== undefined) return 'elsewhere';
  }
  if (evidence === 'shared' || evidence === 'review') return evidence;
  // Without a corresponding live agreement a dated roster cannot move
  // a contracted player or complete an old loan on behalf of the manager.
  if (evidence === 'loan') return 'needsLoan';
  if (origin) return 'needsTransfer';
  return 'listed';
}

/** Reconcile the first post-window sheets against a proposed second-year
 * ledger. Only an active contract at the entrant can supply a saved player.
 * Historical appearances are never replayed as in-game results. */
export function italianIntake2011(source: WorldRosterContext, moves: Changes, date: string, custom?: CustomClubSpec) {
  if (source.eraId !== 'era2010' || source.startYear !== 2010 || source.season !== 2
    || typeof date !== 'string' || !/^2011-(09-(0[1-9]|[12][0-9]|30)|10-01)$/.test(date)) return null;
  const field = italianFirstSummer2011(moves, custom);
  const book = readWorldRoster(source);
  if (!field || !book) return null;
  const clubs = ITALIAN_ENTRANTS_2011.map(({ club, players }) => {
    const rows = players.filter(p => p[4] <= date).map(row => {
      const [id, name, born, role, firstSheet, origin, evidence, other] = row;
      const found = book.records.filter(r => matches(r, row));
      // A transaction in the save supersedes the historical assumption.
      const shares = found.length ? undefined : reportedShares(club, row);
      const report = found.length ? undefined : reportedLoan(club, row);
      // Gubbio announced a two-year free signing. The Parma season list
      // calls it a loan. Do not infer a former owner from his last team.
      // Only show the announcement from the first sheet in this sample.
      const free = !found.length && club === 'Gubbio' && id === 164210 && name === 'Mário Rui'
        && born === 1991 && evidence === 'review' && other === 'Parma' && origin === null;
      const status = shares ? (shares.borrowed ? 'jointLoan' : 'shared') : assess(club, row, found);
      return {
        id, name, born, role, firstSheet, origin, evidence, other, status,
        ...(shares ? { participatingClubs: shares.clubs } : {}),
        ...(report ? { reportedLoan: report } : {}),
        ...(free ? { reportedAgreement: { id, kind: 'free' as const, reported: '2011-07-03', years: 2 } } : {}),
        ...(found.length === 1 ? { key: found[0].key, owner: found[0].owner } : {}),
        ...(status === 'registered' ? { player: plainCopy(found[0].player) } : {}),
      };
    });
    return { club, rows };
  });
  return { ...field, clubs };
}

// Bind a confirmed fresh signing to its own origin BEFORE handing it to
// the regular transfer writer. Name and age alone can select a namesake.
// The calling club still needs to approve and pay for the contract.
export function italianEntrantIdentity2011(
  source: WorldRosterContext, moves: Changes, date: string, club: string, id: number, player: WorldRosterPlayer,
) {
  const entry = italianIntake2011(source, moves, date)?.clubs.find(t => t.club === club)?.rows.find(r => r.id === id);
  if (!entry || entry.status !== 'listed' || entry.origin || entry.key || player.onLoan || player.worldRosterKey
    || player.name !== entry.name || player.age !== 2010 - entry.born) return null;
  const positions = { GK: ['GK'], DEF: ['CB', 'LB', 'RB'], MID: ['CDM', 'CM', 'CAM', 'RM', 'LM'], ATT: ['ST', 'CF', 'RW', 'LW'] };
  if (!positions[entry.role].includes(player.position)) return null;
  const key = worldRosterKey(source, club, player, 1);
  if (!key) return null;
  return { key, since: 1, player: { ...plainCopy(player), worldRosterKey: key, worldRosterSince: 1 } };
}
