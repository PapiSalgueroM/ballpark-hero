import {
  CBB_CONFS, CBB_MARCH_ROUNDS, CBB_ROUNDS, CBB_SCHOOL_MAP, DANCE_SIZE, type CbbBracketGame,
  type CbbGame, type CbbSlateGame, type CbbState, type MarchResult,
} from './cbbDynasty';
import { CBB_DYNASTY_COMPETITION_RULES, type SimulationCompetitionEdition } from './simulationCompetitionRules';
import { indexCompletedMatches, type MatchCompletedV1 } from './simulationMatchArchive';
import { isSimulationWorldId } from './simulationWorldId';

type CbbEdition = Extract<SimulationCompetitionEdition, { competition: 'cbb-dynasty' }>;
type MatchRows = Parameters<typeof indexCompletedMatches>[1];
type CbbMarchScores = Pick<MarchResult, 'confFinals' | 'bracket' | 'champion'> & Partial<Pick<MarchResult, 'autoBids' | 'field'>>;
type MarchMatch = MatchCompletedV1 & Pick<CbbGame, 'winner'>;
type BracketMatch = MarchMatch & Pick<CbbBracketGame, 'name' | 'homeSeed' | 'awaySeed'>;

export interface CbbRegularMatch {
  match: MatchCompletedV1;
  slate: CbbSlateGame;
}

export interface CbbMarchReport {
  confFinals: MarchMatch[];
  bracket: BracketMatch[];
  champion: string;
}

export function cbbMatchEdition(season: number, worldId?: string): CbbEdition | undefined {
  if (worldId !== undefined && !isSimulationWorldId(worldId)) return undefined;
  return { competition: 'cbb-dynasty', sport: 'basketball', startYear: season, ...(worldId ? { worldId } : {}) };
}

function matched(edition: CbbEdition, rows: MatchRows): MatchCompletedV1[] | undefined {
  try {
    const matches = [...indexCompletedMatches(edition, rows).values()];
    return matches.length === rows.length ? matches : undefined;
  } catch {
    return undefined;
  }
}

function regularRound(edition: CbbEdition, school: string, round: number, rows: CbbSlateGame[]): CbbRegularMatch[] | undefined {
  if (rows.length !== 2 || !CBB_SCHOOL_MAP.has(school) || !rows.every(game => game
    && game.round === round && game.opp !== school && CBB_SCHOOL_MAP.has(game.opp)
    && typeof game.home === 'boolean' && typeof game.conference === 'boolean' && typeof game.rivalry === 'boolean'
    && typeof game.won === 'boolean' && game.won === (game.us > game.them))) return undefined;
  const matches = matched(edition, rows.map((game, i) => ({
    id: `${edition.startYear}:regular:${school}:${round}:${i + 1}`, stage: 'regular', round,
    home: game.home ? school : game.opp, away: game.home ? game.opp : school,
    homeScore: game.home ? game.us : game.them, awayScore: game.home ? game.them : game.us,
  })));
  return matches?.map((match, i) => {
    const home = match.home === school;
    const us = home ? match.homeScore : match.awayScore;
    const them = home ? match.awayScore : match.homeScore;
    return { match, slate: { ...rows[i], home, opp: home ? match.away : match.home, us, them, won: us > them } };
  });
}

export function readCbbRegularSeasonMatches(edition: CbbEdition, school: string, rows: CbbSlateGame[] | undefined): CbbRegularMatch[] | undefined {
  if (!Array.isArray(rows) || rows.length !== 2 * CBB_ROUNDS) return undefined;
  const matches: CbbRegularMatch[] = [];
  for (let round = 1; round <= CBB_ROUNDS; round++) {
    const games = regularRound(edition, school, round, rows.slice((round - 1) * 2, round * 2));
    if (!games) return undefined;
    matches.push(...games);
  }
  return matches;
}

/** A damaged round stays out of the active report while earlier accepted rounds remain readable. */
export function readCbbPlayedSlate(st: CbbState, through: number): CbbSlateGame[] {
  const edition = cbbMatchEdition(st.season, st.worldId);
  if (!edition || !Array.isArray(st.mySlate) || st.mySlate.length > 2 * CBB_ROUNDS) return [];
  const results: CbbSlateGame[] = [];
  for (let round = 1; round <= Math.min(through, CBB_ROUNDS); round++) {
    const games = regularRound(edition, st.myTeam, round, st.mySlate.filter(game => game?.round === round));
    if (games) results.push(...games.map(game => game.slate));
  }
  return results;
}

