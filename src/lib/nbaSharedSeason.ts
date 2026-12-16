import { hashLabel } from './careerEngine';
import { buildFoSchedule } from './foSchedule';
import { foNewSaved } from './foStatsCodec';
import { hash32, mulberry32 } from './leagueCore';
import {
  EAST, NBA_CAP_BASE, NBA_TIPOFF_MIN, WEST, nbaAssessTax, nbaCalibrateLeagueTax,
  nbaGenName, nbaOffseason, nbaSalaryFor, nbaTrade, playNbaPostseasonSeries, runNbaPlayoffs, simRound,
  type NbaGmPlayer, type NbaGmTeam, type NbaLeague, type NbaPos, type NbaPostseasonGame, type SeriesResult,
} from './nbaFrontOffice';
import {
  NBA_SHARED_POSTSEASON_STAGES, NBA_SHARED_POSTSEASON_TIES, nbaSharedPostseasonPair, nbaSharedPostseasonSeeds,
  nbaSharedSeriesOutcome, nextNbaSharedPostseasonStage, type NbaSharedPostseasonProgress, type NbaSharedPostseasonTurn,
} from './nbaSharedPostseason';
import type { TieOutcome } from './finalsBracket';
import { nbaSetRotationSlot } from './nbaRotation';
import { nbaSharedMissingStarters, nbaSharedSettledStarterCover, type NbaSharedStarterCover } from './nbaSharedStarterCover';
import { nbaBoxScore, nbaCloseSeasonStats, type NbaBox } from './nbaSeasonStats';
import { chooseNbaSharedDraftProspect, delegateNbaSharedDraft, type NbaSharedDraftReceipt } from './nbaSharedDraft';
import type { NbaSharedSigningReceipt } from './nbaSharedSigning';
import type { NbaSharedRehabReceipt } from './nbaSharedRehab';
import { nbaSharedTrainingEvent, NBA_SHARED_TRAINING_LIMIT, type NbaSharedTrainingEvent } from './nbaSharedTraining';
import type { NbaSharedInjuryEvent } from './nbaSharedInjuries';
import type { NbaSharedSeasonAdvanceEvent } from './nbaSharedSeasonRollover';
import type { NbaSharedRotationEvent } from './nbaSharedRotationHistory';
import { indexCompletedMatches, type MatchCompletedEventV1 } from './simulationMatchArchive';
import { NBA_SHARED_GAME_MINIMUM, NBA_SHARED_GAMES_PER_ROUND, NBA_SHARED_ROUNDS } from './simulationCompetitionRules';
import { createNbaSharedCalendar, nbaSharedLastTradeRound, type NbaSharedCalendar, type NbaSharedDateAdvanceV1 } from './nbaSharedCalendar';
import { NBA_SHARED_DEFAULT_SLOT, nbaSharedSlotKey, type NbaSharedSlot } from './nbaSharedSeasonSlots';

export { previewNbaSharedDraft } from './nbaSharedDraft';

export { NBA_SHARED_GAMES_PER_ROUND, NBA_SHARED_ROUNDS } from './simulationCompetitionRules';
export { NBA_SHARED_TRAINING_LIMIT } from './nbaSharedTraining';

const rosterPositions: NbaPos[] = ['G', 'F', 'C', 'G', 'F', 'G', 'F', 'C', 'G', 'F', 'C', 'G', 'F', 'C'];
const TEAM_IDS = [...EAST, ...WEST];

export interface NbaSharedAvailabilityDelay {
  recoveryRounds: number;
  required: 8 | 9;
  clubs: { team: string; available: number }[];
}

export interface NbaSharedGame {
  id: string;
  stage: 'regular' | 'postseason';
  round: number;
  box: NbaBox;
  minutes: Record<string, number>;
  /** Optional settled cover for an injured preferred starter at tipoff. */
  starterCover?: NbaSharedStarterCover[];
  label?: string;
  availabilityDelay?: NbaSharedAvailabilityDelay;
}

