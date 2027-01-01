import { europeanEntry, type History as CupHistory } from './soccerCareerCupRules';
import { leagueDiscipline } from './soccerCareerPlayedLeague';
import { transferBanKey, validTransferBan } from './soccerCareerPersonalDiscipline';
import { coppaMark } from './soccerCareerCoppaMatch';
import { coppaGround, coppaSheets, coppaLeagueDates, coppaTies, coppaDecision, coppaRounds, legLabel } from './soccerCareerCoppa';
import type { CareerState, SeasonRecord, UCLResult } from './soccerCareerEngine';
import { clubKeyOf } from '@/data/clubRivalries';
import { usesFrenchDraw, singleFrenchTie, frenchQualifyingSlots, qualifyingDateLabel, qualifyingLegDay, leaguePathView, openSpanishQualifier, validLeaguePath, type LeaguePath } from './soccerEuropeanQualifying';
import { frenchKnockoutSlots, frenchPhaseSlots, validFrenchKnockout, type FrenchKnockoutWindow, type FrenchWindow } from './soccerFrenchLeaguePhase';
import { groupPlanLabels } from './soccerCareerGroupPlan';
import { readEuropeanFinal } from './soccerCareerEuropeanFinal';
import { planForLeg } from './soccerCareerTiePlan';
import { bundesligaCalendar, europeanConflict, germanGroupDrawYear, groupWindowText } from './soccerBundesligaCalendar';
import { readDomesticFinal } from './soccerCareerDomesticFinal';
import { copaMark } from './soccerCareerCopaLeg';
import { copaCalendar, copaDayText } from './soccerCareerCopaCalendar';
import { archivedCopaField, copaChampion, copaDecision, copaGameFor, copaSingle, copaStageAt } from './soccerCareerCopaField';
import { readCupRun } from './soccerCareerCup';
import { germanChampionsLeagueAfter, germanKnockoutBoard, germanKnockoutWindow, pokalWindow, pokalDateText, type PokalOpening } from './soccerCareerPokalCalendar';
import { samePokalFacts } from './soccerCareerPokal';
import { projectPokalPlayer, pokalTotals, type PokalAppearance } from './soccerCareerPokalPlayer';
import { readCupFirstRotation } from './soccerCareerCupRotation';
import { validGermanGroups } from './soccerCareerGermanGroups';
import { frenchPhaseDraw, validDrawnPhase, validGermanPhase } from './soccerCareerGermanPhase';
import { isFirstStageResult } from './soccerCareerContinental';
import { careerOpeningAnnualStats, readCommunityShield, communityShieldPlayerSide, readGermanSupercup, germanSupercupPlayerSide, supercupSlot } from './soccerCareerExtraCups';
import { clubWorldShootout, readClubWorldCup } from './soccerClubWorldCup';
import { replaySurvival } from './soccerCareerSurvival';
import { readLeagueWorldSeason } from './soccerCareerLeagueWorld';
import { playedLeagueOwnResults, playedLeagueFinalOrder, playedLeagueStandings, playedLeagueStats, readPlayedLeague, type PlayedLeague } from './soccerCareerPlayedLeague';

export function readCareerPlayedLeague(season: SeasonRecord): PlayedLeague | null {
  const ledger = readPlayedLeague(season.playedLeague);
  if (!ledger || ledger.year !== season.year || ledger.club !== season.club || season.type !== 'playing'
    || season.servedItalianBan !== undefined
    || season.playedItalianModelSeal !== ledger.italianModelSeal
    || season.playedItalianDisciplineSeal !== ledger.italianDisciplineSeal
    || (season.transferredBan !== undefined && !validTransferBan(season.transferredBan, ledger.league, ledger.year))
    || transferBanKey(season.transferredBan) !== transferBanKey(ledger.transferredBan)
    || season.playedFrenchModelSeal !== ledger.frenchModelSeal
    || season.playedGermanModelSeal !== ledger.germanModelSeal
    || season.playedSpanishShotsSeal !== ledger.spanishShotsSeal
    || season.playedSpanishDisciplineSeal !== ledger.spanishDisciplineSeal
    || season.playedLeagueStrengthSeal !== ledger.strengthSeal) return null;
  const discipline = leagueDiscipline(ledger);
  if (discipline || ledger.transferredBan) {
    const stats = playedLeagueStats(ledger);
    const suspensions = discipline ? discipline.suspensions : 1;
    if (![season.apps, season.goals, season.assists, season.cleanSheets].every(Number.isSafeInteger)
      || !stats || season.leagueApps !== stats.apps || !(season.apps >= stats.apps
      && season.goals >= stats.goals && season.assists >= stats.assists && season.cleanSheets >= stats.cleanSheets)
      || season.leagueSuspensions !== (suspensions || undefined)
      || discipline && (ledger.league === 'La Liga' || ledger.league === 'Serie A') && (season.yellowCards !== discipline.yellowCards
        || season.redCards !== discipline.redCards)) return null;
  }
  if ((season.playedEuropeanFinal !== undefined || season.clubCupRun?.liveFinalSeal !== undefined)
    && !readEuropeanFinal(season)) return null;
  if (ledger.germanGroupStatus) {
    // The league and cup dates can depend on the confirmed draw.
    const domestic = ledger.year >= 2007 ? readCupRun(season) : undefined;
    if (ledger.year >= 2007 && domestic?.pokal?.v !== 2) return null;
    const run = season.clubCupRun;
    if (ledger.germanGroupStatus === 'qualifying' || (ledger.germanGroupStatus === 'groups') !== (run?.qualified === true)) return null;
    if (germanGroupDrawYear(ledger) ? !run || !validGermanGroups(run, ledger)
      : (ledger.year >= 2005 && ledger.year <= 2023) && run?.firstStage?.stages?.[0]?.leagueScores !== undefined) return null;
    if ((ledger.year === 2024 || ledger.year === 2025) && ledger.germanGroupStatus === 'groups'
      && (!run || !validGermanPhase(run, ledger.year, bundesligaCalendar(ledger)!.archivedClub, ledger.club, ledger.seed))) return null;
    if (ledger.tiePlans && (!run || !ledger.tiePlans.every(plan =>
      run.matches.some(match => planForLeg([plan], match))))) return null;
    if (ledger.year >= 2015 && ledger.germanGroupStatus === 'groups') {
      const conflict = europeanConflict(ledger.year, bundesligaCalendar(ledger)?.archivedClub ?? '');
      if (!Array.isArray(run?.matches) || !!ledger.germanEuropeanMove !==
        (!!conflict && (!conflict.cupOpponent || domestic?.stages[3]?.opp === conflict.cupOpponent)
          && run.matches.some(m => m?.round === conflict.round))) return null;
    }
    if (ledger.germanCalendar === 'bundesliga-qualifying-v1') {
      const path = run?.qualifying;
      if (!validLeaguePath(path) || !path.german || path.year !== ledger.year || path.club !== ledger.club
        || path.calls.length !== 2 || leaguePathView(path).through !== run?.qualified) return null;
    }
  }
  const order = playedLeagueFinalOrder(ledger);
  const place = playedLeagueStandings(ledger).find(row => row.club === season.club)?.place;
  const world = readLeagueWorldSeason(season);
  if (!order || place === undefined || season.leagueSize !== order.length
    || season.leagueFinish !== place || season.leagueTitle !== (place === 1)) return null;
  const playoff = ledger.germanSurvival ?? ledger.frenchSurvival;
  if (playoff) {
    const extra = replaySurvival(ledger, playoff)?.result?.totals;
    const stats = playedLeagueStats(ledger);
    if (!extra || !stats || season.leagueApps !== stats.apps || !(season.apps >= stats.apps + extra.apps
      && season.goals >= stats.goals + extra.goals && season.assists >= stats.assists + extra.assists
      && season.cleanSheets >= stats.cleanSheets + extra.cleanSheets)) return null;
  }
  // readPlayedLeague already matched all club names to this year's historical field.
  // A historical table never carries a post-2025 promotion or relegation receipt.
  if (ledger.year < 2026) return season.leagueWorld === undefined ? ledger : null;
  return world?.league === ledger.league && world.champion === order[0]
    && world.members.every((club, i) => ledger.members[i]?.club === club) ? ledger : null;
}

