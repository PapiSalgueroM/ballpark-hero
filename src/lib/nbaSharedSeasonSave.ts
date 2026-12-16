import { NBA_ROSTER_MAX, NBA_TIPOFF_MIN, nbaMinContract, type NbaLeague } from './nbaFrontOffice';
import { signNbaSharedCapRoom, signNbaSharedMinimum } from './nbaSharedSigning';
import { askYears } from './gmContracts';
import type { NbaSharedDraftReceipt } from './nbaSharedDraft';
import { readNbaSharedStarterCover } from './nbaSharedStarterCover';
import { hasNbaSharedClubs, isNbaSharedSlate, nbaSharedStandings, startNextNbaSharedSeasonWithStaffDraft, tradeNbaSharedPlayers, NBA_SHARED_ROUNDS, NBA_SHARED_TRAINING_LIMIT, trainNbaSharedAthlete, type NbaSharedGame, type NbaSharedSeason, type NbaSharedSeasonArchive, type NbaSharedSeasonRecord } from './nbaSharedSeason';
import { NBA_SHARED_POSTSEASON_STAGES, NBA_SHARED_POSTSEASON_TIES, nbaSharedPostseasonPair, nbaSharedPostseasonSeeds, nbaSharedSeriesOutcome } from './nbaSharedPostseason';
import type { TieOutcome } from './finalsBracket';
import { advanceNbaSharedDateBatch, advanceNbaSharedSeasonWithEvents, validNbaSharedMatchEvents } from './nbaSharedSeasonEvents';
import { rehabNbaSharedAthlete } from './nbaSharedRehab';
import { validNbaSharedTrainingEvents } from './nbaSharedTraining';
import { validNbaSharedInjuryEvents } from './nbaSharedInjuries';
import { matchesNbaSharedSeasonAdvance, validNbaSharedSeasonAdvance } from './nbaSharedSeasonRollover';
import { setNbaSharedRotationWithReceipt, validNbaSharedRotationEvents } from './nbaSharedRotationHistory';
import { cancelNbaSharedDateAdvance, createNbaSharedCalendar, nbaSharedLastTradeRound, validNbaSharedCalendar, validNbaSharedDateAdvance } from './nbaSharedCalendar';
import { NBA_SHARED_DEFAULT_SLOT, nbaSharedSlotKey, type NbaSharedSlot } from './nbaSharedSeasonSlots';
import { NBA_SHARED_COMPETITION_RULES, NBA_SHARED_GAME_MINIMUM, validSimulationRound, validSimulationSeasonYear } from './simulationCompetitionRules';

const DATABASE = 'dukb-nba-shared-season';
const STORE = 'worlds';

type Revision = Pick<NbaSharedSeason, 'id' | 'revision'>;
export type NbaSharedSeasonChange = (world: NbaSharedSeason | null) => NbaSharedSeason | null;

export class NbaSharedSeasonConflict extends Error {
  constructor() {
    super('The shared season changed in another tab. Review the latest season and try again.');
  }
}