export interface NbaSharedResult {
  id: string;
  stage: NbaSharedGame['stage'];
  round: number;
  home: string;
  away: string;
  homePoints: number;
  awayPoints: number;
  label?: string;
  availabilityDelay?: NbaSharedAvailabilityDelay;
}

export interface NbaSharedTradeReceipt {
  sequence: number;
  round: number;
  partner: string;
  outgoing: Pick<NbaGmPlayer, 'id' | 'name'>;
  incoming: Pick<NbaGmPlayer, 'id' | 'name'>;
}

export type NbaSharedTradeDecline = Exclude<ReturnType<typeof nbaTrade>, 'accepted'> | 'closed';

export interface NbaSharedSeasonRecord {
  team: string;
  athleteId: string;
  league: NbaLeague;
  games: NbaSharedGame[];
  results: NbaSharedResult[];
  champion: string | null;
  postseason: SeriesResult[];
  stagedPostseason?: NbaSharedPostseasonProgress;
  openingSigning?: NbaSharedSigningReceipt;
  rehabSessions?: NbaSharedRehabReceipt[];
  trainingEvents?: NbaSharedTrainingEvent[];
  injuryEvents?: NbaSharedInjuryEvent[];
  rotationEvents?: NbaSharedRotationEvent[];
  trades?: NbaSharedTradeReceipt[];
  /** Versions before the dated regular season omit this field. */
  calendar?: NbaSharedCalendar;
  /** Only fixtures settled by a new accepted linked command. Older scores remain as saved. */
  matchEvents?: MatchCompletedEventV1[];
}

export interface NbaSharedSeasonArchive extends NbaSharedSeasonRecord {
  champion: string;
  draft?: NbaSharedDraftReceipt;
  seasonAdvance?: NbaSharedSeasonAdvanceEvent;
}

export interface NbaSharedSeason extends NbaSharedSeasonRecord {
  version: 1;
  id: string;
  /** Slot one is the original save and does not carry a slot field. */
  slot?: Exclude<NbaSharedSlot, 1>;
  revision: number;
  seed: number;
  phase: 'regular' | 'postseason' | 'complete';
  trainedRound: number | null;
  trainingSessions: number;
  /** An accepted date advance whose next batch needs an explicit resume when reopened. */
  dateAdvance?: NbaSharedDateAdvanceV1;
  /** Finished seasons, oldest first. Existing version 1 saves have no archive. */
  seasonArchive?: NbaSharedSeasonArchive[];
}

interface CreateNbaSharedSeason {
  name: string;
  position: NbaPos;
  team: string;
  seed: number;
  slot?: NbaSharedSlot;
  stagedPostseason?: true;
}

function bookSharedSchedule(rng: () => number) {
  return buildFoSchedule(TEAM_IDS, NBA_SHARED_ROUNDS, NBA_SHARED_GAMES_PER_ROUND, rng);
}

export function hasNbaSharedClubs(teams: Record<string, unknown>): boolean {
  return Object.keys(teams).length === TEAM_IDS.length && TEAM_IDS.every(team => Object.prototype.hasOwnProperty.call(teams, team));
}