export interface SavedCompetitionMatch {
  round: string;
  opponent: string | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  home?: boolean;
  neutral?: boolean;
  playerGoals?: number;
  pokalAppearance?: PokalAppearance;
  pokalOpening?: PokalOpening;
  germanMatchday?: number;
  germanDateLabel?: string;
  germanWindowDay?: string;
  qualifyingDateLabel?: string;
  qualifyingDay?: string;
  spanishQualifyingAfter?: number;
  frenchQualifyingAfter?: number;
  frenchPhase?: FrenchWindow;
  frenchKnockout?: FrenchKnockoutWindow;
  frenchCupDay?: string;
  coppaAfterLeague?: number;
  result?: string;
  note?: string;
}

export interface SavedSeasonCompetition {
  frenchPlayoffClub?: string;
  europeanDraw?: ReturnType<typeof germanKnockoutBoard>;
  id: 'domestic' | 'club' | 'qualifying' | 'shield' | 'german-supercup' | 'club-world-cup';
  name: string;
  result: string;
  matches: SavedCompetitionMatch[];
  note?: string;
  pokalTotals?: ReturnType<typeof pokalTotals>;
  group?: { label: string; rows: { club: string; played: number; points: number; gf: number; ga: number }[] };
}

/** An unanchored latest result cannot establish which season it belongs to. */
export function savedClubCampaign(career: Partial<CupHistory>, row: SeasonRecord): UCLResult | null {
  const run = row.clubCupRun ?? career.lastUCLResult;
  if (!run?.qualified || run.seasonYear !== row.year || run.club !== row.club || !Array.isArray(run.matches)) return null;
  if (run.firstStage !== undefined && !isFirstStageResult(run.firstStage)) return null;
  if ((row.playedEuropeanFinal !== undefined || run.liveFinalSeal !== undefined) && !readEuropeanFinal(row, run)) return null;
  // Check the ledger before showing a plan, even when opening a saved
  // cup directly without visiting the league standings first.
  if (row.playedLeague?.tiePlans !== undefined || row.playedLeague?.tiePlanSeal !== undefined) {
    const ledger = readPlayedLeague(row.playedLeague);
    if (!ledger?.tiePlans || ledger.year !== row.year || ledger.club !== row.club
      || !ledger.tiePlans.every(plan => run.matches.some(m => m && planForLeg([plan], m)))) return null;
  }
  if (run.frenchSuspension !== undefined) {
    if ((row.playedLeague && row.playedLeague.league !== 'Ligue 1') || !validFrenchKnockout(run, false)) return null;
  } else if (run.matches.some(m => m?.returnCancelled !== undefined) && germanGroupDrawYear(row.playedLeague) !== 2021) return null;
  if (row.playedLeague && (row.playedLeague.germanGroups2023 !== undefined || row.playedLeague.germanGroupDraw !== undefined)) {
    if (row.year !== germanGroupDrawYear(row.playedLeague) || !validGermanGroups(run, row.playedLeague)) return null;
  } else if ((row.year >= 2005 && row.year <= 2023) && run.firstStage?.stages[0]?.leagueScores !== undefined) return null;
  if (run.qualifying?.frenchThird !== undefined) {
    const path = run.qualifying;
    if (!isQualifyingCampaign(run, row) || !validLeaguePath(path) || path.year !== row.year || path.club !== row.club
      || !leaguePathView(path, true).through || (career.seasons && !matchesFrenchEntry(career, row, path))) return null;
  }
  if (run.qualifying?.frenchDirect !== undefined || (row.year >= 2024 && run.qualifying !== undefined)) {
    const path = run.qualifying;
    if (!isQualifyingCampaign(run, row) || !validLeaguePath(path) || !path.frenchDirect
      || path.year !== row.year || path.club !== row.club
      || (career.seasons && !matchesFrenchEntry(career, row, path))) return null;
    const draw = frenchPhaseDraw(path);
    if (!draw || !validDrawnPhase(run, row.year, row.club, path.seed, draw)) return null;
  }
  if ((row.year === 2024 || row.year === 2025) && row.playedLeague?.germanGroupStatus) {
    const calendar = bundesligaCalendar(row.playedLeague);
    if (!calendar || row.playedLeague.germanGroupStatus !== 'groups'
      || !validGermanPhase(run, row.year, calendar.archivedClub, row.club, row.playedLeague.seed)) return null;
  }
  const goals = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0;
  if (run.matches.some(match => !match || typeof match.opponent !== 'string' || !match.opponent || typeof match.round !== 'string'
    || !goals(match.goalsFor) || !goals(match.goalsAgainst) || !goals(match.playerGoals) || !goals(match.leg) || match.leg < 1)) return null;
  return run;
}