export class NbaSharedSeasonUnreadable extends Error {
  constructor() {
    super('This shared season could not be read. Its saved data is still on this device.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function validBoxPlayers(home: unknown, away: unknown, minutes: Record<string, unknown>): boolean {
  if (!Array.isArray(home) || !Array.isArray(away)) return false;
  const players = new Set<string>();
  for (const player of [...home, ...away]) {
    if (!isRecord(player) || typeof player.id !== 'string' || !player.id.trim() || players.has(player.id)
      || typeof player.name !== 'string' || !player.name.trim()
      || !isScore(player.pts) || !isScore(player.reb) || !isScore(player.ast) || !isScore(player.stl) || !isScore(player.blk)
      || (player.starter !== undefined && typeof player.starter !== 'boolean')) return false;
    const played = minutes[player.id];
    if (played !== undefined && (!isScore(played) || played > 48)) return false;
    players.add(player.id);
  }
  return true;
}

function validDelay(value: unknown, stage: unknown, home: unknown, away: unknown): value is NbaSharedGame['availabilityDelay'] {
  if (value === undefined) return true;
  if (stage !== 'regular' && stage !== 'postseason') return false;
  const required = NBA_SHARED_GAME_MINIMUM[stage];
  if (!isRecord(value) || value.required !== required
    || typeof value.recoveryRounds !== 'number' || !Number.isSafeInteger(value.recoveryRounds) || value.recoveryRounds <= 0
    || !Array.isArray(value.clubs) || value.clubs.length < 1 || value.clubs.length > 2) return false;
  const seen = new Set<string>();
  for (const club of value.clubs) {
    if (!isRecord(club) || typeof club.team !== 'string' || (club.team !== home && club.team !== away)
      || seen.has(club.team) || !isScore(club.available) || club.available >= required) return false;
    seen.add(club.team);
  }
  return true;
}

function delaysAgree(game: Record<string, unknown>, result: Record<string, unknown>) {
  const { stage, home, away } = result;
  const delay = game.availabilityDelay;
  const saved = result.availabilityDelay;
  if (!validDelay(delay, stage, home, away) || !validDelay(saved, stage, home, away)) return false;
  if (!delay || !saved) return delay === saved;
  return delay.recoveryRounds === saved.recoveryRounds && delay.clubs.length === saved.clubs.length
    && delay.clubs.every(club => saved.clubs.some(other => other.team === club.team && other.available === club.available));
}

function readFeaturedResults(
  results: unknown[], teams: Record<string, unknown>, schedule: string[][], season: number, nextRound: number, phase: unknown, featuredClub: string,
  staged: boolean,
): Map<string, Record<string, unknown>> | null {
  const rules = NBA_SHARED_COMPETITION_RULES;
  if (nextRound < 1 || nextRound > rules.postseason.firstRound
    || (phase === 'regular') !== (nextRound <= rules.regularRounds)) return null;
  const table = new Map(Object.keys(teams).map(team => [team, { wins: 0, losses: 0 }]));
  const seen = new Set<string>();
  const featured = new Map<string, Record<string, unknown>>();
  let regularResults = 0;
  let postseasonResults = 0;

  for (const row of results) {
    if (!isRecord(row)) return null;
    const { id, stage, round, home, away, homePoints, awayPoints } = row;
    if (typeof id !== 'string' || seen.has(id) || !validSimulationRound(rules, season, stage, round)
      || typeof home !== 'string' || typeof away !== 'string' || home === away || !table.has(home) || !table.has(away)
      || !isScore(homePoints) || !isScore(awayPoints) || (!rules.allowsDraw && homePoints === awayPoints)
      || !validDelay(row.availabilityDelay, stage, home, away)) return null;

    if (stage === 'regular') {
      const position = schedule[round - 1]?.indexOf(`${home}-${away}`) ?? -1;
      if (round >= nextRound || position < 0 || id !== `r${round}-${position + 1}`) return null;
      const [winner, loser] = homePoints > awayPoints ? [home, away] : [away, home];
      table.get(winner)!.wins++;
      table.get(loser)!.losses++;
      regularResults++;
    } else {
      if ((phase !== 'complete' && (phase !== 'postseason' || !staged)) || id !== `p${++postseasonResults}`) return null;
    }
    seen.add(id);
    if (home === featuredClub || away === featuredClub) featured.set(id, row);
  }
  if (regularResults !== schedule.slice(0, nextRound - 1).reduce((total, slate) => total + slate.length, 0)
    || (phase === 'complete' && postseasonResults === 0)) return null;
  for (const [team, { wins, losses }] of table) {
    const saved = teams[team];
    if (!isRecord(saved) || saved.wins !== wins || saved.losses !== losses) return null;
  }
  return featured;
}

function validRehabSessions(value: unknown, athleteId: string, lastRound: number): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length === 0 || value.length > NBA_SHARED_TRAINING_LIMIT) return false;
  let previousRound = 0;
  for (const receipt of value) {
    if (!isRecord(receipt) || receipt.athleteId !== athleteId || !isScore(receipt.round)
      || receipt.round <= previousRound || receipt.round > Math.min(lastRound, NBA_SHARED_ROUNDS)
      || (receipt.from !== 2 && receipt.from !== 3) || receipt.to !== receipt.from - 1) return false;
    previousRound = receipt.round;
  }
  return true;
}

function validTradeReceipts(
  value: unknown, teams: Record<string, unknown>, team: string, athleteId: string, lastRound: number,
): boolean {
  if (value === undefined) return true;
  if (!Array.isArray(value) || value.length === 0) return false;

  const roster = new Map<string, { club: string; name: string }>();
  for (const [club, row] of Object.entries(teams)) {
    if (!isRecord(row) || !Array.isArray(row.players)) return false;
    for (const player of row.players) {
      if (!isRecord(player) || typeof player.id !== 'string' || typeof player.name !== 'string' || roster.has(player.id)) return false;
      roster.set(player.id, { club, name: player.name });
    }
  }

  // Read the receipts backward so a player traded more than once can still be checked.
  let latest = lastRound;
  for (let i = value.length - 1; i >= 0; i--) {
    const trade = value[i];
    if (!isRecord(trade) || trade.sequence !== i + 1 || !isScore(trade.round) || trade.round < 1 || trade.round > latest
      || typeof trade.partner !== 'string' || trade.partner === team || !Object.prototype.hasOwnProperty.call(teams, trade.partner)
      || !isRecord(trade.outgoing) || !isRecord(trade.incoming)
      || typeof trade.outgoing.id !== 'string' || trade.outgoing.id === athleteId
      || typeof trade.incoming.id !== 'string' || trade.incoming.id === athleteId) return false;
    const sent = roster.get(trade.outgoing.id);
    const got = roster.get(trade.incoming.id);
    if (!sent || sent.club !== trade.partner || sent.name !== trade.outgoing.name
      || !got || got.club !== team || got.name !== trade.incoming.name) return false;
    roster.set(trade.outgoing.id, { ...sent, club: team });
    roster.set(trade.incoming.id, { ...got, club: trade.partner });
    latest = trade.round;
  }
  return true;
}

