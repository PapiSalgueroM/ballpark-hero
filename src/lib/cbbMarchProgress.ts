import {
  CBB_CONFS, CBB_MARCH_ROUNDS, CBB_ROUNDS, cbbConfStandings, cbbMarchField, cbbPoyDrawCount,
  finishCbbMarch, playCbbConferenceFinals, playCbbNationalRound, poyRace,
  type CbbBracketGame, type CbbGame, type CbbState, type MarchResult, type PoyFinalist,
} from './cbbDynasty';
import { cbbMatchEdition, readCbbMarchPrefix, readCbbRegularSeasonMatches, type CbbMarchReport } from './cbbMatchReports';
import { readCbbPostseasonCalendar } from './cbbSeasonCalendar';

export interface CbbMarchProgress {
  version: 1;
  season: number;
  school: string;
  draws: number[];
  confFinals: CbbGame[];
  field: string[];
  bracket: CbbBracketGame[];
}

export interface CbbMarchRecap {
  result: MarchResult;
  poy: PoyFinalist[];
}

// The modern engine draws once for the winner, twice for the scores and once for the margin.
const DRAWS_PER_GAME = 4;
const CONFERENCE_DRAWS = CBB_CONFS.length * 3 * DRAWS_PER_GAME;
const NATIONAL_PREFIXES = CBB_MARCH_ROUNDS.reduce((prefixes, stage) => [
  ...prefixes, prefixes[prefixes.length - 1] + stage.games,
], [0]);
const MARCH_DRAWS = CONFERENCE_DRAWS + NATIONAL_PREFIXES[NATIONAL_PREFIXES.length - 1] * DRAWS_PER_GAME;

const validDraw = (draw: number) => Number.isFinite(draw) && draw >= 0 && draw < 1;

export function canStartCbbMarch(st: CbbState): boolean {
  return !!st.depth && st.round === CBB_ROUNDS && st.marchProgress === undefined
    && !st.titles.some(title => title.season === st.season)
    && !!readCbbPostseasonCalendar(st.postseasonCalendar, st.season);
}

/** Reserve the original random stream without playing a postseason game. */
export function startCbbMarch(st: CbbState, rng: () => number): boolean {
  const edition = cbbMatchEdition(st.season, st.worldId);
  if (!canStartCbbMarch(st) || !edition || !readCbbRegularSeasonMatches(edition, st.myTeam, st.mySlate)) return false;
  const awards = cbbPoyDrawCount(st);
  if (!awards) return false;
  const draws = Array.from({ length: MARCH_DRAWS + awards }, () => rng());
  if (!draws.every(validDraw)) return false;
  st.marchProgress = { version: 1, season: st.season, school: st.myTeam, draws, confFinals: [], field: [], bracket: [] };
  return true;
}

export function readCbbMarchProgress(st: CbbState) {
  const progress = st.marchProgress;
  const edition = cbbMatchEdition(st.season, st.worldId);
  if (!progress || progress.version !== 1 || progress.season !== st.season || progress.school !== st.myTeam
    || !st.depth || st.round !== CBB_ROUNDS || st.titles.some(title => title.season === st.season)
    || !edition || !readCbbRegularSeasonMatches(edition, st.myTeam, st.mySlate)
    || !Array.isArray(progress.draws) || !Array.isArray(progress.confFinals)
    || !Array.isArray(progress.field) || !Array.isArray(progress.bracket)) return undefined;
  const hasConference = progress.confFinals.length !== 0;
  const nationalRounds = NATIONAL_PREFIXES.indexOf(progress.bracket.length);
  if (nationalRounds < 0 || nationalRounds >= CBB_MARCH_ROUNDS.length
    || (!hasConference && (nationalRounds !== 0 || progress.field.length !== 0))) return undefined;
  const awards = cbbPoyDrawCount(st);
  const consumed = hasConference ? CONFERENCE_DRAWS + progress.bracket.length * DRAWS_PER_GAME : 0;
  if (!awards || progress.draws.length !== MARCH_DRAWS + awards - consumed || !progress.draws.every(validDraw)) return undefined;
  let report: Omit<CbbMarchReport, 'champion'> | null = null;
  if (hasConference) {
    const prefix = readCbbMarchPrefix(edition, progress);
    if (!prefix || !progress.confFinals.every(({ home, away, winner }, index) => {
      const seeds = cbbConfStandings(st, CBB_CONFS[index]);
      return (home === seeds[0]?.id || home === seeds[3]?.id)
        && (away === seeds[1]?.id || away === seeds[2]?.id) && st.teams[winner]?.confChamp;
    })) return undefined;
    const field = cbbMarchField(st, progress.confFinals.map(final => final.winner));
    if (field.some((team, index) => team !== progress.field[index])) return undefined;
    report = prefix;
  }
  return { progress, nextStage: hasConference ? nationalRounds + 1 : 0, report, awards };
}

export function recordCbbMarch(st: CbbState, result: MarchResult, poy: PoyFinalist[]): CbbMarchRecap {
  st.poyWinners = [...(st.poyWinners ?? []), poy[0].name];
  st.titles.push({ season: st.season, team: result.champion });
  return { result, poy };
}

/** Advance a fenced copy. An invalid tape or prefix refuses the command. */
export function advanceCbbMarch(st: CbbState): { recap?: CbbMarchRecap } | null {
  const accepted = readCbbMarchProgress(st);
  if (!accepted) return null;
  const { progress, nextStage, awards } = accepted;
  let used = 0;
  const rng = () => progress.draws[used++];
  if (nextStage === 0) {
    const { confFinals, field } = playCbbConferenceFinals(st, rng);
    if (used !== CONFERENCE_DRAWS) return null;
    st.marchProgress = { ...progress, confFinals, field, draws: progress.draws.slice(used) };
    return {};
  }
  const round = CBB_MARCH_ROUNDS[nextStage - 1];
  const games = playCbbNationalRound(st, rng, progress.field, progress.bracket, nextStage - 1);
  const bracket = [...progress.bracket, ...games];
  if (used !== round.games * DRAWS_PER_GAME) return null;
  if (nextStage < CBB_MARCH_ROUNDS.length) {
    st.marchProgress = { ...progress, bracket, draws: progress.draws.slice(used) };
    return {};
  }
  const { confFinals, field } = progress;
  const result = finishCbbMarch(st, { confFinals, field, autoBids: confFinals.map(game => game.winner) }, bracket);
  const poy = poyRace(st, rng);
  if (used !== round.games * DRAWS_PER_GAME + awards || used !== progress.draws.length) return null;
  delete st.marchProgress;
  return { recap: recordCbbMarch(st, result, poy) };
}
