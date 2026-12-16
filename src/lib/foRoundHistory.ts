import type { FoRegularCalendar } from './foRegularCalendar';

export type FoRoundChange = [name: string, delta: number, overall: number];

export type FoRoundGameOutcome = {
  fixtureIndex: number;
  home: string;
  away: string;
  winner: string;
  overtime?: boolean;
};

type FoRoundBookedGame = Pick<FoRoundGameOutcome, 'fixtureIndex' | 'home' | 'away'>;

type FoRoundOutcomeMode = 'overtime' | 'winner-only';

export const FO_MAX_INJURY_ROUNDS = { mlb: 4, nhl: 3, nba: 3 } as const;
type FoRoundInjurySport = keyof typeof FO_MAX_INJURY_ROUNDS;
export type FoRoundInjury = [playerId: string, name: string, recoveryRounds: number];
export type FoRoundInjuryReceipt = { v: 1; entries: FoRoundInjury[] };

export type FoRoundRecord = {
  round: number;
  wins: number;
  losses: number;
  otLosses?: number;
  reports?: string[];
  gameOutcomes?: FoRoundGameOutcome[];
  injuryReport?: FoRoundInjuryReceipt;
};

type RoundOwner = { team: string; season: number };
export type FoRoundResult = FoRoundRecord & { changes: FoRoundChange[] | null };
export type FoRoundHistory = RoundOwner & { rounds: FoRoundResult[]; calendar?: FoRegularCalendar };

type RoundLeague = {
  season: number;
  round: number;
  champions: { season: number }[];
  teams: Record<string, Pick<FoRoundRecord, 'wins' | 'losses' | 'otLosses'>>;
  schedule?: readonly (readonly string[])[];
};

export const foCompletedRounds = (league: RoundLeague, limit: number): number => {
  const finished = league.champions.some(row => row.season === league.season);
  return Math.max(0, Math.min(limit, league.round - (finished ? 0 : 1)));
};

/** The complete ordered set of the club's booked results, in the game's original loss classes. */
export function readFoRoundGameOutcomes(value: unknown, league: RoundLeague, team: string, round: FoRoundRecord,
  mode: FoRoundOutcomeMode = 'overtime'): FoRoundGameOutcome[] | undefined {
  const booked = league.schedule?.[round.round - 1];
  if (!Array.isArray(value) || !Array.isArray(booked)) return undefined;
  return readFoBookedRoundOutcomes(value, ownFoRoundBookings(booked, team), league.teams, team, round, mode);
}

export function ownFoRoundBookings(booked: readonly string[], team: string): FoRoundBookedGame[] {
  return booked.flatMap((fixture, fixtureIndex) => {
    const [home, away] = fixture.split('-');
    return home === team || away === team ? [{ fixtureIndex, home, away }] : [];
  });
}

export function readFoBookedRoundOutcomes(value: unknown, expected: readonly FoRoundBookedGame[], teams: RoundLeague['teams'],
  team: string, round: FoRoundRecord, mode: FoRoundOutcomeMode = 'overtime'): FoRoundGameOutcome[] | undefined {
  const overtime = mode === 'overtime';
  if (!Array.isArray(value) || overtime !== (round.otLosses !== undefined) || expected.length === 0 || value.length !== expected.length) return undefined;
  let wins = 0, losses = 0, otLosses = 0;
  const games: FoRoundGameOutcome[] = [];
  for (const [index, fixture] of expected.entries()) {
    const input: unknown = value[index];
    if (!input || typeof input !== 'object') return undefined;
    const row = input as Partial<FoRoundGameOutcome>;
    if (row.fixtureIndex !== fixture.fixtureIndex || row.home !== fixture.home || row.away !== fixture.away
      || !Object.prototype.hasOwnProperty.call(teams, fixture.home)
      || !Object.prototype.hasOwnProperty.call(teams, fixture.away) || fixture.home === fixture.away
      || (row.winner !== fixture.home && row.winner !== fixture.away)
      || (overtime ? typeof row.overtime !== 'boolean' : row.overtime !== undefined)) return undefined;
    if (row.winner === team) wins++;
    else if (row.overtime) otLosses++;
    else losses++;
    games.push({ ...fixture, winner: row.winner, ...(row.overtime === undefined ? {} : { overtime: row.overtime }) });
  }
  return wins === round.wins && losses === round.losses && otLosses === (round.otLosses ?? 0) ? games : undefined;
}