function validBookedRosters(teams: Record<string, unknown>): boolean {
  return hasNbaSharedClubs(teams) && Object.entries(teams).every(([id, club]) => isRecord(club) && club.abbr === id
    && Array.isArray(club.players) && club.players.length >= NBA_TIPOFF_MIN && club.players.length <= NBA_ROSTER_MAX
    && club.players.every(isRecord));
}

function validStagedPostseason(value: unknown, phase: unknown): boolean {
  if (value === undefined) return true;
  if (!isRecord(value) || value.v !== 1 || !Array.isArray(value.stages)) return false;
  const { stages } = value;
  const limit = NBA_SHARED_POSTSEASON_STAGES.length;
  if (phase === 'regular' ? stages.length !== 0 : phase === 'complete' ? stages.length !== limit : stages.length >= limit) return false;
  return [...stages].every((turn, index) => isRecord(turn) && turn.stage === index + 1
    && (turn.role === 'career' || turn.role === 'front-office'));
}

function validOpeningSigningTerms(
  signing: Record<string, unknown>, cap: number, teams: Record<string, unknown>, market: unknown[],
): boolean {
  const minimum = nbaMinContract(cap);
  if (signing.terms === undefined) return signing.years === 1 && signing.salary === minimum;
  if (signing.terms !== 'cap-room' || typeof signing.marketAge !== 'number' || !Number.isSafeInteger(signing.marketAge)
    || signing.marketAge < 1 || typeof signing.years !== 'number' || signing.years < 2 || signing.years !== askYears(signing.marketAge)
    || typeof signing.salary !== 'number' || signing.salary < minimum || typeof signing.capRoomBefore !== 'number'
    || !Number.isFinite(signing.capRoomBefore) || signing.capRoomBefore < signing.salary || signing.capRoomBefore > cap
    || market.some(player => isRecord(player) && player.id === signing.playerId)) return false;
  const players = Object.values(teams).flatMap(team => isRecord(team) && Array.isArray(team.players) ? team.players : []);
  const matches = players.filter(player => isRecord(player) && player.id === signing.playerId);
  const [signed] = matches;
  return matches.length === 1 && signed.name === signing.name && signed.pos === signing.position && signed.age === signing.marketAge
    && signed.salary === signing.salary && signed.years === signing.years;
}

function validSeasonRecord(value: Record<string, unknown>, phase: unknown): boolean {
  if (typeof value.team !== 'string' || typeof value.athleteId !== 'string'
    || !isRecord(value.league) || !isRecord(value.league.teams)
    || !Number.isInteger(value.league.round) || !validSimulationSeasonYear(NBA_SHARED_COMPETITION_RULES, value.league.season)
    || !validBookedRosters(value.league.teams)
    || !Array.isArray(value.league.schedule) || value.league.schedule.length !== NBA_SHARED_ROUNDS
    || !value.league.schedule.every(isNbaSharedSlate) || !Array.isArray(value.league.freeAgents)
    || !Array.isArray(value.games) || !Array.isArray(value.results) || !Array.isArray(value.postseason)
    || !validStagedPostseason(value.stagedPostseason, phase)
    || !validRehabSessions(value.rehabSessions, value.athleteId, Number(value.league.round))
    || !validNbaSharedCalendar(value.calendar, value.league.season, value.league.schedule.length, value.stagedPostseason !== undefined)) return false;
  const lastTradeRound = nbaSharedLastTradeRound(value.calendar, value.league.schedule.length) ?? NBA_SHARED_ROUNDS;
  if (!validTradeReceipts(value.trades, value.league.teams, value.team, value.athleteId,
    Math.min(Number(value.league.round), lastTradeRound))) return false;
  const signing = value.openingSigning;
  if (signing !== undefined && (!isRecord(signing) || signing.season !== value.league.season || signing.team !== value.team
    || typeof signing.playerId !== 'string' || !signing.playerId || signing.playerId === value.athleteId
    || typeof signing.name !== 'string' || !signing.name || typeof signing.position !== 'string' || !['G', 'F', 'C'].includes(signing.position)
    || typeof value.league.cap !== 'number' || !Number.isFinite(value.league.cap)
    || typeof signing.salary !== 'number' || !Number.isFinite(signing.salary) || signing.salary <= 0
    || !validOpeningSigningTerms(signing, value.league.cap, value.league.teams, value.league.freeAgents))) return false;
  const featured = readFeaturedResults(value.results, value.league.teams, value.league.schedule,
    value.league.season, Number(value.league.round), phase, value.team, value.stagedPostseason !== undefined);
  const club = value.league.teams[value.team];
  if (!featured || featured.size !== value.games.length || !isRecord(club) || !Array.isArray(club.players)
    || !club.players.some((player: unknown) => isRecord(player) && player.id === value.athleteId)) {
    return false;
  }
  for (const game of value.games) {
    const result = isRecord(game) && typeof game.id === 'string' ? featured.get(game.id) : undefined;
    if (!result || !isRecord(game.minutes) || !isRecord(game.box) || !isRecord(game.box.home) || !isRecord(game.box.away)
      || !validBoxPlayers(game.box.home.men, game.box.away.men, game.minutes)
      || game.stage !== result.stage || game.round !== result.round || game.box.home.team !== result.home || game.box.away.team !== result.away
      || game.box.home.pts !== result.homePoints || game.box.away.pts !== result.awayPoints || !delaysAgree(game, result)) {
      return false;
    }
    featured.delete(game.id);
  }
  return true;
}

