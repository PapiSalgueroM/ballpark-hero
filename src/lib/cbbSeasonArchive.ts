import { CBB_ROUNDS, CBB_SCHOOL_MAP, type CbbBracketGame, type CbbGame, type CbbSlateGame, type CbbState, type MarchResult } from './cbbDynasty';
import { isCbbSeasonCalendar, readCbbPostseasonCalendar, type CbbPostseasonCalendar, type CbbSeasonCalendar } from './cbbSeasonCalendar';
import { cbbMatchEdition, readCbbMarchMatches, readCbbRegularSeasonMatches, type CbbMarchReport, type CbbRegularMatch } from './cbbMatchReports';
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

type ArchiveState = Pick<CbbState, 'season' | 'titles' | 'completedSeasons' | 'worldId'>;

interface CbbSeasonReport {
  archive: CbbSeasonReceipt;
  regular: CbbRegularMatch[];
  march: CbbMarchReport;
}

function championOnRecord(st: ArchiveState, season: number, champion: string) {
  if (!Array.isArray(st.titles)) return false;
  const titles = st.titles.filter(title => title?.season === season);
  return titles.length === 1 && titles[0].team === champion;
}

export function readCbbActiveMarch(st: ArchiveState, post: MarchResult | undefined): CbbMarchReport | undefined {
  const edition = cbbMatchEdition(st.season, st.worldId);
  return edition && post && championOnRecord(st, st.season, post.champion) ? readCbbMarchMatches(edition, post) : undefined;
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
  const edition = cbbMatchEdition(st.season, st.worldId);
  if (!edition || (!postseasonOnly && !readCbbRegularSeasonMatches(edition, st.myTeam, regular)) || !readCbbMarchMatches(edition, post)) return;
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

export function readCbbSeasonReports(st: ArchiveState): CbbSeasonReport[] {
  if (!Array.isArray(st.completedSeasons)) return [];
  const seasons = st.completedSeasons;
  return seasons.flatMap(archive => {
    if (!archive || archive.version !== 1 || !Number.isSafeInteger(archive.season) || archive.season > st.season
      || seasons.filter(other => other?.season === archive.season).length !== 1
      || !CBB_SCHOOL_MAP.has(archive.school) || !championOnRecord(st, archive.season, archive.champion)) return [];
    const edition = cbbMatchEdition(archive.season, st.worldId);
    if (!edition) return [];
    const regular = archive.postseasonOnly === true && Array.isArray(archive.regular) && archive.regular.length === 0
      ? [] : archive.postseasonOnly === undefined ? readCbbRegularSeasonMatches(edition, archive.school, archive.regular) : undefined;
    const march = readCbbMarchMatches(edition, archive);
    return regular && march ? [{ archive, regular, march }] : [];
  }).reverse();
}

export function readCbbSeasonArchive(st: ArchiveState): CbbSeasonReceipt[] {
  return readCbbSeasonReports(st).map(({ archive }) => archive);
}