export function createNbaSharedSeason({ name, position, team, seed, slot = NBA_SHARED_DEFAULT_SLOT, stagedPostseason }: CreateNbaSharedSeason): NbaSharedSeason {
  const playerName = name.trim().slice(0, 48);
  if (!playerName || !TEAM_IDS.includes(team) || !['G', 'F', 'C'].includes(position) || !Number.isInteger(seed)) {
    throw new Error('A name, position, team and integer seed are required to start a shared season.');
  }

  const normalizedSeed = seed >>> 0;
  const rng = mulberry32(hash32(normalizedSeed, 0));
  const slotSuffix = slot === NBA_SHARED_DEFAULT_SLOT ? '' : `-${nbaSharedSlotKey(slot)}`;
  const id = `nba-shared-${team}-${hash32(normalizedSeed, hashLabel(playerName), hashLabel(position)).toString(36)}${slotSuffix}`;
  const athleteId = `${team}-athlete`;
  const season = 2026;
  const taken = new Set([playerName]);
  const teams: Record<string, NbaGmTeam> = {};

  for (const abbr of TEAM_IDS) {
    const strength = Math.floor(rng() * 11) - 5;
    const players = Array.from({ length: NBA_TIPOFF_MIN }, (_, index): NbaGmPlayer => {
      const age = 21 + Math.floor(rng() * 14);
      const ovr = Math.max(65, 88 - index * 1.7 + strength + Math.floor(rng() * 5) - 2);
      const rating = Math.round(ovr);
      return {
        id: `${abbr}-${index + 1}`, name: nbaGenName(rng, taken), pos: rosterPositions[index],
        age, ovr: rating, salary: nbaSalaryFor(rating), years: 1 + Math.floor(rng() * 4), out: 0,
        pot: Math.min(99, rating + (age <= 24 ? 4 : 0)),
      };
    });

    if (abbr === team) {
      const athlete: NbaGmPlayer = {
        id: athleteId, name: playerName, pos: position, age: 21, ovr: 81,
        salary: nbaSalaryFor(81), years: 4, out: 0, pot: 90, rookieSeason: season,
      };
      players[players.length - 1] = athlete;
      const rankedTeammates = players.filter(player => player.id !== athleteId).sort((a, b) => b.ovr - a.ovr);
      const rotation = rankedTeammates.slice(0, 7).map(player => player.id);
      rotation.splice(4, 0, athleteId);
      teams[abbr] = { abbr, players, rotation, wins: 0, losses: 0, picks: [1, 2] };
    } else {
      teams[abbr] = { abbr, players, wins: 0, losses: 0, picks: [1, 2] };
    }
  }

  const league: NbaLeague = {
    season, cap: NBA_CAP_BASE, teams, freeAgents: [], champions: [], round: 1,
    stats: foNewSaved(season),
    schedule: bookSharedSchedule(rng),
  };
  nbaCalibrateLeagueTax(league);
  return {
    version: 1, id, ...(slot === NBA_SHARED_DEFAULT_SLOT ? {} : { slot }), revision: 0, seed: normalizedSeed, team, athleteId, league,
    games: [], results: [], phase: 'regular', champion: null, postseason: [], calendar: createNbaSharedCalendar(season, stagedPostseason),
    trainedRound: null, trainingSessions: 0,
    ...(stagedPostseason ? { stagedPostseason: { v: 1 as const, stages: [] } } : {}),
  };
}

/** Simulate a League Office fixture delay if either club is below the NBA By-Laws §6.07 minimum. */
function waitForEligiblePlayers(home: NbaGmTeam, away: NbaGmTeam, required: 8 | 9): NbaSharedAvailabilityDelay | undefined {
  const teams = [home, away];
  const clubs = teams.map(team => ({ team: team.abbr, available: team.players.filter(player => player.out === 0).length }))
    .filter(club => club.available < required);
  if (clubs.length === 0) return undefined;

  // The later of the two clubs' minimum waits clears both teams for the booked fixture.
  const recoveryRounds = Math.max(...teams.map(team => {
    if (team.players.length < required) throw new Error(`${team.abbr} cannot field ${required} contracted players.`);
    const recovery = team.players.map(player => player.out).sort((a, b) => a - b);
    return recovery[required - 1];
  }));
  for (const team of teams) {
    for (const player of team.players) player.out = Math.max(0, player.out - recoveryRounds);
  }
  return { recoveryRounds, required, clubs };
}