function validPostseasonRecord(record: NbaSharedSeasonRecord): boolean {
  const { league, results, postseason, champion, stagedPostseason } = record;
  const complete = !stagedPostseason || stagedPostseason.stages.length === NBA_SHARED_POSTSEASON_STAGES.length;
  if (!Array.isArray(league.champions) || (complete
    ? typeof champion !== 'string' || !league.champions.some(winner => isRecord(winner) && winner.season === league.season && winner.team === champion)
    : champion !== null || league.champions.some(winner => isRecord(winner) && winner.season === league.season))) return false;
  const ties = stagedPostseason && NBA_SHARED_POSTSEASON_TIES.filter(tie => tie.week <= stagedPostseason.stages.length);
  if (ties && ties.length !== postseason.length) return false;
  const standings = ties ? nbaSharedStandings(record).map(team => team.abbr) : [];
  const seeds = ties ? nbaSharedPostseasonSeeds(standings) : [];
  const settled: Record<string, TieOutcome> = {};
  const games = results.filter(result => result.stage === 'postseason');
  if (ties && games.length > ties.reduce((max, tie) => max + (tie.week === 1 ? 1 : 7), 0)) return false;
  let index = 0;
  for (const [seriesIndex, series] of postseason.entries()) {
    if (!isRecord(series) || typeof series.name !== 'string' || !isScore(series.homeWins) || !isScore(series.awayWins)) return false;
    const tie = ties?.[seriesIndex];
    if (tie) {
      const pair = nbaSharedPostseasonPair(tie, seeds, standings, settled);
      if (!pair || series.name !== tie.label || series.home !== pair.home || series.away !== pair.away) return false;
    }
    const target = series.name.includes('Play-In') ? 1 : 4;
    const winningClub = series.homeWins === target ? series.home : series.away;
    if (Math.max(series.homeWins, series.awayWins) !== target || Math.min(series.homeWins, series.awayWins) >= target
      || series.winner !== winningClub) return false;
    const wins = { home: 0, away: 0 };
    for (let played = 0; played < series.homeWins + series.awayWins; played++) {
      const game = games[index++];
      if (!game || game.label !== series.name
        || !((game.home === series.home && game.away === series.away) || (game.home === series.away && game.away === series.home))) return false;
      if (tie && game.home !== (played < 2 || played === 4 || played === 6 ? series.home : series.away)) return false;
      const winner = game.homePoints > game.awayPoints ? game.home : game.away;
      wins[winner === series.home ? 'home' : 'away']++;
      if (played + 1 < series.homeWins + series.awayWins && Math.max(wins.home, wins.away) >= target) return false;
    }
    if (wins.home !== series.homeWins || wins.away !== series.awayWins) return false;
    if (tie) settled[tie.id] = nbaSharedSeriesOutcome(series);
  }
  const final = postseason.at(-1);
  return index === games.length && (!complete || (final?.name === 'NBA Finals' && final.winner === champion));
}

function validDraftReceipt(archive: NbaSharedSeasonArchive): boolean {
  const { draft, league, team } = archive;
  if (draft === undefined) return true;
  const clubs = Object.keys(league.teams);
  if (!isRecord(draft) || draft.year !== league.season + 1 || (draft.source !== undefined && draft.source !== 'staff')
    || !Array.isArray(draft.picks) || draft.picks.length !== clubs.length * 2) return false;
  const ids = new Set<string>();
  const slots = new Set<string>();
  return draft.picks.every((pick, index) => {
    const round = index < clubs.length ? 1 : 2;
    if (!isRecord(pick) || pick.overall !== index + 1 || pick.round !== round || !clubs.includes(pick.team)
      || typeof pick.playerId !== 'string' || !pick.playerId.startsWith(`shared-${draft.year}-prospect-`)
      || typeof pick.name !== 'string' || !pick.name || !['G', 'F', 'C'].includes(pick.position)
      || !Number.isInteger(pick.age) || pick.age < 19 || pick.age > 21) return false;
    const selectedBy = pick.team !== team ? 'cpu' : round === 1 && draft.source === undefined ? 'manager' : 'staff';
    if (pick.selectedBy !== selectedBy) return false;
    const slot = `${pick.team}:${round}`;
    if (ids.has(pick.playerId) || slots.has(slot)) return false;
    ids.add(pick.playerId);
    slots.add(slot);
    return true;
  });
}

