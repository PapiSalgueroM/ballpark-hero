import type { CareerState, ClubData, SeasonRecord } from './soccerCareerEngine';
import { historicalBundesligaMembers, previousBundesligaFinish } from './soccerCareerHistoricalBundesliga';
import { frenchOrder } from '@/data/ligue1Seasons';
import italianCalendar from '../data/italianCareerCalendar.json';
import germanField from '../data/germanChampionsLeagueEntries.json';
import { clubKeyOf, PYRAMIDS, readLeagueWorldSeason } from './soccerCareerLeagueWorld';
import { playedLeagueFinalOrder } from './soccerCareerPlayedLeague';
import { formatForSeason, italianDirectPlaces } from './soccerCareerPlayedFormats';
import { periodFor } from './uclFormatHistory';
import { verifiedContinentalFinalKick } from './soccerCareerContinentalShootout';
import { leagueKeyInYear, leagueSizeFor, readLeagueFinish } from './soccerCareerLeague';
import { historicalEuropaWinner, usesFrenchDraw, leaguePathView, hasLeaguePath, openGermanQualifier, openEarlyFrenchQualifier, openFrenchFourth, openLeaguePath, openSpanishQualifier,
  validLeaguePath, type LeaguePath } from './soccerEuropeanQualifying';

// Registration and replay must ask the same question about the same prior season.
// Supply the two readers explicitly so the rules don't depend on the replay UI.
type Records = Pick<typeof import('./soccerSeasonCompetitions'), 'savedClubCampaign' | 'readCareerPlayedLeague'>;
export type Club = Pick<ClubData, 'name' | 'league' | 'tier' | 'country'>;
export type History = Pick<CareerState, 'seasons' | 'lastUCLResult' | 'europeanAccess' | 'qualifyingPath'>
  & Partial<Pick<CareerState, 'playerName' | 'historicalBundesliga' | 'germanOpeningEntry' | 'germanOpeningFrom' | 'germanCoefficientDrawFrom' | 'earlyGermanEurope' | 'historicalLaLiga' | 'historicalLigue1' | 'historicalSerieA' | 'italianAcademyYear' | 'frenchAcademyYear' | 'frenchFourthEntry' | 'frenchGroupPots' | 'frenchOpeningEntry' | 'frenchCalendar2004' | 'frenchCalendar2003'>>;
export type Entry = {
  status: 'in' | 'out' | 'draw';
  path?: LeaguePath;
  reason: 'opening' | 'holders' | 'europa' | 'vacancy' | 'direct' | 'qualifying' | 'champions' | 'table' | 'absent' | 'tier' | 'draw' | 'unavailable';
  places?: number;
  fieldSize?: number;
  rank?: number;
  league?: string;
};

// Only the club that won this final carries the berth, even if the player
// signs for the other finalist. Never infer a winner from a trophy count.
function europeanWinner(history: History, row: SeasonRecord, { savedClubCampaign }: Records): string | undefined {
  if (row.type !== 'playing' || typeof row.club !== 'string' || !row.club.trim()) return;
  const run = savedClubCampaign(history, row);
  if (run?.cup !== 'ucl' || run.qualified !== true || run.competition !== periodFor(row.year).name
    || run.matches.filter(game => game.round === 'Final').length !== 1) return;
  const final = run.matches.at(-1);
  if (!final || final.round !== 'Final' || final.leg !== 1 || final.home !== false
    || !final.opponent.trim() || final.opponent === 'Unknown FC' || clubKeyOf(final.opponent) === clubKeyOf(row.club)
    || final.aggFor !== final.goalsFor || final.aggAgainst !== final.goalsAgainst
    || final.won !== row.championsLeague || run.result !== (final.won ? 'Winner' : 'Final')) return;
  if (final.decidedBy === 'penalties') {
    const { pensFor: scored, pensAgainst: conceded } = final;
    if (final.goalsFor !== final.goalsAgainst || scored === undefined || conceded === undefined
      || !Number.isSafeInteger(scored) || !Number.isSafeInteger(conceded) || Math.min(scored, conceded) < 0
      || scored === conceded || final.won !== (scored > conceded)
      || (run.finalKick !== undefined && !verifiedContinentalFinalKick(run, row.year, row.club))) return;
  } else if ((final.decidedBy !== 'aggregate' && final.decidedBy !== 'extraTime')
    || final.goalsFor === final.goalsAgainst || final.won !== (final.goalsFor > final.goalsAgainst)) return;
  return final.won ? row.club : final.opponent;
}