export function readFoRoundInjuryReceipt(value: unknown, sport: FoRoundInjurySport): FoRoundInjuryReceipt | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { v, entries } = value as Partial<FoRoundInjuryReceipt>;
  if (v !== 1 || !Array.isArray(entries) || entries.length === 0 || entries.length > 60) return undefined;
  const seen = new Set<string>();
  const injuries: FoRoundInjury[] = [];
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length !== 3) return undefined;
    const [id, name, rounds] = entry;
    if (typeof id !== 'string' || !id.trim() || id.length > 160 || seen.has(id)
      || typeof name !== 'string' || !name.trim() || name.length > 160
      || !Number.isInteger(rounds) || rounds < 1 || rounds > FO_MAX_INJURY_ROUNDS[sport]) return undefined;
    seen.add(id);
    injuries.push([id, name, rounds]);
  }
  return { v: 1, entries: injuries };
}

export function readFoRoundHistory(value: unknown, league: RoundLeague, team: string, limit: number,
  mode?: FoRoundOutcomeMode, injurySport?: FoRoundInjurySport): FoRoundHistory | null {
  if (!value || typeof value !== 'object') return null;
  const archive = value as Partial<FoRoundHistory>;
  const club = league.teams[team], completed = foCompletedRounds(league, limit);
  if (!club || archive.team !== team || archive.season !== league.season
    || !Array.isArray(archive.rounds) || archive.rounds.length > completed) return null;
  const rounds = archive.rounds.filter(row => row && Number.isInteger(row.round) && row.round >= 1 && row.round <= completed
    && Number.isInteger(row.wins) && row.wins >= 0 && row.wins <= club.wins
    && Number.isInteger(row.losses) && row.losses >= 0 && row.losses <= club.losses
    && (club.otLosses === undefined ? row.otLosses === undefined : typeof row.otLosses === 'number' && Number.isInteger(row.otLosses)
      && row.otLosses >= 0 && row.otLosses <= club.otLosses)
    && (row.changes === null || (Array.isArray(row.changes) && row.changes.length <= 60
    && row.changes.every(change => Array.isArray(change) && change.length === 3
      && typeof change[0] === 'string' && change[0].length > 0 && change[0].length <= 160
      && Number.isInteger(change[1]) && change[1] !== 0 && Number.isInteger(change[2])
      && change[2] >= 1 && change[2] <= 99 && change[2] - change[1] >= 1 && change[2] - change[1] <= 99))));
  if (rounds.length === 0 || new Set(rounds.map(row => row.round)).size !== rounds.length) return null;
  return { team, season: league.season,
    rounds: rounds.map(row => roundRecord(row, row.changes, readFoRoundGameOutcomes(row.gameOutcomes, league, team, row, mode),
      injurySport ? readFoRoundInjuryReceipt(row.injuryReport, injurySport) : undefined)) };
}

export function foRatingChanges(players: ReadonlyArray<{ id: string; name: string; ovr: number }>, opening: ReadonlyMap<string, number>): FoRoundChange[] {
  return players.flatMap<FoRoundChange>(player => {
    const before = opening.get(player.id);
    return before === undefined || before === player.ovr ? [] : [[player.name, player.ovr - before, player.ovr]];
  });
}

function roundRecord({ round, wins, losses, otLosses, reports }: FoRoundRecord, changes: FoRoundChange[] | null,
  gameOutcomes: FoRoundGameOutcome[] | undefined, injuryReport?: FoRoundInjuryReceipt): FoRoundResult {
  const checkedReports = Array.isArray(reports) && reports.length > 0 && reports.length <= 2
    && reports.every(line => typeof line === 'string' && line.length > 0 && line.length <= 640);
  return { round, wins, losses, ...(otLosses === undefined ? {} : { otLosses }), ...(checkedReports ? { reports } : {}),
    ...(gameOutcomes ? { gameOutcomes } : {}), ...(injuryReport ? { injuryReport } : {}), changes };
}

export function appendFoRoundHistory(
  history: FoRoundHistory | null, previous: (FoRoundRecord & RoundOwner) | null,
  played: FoRoundRecord & RoundOwner, changes: FoRoundChange[],
): FoRoundHistory {
  const { team, season, round } = played;
  const rounds = history?.team === team && history.season === season ? history.rounds : [];
  const legacy = previous?.team === team && previous.season === season && previous.round < round
    && !rounds.some(row => row.round === previous.round) ? [roundRecord(previous, null, previous.gameOutcomes, previous.injuryReport)] : [];
  return { team, season, rounds: [...rounds, ...legacy, roundRecord(played, changes, played.gameOutcomes, played.injuryReport)] };
}