function draftRostersMatch(league: NbaLeague, draft: NbaSharedDraftReceipt): boolean {
  const clubs = Object.values(league.teams);
  const players = [...clubs.flatMap(club => club.players), ...league.freeAgents];
  if (new Set(players.map(player => player.id)).size !== players.length) return false;
  return draft.picks.every(pick => league.teams[pick.team]?.players.some(player =>
    player.id === pick.playerId && player.name === pick.name && player.pos === pick.position && player.age === pick.age
    && player.out === 0 && player.rookieSeason === league.season
    && (pick.round === 1 ? player.years === 4 : player.years === 1 && player.salary === nbaMinContract(league.cap))));
}

function readWorld(value: unknown, slot: NbaSharedSlot): NbaSharedSeason | null {
  if (value === undefined) return null;
  if (!isRecord(value) || value.version !== 1 || typeof value.id !== 'string' || !value.id
    || typeof value.revision !== 'number' || !Number.isSafeInteger(value.revision) || value.revision < 0
    || typeof value.seed !== 'number' || !Number.isInteger(value.seed)
    || !['regular', 'postseason', 'complete'].includes(String(value.phase)) || !validSeasonRecord(value, value.phase)) {
    throw new NbaSharedSeasonUnreadable();
  }
  const world = value as unknown as NbaSharedSeason;
  const scoped = slot === NBA_SHARED_DEFAULT_SLOT ? world.slot === undefined
    : world.slot === slot && world.id.endsWith(`-${nbaSharedSlotKey(slot)}`);
  if (!scoped || ((world.phase === 'complete' || world.stagedPostseason) && !validPostseasonRecord(world))
    || !validNbaSharedMatchEvents(world.id, world) || !validNbaSharedDateAdvance(world)
    || !validNbaSharedTrainingEvents(world.id, world)
    || !validNbaSharedInjuryEvents(world.id, world, world.injuryEvents)
    || !validNbaSharedRotationEvents(world.id, world)) throw new NbaSharedSeasonUnreadable();
  const rehab = world.rehabSessions?.at(-1);
  const training = world.trainingEvents?.at(-1);
  if (training && (!isScore(world.trainingSessions) || world.trainingSessions > NBA_SHARED_TRAINING_LIMIT
    || world.trainingSessions < world.trainingEvents!.length + (world.rehabSessions?.length ?? 0)
    || world.trainedRound !== Math.max(training.timestamp.round, rehab?.round ?? 0))) throw new NbaSharedSeasonUnreadable();
  if (rehab && (!isScore(world.trainingSessions) || world.trainingSessions < world.rehabSessions!.length
    || world.trainingSessions > NBA_SHARED_TRAINING_LIMIT || !isScore(world.trainedRound) || world.trainedRound < rehab.round
    || world.trainedRound > world.league.round
    || (rehab.round === world.league.round && (world.trainedRound !== rehab.round
      || world.league.teams[world.team].players.find(player => player?.id === world.athleteId)?.out !== rehab.to)))) {
    throw new NbaSharedSeasonUnreadable();
  }
  const history = value.seasonArchive;
  if (history !== undefined && (!Array.isArray(history) || !history.every((archived, index) =>
    isRecord(archived) && archived.dateAdvance === undefined && validSeasonRecord(archived, 'complete')
    && isRecord(archived.league) && archived.league.season === world.league.season - history.length + index
    && validPostseasonRecord(archived as unknown as NbaSharedSeasonArchive)
    && validDraftReceipt(archived as unknown as NbaSharedSeasonArchive)
    && validNbaSharedMatchEvents(world.id, archived as unknown as NbaSharedSeasonArchive)
    && validNbaSharedTrainingEvents(world.id, archived as unknown as NbaSharedSeasonArchive)
    && validNbaSharedRotationEvents(world.id, archived as unknown as NbaSharedSeasonArchive)
    && validNbaSharedSeasonAdvance(world.id, archived as unknown as NbaSharedSeasonArchive,
      index === history.length - 1 ? world.calendar : history[index + 1]?.calendar)
    && validNbaSharedInjuryEvents(world.id, archived as unknown as NbaSharedSeasonArchive, archived.injuryEvents)))) {
    throw new NbaSharedSeasonUnreadable();
  }
  return world;
}