// All three routes use the same saved calls. Bind them to this edition,
// so a different employer or another season cannot inherit the first leg.
function germanQualifier(history: History, year: number, name: string, rank: number, edition: string): Entry {
  const initial = openGermanQualifier(year, name, edition);
  const path = validLeaguePath(history.qualifyingPath, initial) ? history.qualifyingPath : initial;
  const view = leaguePathView(path);
  return { status: view.next ? 'draw' : view.through ? 'in' : 'out',
    reason: 'qualifying', league: 'Bundesliga', rank, path };
}

// When a player leaves the academy there is no simulated table yet.
// Only that first senior season may use the previous real table.
const germanEntries: Readonly<Record<number, readonly string[]>> = germanField;
function openingGermanEntry(history: History, year: number, club: Club): Entry | undefined {
  if (history.germanOpeningEntry !== 1 || history.historicalBundesliga !== 1
    || club.country !== 'Germany' || !Number.isInteger(year)) return;
  const teams = germanEntries[year];
  const early = history.germanOpeningFrom === 2005 && year >= 2005 && year < 2022;
  if ((!early && !teams) || history.seasons.at(-1)?.year !== year - 1
    || !history.seasons.every(s => s.type === 'youth')
    || !historicalBundesligaMembers(year, club.name)) return;
  let place: boolean;
  if (early) {
    if (history.seasons.some((s, index, rows) => s.year !== year - rows.length + index)) return;
    const rank = previousBundesligaFinish(year, club.name);
    // The 2004-05 table predates the first playable Bundesliga season.
    const places = year === 2005 ? 3 : formatForSeason('Bundesliga', year - 1).qualifiedPlaces;
    if (year <= 2017 && rank === places) {
      const edition = JSON.stringify(['academy', history.playerName, history.seasons[0].year]);
      return germanQualifier(history, year, club.name, rank, edition);
    }
    place = rank !== undefined && rank <= places;
  } else {
    const key = clubKeyOf(club.name);
    place = teams.some(team => clubKeyOf(team) === key);
  }
  return { status: place ? 'in' : 'out', reason: 'opening', league: 'Bundesliga' };
}

// Use the prior table only before the first professional campaign.
// A played table and the title holder in a save take over from then on.
function openingItalianEntry(history: History, year: number, club: Club): Entry | undefined {
  const field = italianCalendar[year];
  if (history.historicalSerieA !== 1 || history.italianAcademyYear !== year || club.country !== 'Italy'
    || !field || !history.seasons.length || !history.seasons.every((row, i, rows) =>
      row.type === 'youth' && row.year === year - rows.length + i && row.age === 18 - rows.length + i)) return;
  const rank = field.prior.indexOf(club.name) + 1;
  const places = year === 2005 ? 4 : formatForSeason('Serie A', year - 1).qualifiedPlaces;
  const direct = italianDirectPlaces(year - 1);
  // Milan qualified as defending champions in 2007/08 despite finishing fourth.
  const holder = year === 2007 && club.name === 'AC Milan';
  const status = !field.clubs.includes(club.name) || !rank || rank > places ? 'out'
    : holder || rank <= direct ? 'in' : 'draw';
  return { status, reason: 'opening', league: 'Serie A' };
}

function earlyThird(history: History, year: number) {
  return year <= 2017 && usesFrenchDraw(year, history.frenchGroupPots)
    && history.historicalLigue1 === 1 && history.europeanAccess === 2;
}

function fourthPlace(history: History, year: number) {
  return (year === 2024 || year === 2025) && history.frenchFourthEntry === 1
    && history.historicalLigue1 === 1 && history.europeanAccess === 2;
}