/** Keep every score and the featured club's detailed boxes from the same game generation. */
function recordGame(world: NbaSharedSeason, game: NbaSharedGame, missing: ReturnType<typeof nbaSharedMissingStarters>): void {
  const { id, stage, round, label, box, availabilityDelay } = game;
  world.results.push({
    id, stage, round, ...(label ? { label } : {}),
    home: box.home.team, away: box.away.team, homePoints: box.home.pts, awayPoints: box.away.pts,
    ...(availabilityDelay ? { availabilityDelay } : {}),
  });
  const side = [box.home, box.away].find(club => club.team === world.team);
  if (!side) return;
  const starterCover = nbaSharedSettledStarterCover(missing, side);
  world.games.push(starterCover.length ? { ...game, starterCover } : game);
}

export function nbaSharedCompletedMatches(world: Pick<NbaSharedSeason, 'id' | 'league' | 'results'>) {
  return indexCompletedMatches({
    sport: 'basketball', competition: 'nba', startYear: world.league.season, worldId: world.id,
  }, world.results.map(({ id, stage, round, home, away, homePoints, awayPoints }) => ({
    id, stage, round, home, away, homeScore: homePoints, awayScore: awayPoints,
  })));
}

export function nbaSharedStandings(world: Pick<NbaSharedSeasonRecord, 'league' | 'results'>, conference?: 'East' | 'West'): NbaGmTeam[] {
  const differential = new Map<string, number>();
  for (const result of world.results) {
    if (result.stage !== 'regular') continue;
    const margin = result.homePoints - result.awayPoints;
    differential.set(result.home, (differential.get(result.home) ?? 0) + margin);
    differential.set(result.away, (differential.get(result.away) ?? 0) - margin);
  }
  const clubs = conference === 'East' ? EAST : conference === 'West' ? WEST : TEAM_IDS;
  return clubs.map(team => world.league.teams[team]).sort((a, b) =>
    b.wins - a.wins || (differential.get(b.abbr) ?? 0) - (differential.get(a.abbr) ?? 0) || a.abbr.localeCompare(b.abbr));
}

export function isNbaSharedSlate(slate: unknown): slate is string[] {
  if (!Array.isArray(slate) || slate.length !== TEAM_IDS.length * NBA_SHARED_GAMES_PER_ROUND / 2) return false;
  const appearances = new Map<string, number>();
  const pairs = new Set<string>();
  for (const fixture of slate) {
    if (typeof fixture !== 'string') return false;
    const [home, away, extra] = fixture.split('-');
    if (extra !== undefined || home === away || !TEAM_IDS.includes(home) || !TEAM_IDS.includes(away)) return false;
    const pair = [home, away].sort().join('-');
    if (pairs.has(pair)) return false;
    pairs.add(pair);
    appearances.set(home, (appearances.get(home) ?? 0) + 1);
    appearances.set(away, (appearances.get(away) ?? 0) + 1);
  }
  return TEAM_IDS.every(team => appearances.get(team) === NBA_SHARED_GAMES_PER_ROUND);
}

function recordPostseasonGame(next: NbaSharedSeason, game: NbaPostseasonGame, gameNumber: number, availabilityDelay?: NbaSharedAvailabilityDelay) {
  const missing = nbaSharedMissingStarters(game.home, game.away, next.team);
  const minutes: Record<string, number> = {};
  const box = nbaBoxScore(game.home, game.away, game.homeWon, game.draw, game.probability,
    (NBA_SHARED_ROUNDS + 1) * 1000 + gameNumber, next.league.season, minutes);
  recordGame(next, {
    id: `p${gameNumber}`, stage: 'postseason', round: next.league.round, label: game.label, box, minutes,
    ...(availabilityDelay ? { availabilityDelay } : {}),
  }, missing);
}

function closeNbaSharedPostseason(world: NbaSharedSeason, champion: string): NbaSharedSeason {
  world.champion = champion;
  world.league.champions.push({ season: world.league.season, team: champion });
  nbaAssessTax(world.league);
  nbaCloseSeasonStats(world.league);
  world.phase = 'complete';
  return world;
}