function keepsArchive(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  const history = current.seasonArchive ?? [];
  const updated = next.seasonArchive ?? [];
  const rollover = current.league.season !== next.league.season;
  if (updated.length !== history.length + Number(rollover)
    || !history.every((archive, index) => archive === updated[index] || JSON.stringify(archive) === JSON.stringify(updated[index]))) return false;
  if (!rollover) return true;
  if (current.phase !== 'complete' || next.phase !== 'regular' || next.league.round !== 1
    || next.league.season !== current.league.season + 1 || next.champion !== null || next.postseason.length !== 0
    || next.team !== current.team || next.athleteId !== current.athleteId) return false;
  const finished = updated[history.length];
  if (finished.seasonAdvance) return matchesNbaSharedSeasonAdvance(current, next, finished);
  const { league, games, results, postseason, champion, team, athleteId, openingSigning, matchEvents, rehabSessions, trainingEvents, injuryEvents, rotationEvents, trades, calendar, stagedPostseason } = current;
  const { draft, ...archived } = finished;
  if (draft?.source === 'staff') {
    const expected = startNextNbaSharedSeasonWithStaffDraft(current);
    return expected !== current && JSON.stringify({ ...expected, revision: next.revision }) === JSON.stringify(next);
  }
  return JSON.stringify(archived) === JSON.stringify({ league, games, results, postseason, champion, team, athleteId,
    ...(openingSigning ? { openingSigning } : {}), ...(matchEvents ? { matchEvents } : {}),
    ...(rehabSessions ? { rehabSessions } : {}), ...(trainingEvents ? { trainingEvents } : {}),
    ...(injuryEvents ? { injuryEvents } : {}), ...(rotationEvents ? { rotationEvents } : {}),
    ...(trades ? { trades } : {}), ...(calendar ? { calendar } : {}), ...(stagedPostseason ? { stagedPostseason } : {}) })
    && (!draft || draftRostersMatch(next.league, draft));
}

function keepsMatchEvents(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.matchEvents === undefined;
  if (current.matchEvents === undefined && next.matchEvents === undefined) return true;
  if (next.matchEvents === undefined) return false;
  const before = current.matchEvents ?? [];
  const after = next.matchEvents;
  if (after.length < before.length
    || !before.every((event, index) => event === after[index] || JSON.stringify(event) === JSON.stringify(after[index]))) return false;
  const settled = new Set(current.games.map(game => game.id));
  const fixtures = next.games.filter(game => !settled.has(game.id));
  const added = after.slice(before.length);
  return added.length === fixtures.length && added.every((event, index) => event.subject.id === fixtures[index].id
    && event.source.rulesetVersion === NBA_SHARED_COMPETITION_RULES.version);
}

function keepsStagedPostseason(current: NbaSharedSeason | null, next: NbaSharedSeason): boolean {
  const progress = next.stagedPostseason;
  if (!current) return !progress || (next.phase === 'regular' && progress.stages.length === 0);
  const before = current.stagedPostseason;
  if (!before || !progress) return before === progress;
  if (current.league.season !== next.league.season) return progress.stages.length === 0;
  if (current.seed !== next.seed) return false;
  if (JSON.stringify(before) === JSON.stringify(progress)) {
    if (current.phase === 'regular') return true;
    // A genuine rotation between rounds is compared in full by keepsRotationEvents.
    if (current.rotationEvents?.length !== next.rotationEvents?.length) return current.phase === 'postseason';
    return JSON.stringify({ ...current, revision: next.revision }) === JSON.stringify(next);
  }
  if (progress.stages.length !== before.stages.length + 1) return false;
  const turn = progress.stages.at(-1)!;
  const expected = advanceNbaSharedSeasonWithEvents(current, {
    worldId: current.id, season: current.league.season, round: current.league.round, role: turn.role,
    action: 'play-postseason-stage', postseasonStage: turn.stage,
  });
  return expected !== current && JSON.stringify({ ...expected, revision: next.revision }) === JSON.stringify(next);
}

function validateAvailabilityHistory(current: NbaSharedSeason | null, next: NbaSharedSeason): void {
  const injuryError = 'Injury history must match the accepted rounds.';
  const coverError = 'Starter cover must match the settled games.';
  if (!current || current.league.season !== next.league.season) {
    if (next.injuryEvents !== undefined) throw new Error(injuryError);
    if (next.games.some(game => game.starterCover !== undefined)) throw new Error(coverError);
    return;
  }
  // The stage transaction compares the whole batch, including injury and starter coverage.
  if (current.stagedPostseason && current.stagedPostseason.stages.length !== next.stagedPostseason?.stages.length) return;
  const incoming = new Map(next.games.map(game => [game.id, game]));
  for (const game of current.games) {
    if (JSON.stringify(game.starterCover) !== JSON.stringify(incoming.get(game.id)?.starterCover)) throw new Error(coverError);
    incoming.delete(game.id);
  }
  for (const game of incoming.values()) {
    if (game.starterCover !== undefined && !readNbaSharedStarterCover(game, next)) throw new Error(coverError);
  }
  const first = next.matchEvents?.[current.matchEvents?.length ?? 0];
  const rounds = next.league.round - current.league.round;
  const regular = current.phase === 'regular' && rounds > 0;
  const playoffs = current.phase === 'postseason' && next.phase === 'complete';
  if (!first || (!regular && !playoffs)) {
    if (JSON.stringify(current.injuryEvents) !== JSON.stringify(next.injuryEvents)) throw new Error(injuryError);
    return;
  }
  const action = first.source.action;
  if (action !== 'play-round' && action !== 'sim-regular-season' && action !== 'play-postseason') throw new Error(injuryError);
  if (action === 'play-postseason' ? !playoffs : !regular) throw new Error(injuryError);
  // Use the existing deterministic injury check for the actual kickoff inputs too.
  const expected = advanceNbaSharedSeasonWithEvents(current, {
    worldId: current.id, season: current.league.season, round: current.league.round,
    role: first.actor.kind === 'athlete' ? 'career' : 'front-office', action,
  }, regular ? rounds : 1);
  if (expected.league.round !== next.league.round || JSON.stringify(expected.injuryEvents) !== JSON.stringify(next.injuryEvents)) throw new Error(injuryError);
  const settled = expected.games.slice(current.games.length);
  if (settled.length !== incoming.size || settled.some(game => !incoming.has(game.id)
    || JSON.stringify(game.starterCover) !== JSON.stringify(incoming.get(game.id)?.starterCover))) throw new Error(coverError);
}