/** Individual scoring must agree with both the campaign tally and each match score. */
export function savedClubCampaignScoring(run: UCLResult): { goals: number; maxAssists: number } | null {
  const opening = run.firstStage?.stages ?? [];
  const matches = [...opening.flatMap(stage => stage.games), ...run.matches];
  if (!matches.length) return null;
  let goals = 0;
  let maxAssists = 0;
  for (const match of matches) {
    if (!match || !Number.isSafeInteger(match.goalsFor) || !Number.isSafeInteger(match.playerGoals)
      || match.playerGoals < 0 || match.playerGoals > match.goalsFor) return null;
    goals += match.playerGoals;
    maxAssists += match.goalsFor - match.playerGoals;
  }
  return Number.isSafeInteger(goals) && goals === run.playerGoals ? { goals, maxAssists } : null;
}

// Read only a complete, consistent recording. A lost or damaged individual
// entry must not erase the team score, create goals or infer appearances.
export function readPokalPlayer(row: SeasonRecord, cup = readCupRun(row)) {
  const saved = row.pokalPlayer;
  if (!cup?.pokal || saved?.v !== 1 || !Array.isArray(saved.ties) || !Array.isArray(saved.europe)
    || saved.ties.length !== cup.stages.length || saved.europe.length > 40) return null;
  const league = readCareerPlayedLeague(row);
  if (!league || saved.edition !== league.edition) return null;
  const campaign = savedClubCampaign({}, row);
  if (row.clubCupRun && !campaign && (row.clubCupRun.qualified !== false || !row.clubCupRun.qualifying)) return null;
  const expected = projectPokalPlayer(row, league, cup, campaign, saved);
  if (!expected || !samePokalFacts(expected.player, saved)) return null;
  const annual = careerOpeningAnnualStats(row);
  const extra = league.germanSurvival && replaySurvival(league, league.germanSurvival)?.result?.totals;
  if (!annual || (league.germanSurvival && !extra)) return null;
  for (const key of ['apps', 'goals', 'assists', 'cleanSheets'] as const) {
    if (expected.annual[key] + (extra?.[key] ?? 0) !== annual[key]) return null;
  }
  return saved;
}

// During generation the opening cups haven't been added to the annual
// line yet. When reading a finished year, remove their recorded credits first.
export function clubCampaignAssistLimit(season: SeasonRecord, phase: 'playing' | 'saved'): number | null {
  const annual = phase === 'saved' ? careerOpeningAnnualStats(season) : season;
  if (!annual || !Number.isSafeInteger(annual.assists) || annual.assists < 0) return null;
  let left = annual.assists;
  if (season.playedLeague !== undefined) {
    const league = readCareerPlayedLeague(season);
    if (!league) return null;
    const stats = playedLeagueStats(league);
    if (!stats || stats.apps !== season.leagueApps) return null;
    left -= stats.assists;
    const playoff = league.germanSurvival ?? league.frenchSurvival;
    if (playoff) {
      const extra = replaySurvival(league, playoff)?.result;
      if (!extra) return null;
      left -= extra.totals.assists;
    }
  }
  if (phase === 'saved' && season.pokalPlayer) {
    const record = readPokalPlayer(season);
    if (record) left -= pokalTotals(record.ties).assists;
  }
  if (season.cupRun?.coppa?.v === 2) {
    const draw = readCupRun(season)?.coppa;
    if (!draw) return null;
    for (const sheet of coppaSheets(draw)) left -= coppaMark(sheet)?.assists ?? 0;
  }
  if (season.cupRun?.copa?.v === 2 && season.cupRun.copa.calendar) {
    const draw = readCupRun(season)?.copa;
    if (draw?.v !== 2) return null;
    for (const game of draw.games) {
      if (game.single) left -= copaMark(game.single)?.assists ?? 0;
      for (const sheet of game.sheets ?? []) left -= copaMark(sheet)?.assists ?? 0;
    }
  }
  if (season.playedDomesticFinal !== undefined) {
    const final = readDomesticFinal(season);
    if (!final) return null;
    left -= final.mark.assists;
  }
  return left >= 0 ? left : null;
}

/** A missing count is different from a season with no assists. A cup
 * assist needs a teammate's goal and must fit in the annual record. */
export function savedClubCampaignAssists(run: UCLResult, season: SeasonRecord, scoring: { maxAssists: number }): number | null {
  const value = run.playerAssists;
  if (value === undefined || !Number.isSafeInteger(value) || value < 0 || value > scoring.maxAssists) return null;
  const limit = clubCampaignAssistLimit(season, 'saved');
  return limit !== null && value <= limit ? value : null;
}

const ROUND_NAMES: Record<string, string> = { R16: 'Round of 16', QF: 'Quarter-final', SF: 'Semi-final', Final: 'Final', PO: 'Play-off' };
const roundName = (round: string) => ROUND_NAMES[round] ?? round;

/** Every opponent and score is copied from the save, never generated for this screen. */
function isQualifyingCampaign(run: UCLResult, row: SeasonRecord) {
  return run.cup === 'ucl' && run.seasonYear === row.year && run.club === row.club;
}

// Qualifying is a club result. Never assign appearances, goals or assists
// to the player from the two team scores, or add them to the group totals.
export function savedGermanTie(row: SeasonRecord) {
  const run = row.clubCupRun;
  const path = run?.qualifying;
  if (row.playedLeague?.germanCalendar !== 'bundesliga-qualifying-v1'
    || !run || !isQualifyingCampaign(run, row)
    || !validLeaguePath(path) || path.german !== 1 || path.calls.length !== 2
    || path.year !== row.year || path.club !== row.club) return;
  const ledger = readCareerPlayedLeague(row);
  const calendar = ledger && bundesligaCalendar(ledger);
  if (!calendar) return;
  const view = leaguePathView(path);
  const tie = view.rounds[0][0];
  if (tie.legs.length !== 2 || !tie.winner || view.through !== run.qualified) return;
  return { path, tie, calendar, through: view.through };
}