export function advanceNbaSharedPostseasonStage(world: NbaSharedSeason, turn: NbaSharedPostseasonTurn): NbaSharedSeason {
  const { stagedPostseason } = world;
  const stage = stagedPostseason && nextNbaSharedPostseasonStage(stagedPostseason);
  if (world.phase !== 'postseason' || !stagedPostseason || stage === undefined || turn.stage !== stage
    || (turn.role !== 'career' && turn.role !== 'front-office')) return world;
  const next: NbaSharedSeason = {
    ...world, league: structuredClone(world.league), results: [...world.results], games: [...world.games],
    postseason: [...world.postseason], stagedPostseason: { v: 1, stages: [...stagedPostseason.stages, turn] },
  };
  const standings = nbaSharedStandings(world).map(team => team.abbr);
  const seeds = nbaSharedPostseasonSeeds(standings);
  const settled: Record<string, TieOutcome> = {};
  for (const [index, series] of world.postseason.entries()) {
    settled[NBA_SHARED_POSTSEASON_TIES[index].id] = nbaSharedSeriesOutcome(series);
  }
  const gamesPlayed = new Map<string, number>();
  let gameNumber = 0;
  for (const game of world.results) {
    if (game.stage !== 'postseason') continue;
    gameNumber += 1;
    for (const club of [game.home, game.away]) gamesPlayed.set(club, (gamesPlayed.get(club) ?? 0) + 1);
  }
  // Each newly staged round has its own stream, independent of earlier series lengths.
  const rng = mulberry32(hash32(next.seed, 2, turn.stage));
  for (const tie of NBA_SHARED_POSTSEASON_TIES.filter(row => row.week === turn.stage)) {
    const pair = nbaSharedPostseasonPair(tie, seeds, standings, settled);
    if (!pair) throw new Error('An earlier postseason fixture has not settled.');
    const home = next.league.teams[pair.home], away = next.league.teams[pair.away];
    let delay = waitForEligiblePlayers(home, away, NBA_SHARED_GAME_MINIMUM.postseason);
    const series = playNbaPostseasonSeries(tie.label, home, away, rng, turn.stage === 1 ? 1 : 4, undefined, game => {
      recordPostseasonGame(next, game, ++gameNumber, delay);
      delay = undefined;
      for (const club of [game.home, game.away]) {
        const count = (gamesPlayed.get(club.abbr) ?? 0) + 1;
        gamesPlayed.set(club.abbr, count);
        if (count % 2 === 0) for (const player of club.players) if (player.out > 0) player.out -= 1;
      }
    });
    next.postseason.push(series);
    settled[tie.id] = nbaSharedSeriesOutcome(series);
  }
  return turn.stage === NBA_SHARED_POSTSEASON_STAGES.length ? closeNbaSharedPostseason(next, settled.Final.winner) : next;
}