function keepsDateAdvance(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  const prior = current.dateAdvance;
  const job = next.dateAdvance;
  if (current.league.season !== next.league.season) return job === undefined;
  if (prior) {
    if (job) return job === prior || JSON.stringify(job) === JSON.stringify(prior);
    if (next.league.round > prior.throughRound) return true;
    const cancelled = cancelNbaSharedDateAdvance(current, prior.id);
    return JSON.stringify({ ...cancelled, revision: next.revision }) === JSON.stringify(next);
  }
  if (!job) return true;
  const first = next.matchEvents?.[current.matchEvents?.length ?? 0];
  if (first?.source.action !== 'sim-regular-season') return false;
  const accepted = advanceNbaSharedDateBatch(current, job, first.actor.kind === 'athlete' ? 'career' : 'front-office');
  return accepted !== current && JSON.stringify({ ...accepted, revision: next.revision }) === JSON.stringify(next);
}

function keepsOpeningSigning(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.openingSigning === undefined;
  if (current.openingSigning) return current.openingSigning === next.openingSigning
    || JSON.stringify(current.openingSigning) === JSON.stringify(next.openingSigning);
  if (!next.openingSigning) return true;
  const { playerId, terms } = next.openingSigning;
  const accepted = terms === 'cap-room' ? signNbaSharedCapRoom(current, {
    worldId: current.id, season: current.league.season, round: current.league.round, role: 'front-office', playerId,
  }) : signNbaSharedMinimum(current, playerId);
  return accepted !== current && JSON.stringify({ ...accepted, revision: next.revision }) === JSON.stringify(next);
}

function keepsRehabSessions(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.rehabSessions === undefined;
  if (current.rehabSessions === next.rehabSessions || JSON.stringify(current.rehabSessions) === JSON.stringify(next.rehabSessions)) return true;
  const accepted = rehabNbaSharedAthlete(current, {
    worldId: current.id, season: current.league.season, round: current.league.round, role: 'career',
  });
  return accepted !== current && JSON.stringify({ ...accepted, revision: next.revision }) === JSON.stringify(next);
}

function keepsTrainingEvents(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.trainingEvents === undefined;
  if (JSON.stringify(current.trainingEvents) === JSON.stringify(next.trainingEvents)) {
    const rating = (world: NbaSharedSeason) => world.league.teams[world.team]?.players.find(player => player.id === world.athleteId)?.ovr;
    const preparationUnchanged = next.trainingSessions === current.trainingSessions && next.trainedRound === current.trainedRound;
    // The store separately requires an exact accepted rehab when those receipts change.
    return rating(current) === rating(next) && (preparationUnchanged || current.rehabSessions?.length !== next.rehabSessions?.length);
  }
  const trained = trainNbaSharedAthlete(current);
  return trained !== current && JSON.stringify({ ...trained, revision: next.revision }) === JSON.stringify(next);
}

function keepsTrades(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.trades === undefined;
  if (current.trades === next.trades || JSON.stringify(current.trades) === JSON.stringify(next.trades)) {
    // The opening signing has already been checked against its full transaction.
    if (!current.openingSigning && next.openingSigning) return true;
    const sameMarket = JSON.stringify(current.league.freeAgents) === JSON.stringify(next.league.freeAgents);
    return sameMarket && Object.entries(current.league.teams).every(([club, { players }]) => {
      const nextPlayers = next.league.teams[club]?.players;
      return players.length === nextPlayers?.length && players.every(player => nextPlayers.some(row => row.id === player.id));
    });
  }
  const trades = next.trades;
  if (!trades || trades.length !== (current.trades?.length ?? 0) + 1) return false;
  const receipt = trades[trades.length - 1];
  const accepted = tradeNbaSharedPlayers(current, receipt.partner, receipt.outgoing.id, receipt.incoming.id);
  return accepted !== current && JSON.stringify({ ...accepted, revision: next.revision }) === JSON.stringify(next);
}