export type ReplayCareer = Pick<CareerState, 'lastUCLResult'> & Partial<CupHistory>;

export function completedSpanishQualifier(career: Pick<ReplayCareer, 'seasons'>, row: SeasonRecord, path?: LeaguePath) {
  if (!path?.spanish || row.type !== 'playing' || row.clubCountry !== 'Spain' || !validLeaguePath(path)
    || path.year !== row.year || path.club !== row.club || path.calls.length !== 2) return;

  // The place belongs to the club. The player may have transferred after
  // the Spanish season that decided entry. Reuse that table and its seed.
  const previous = career.seasons?.find(s => s.year === row.year - 1);
  const ledger = previous && readCareerPlayedLeague(previous);
  if (!ledger || ledger.league !== 'La Liga') return;
  const own = clubKeyOf(row.club);
  const order = playedLeagueFinalOrder(ledger);
  if (!order || order.findIndex(name => clubKeyOf(name) === own) + 1 !== path.spanish
    || !validLeaguePath(path, openSpanishQualifier(row.year, row.club, ledger.edition, path.spanish))) return;

  return path;
}

// A career can move club after the draw. Check the previous table (or
// academy intake) as it stood before this season, never today's standings.
export function matchesFrenchEntry(career: Partial<CupHistory>, row: SeasonRecord, path?: LeaguePath): path is LeaguePath {
  if (!path || path.german !== undefined || path.spanish !== undefined || !validLeaguePath(path)
    || path.year !== row.year || path.club !== row.club || row.type !== 'playing'
    || !(row.clubCountry === 'France' || (row.clubCountry === 'Monaco' && row.club === 'Monaco'))
    || (row.year < 2021 && !path.frenchThird) || row.year > 2025 || !Array.isArray(career.seasons)) return false;

  const seasons = career.seasons.filter(s => s.year < row.year);
  const prior = seasons.at(-1);
  if (!prior || prior.year !== row.year - 1 || seasons.some((s, i) => i && s.year <= seasons[i - 1].year)
    || (prior.playedLeague && !readCareerPlayedLeague(prior))) return false;
  const entry = europeanEntry({ lastUCLResult: null, ...career, seasons, qualifyingPath: undefined }, row.year,
    { name: row.club, country: row.clubCountry, tier: row.clubTier, league: 'Ligue 1' },
    { readCareerPlayedLeague, savedClubCampaign });
  return entry?.league === 'Ligue 1' && entry.reason === 'qualifying' && !!entry.path && validLeaguePath(path, entry.path);
}

export function completedFrenchQualifier(career: ReplayCareer, row: SeasonRecord, path?: LeaguePath) {
  if (!matchesFrenchEntry(career, row, path)) return;

  // A simulation can finish a partial path with default tactics. Those
  // unsaved choices are not a record of the legs the player actually played.
  const view = leaguePathView(path);
  if (view.next) return;
  const ties = view.rounds.flat().filter(tie => tie.teams.includes(path.club));
  if (!ties.length || path.calls.length !== 2 * ties.length
    || ties.some(tie => !tie.winner || tie.legs.length !== 2)) return;
  return { path, ties, through: view.through };
}

export function qualifyingRound(path: LeaguePath, round: number, leg: number) {
  const name = path.german || path.spanish ? 'Qualifying' : round === 0 && (path.year < 2009 || !singleFrenchTie(path)) ? 'Third qualifying round' : 'Playoff';
  return name + ', leg ' + (leg + 1);
}

export function savedQualifyingTie(career: ReplayCareer, row: SeasonRecord) {
  const run = row.clubCupRun;
  const injured = row.injurySevere && !run;
  const path = injured ? row.playedSpanishQualifier ?? row.playedFrenchQualifier ?? career.qualifyingPath : run?.qualifying;
  if (!path) return;
  if (path.german !== undefined) {
    const german = savedGermanTie(row);
    if (german) return { ...german, ties: [german.tie] };
    return;
  }
  if (run && !isQualifyingCampaign(run, row)) return;
  if (path.spanish === undefined) {
    const french = completedFrenchQualifier(career, row, path);
    if (!french || (run && run.qualified !== french.through)) return;
    return { ...french, calendar: undefined };
  }
  if (!completedSpanishQualifier(career, row, path)) return;
  const view = leaguePathView(path);
  const tie = view.rounds[0][0];
  if (!tie.winner || tie.legs.length !== 2 || (run && view.through !== run.qualified)) return;
  return { path, ties: [tie], through: view.through, calendar: undefined };
}

