import { CBB_CONFS, CBB_MARCH_ROUNDS, CBB_ROUNDS, CBB_SCHOOL_MAP, type CbbBracketGame, type CbbGame, type CbbSlateGame, type CbbState, type MarchResult } from './cbbDynasty';
import { isCbbSeasonCalendar, readCbbPostseasonCalendar, type CbbPostseasonCalendar, type CbbSeasonCalendar } from './cbbSeasonCalendar';
import type { CollegeSeatState } from './collegeSeatBind';

export interface CbbSeasonReceipt {
  version: 1;
  season: number;
  school: string;
  regular: CbbSlateGame[];
  confFinals: CbbGame[];
  bracket: CbbBracketGame[];
  champion: string;
  postseasonOnly?: true;
  calendar?: CbbSeasonCalendar;
  postseasonCalendar?: CbbPostseasonCalendar;
}

type ArchiveState = Pick<CbbState, 'season' | 'titles' | 'completedSeasons'>;
type MarchScores = Pick<MarchResult, 'confFinals' | 'bracket' | 'champion'>;
const score = (n: number) => Number.isSafeInteger(n) && n >= 0;

function validRegular(rows: CbbSlateGame[] | undefined, school: string): rows is CbbSlateGame[] {
  return Array.isArray(rows) && rows.length === 2 * CBB_ROUNDS && rows.every((game, index) => game
    && game.round === Math.floor(index / 2) + 1 && game.opp !== school && CBB_SCHOOL_MAP.has(game.opp)
    && typeof game.home === 'boolean' && typeof game.conference === 'boolean' && typeof game.rivalry === 'boolean'
    && typeof game.won === 'boolean' && score(game.us) && score(game.them) && game.us !== game.them
    && game.won === (game.us > game.them));
}

function validGame(game: CbbGame) {
  return game && game.home !== game.away && CBB_SCHOOL_MAP.has(game.home) && CBB_SCHOOL_MAP.has(game.away)
    && score(game.hs) && score(game.as) && game.hs !== game.as && game.winner === (game.hs > game.as ? game.home : game.away);
}

function validMarch({ confFinals, bracket, champion }: MarchScores) {
  if (!Array.isArray(confFinals) || confFinals.length !== CBB_CONFS.length
    || !confFinals.every((game, i) => validGame(game)
      && CBB_SCHOOL_MAP.get(game.home)?.conf === CBB_CONFS[i] && CBB_SCHOOL_MAP.get(game.away)?.conf === CBB_CONFS[i])
    || !Array.isArray(bracket) || bracket.length !== 31 || !bracket.every(validGame)) return false;
  let offset = 0;
  let advancing = confFinals.map(game => game.winner);
  for (const { name, games: count } of CBB_MARCH_ROUNDS) {
    const games = bracket.slice(offset, offset + count);
    const teams = new Set(games.flatMap(game => [game.home, game.away]));
    if (games.some(game => game.name !== name) || teams.size !== count * 2 || advancing.some(team => !teams.has(team))) return false;
    advancing = games.map(game => game.winner);
    offset += count;
  }
  return advancing[0] === champion;
}

function championOnRecord(st: ArchiveState, season: number, champion: string) {
  if (!Array.isArray(st.titles)) return false;
  const titles = st.titles.filter(title => title?.season === season);
  return titles.length === 1 && titles[0].team === champion;
}

/** Copy the coach's settled results before recruiting can clear them or change schools. */
export function retainCbbSeason(st: CbbState & CollegeSeatState, post: MarchResult | null | undefined) {
  const receipts = Array.isArray(st.completedSeasons) ? st.completedSeasons : [];
  if (!post || st.round !== CBB_ROUNDS || !CBB_SCHOOL_MAP.has(st.myTeam)
    || receipts.some(row => row?.season === st.season) || !championOnRecord(st, st.season, post.champion)) return;
  // A year out plays the former school's slate without adding a coached year to the stint.
  const stint = st.seat?.career?.stints?.at(-1);
  if (st.seat && (!stint || stint.team !== st.myTeam || st.season < stint.from
    || !Array.isArray(stint.grades) || st.season >= stint.from + stint.grades.length)) return;
  const postseasonOnly = st.depth === undefined && st.mySlate === undefined;
  const regular = st.mySlate ?? [];
  if ((!postseasonOnly && !validRegular(regular, st.myTeam)) || !validMarch(post)) return;
  const receipt: CbbSeasonReceipt = {
    version: 1, season: st.season, school: st.myTeam, regular: regular.map(game => ({ ...game })),
    confFinals: post.confFinals.map(game => ({ ...game })), bracket: post.bracket.map(game => ({ ...game })), champion: post.champion,
  };
  if (postseasonOnly) receipt.postseasonOnly = true;
  else {
    if (isCbbSeasonCalendar(st.calendar, st.season)) receipt.calendar = { ...st.calendar };
    const postseasonCalendar = readCbbPostseasonCalendar(st.postseasonCalendar, st.season);
    if (postseasonCalendar) receipt.postseasonCalendar = postseasonCalendar;
  }
  st.completedSeasons = [...receipts, receipt];
}

export function readCbbSeasonArchive(st: ArchiveState): CbbSeasonReceipt[] {
  if (!Array.isArray(st.completedSeasons)) return [];
  const seasons = st.completedSeasons;
  return seasons.filter(row => row && row.version === 1 && Number.isSafeInteger(row.season) && row.season <= st.season
    && seasons.filter(other => other?.season === row.season).length === 1
    && CBB_SCHOOL_MAP.has(row.school) && championOnRecord(st, row.season, row.champion)
    && (row.postseasonOnly === true ? Array.isArray(row.regular) && row.regular.length === 0
      : row.postseasonOnly === undefined && validRegular(row.regular, row.school))
    && validMarch(row)).reverse();
}