function keepsRotationEvents(current: NbaSharedSeason, next: NbaSharedSeason): boolean {
  if (current.league.season !== next.league.season) return next.rotationEvents === undefined;
  if (JSON.stringify(current.rotationEvents) === JSON.stringify(next.rotationEvents)) {
    // Accepted transfers can reconcile the slots. Their own receipts are already checked above.
    if (current.openingSigning?.playerId !== next.openingSigning?.playerId || current.trades?.length !== next.trades?.length) return true;
    return JSON.stringify(current.league.teams[current.team].rotation) === JSON.stringify(next.league.teams[next.team].rotation);
  }
  if (next.rotationEvents?.length !== (current.rotationEvents?.length ?? 0) + 1) return false;
  const receipt = next.rotationEvents.at(-1)!;
  const slot = receipt.payload.selectedSlot;
  const selected = receipt.payload.moves.find(move => move.slot === slot);
  if (!selected) return false;
  const expected = setNbaSharedRotationWithReceipt(current, {
    worldId: current.id, season: current.league.season, round: current.league.round,
    role: 'front-office', slot, playerId: selected.to.id,
  });
  return expected !== current && JSON.stringify({ ...expected, revision: next.revision }) === JSON.stringify(next);
}

function openSeasonDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessSeason(
  mode: IDBTransactionMode,
  slot: NbaSharedSlot,
  apply: (current: NbaSharedSeason | null, store: IDBObjectStore) => NbaSharedSeason | null,
): Promise<NbaSharedSeason | null> {
  const database = await openSeasonDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const store = transaction.objectStore(STORE);
      const request = store.get(nbaSharedSlotKey(slot));
      let next: NbaSharedSeason | null = null;
      let failure: unknown;
      request.onsuccess = () => {
        try {
          next = apply(readWorld(request.result, slot), store);
        } catch (error) {
          failure = error;
          transaction.abort();
        }
      };
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(failure ?? transaction.error);
    });
  } finally {
    database.close();
  }
}

export function loadNbaSharedSeason(slot: NbaSharedSlot = NBA_SHARED_DEFAULT_SLOT): Promise<NbaSharedSeason | null> {
  return accessSeason('readonly', slot, current => current);
}

export function commitNbaSharedSeason(
  expected: Revision | null, change: NbaSharedSeasonChange, slot: NbaSharedSlot = NBA_SHARED_DEFAULT_SLOT,
): Promise<NbaSharedSeason | null> {
  return accessSeason('readwrite', slot, (current, store) => {
    if (current?.id !== expected?.id || current?.revision !== expected?.revision) {
      throw new NbaSharedSeasonConflict();
    }
    const updated = change(current);
    if (!updated || updated === current) return current;
    if (current && updated.id !== current.id) throw new Error('Shared season identity changed.');
    const next = { ...updated, revision: (current?.revision ?? -1) + 1 };
    readWorld(next, slot);
    if (current && !keepsArchive(current, next)) throw new Error('The previous shared season must be archived before advancing.');
    const expectedCalendar = current && next.league.season === current.league.season
      ? current.calendar : createNbaSharedCalendar(next.league.season, !!next.stagedPostseason);
    if (JSON.stringify(next.calendar) !== JSON.stringify(expectedCalendar)) {
      throw new Error('The shared season calendar must stay pinned to its edition.');
    }
    if (current ? !keepsMatchEvents(current, next) : next.matchEvents !== undefined) {
      throw new Error('Match events must keep the saved history and match the newly settled fixtures.');
    }
    if (!keepsStagedPostseason(current, next)) throw new Error('The postseason stage must match the accepted bracket and results.');
    validateAvailabilityHistory(current, next);
    if (current ? !keepsDateAdvance(current, next) : next.dateAdvance !== undefined) {
      throw new Error('The paused date advance must match the saved checkpoint.');
    }
    if (current ? !keepsOpeningSigning(current, next) : next.openingSigning !== undefined) {
      throw new Error('The signing must match the opening roster and market.');
    }
    if (current ? !keepsRehabSessions(current, next) : next.rehabSessions !== undefined) {
      throw new Error('The rehab record must match the accepted athlete session.');
    }
    if (current ? !keepsTrainingEvents(current, next) : next.trainingEvents !== undefined) {
      throw new Error('The training record must match the accepted athlete session.');
    }
    if (current ? !keepsTrades(current, next) : next.trades !== undefined) {
      throw new Error('Trade history and the market must match accepted roster moves.');
    }
    if (current ? !keepsRotationEvents(current, next) : next.rotationEvents !== undefined) {
      throw new Error('Rotation history must match the accepted lineup change.');
    }
    store.put(next, nbaSharedSlotKey(slot));
    return next;
  });
}
