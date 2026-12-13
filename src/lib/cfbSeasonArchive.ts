import { CFB_ROUNDS, CFB_SCHOOL_MAP, type CfbPlayoffGame, type CfbSlateGame, type CfbState } from './cfbDynasty';
import { isCfbSeasonCalendar, type CfbSeasonCalendar } from './cfbSeasonCalendar';
import type { CollegeSeatState } from './collegeSeatBind';

export interface CfbSeasonReceipt {
  version: 1;
  season: number;
  school: string;
  regular: CfbSlateGame[];
  ccgs: CfbPlayoffGame[];
  bracket: CfbPlayoffGame[];
  champion: string;
  legacyScores?: true;
  calendar?: CfbSeasonCalendar;
}

type ArchiveState = Pick<CfbState, 'season' | 'natties' | 'completedSeasons'>;
type PostseasonScores = Pick<CfbSeasonReceipt, 'ccgs' | 'bracket' | 'champion'>;

const points = (score: number) => Number.isSafeInteger(score) && score >= 0;

function validPlayoffProgression(bracket: CfbPlayoffGame[]) {
  const expanded = bracket.length === 23;
  const rounds: [string, number][] = [['CFP First Round', expanded ? 8 : 4]];
  if (expanded) rounds.push(['CFP Second Round', 8]);
  rounds.push(['CFP Quarterfinal', 4], ['CFP Semifinal', 2], ['National Championship', 1]);

  const eliminated = new Set<string>();
  let advancing: string[] = [];
  let offset = 0;
  for (const [name, count] of rounds) {
    const games = bracket.slice(offset, offset + count);
    const playing = new Set(games.flatMap(game => [game.home, game.away]));
    if (games.some(game => game.name !== name) || playing.size !== count * 2
      || advancing.some(team => !playing.has(team)) || [...playing].some(team => eliminated.has(team))) return false;
    for (const game of games) eliminated.add(game.winner === game.home ? game.away : game.home);
    advancing = games.map(game => game.winner);
    offset += count;
  }
  return true;
}

function validPostseason(scores: PostseasonScores, legacy: boolean) {
  if (!Array.isArray(scores.ccgs) || ![4, 5].includes(scores.ccgs.length)
    || !Array.isArray(scores.bracket) || ![11, 23].includes(scores.bracket.length)) return false;
  const title = scores.bracket.at(-1);
  return title?.name === 'National Championship' && title.winner === scores.champion
    && [...scores.ccgs, ...scores.bracket].every(game => game && typeof game.name === 'string'
      && CFB_SCHOOL_MAP.has(game.home) && CFB_SCHOOL_MAP.has(game.away) && game.home !== game.away
      && (game.winner === game.home || game.winner === game.away)
      && points(game.hs) && points(game.as)
      && (legacy || (game.winner === game.home ? game.hs > game.as : game.as > game.hs))
      && (game.venue === undefined || game.venue === 'campus' || game.venue === 'neutral'))
    && validPlayoffProgression(scores.bracket);
}

function validRegular(rows: CfbSlateGame[], school: string) {
  return Array.isArray(rows) && rows.length <= CFB_ROUNDS
    && rows.every((row, i) => row && Number.isSafeInteger(row.round) && row.round >= 1 && row.round <= CFB_ROUNDS
      && (i === 0 || (rows[i - 1]?.round ?? CFB_ROUNDS) < row.round)
      && row.opp !== school && CFB_SCHOOL_MAP.has(row.opp) && points(row.us) && points(row.them)
      && typeof row.home === 'boolean' && typeof row.won === 'boolean'
      && row.us !== row.them && row.won === (row.us > row.them)
      && typeof row.conference === 'boolean' && typeof row.rivalry === 'boolean');
}

function championOnRecord(st: ArchiveState, season: number, club: string) {
  if (!Array.isArray(st.natties)) return false;
  const entries = st.natties.filter(row => row?.season === season);
  return entries.length === 1 && entries[0].team === club;
}

/** Keep the accepted football scoreboard before recruiting clears the live recap. */
export function retainCfbSeason(st: CfbState & CollegeSeatState, post: PostseasonScores | null | undefined) {
  const receipts = Array.isArray(st.completedSeasons) ? st.completedSeasons : [];
  if (!post || st.round !== CFB_ROUNDS || !CFB_SCHOOL_MAP.has(st.myTeam)
    || receipts.some(row => row?.season === st.season) || !championOnRecord(st, st.season, post.champion)) return;
  // The engine plays a year out against the last school. Its slate is not the coach's.
  const stint = st.seat?.career?.stints?.at(-1);
  if (st.seat && (!stint || stint.team !== st.myTeam || st.season < stint.from
    || !Array.isArray(stint.grades) || st.season >= stint.from + stint.grades.length)) return;
  if (!validPostseason(post, !st.depth)) return;
  const regular = st.mySlate ?? [];
  if (!validRegular(regular, st.myTeam)) return;
  st.completedSeasons = [...receipts, {
    version: 1, season: st.season, school: st.myTeam, regular: regular.map(game => ({ ...game })),
    ccgs: post.ccgs.map(game => ({ ...game })), bracket: post.bracket.map(game => ({ ...game })),
    champion: post.champion, ...(!st.depth ? { legacyScores: true } as const : {}),
    ...(isCfbSeasonCalendar(st.calendar, st.season) ? { calendar: { ...st.calendar } } : {}),
  }];
}

export function readCfbSeasonArchive(st: ArchiveState): CfbSeasonReceipt[] {
  if (!Array.isArray(st.completedSeasons)) return [];
  const seasons = st.completedSeasons;
  return seasons.filter(row => row && row.version === 1 && Number.isSafeInteger(row.season) && row.season <= st.season
    && seasons.filter(other => other?.season === row.season).length === 1
    && CFB_SCHOOL_MAP.has(row.school) && championOnRecord(st, row.season, row.champion)
    && (row.legacyScores === undefined || row.legacyScores === true)
    && validRegular(row.regular, row.school) && validPostseason(row, row.legacyScores === true)).reverse();
}