export function savedSeasonCompetitions(career: ReplayCareer, row: SeasonRecord): SavedSeasonCompetition[] {
  const competitions: SavedSeasonCompetition[] = [];
  const shield = readCommunityShield(row);
  const side = shield ? communityShieldPlayerSide(shield) : null;
  if (shield && side !== null) {
    const other = side === 0 ? 1 : 0;
    const won = shield.decidedBy === 'penalties'
      ? shield.penalties![side] > shield.penalties![other] : shield.score[side] > shield.score[other];
    const availabilityReason = shield.player.reason === 'unresolved-rehab' ? 'Rehabilitation was still pending.'
      : shield.player.reason === 'pending-generic-suspension' ? 'A suspension was pending; match eligibility was not confirmed.' : '';
    const participation = shield.player.selected
      ? `You played: ${shield.player.apps} app, ${shield.player.assists} assists, ${shield.player.cleanSheets} clean sheets, rating ${shield.player.rating!.toFixed(1)}. Already included in your season totals.`
      : `${shield.player.availability === 'unknown' ? 'Your availability was not confirmed.' : shield.player.availability === 'unavailable' ? 'You were unavailable.' : 'You were not selected.'}${availabilityReason ? ` ${availabilityReason}` : ''} You did not play, so no appearance or personal Shield trophy is added.`;
    const note = [
      `Opening match in ${shield.eventYear}.`,
      shield.decidedBy === 'penalties' ? `${shield.penalties![side]}-${shield.penalties![other]} on penalties. Shootout kicks are separate from the match score and player goals.` : null,
      shield.playerKick ? `You aimed ${shield.playerKick.direction} and ${shield.playerKick.scored ? 'scored' : 'missed'}. The keeper went ${shield.playerKick.keeperRead}.` : null,
      participation,
    ].filter(Boolean).join(' ');
    competitions.push({ id: 'shield', name: 'Community Shield', result: won ? 'Club won' : 'Club lost',
      matches: [{ round: 'Opening match', opponent: shield.entrants[other].club, goalsFor: shield.score[side], goalsAgainst: shield.score[other],
        neutral: true, ...(shield.player.selected ? { playerGoals: shield.player.goals } : {}), result: won ? 'Club won' : 'Club lost', note }],
    });
  }
  const german = readGermanSupercup(row);
  const germanSide = german ? germanSupercupPlayerSide(german) : null;
  if (german && germanSide !== null) {
    const other = germanSide === 0 ? 1 : 0;
    const won = german.decidedBy === 'penalties'
      ? german.penalties![germanSide] > german.penalties![other] : german.score[germanSide] > german.score[other];
    const reason = german.player.reason === 'unresolved-rehab' ? ' Rehabilitation was still pending.'
      : german.player.reason === 'pending-generic-suspension' ? ' A suspension was pending; match eligibility was not confirmed.' : '';
    const participation = german.player.selected
      ? `You played: ${german.player.apps} app, ${german.player.assists} assists, ${german.player.cleanSheets} clean sheets, rating ${german.player.rating!.toFixed(1)}. Already included in your season totals.`
      : `${german.player.availability === 'unknown' ? 'Your availability was not confirmed.' : german.player.availability === 'unavailable' ? 'You were unavailable.' : 'You were not selected.'}${reason} You did not play, so no appearance or personal German Supercup trophy is added.`;
    const note = [
      `Opening match in ${german.eventYear}.`,
      german.qualification.historical && (german.qualification.runnerUp
        ? `${german.qualification.leagueWinner} won the double. League runners-up ${german.qualification.runnerUp} take the other place.`
        : `League winners ${german.qualification.leagueWinner} face cup winners ${german.qualification.cupWinner}.`),
      german.qualification.historical && 'A draw after 90 minutes goes straight to penalties.',
      german.qualification.historical && supercupSlot(german.eventYear),
      german.decidedBy === 'penalties' ? `${german.penalties![germanSide]}-${german.penalties![other]} on penalties. Shootout kicks are separate from the match score and player goals.` : null,
      german.playerKick ? `You aimed ${german.playerKick.direction} and ${german.playerKick.scored ? 'scored' : 'missed'}. The keeper went ${german.playerKick.keeperRead}.` : null,
      participation,
    ].filter(Boolean).join(' ');
    competitions.push({ id: 'german-supercup', name: 'German Supercup', result: won ? 'Club won' : 'Club lost',
      matches: [{ round: 'Opening match', opponent: german.entrants[other].club, goalsFor: german.score[germanSide], goalsAgainst: german.score[other],
        ...(german.player.selected ? { playerGoals: german.player.goals } : {}), result: won ? 'Club won' : 'Club lost', note }],
    });
  }
  const cup = readCupRun(row);
  const pokal = cup?.pokal ? readPokalPlayer(row, cup) : null;
  const dated = cup?.pokal?.v === 2 ? cup.pokal.opening : undefined;
  if (cup) {
    const participation = readCupFirstRotation(row);
    const played = readDomesticFinal(row, cup);
    const end = cup.stages[cup.stages.length - 1];
    const leagueDates = cup.coppa && row.playedLeague
      ? coppaLeagueDates(row.playedLeague) : [];
    const calendar = cup.copa?.v === 2 && cup.copa.calendar
      ? copaCalendar(cup.copa, row.club, end.opp).filter(d => d.a === row.club || d.b === row.club) : undefined;
    competitions.push({
      id: 'domestic', name: cup.cup ?? 'Domestic cup', result: end.stage === 'F' && end.won ? 'Winners' : end.won ? 'Through' : 'Knocked out',
      ...(pokal && { pokalTotals: pokalTotals(pokal.ties) }),
      matches: cup.coppa ? coppaTies(cup.coppa).map((tie, i) => {
        const mine = Number(tie.teams[1] === row.club);
        const decision = coppaDecision(tie, row.club);
        let playerGoals: number | undefined;
        const games = tie.legs.map((leg, n) => {
          const result = legLabel(leg) + ' · ' + coppaGround(tie, row.club, i, n)
            + ' ' + leg.score[mine] + '-' + leg.score[1 - mine] + (leg.extra ? ' after extra time' : '');
          if (!leg.sheet) return result;
          const mark = coppaMark(leg.sheet);
          const line = result + ' · ' + leg.sheet.role;
          if (!mark) return line;
          playerGoals = (playerGoals ?? 0) + mark.scored;
          return line + ' · ' + mark.minutes + ' min · Rating ' + mark.value.toFixed(1) + ' · ' + mark.scored + ' G · '
            + mark.assists + ' A' + (mark.clean ? ' · Clean sheet' : '');
        });
        return { round: coppaRounds[i], opponent: tie.teams[1 - mine], goalsFor: tie.total[mine], goalsAgainst: tie.total[1 - mine],
          ...(i === 3 && tie.legs.length === 1 ? { neutral: true }
            : tie.legs.length === 1 ? { home: mine === 0 } : {}),
          ...(playerGoals !== undefined && { playerGoals }),
          ...(cup.cup === 'Coupe de France' && (row.year === 2024 || row.year === 2025)
            && tie.legs.length === 1 && { frenchCupDay: tie.legs[0].date }),
          coppaAfterLeague: leagueDates.filter(day => day < tie.legs[tie.legs.length - 1].date).length,
          result: (tie.winner === row.club ? 'Won' : 'Lost') + (decision ? ' ' + decision : '')
            + (tie.legs.length === 2 ? ' · Aggregate score' : ''),
          note: games.join('. ') };
      }) : cup.stages.map((tie, index) => {
        const dates = calendar?.filter(d => copaStageAt(d.index) === tie.stage);
        const day = dates?.[0];
        const dateNote = dates?.length ? dates.map(d => copaDayText(d.date)).join(' and ') + '. ' : '';
        const appearance = pokal?.ties[index];
        const opening = index === 0 ? dated : undefined;
        const timing = pokalWindow(index, dated, tie.opp, row.playedLeague?.germanEuropeanMove);
        const window = timing?.label;
        const cupFirstNote = participation?.fixtures.some(fixture => fixture.stage === tie.stage)
          ? 'You played in this tie through Cup-first rotation.' : undefined;
        if (cup.copa && tie.stage !== 'F') {
          const score = tie.stage === 'early' ? cup.opening! : tie;
          const legs = cup.copa.legs.find(l => l.stage === tie.stage);
          const field = cup.copa.v === 2 && archivedCopaField(row.year, row.club);
          const decision = copaDecision(tie, legs);
          const single = cup.copa.v === 2 && copaSingle(cup.copa, tie.stage);
          const sheets = single ? [single] : legs && cup.copa.v === 2 && copaGameFor(cup.copa, row.club, tie.stage)?.sheets;
          const marks = sheets && sheets.flatMap((sheet, i) => {
            const mark = copaMark(sheet);
            return mark ? [(legs ? 'Leg ' + (i + 1) + ' · ' : '') + 'Rating ' + mark.value.toFixed(1) + ' · Goals ' + mark.scored
              + ' · Assists ' + mark.assists + (mark.clean ? ' · Clean sheet' : '') + '.'] : [];
          });
          const date = field && field.fixtures.find(([, a, b]) => a === row.club || b === row.club)?.[0];
          return {
            round: tie.stage === 'early' ? 'Round of 16' : tie.stage === 'QF' ? 'Quarter-final' : 'Semi-final',
            opponent: score.opp!, goalsFor: score.for!, goalsAgainst: score.against!,
            ...(!legs && score.home !== undefined && { home: score.home }),
            result: tie.won ? 'Through' : 'Out',
            note: dateNote + (legs ? 'On aggregate. First leg ' + legs.first.join('-') + (legs.homeFirst ? ' at home' : ' away')
              + ', second leg ' + legs.second.join('-') + (legs.homeFirst ? ' away.' : ' at home.')
              + (decision ? ' ' + (tie.won ? 'Through ' : 'Out ') + decision + '.' : '')
              + (marks && marks.length ? ' ' + marks.join(' ') : '')
              : field ? [tie.stage === 'early' ? (field.replaced ? 'Your club took ' + field.replaced + '’s spot.'
                : day ? 'Original pairing.' : 'Original tie finished on ' + date + ' Jan ' + (row.year + 1) + '.') : 'Simulated draw.',
                decision && (tie.won ? 'Through ' : 'Out ') + decision + '.', marks && marks.join(' ')].filter(Boolean).join(' ') : 'Simulated draw with clubs from your league.'),
          };
        }
        if (tie.stage === 'early' && cup.opening) return {
          round: 'Opening cup tie', opponent: cup.opening.opp, goalsFor: cup.opening.for, goalsAgainst: cup.opening.against, home: cup.opening.home,
          result: cup.opening.won ? 'Through' : 'Out', note: ['Simplified simulated opening tie. Other early rounds were not recorded.', cupFirstNote].filter(Boolean).join(' '),
        };
        const final = tie.stage === 'F' ? cup.final : undefined;
        return {
          round: { R64: 'First round', R32: 'Second round', R16: 'Round of 16', early: 'Early rounds', QF: 'Quarter-final', SF: 'Semi-final', F: 'Final' }[tie.stage],
          opponent: tie.opp ?? null, goalsFor: final?.for ?? tie.for ?? null, goalsAgainst: final?.against ?? tie.against ?? null,
          ...(tie.home !== undefined && !final ? { home: tie.home } : {}),
          result: tie.won ? tie.stage === 'F' ? 'Winners' : 'Through' : 'Out',
          ...(final && played && { playerGoals: played.mark.scored, neutral: true }),
          ...((cup.pokal || cup.copa) && final ? { neutral: true } : {}),
          ...(opening && { pokalOpening: { ...opening } }),
          ...(window && { germanDateLabel: window }),
          ...(timing?.day && { germanWindowDay: timing.day }),
          ...(appearance && { pokalAppearance: appearance,
            ...(appearance.onAt > 0 && { playerGoals: appearance.goals.length }) }),
          note: cup.pokal ? [
            opening && pokalDateText(opening) + '.',
            window && window + ' · Simulated draw.',
            tie.stage === 'R64' ? 'Original first-round draw.' : final ? 'Final in Berlin.' : '',
            tie.regulation && tie.regulation.join('-') + ' after 90 minutes.',
            (final ?? tie).pensFor !== undefined ? (final ?? tie).pensFor + '-' + (final ?? tie).pensAgainst + ' on penalties.'
              : tie.regulation && 'Decided in extra time.',
          ].filter(Boolean).join(' ') : final && played ? [
            dateNote + 'You played ' + played.mark.minutes + ' minutes. ' + played.mark.assists + ' assists. Rating ' + played.mark.value.toFixed(1) + '.',
            final.decidedBy === 'penalties' && final.pensFor + '-' + final.pensAgainst + ' on penalties. Shootout kicks don’t count as goals.',
          ].filter(Boolean).join(' ') : final && day ? dateNote + (final.decidedBy === 'penalties'
            ? final.pensFor + '-' + final.pensAgainst + ' on penalties' : 'Neutral ground.') : final?.decidedBy === 'penalties' ? `${final.pensFor}-${final.pensAgainst} on penalties`
            : final?.legs === 2 ? 'Final score on aggregate' : tie.stage === 'early' ? 'Opponents and scores were not kept for these rounds.' : cupFirstNote,
        };
      }),
      note: cup.coppa ? (coppaTies(cup.coppa).length ? cup.coppa.v === 2 ? 'Real round of 16 draw. Each match is saved.' : 'Real round of 16 draw. Results are simulated.' : 'Your club went out before the round of 16.')
        + ' Cup winners · ' + cup.coppa.champion
        : cup.copa?.v === 2 ? 'Cup winners · ' + copaChampion(cup, row.club)
        : cup.copa ? 'Simulated opponents from La Liga. Semi-finals have two legs.'
        : dated ? (dated.movedForGroups ? 'Real first-round draw. Your Champions League game moved this tie.'
        : dated.movedForQualifying ? 'Real first-round draw. Your qualifier moved this tie.' : dated.movedForSupercup ? 'Real first-round draw. Your Supercup moved this tie.' : 'Real first-round draw and date.')
        + ' Scores and later rounds are simulated. Cup winners · ' + cup.pokal.champion
        : cup.pokal ? 'Real first-round draw. Simulated dates, scores and later draws. Cup winners · ' + cup.pokal.champion
        : cup.stages.some(tie => tie.stage === 'QF' || tie.stage === 'SF') ? 'Rounds before the final are shown as one match each.' : undefined,
    });
  } else if (row.domesticCup) {
    competitions.push({ id: 'domestic', name: 'Domestic cup', result: 'Winners', matches: [], note: 'The cup name and match details were not kept in this save.' });
  }
  const qualifier = savedQualifyingTie(career, row);
  if (qualifier) {
    const { ties, path, calendar, through } = qualifier;
    const spanish = path.spanish && row.playedLeague?.spanishCalendar;
    const french = !path.spanish && !path.german && row.playedLeague?.frenchCalendar;
    const league = (spanish || french) ? readCareerPlayedLeague(row) : null;
    const dates = league ? playedLeagueOwnResults(league).map(game => game.date) : [];
    const frenchLegs = french ? frenchQualifyingSlots(path.year, dates, ties.length, path.club) : undefined;
    const spanishDated = spanish && dates.length === 38 && dates.every(day => !!day)
      && ties.every((tie, round) => tie.legs.every((_, i) => {
        const day = qualifyingLegDay(path, i + 1, round);
        return !!day && !dates.includes(day);
      }));
    const result = through ? 'Through' : 'Out';
    const matches = ties.flatMap((tie, round) => {
      const side = tie.teams[0] === row.club ? 0 : 1;
      const result = tie.winner === row.club ? 'Through' : 'Out';
      return tie.legs.map((leg, i): SavedCompetitionMatch => {
        const slot = frenchLegs?.[2 * round + i];
        const day = slot?.qualifyingDay ?? qualifyingLegDay(path, i + 1, round);
        const label = day ? qualifyingDateLabel(day, path.frenchThird ? path.club : undefined) : undefined;
        const home = leg.home === row.club;
        const goals = (index: number) => leg.goals[index] + (leg.extra?.[index] ?? 0);
        const kicks = leg.shootout?.score;
        return {
          round: qualifyingRound(path, round, i), home, opponent: home ? leg.away : leg.home,
          qualifyingDateLabel: label,
          goalsFor: goals(home ? 0 : 1), goalsAgainst: goals(home ? 1 : 0),
          ...(calendar && day && { qualifyingDay: day, germanMatchday: calendar.dates.filter(date => date < day).length }),
          ...slot,
          ...(spanishDated && day && { qualifyingDay: day, spanishQualifyingAfter: dates.filter(date => date && date < day).length }),
          ...(i === 1 && { result }),
          note: [label,
            i && tie.aggregate[side] + '-' + tie.aggregate[1 - side] + ' on aggregate',
            leg.extra && 'After extra time', tie.byAwayGoals && i && 'Decided on away goals',
            kicks && kicks[home ? 0 : 1] + '-' + kicks[home ? 1 : 0] + ' on penalties'].filter(Boolean).join(' · '),
        };
      });
    });
    competitions.push({ id: 'qualifying', name: 'Champions League qualifying', result, matches,
      ...(path.frenchThird && (path.year < 2009 || path.year === 2010) && { frenchPlayoffClub: path.club }),
      note: 'Team results only. Qualifying doesn’t add to your personal stats.' });
  }
  const run = savedClubCampaign(career, row);
  if (run) {
    const matches: SavedCompetitionMatch[] = (run.firstStage?.stages ?? []).flatMap(stage => stage.games.map(game => ({
      round: `${stage.label}, game ${game.matchday}`, opponent: game.opponent,
      goalsFor: game.goalsFor, goalsAgainst: game.goalsAgainst, home: game.home, playerGoals: game.playerGoals,
    })));
    // The shortened 2019/20 schedule predates frenchCalendar. Only a
    // validated one-off knockout route should be shown as played in Lisbon.
    const shortSeason = row.year === 2019 && row.playedLeague?.league === 'Ligue 1';
    const lisbon = shortSeason && run.cup === 'ucl' && validFrenchKnockout(run, false);
    const twoLegFinal = run.matches.some(match => match.round === 'Final' && match.leg === 2);
    for (const match of run.matches) {
      const final = match.round === 'Final';
      const single = (lisbon || dated?.directGroups === 1) && row.year === 2019 && (match.round === 'QF' || match.round === 'SF');
      const showLeg = (!final || twoLegFinal) && !single;
      const result = match.returnCancelled ? 'Through' : !match.decidedBy ? undefined : final
        ? match.won ? 'Winners' : 'Runners-up'
        : match.won ? 'Through' : 'Out';
      const plan = planForLeg(row.playedLeague?.tiePlans, match);
      const live = final && run.liveFinalSeal ? readEuropeanFinal(row, run) : null;
      const notes = [
        plan && 'Your plan · ' + groupPlanLabels[plan.call],
        live && 'You played ' + live.mark.minutes + ' minutes · ' + live.mark.scored + ' G · ' + live.mark.assists + ' A',
        match.returnCancelled && 'No return leg. UEFA suspended Russian clubs on 28 Feb 2022.',
        showLeg && match.aggFor !== undefined && match.aggAgainst !== undefined ? `${match.aggFor}-${match.aggAgainst} on aggregate` : null,
        match.decidedBy === 'penalties' ? Number.isInteger(match.pensFor) && Number.isInteger(match.pensAgainst)
          ? `${match.pensFor}-${match.pensAgainst} on penalties` : 'Settled on penalties. Penalty score not recorded.'
          : match.decidedBy === 'awayGoals' ? (match.afterExtraTime ? 'Settled on away goals after extra time' : 'Settled on away goals')
          : match.decidedBy === 'extraTime' || match.afterExtraTime ? 'After extra time' : null,
      ].filter(Boolean);
      matches.push({ round: `${roundName(match.round)}${showLeg ? `, leg ${match.leg}` : ''}`, opponent: match.opponent,
        goalsFor: match.goalsFor, goalsAgainst: match.goalsAgainst, playerGoals: match.playerGoals,
        ...(showLeg ? { home: match.home } : {}),
        ...((single || live) && { neutral: true }),
        result, note: notes.join(' · ') || undefined,
      });
    }
    const groups = row.year <= 2023 && (row.year >= 2012 || usesFrenchDraw(row.year, career.frenchGroupPots));
    const count = groups ? 6 : 8;
    const stageName = groups ? 'Group stage' : 'League phase';
    if ((row.playedLeague?.frenchCalendar || shortSeason) && run.competition === 'Champions League'
      && run.firstStage?.kind === (groups ? 'groups' : 'leaguePhase') && run.firstStage.stages.length === 1
      && run.firstStage.stages[0].games.length === count && matches.slice(0, count).every((m, i) =>
        m.round === stageName + ', game ' + (i + 1) && m.opponent && typeof m.home === 'boolean')) {
      const league = readCareerPlayedLeague(row);
      const dates = league?.league === 'Ligue 1' ? playedLeagueOwnResults(league).map(game => game.date) : [];
      const slots = frenchPhaseSlots(row.year, dates);
      slots?.forEach((slot, i) => {
        matches[i].frenchPhase = slot;
        matches[i].note = slot.label + ' · After league game ' + slot.afterLeague;
      });
      if (slots && row.championsLeague === (run.result === 'Winner')) {
        const knockouts = frenchKnockoutSlots(row.year, dates, run);
        knockouts?.forEach((slot, i) => {
          const match = matches[slots.length + i];
          match.frenchKnockout = slot;
          if (match.round === 'Final') match.neutral = true;
          const timing = slot.label ? slot.label + ' · After league game ' + slot.afterLeague : 'Match week not recorded';
          const venue = lisbon && match.neutral ? 'One game in Lisbon' : undefined;
          const delay = shortSeason && run.matches[i].round === 'R16' && run.matches[i].leg === 2
            ? 'Return legs were played in March or August 2020' : undefined;
          match.note = [timing, venue, delay, match.note].filter(Boolean).join(' · ');
        });
      }
    }
    let bracket: SavedSeasonCompetition['europeanDraw'];
    if (dated && run.competition === 'Champions League') {
      const ledger = dated.cupWindows && readCareerPlayedLeague(row);
      const calendar = ledger && bundesligaCalendar(ledger);
      const groups = calendar?.groups;
      if (ledger && calendar && (dated.leaguePhase === 1 || germanGroupDrawYear(ledger))) {
        bracket = germanKnockoutBoard(ledger, dated, run, calendar.archivedClub, true);
      }
      for (const match of matches) {
        const game = groups?.find(g => match.round === (dated.leaguePhase === 1 ? 'League phase, game ' : 'Group stage, game ') + g.game);
        if (game) {
          match.germanMatchday = game.afterLeague;
          match.germanDateLabel = groupWindowText(game);
          if (row.year >= 2008) match.germanWindowDay = game.day;
          match.note = match.germanDateLabel + ' · After matchday ' + game.afterLeague;
          const plan = ledger && ledger.groupPlans?.find(p => p.game === game.game);
          if (plan) match.note += ' · Your plan · ' + groupPlanLabels[plan.call];
          continue;
        }
        const knockout = ledger && calendar && germanKnockoutWindow(dated, match.round, calendar.archivedClub,
          ledger.germanEuropeanMove, bracket?.[0].ties, ledger.club);
        if (knockout) {
          match.germanMatchday = knockout.after;
          match.germanDateLabel = knockout.label;
          if (knockout.day) match.germanWindowDay = knockout.day;
          const venue = match.round === 'Final' && run.liveFinalSeal ? bracket?.at(-1)?.venue : undefined;
          match.note = [knockout.label, venue, 'After matchday ' + knockout.after, match.note].filter(Boolean).join(' · ');
          continue;
        }
        const after = germanChampionsLeagueAfter(dated, match.round);
        if (after !== undefined) match.germanMatchday = after;
      }
    }
    if (pokal) matches.forEach((game, index) => {
      const featured = pokal.europe.includes(index);
      if (!featured) delete game.playerGoals;
      game.note = [game.note, featured ? 'You played.' : 'You didn’t play.'].filter(Boolean).join(' · ');
    });
    competitions.push({ id: 'club', name: run.competition ?? 'European club cup', result: run.result, matches, note: run.simplified, ...(bracket && { europeanDraw: bracket }) });
  } else if ((row.championsLeague || row.clubCupTitle)
    && row.playedEuropeanFinal === undefined && row.clubCupRun?.liveFinalSeal === undefined) {
    // A damaged live final is not an older title-only record.
    competitions.push({ id: 'club', name: row.clubCupTitle ?? 'European club cup', result: 'Winners', matches: [], note: 'The match details for this season were not kept in this save.' });
  }
  const worldCup = readClubWorldCup(row);
  if (worldCup) {
    const matches = worldCup.matches.map(match => {
      const home = match.home === worldCup.club;
      const homeScore = match.homeGoals + (match.extraTime?.homeGoals ?? 0);
      const awayScore = match.awayGoals + (match.extraTime?.awayGoals ?? 0);
      const shootout = clubWorldShootout(match);
      const margin = shootout ? ` ${Math.max(shootout.home, shootout.away)}-${Math.min(shootout.home, shootout.away)}` : '';
      const note = [match.extraTime ? 'After extra time.' : '', match.penalties ? `${match.penalties} won${margin} on penalties.` : '',
        match.player ? `You played. ${match.player.assists} assists and ${match.player.rating.toFixed(1)} rating.` : 'You did not play.'].filter(Boolean).join(' ');
      return { opponent: home ? match.away : match.home, round: match.stage === 'Group' ? `Group ${worldCup.group}` : match.stage,
        goalsFor: home ? homeScore : awayScore, goalsAgainst: home ? awayScore : homeScore, neutral: true,
        ...(match.player ? { playerGoals: match.player.goals } : {}), note };
    });
    competitions.push({ id: 'club-world-cup', name: '2025 Club World Cup', result: worldCup.result, matches,
      note: `Simulated champion: ${worldCup.champion}. Your campaign: ${worldCup.apps} apps, ${worldCup.goals} goals and ${worldCup.assists} assists.`,
      group: { label: `Group ${worldCup.group}`, rows: worldCup.table } });
  }
  return competitions;
}