function frenchQualifier(history: History, year: number, club: string, key: string,
  holder?: string, order?: readonly string[]): Entry {
  const fourth = fourthPlace(history, year);
  // Quick seasons keep only our own finish. Preserve real direct entries
  // in the other slots and never enter the fourth-place club twice.
  const direct = (order ?? frenchOrder[year - 1]).filter(name => name !== club).slice(0, 3);
  const initial = fourth ? openFrenchFourth(year, club, key, direct, holder)
    : earlyThird(history, year) ? openEarlyFrenchQualifier(year, club, key) : openLeaguePath(year, club, key, holder);
  const path = validLeaguePath(history.qualifyingPath, initial) ? history.qualifyingPath : initial;
  const view = leaguePathView(path);
  return { status: view.next ? 'draw' : view.through ? 'in' : 'out', reason: 'qualifying',
    league: 'Ligue 1', rank: fourth ? 4 : 3, path };
}

// French clubs entered from the previous league table. The Europa
// League holder's vacancy admitted third directly in 2018/19 to 2020/21.
// In 2024/25 France gained a fourth place, starting in qualifying.
function openingFrenchEntry(history: History, year: number, club: Club): Entry | undefined {
  if (history.frenchOpeningEntry !== 1 || history.historicalLigue1 !== 1 || history.frenchAcademyYear !== year
    || !Number.isInteger(year) || year < (year === 2003 && history.frenchCalendar2003 === 1 ? 2003 : history.frenchCalendar2004 === 1 ? 2004 : 2005) || year > 2025 || typeof club.name !== 'string'
    || (club.country !== 'France' && !(club.country === 'Monaco' && club.name === 'Monaco'))) return;
  const rows = history.seasons;
  if ((rows.length !== 2 && rows.length !== 5)
    || !rows.every((row, i) => row.type === 'youth' && row.year === year - rows.length + i && row.age === 18 - rows.length + i)) return;
  const own = clubKeyOf(club.name);
  const rank = frenchOrder[year - 1].findIndex(c => clubKeyOf(c) === own) + 1;
  const places = year >= 2024 ? 4 : 3;
  const direct = year >= 2024 || (year >= 2018 && year <= 2020) ? 3 : 2;
  const league = 'Ligue 1';
  if (!rank || rank > places || !frenchOrder[year].some(c => clubKeyOf(c) === own)) {
    return { status: 'out', reason: 'opening', league };
  }
  if (rank <= direct) return { status: 'in', reason: 'opening', league };
  if (hasLeaguePath(year, history.europeanAccess) || earlyThird(history, year) || fourthPlace(history, year)) {
    return frenchQualifier(history, year, club.name, JSON.stringify(['french-opening', history.playerName, year, own]));
  }
  return { status: 'draw', reason: 'opening', league };
}