function validWinner(game: CbbGame) {
  return !!game && CBB_SCHOOL_MAP.has(game.home) && CBB_SCHOOL_MAP.has(game.away)
    && game.winner === (game.hs > game.as ? game.home : game.away);
}

function postseasonRows(edition: CbbEdition, round: number, games: CbbGame[]): MarchMatch[] | undefined {
  const matches = matched(edition, games.map((game, i) => ({
    id: `${edition.startYear}:postseason:${round}:${i + 1}`, stage: 'postseason', round,
    home: game.home, away: game.away, homeScore: game.hs, awayScore: game.as,
  })));
  return matches?.map((match, i) => ({ ...match, winner: games[i].winner }));
}

/** Project the scores of whole reached rounds against the published seeds and advancement. */
export function readCbbMarchPrefix(edition: CbbEdition, { confFinals, bracket, field, autoBids }:
  Pick<MarchResult, 'confFinals' | 'bracket' | 'field'> & Partial<Pick<MarchResult, 'autoBids'>>): Omit<CbbMarchReport, 'champion'> | undefined {
  if (!Array.isArray(confFinals) || confFinals.length !== CBB_CONFS.length
    || !confFinals.every((game, i) => validWinner(game)
      && CBB_SCHOOL_MAP.get(game.home)?.conf === CBB_CONFS[i] && CBB_SCHOOL_MAP.get(game.away)?.conf === CBB_CONFS[i])
    || !Array.isArray(bracket) || bracket.length >= DANCE_SIZE || !bracket.every(validWinner)
    || !Array.isArray(field) || field.length !== DANCE_SIZE || !field.every(team => CBB_SCHOOL_MAP.has(team))) return undefined;
  const seed = new Map(field.map((team, index) => [team, index + 1]));
  if (seed.size !== DANCE_SIZE || confFinals.some(game => !seed.has(game.winner))
    || (autoBids !== undefined && (!Array.isArray(autoBids) || autoBids.length !== CBB_CONFS.length
      || confFinals.some((game, i) => game.winner !== autoBids[i])))) return undefined;

  const conferenceRound = CBB_DYNASTY_COMPETITION_RULES.postseason.firstRound;
  const finals = postseasonRows(edition, conferenceRound, confFinals);
  if (!finals) return undefined;
  const tournament: BracketMatch[] = [];
  let offset = 0;
  let advancing = field;
  for (const [round, { name, games: count }] of CBB_MARCH_ROUNDS.entries()) {
    if (offset === bracket.length) break;
    const games = bracket.slice(offset, offset + count);
    if (games.length !== count || games.some((game, i) => game.name !== name || game.home !== advancing[i]
      || game.away !== advancing[advancing.length - i - 1] || game.homeSeed !== seed.get(game.home)
      || game.awaySeed !== seed.get(game.away))) return undefined;
    const matches = postseasonRows(edition, conferenceRound + round + 1, games);
    if (!matches) return undefined;
    tournament.push(...matches.map((match, i) => {
      const { name: stage, homeSeed, awaySeed } = games[i];
      return { ...match, name: stage, homeSeed, awaySeed };
    }));
    advancing = games.map(game => game.winner).sort((a, b) => seed.get(a)! - seed.get(b)!);
    offset += count;
  }
  return { confFinals: finals, bracket: tournament };
}

/** A closed archive always has all rounds, and older editions recover the original seeds from round one. */
export function readCbbMarchMatches(edition: CbbEdition, { confFinals, bracket, champion, autoBids, field: recordedField }: CbbMarchScores): CbbMarchReport | undefined {
  if (!Array.isArray(bracket) || bracket.length !== DANCE_SIZE - 1) return undefined;
  const firstRound = bracket.slice(0, DANCE_SIZE / 2);
  if (!firstRound.every(validWinner)) return undefined;
  const field = [...firstRound.map(game => game.home), ...firstRound.map(game => game.away).reverse()];
  if (recordedField !== undefined && (!Array.isArray(recordedField) || recordedField.length !== DANCE_SIZE
    || field.some((team, i) => team !== recordedField[i]))) return undefined;
  const report = readCbbMarchPrefix(edition, { confFinals, bracket, field, autoBids });
  return report && report.bracket.at(-1)?.winner === champion ? { ...report, champion } : undefined;
}