export function advanceNbaSharedSeason(
  world: NbaSharedSeason, rounds = 1, onAthleteInjury?: (round: number, recoveryRounds: number) => void,
): NbaSharedSeason {
  if (world.phase === 'complete' || (world.phase === 'postseason' && world.stagedPostseason) || !Number.isInteger(rounds) || rounds < 1) return world;
  const next = { ...world, league: structuredClone(world.league), games: [...world.games], results: [...world.results] };

  if (next.phase === 'postseason') {
    const rng = mulberry32(hash32(next.seed, 2));
    let gameNumber = 0;
    let availabilityDelay: NbaSharedAvailabilityDelay | undefined;
    const seedOrder = nbaSharedStandings(next).map(team => team.abbr);
    const final = runNbaPlayoffs(next.league, rng, undefined, game => {
      recordPostseasonGame(next, game, ++gameNumber, availabilityDelay);
      availabilityDelay = undefined;
    }, seedOrder, (home, away) => {
      // No new playoff injuries occur after the series starts.
      availabilityDelay = waitForEligiblePlayers(home, away, NBA_SHARED_GAME_MINIMUM.postseason);
    });
    next.postseason = final.series;
    return closeNbaSharedPostseason(next, final.champion);
  }

  for (let i = 0; i < rounds && next.league.round <= NBA_SHARED_ROUNDS; i += 1) {
    const round = next.league.round;
    if (!isNbaSharedSlate(next.league.schedule?.[round - 1])) throw new Error('Shared season schedule has an invalid slate for round ' + round + '.');
    const rng = mulberry32(hash32(next.seed, 1, round));
    let availabilityDelay: NbaSharedAvailabilityDelay | undefined;
    let missing: ReturnType<typeof nbaSharedMissingStarters> = [];
    simRound(next.league, next.team, rng, {
      injuryRounds: onAthleteInjury && ((club, player, recoveryRounds) => {
        if (club === next.team && player.id === next.athleteId) onAthleteInjury(round, recoveryRounds);
        return recoveryRounds;
      }),
      beforeGame: (home, away) => {
        availabilityDelay = waitForEligiblePlayers(home, away, NBA_SHARED_GAME_MINIMUM.regular);
        missing = nbaSharedMissingStarters(home, away, next.team);
      },
      onGame: (box, minutes, index) => recordGame(next, {
        id: `r${round}-${index + 1}`, stage: 'regular', round, box, minutes,
        ...(availabilityDelay ? { availabilityDelay } : {}),
      }, missing),
    });
    next.league.round += 1;
  }
  if (next.league.round > NBA_SHARED_ROUNDS) next.phase = 'postseason';
  if (next.dateAdvance && next.league.round > next.dateAdvance.throughRound) delete next.dateAdvance;
  return next;
}

function rollOverNbaSharedSeason(world: NbaSharedSeason, draft: ReturnType<typeof chooseNbaSharedDraftProspect>): NbaSharedSeason {
  if (world.phase !== 'complete' || !world.champion) return world;
  const { openingSigning, matchEvents, rehabSessions, trainingEvents, injuryEvents, rotationEvents, trades, calendar,
    stagedPostseason, dateAdvance: _dateAdvance, ...continuing } = world;
  const { league, games, results, postseason, champion, team, athleteId } = continuing;
  const archived: NbaSharedSeasonArchive = structuredClone({ league, games, results, postseason, champion, team, athleteId,
    ...(openingSigning ? { openingSigning } : {}), ...(matchEvents ? { matchEvents } : {}),
    ...(rehabSessions ? { rehabSessions } : {}), ...(trainingEvents ? { trainingEvents } : {}),
    ...(injuryEvents ? { injuryEvents } : {}), ...(rotationEvents ? { rotationEvents } : {}),
    ...(trades ? { trades } : {}), ...(calendar ? { calendar } : {}), ...(stagedPostseason ? { stagedPostseason } : {}) });
  if (draft) archived.draft = draft.receipt;
  const year = league.season + 1;
  const seed = hash32(world.seed, year);
  const nextLeague = draft?.league ?? structuredClone(league);
  let reserve = 0;
  nbaOffseason(nextLeague, mulberry32(hash32(seed, 3)), undefined, {
    retainedPlayerId: athleteId,
    mintReserveId: () => `shared-${year}-reserve-${++reserve}`,
    bookSchedule: () => bookSharedSchedule(mulberry32(hash32(seed, 0))),
    keepIncomingDraftees: draft !== null,
    ageNewFreeAgentsOnce: true,
  });
  return {
    ...continuing,
    league: nextLeague, seed, calendar: createNbaSharedCalendar(year, !!stagedPostseason),
    seasonArchive: [...(world.seasonArchive ?? []), archived],
    phase: 'regular', champion: null, games: [], results: [], postseason: [],
    trainedRound: null, trainingSessions: 0,
    ...(stagedPostseason ? { stagedPostseason: { v: 1 as const, stages: [] } } : {}),
  };
}