export function europeanEntry(history: History, year: number, club: Club, records: Records): Entry | undefined {
  const opening = openingGermanEntry(history, year, club) ?? openingItalianEntry(history, year, club)
    ?? openingFrenchEntry(history, year, club);
  if (opening) return opening;
  const prior = history.seasons.at(-1);
  if (!prior || prior.year !== year - 1 || prior.type !== 'playing'
    || typeof prior.club !== 'string' || typeof club.name !== 'string' || !club.name.trim()) return;
  const own = clubKeyOf(club.name);
  const winner = europeanWinner(history, prior, records);
  if (winner && clubKeyOf(winner) === own) return { status: 'in', reason: 'holders' };
  const italianTable = history.historicalSerieA === 1 && prior.playedLeague?.league === 'Serie A' && prior.year < 2026;
  const frenchTable = history.historicalLigue1 === 1 && prior.playedLeague?.league === 'Ligue 1' && prior.year < 2026;
  const spanishTable = history.historicalLaLiga === 1 && prior.playedLeague?.league === 'La Liga' && prior.year < 2026;
  if (spanishTable && (year === 2015 || year === 2016) && own === clubKeyOf('Sevilla')
    && records.readCareerPlayedLeague(prior)) return { status: 'in', reason: 'europa' };
  if (fourthPlace(history, year) && !prior.playedLeague && own === clubKeyOf(prior.club)
    && (club.country === 'France' || (club.country === 'Monaco' && club.name === 'Monaco'))
    && frenchOrder[prior.year].includes(prior.club)) {
    const finish = readLeagueFinish(prior);
    if (finish?.size === 18 && finish.finish <= 18) {
      const rank = finish.finish;
      if (rank === 4) {
        const key = JSON.stringify([history.playerName, prior.year, prior.club, prior.apps, prior.goals, prior.assists]);
        return frenchQualifier(history, year, prior.club, key, winner);
      }
      return { status: rank <= 3 ? 'in' : 'out', reason: 'direct', league: 'Ligue 1', rank, places: 4 };
    }
  }
  const earlyFrench = earlyThird(history, year) && leagueKeyInYear({ name: prior.club, league: club.league }, prior.year) === 'Ligue 1';
  if (hasLeaguePath(year, history.europeanAccess) || earlyFrench) {
    const europa = historicalEuropaWinner(year);
    if (europa && (clubKeyOf(europa) === own || (year === 2022 && club.name === 'Frankfurt'))) {
      return { status: 'in', reason: 'europa' };
    }
    // Before 2026 only the player's own finish is known. Do not assign it to a transfer destination.
    const league = leagueKeyInYear({ name: prior.club, league: club.league }, prior.year);
    const finish = readLeagueFinish(prior);
    if (!spanishTable && !frenchTable && !italianTable && own === clubKeyOf(prior.club) && league && finish && finish.size === leagueSizeFor(league, prior.year)
      && ['Ligue 1', 'Premier League', 'La Liga', 'Bundesliga', 'Serie A'].includes(league)) {
      const rank = finish.finish;
      // The full tables of other leagues aren't saved in player careers. In these
      // three draws the Europa League winners also finished in the domestic top four.
      if (league === 'Ligue 1' && year >= 2018 && year <= 2020) {
        return { status: rank <= 3 ? 'in' : 'out', reason: 'vacancy', league, rank };
      }
      if (league === 'Ligue 1' && rank === 3) {
        const key = JSON.stringify([history.playerName, prior.year, prior.club, prior.apps, prior.goals, prior.assists]);
        return frenchQualifier(history, year, prior.club, key, winner);
      }
      return { status: rank <= (league === 'Ligue 1' ? 2 : 4) ? 'in' : 'out', reason: 'direct', league, rank };
    }
  }
  // A return from outside the archived division cannot earn a place
  // on reputation. Cup winners were already considered above.
  if (history.italianAcademyYear && history.historicalSerieA === 1 && club.country === 'Italy'
    && prior.year >= history.italianAcademyYear && prior.year < 2026
    && !italianCalendar[prior.year]?.clubs.includes(club.name)) {
    return { status: 'out', reason: 'absent', league: 'Serie A' };
  }
  if (prior.playedLeague) {
    const league = records.readCareerPlayedLeague(prior);
    if (!league || league.league === 'Championship') return;
    const order = playedLeagueFinalOrder(league);
    if (!order) return;
    const places = formatForSeason(league.league, prior.year).qualifiedPlaces;
    const index = order.findIndex(name => clubKeyOf(name) === own);
    if (index >= 0) {
      if (league.league === 'Ligue 1' && prior.year < 2026) {
        if (!frenchTable) return;
        const rank = index + 1;
        if (year >= 2018 && year <= 2020) {
          return { status: rank <= 3 ? 'in' : 'out', reason: 'vacancy', league: league.league, rank };
        }
        if ((rank === 3 && (hasLeaguePath(year, history.europeanAccess) || earlyThird(history, year))) || (rank === 4 && fourthPlace(history, year))) {
          return frenchQualifier(history, year, club.name, league.edition, winner, order);
        }
        return { status: rank === places ? 'draw' : rank < places ? 'in' : 'out',
          reason: 'table', league: league.league, rank, places, fieldSize: order.length };
      }
      if (league.league === 'La Liga' && prior.year < 2026) {
        if (!spanishTable) return;
        const rank = index + 1;
        if ((rank === 3 && year <= 2008) || (rank === 4 && year <= 2017)) {
          const initial = openSpanishQualifier(year, club.name, league.edition, rank);
          const path = validLeaguePath(history.qualifyingPath, initial) ? history.qualifyingPath : initial;
          const view = leaguePathView(path);
          return { status: view.next ? 'draw' : view.through ? 'in' : 'out',
            reason: 'qualifying', league: league.league, rank, path };
        }
        return { status: rank <= places ? 'in' : 'out', reason: 'table', league: league.league, rank, places };
      }
      if (league.league === 'Serie A' && prior.year < 2026) {
        if (!italianTable) return;
        const rank = index + 1;
        return { status: rank > places ? 'out' : rank <= italianDirectPlaces(prior.year) ? 'in' : 'draw',
          reason: 'table', league: league.league, rank, places };
      }
      const german = league.league === 'Bundesliga' && prior.year < 2026;
      const qualifier = german && prior.year < 2017 && index === places - 1;
      if (qualifier && history.historicalBundesliga === 1) {
        return germanQualifier(history, year, club.name, index + 1, league.edition);
      }
      return { status: qualifier ? 'draw' : index < places ? 'in' : 'out', reason: 'table',
        league: league.league, rank: index + 1, ...(german && { places }) };
    }
    const pyramid = PYRAMIDS.find(pair => pair.upper === league.league);
    if (pyramid && (club.league === pyramid.upper || club.league === pyramid.lower)) {
      return { status: 'out', reason: 'absent', league: league.league };
    }
    return;
  }
  // Quick seasons keep only the player's own finish. A completed matchday
  // table, Europa League place and defending champions take priority above.
  // The first playable Bundesliga calendar starts in August 2005. A new
  // career can already have a 2004-05 quick season with a recorded finish.
  // Confirm membership using the archived field before using that finish.
  const openingQuick = year === 2005 && history.germanOpeningFrom === 2005
    && history.germanCoefficientDrawFrom === 2005 && history.earlyGermanEurope === 1
    && !prior.playedLeague;
  const firstQuickYear = openingQuick ? 2004 : history.germanOpeningFrom === 2005 ? 2005 : 2023;
  if (history.germanOpeningEntry === 1 && history.historicalBundesliga === 1
    && prior.year >= firstQuickYear && prior.year <= 2025 && prior.clubCountry === 'Germany'
    && club.country === 'Germany' && clubKeyOf(prior.club) === own
    && (openingQuick || leagueKeyInYear({ name: prior.club, league: club.league }, prior.year) === 'Bundesliga')) {
    if (openingQuick && previousBundesligaFinish(2005, prior.club) === undefined) {
      return historicalBundesligaMembers(2005, club.name) ? { status: 'out', reason: 'absent', league: 'Bundesliga' } : undefined;
    }
    const finish = readLeagueFinish(prior);
    const { clubs, qualifiedPlaces } = openingQuick ? { clubs: 18, qualifiedPlaces: 3 } : formatForSeason('Bundesliga', prior.year);
    if (finish?.size === clubs && year <= 2017 && finish.finish === qualifiedPlaces) {
      const edition = JSON.stringify(['quick', history.playerName, prior.year, prior.apps, prior.goals, prior.assists]);
      return germanQualifier(history, year, club.name, finish.finish, edition);
    }
    if (finish?.size === clubs) return {
      status: finish.finish <= qualifiedPlaces ? 'in' : 'out',
      reason: 'table', league: 'Bundesliga', rank: finish.finish, places: qualifiedPlaces,
    };
  }
  // The quick annual simulation stores the champion but no complete
  // finishing order. Member order must never be interpreted as a table.
  const world = readLeagueWorldSeason(prior);
  if (world && PYRAMIDS.some(pair => pair.upper === world.league) && clubKeyOf(world.champion) === own
    && (clubKeyOf(prior.club) !== own || (prior.leagueTitle === true && prior.leagueFinish === 1))) {
    return { status: 'in', reason: 'champions', league: world.league };
  }
}