export function startNextNbaSharedSeason(world: NbaSharedSeason, prospectId?: string): NbaSharedSeason {
  if (prospectId === undefined) return rollOverNbaSharedSeason(world, null);
  const draft = chooseNbaSharedDraftProspect(world, prospectId);
  return draft ? rollOverNbaSharedSeason(world, draft) : world;
}

export function startNextNbaSharedSeasonWithStaffDraft(world: NbaSharedSeason): NbaSharedSeason {
  const draft = delegateNbaSharedDraft(world);
  return draft ? rollOverNbaSharedSeason(world, draft) : world;
}

export function setNbaSharedRotation(world: NbaSharedSeason, slot: number, id: string): NbaSharedSeason {
  if (world.phase === 'complete') return world;
  const team = { ...world.league.teams[world.team] };
  if (!nbaSetRotationSlot(team, slot, id)) return world;
  return { ...world, league: { ...world.league, teams: { ...world.league.teams, [world.team]: team } } };
}

export function trainNbaSharedAthlete(world: NbaSharedSeason): NbaSharedSeason {
  if (world.phase !== 'regular' || world.trainedRound === world.league.round
    || world.trainingSessions >= NBA_SHARED_TRAINING_LIMIT) return world;

  const team = world.league.teams[world.team];
  const athlete = team.players.find(player => player.id === world.athleteId);
  if (!athlete || athlete.out > 0 || athlete.ovr >= athlete.pot) return world;

  const players = team.players.map(player => player.id === world.athleteId ? { ...player, ovr: player.ovr + 1 } : player);
  return {
    ...world,
    trainedRound: world.league.round,
    trainingSessions: world.trainingSessions + 1,
    trainingEvents: [...(world.trainingEvents ?? []), nbaSharedTrainingEvent(world.id, world, world.league.round, athlete.ovr)],
    league: { ...world.league, teams: { ...world.league.teams, [world.team]: { ...team, players } } },
  };
}

export function resolveNbaSharedTrade(
  world: NbaSharedSeason, partner: string, outgoingId: string, incomingId: string,
): { outcome: 'accepted' | NbaSharedTradeDecline; world: NbaSharedSeason } {
  const lastRound = nbaSharedLastTradeRound(world.calendar, world.league.schedule?.length ?? 0) ?? NBA_SHARED_ROUNDS;
  if (world.phase !== 'regular' || world.league.round > lastRound) return { outcome: 'closed', world };
  const current = world.league.teams[world.team];
  const other = world.league.teams[partner];
  const outgoing = current?.players.find(player => player.id === outgoingId);
  const incoming = other?.players.find(player => player.id === incomingId);
  if (partner === world.team || outgoingId === world.athleteId || !outgoing || !incoming) {
    return { outcome: 'invalid', world };
  }
  const home = { ...current };
  const away = { ...other };
  const outcome = nbaTrade(home, away, outgoingId, incomingId, false, world.league.cap, world.league.taxScale);
  if (outcome !== 'accepted') return { outcome, world };

  const receipt: NbaSharedTradeReceipt = {
    sequence: (world.trades?.length ?? 0) + 1, round: world.league.round, partner,
    outgoing: { id: outgoing.id, name: outgoing.name },
    incoming: { id: incoming.id, name: incoming.name },
  };
  return {
    outcome,
    world: {
      ...world, trades: [...(world.trades ?? []), receipt],
      league: { ...world.league, teams: { ...world.league.teams, [world.team]: home, [partner]: away } },
    },
  };
}

export function tradeNbaSharedPlayers(
  world: NbaSharedSeason, partner: string, outgoingId: string, incomingId: string,
): NbaSharedSeason {
  return resolveNbaSharedTrade(world, partner, outgoingId, incomingId).world;
}
