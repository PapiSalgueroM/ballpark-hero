import {
  bookFits, bookRows, bookSalt, mineSheets, openLateBook, readBook, type BookClub, type LeagueBook,
} from '@/lib/clubManagerLeagueBook';
import {
  SAVE_CAPS, championsLeagueScorerRace, domesticCupScorerRace, fixtureFor,
  type CareerState, type TableRow, type WorldLeague,
} from '@/lib/clubManager';
import type { CupScorerRace } from '@/lib/clubManagerCupScorers';
import { UCL_GROUP_LEDGER } from '@/lib/clubManagerUclGroups';
import { plainCopy, worldRosterKey } from '@/lib/clubManagerWorldRoster';

function validBook(raw: unknown, league: string, order: string[], table: TableRow[]) {
  const book = readBook(raw, league + '|' + bookSalt(order));
  if (!book || book.r0 !== undefined || book.b !== undefined || book.u0 !== undefined) return;
  if (!bookFits(book, table)) return;
  const teams = new Map(table.map(row => [row.club, row]));
  for (const [club, entry] of Object.entries(book.c)) {
    const team = teams.get(club);
    if (!team) return;
    for (const [key, [goals, assists, clean, generated]] of Object.entries(entry.m)) {
      if (key.lastIndexOf('|') <= 0 || key.endsWith('|') || generated > 1 || goals + assists > team.gf
        || clean > team.w + team.d) return;
    }
  }
  return book;
}

// An incoming Spanish field starts recording from round one. Missing or
// damaged totals must not be silently replaced by estimated scorers.
export function completeBackgroundBook(league: string, field: WorldLeague) {
  const order = field.fixtureClubs;
  if (field.round === 0 && !field.recordedBook) return true;
  return !!order && !!validBook(field.recordedBook, league, order, field.table);
}

/** Read only earned individual credits. The most productive named player
 * is a useful example, but need not be the leader if there are unassigned
 * goals or several players have the same total. */
export function offeredScorer(career: CareerState, league: string, field: WorldLeague, club: string) {
  const home = career.leagueClubs.includes(club);
  const order = home ? career.leagueClubs : field.fixtureClubs ?? career.leagueOverrides?.[league];
  if (!order) return;
  const recorded = home ? field.table.filter(r => r.club !== career.clubName) : field.table;
  const book = validBook(home ? career.leagueBook : field.recordedBook, league, order, recorded);
  if (!book) return;
  const player = bookRows(book)
    .filter(r => r.club === club && r.name && r.goals)
    .sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name))[0];
  return player ? { name: player.name, goals: player.goals, assists: player.assists, generated: player.gen } : undefined;
}

// Publish the outgoing squad's recorded figures on the same footing as
// the opposition. The difference between goals for and named league goals
// can contain own goals. Never assign the balance to a player.
export function leavingLeagueBook(career: CareerState, league: string) {
  const row = career.table.find(t => t.club === career.clubName);
  const rivals = career.table.filter(t => t !== row);
  const book = validBook(career.leagueBook, league, career.leagueClubs, rivals);
  if (!book || !row) return;
  const mine: BookClub = { m: {}, u: row.gf, og: 0 };
  function add(name: string, pos: string, gen: boolean | undefined, goals: number, assists: number, sheets: number) {
    if (!goals && !assists && !sheets) return;
    const key = name + '|' + pos;
    const values = mine.m[key] ??= [0, 0, 0, gen ? 1 : 0];
    values[0] += goals;
    values[1] += assists;
    values[2] += sheets;
    mine.u -= goals;
  }
  for (const p of career.squad) {
    const line = p.comp?.league;
    add(p.name, p.position, p.generated, line?.goals ?? 0, line?.assists ?? 0, mineSheets(book, p.id));
  }
  for (const p of career.departedLeagueLines ?? []) {
    if (p.leagueId === league && p.club === career.clubName && p.bookRound === null) {
      add(p.name, p.pos, p.gen, p.goals, p.assists, p.sheets);
    }
  }
  const result: LeagueBook = { ...book, my: [], c: { ...book.c, [career.clubName]: mine } };
  return validBook(result, league, career.leagueClubs, career.table);
}

// A background club stores player totals by name and playing position.
// Convert that club alone back to player IDs. All other rows keep their
// original credits, including substitutes who scored against the manager.
export function inheritLeagueBook(state: CareerState, league: string, table: TableRow[], raw: LeagueBook | undefined) {
  const input = validBook(raw, league, state.leagueClubs, table);
  if (!input) {
    // These games have a known score but no dependable individual ledger.
    // Keep the estimates out of awards that require a complete book.
    const own = table.find(t => t.club === state.clubName);
    if (!own) return;
    const rounds = own.w + own.d + own.l;
    if (rounds > 0) {
      const base = state.squad.map((p): [string, number, number] =>
        [p.id, p.comp?.league?.goals ?? 0, p.comp?.league?.assists ?? 0]);
      state.leagueBook = openLateBook(league + '|' + bookSalt(state.leagueClubs), rounds, table.filter(t => t !== own), base);
    }
    return;
  }
  const current = state.leagueBook;
  const book = plainCopy(input);
  const rows = bookRows(book).filter(r => r.club === state.clubName);
  delete book.c[state.clubName];
  book.my = [];
  const departed: NonNullable<CareerState['departedLeagueLines']> = [];
  for (const p of state.squad) {
    const i = rows.findIndex(r => r.name === p.name && r.pos === p.position && r.gen === !!p.generated);
    const row = i < 0 ? undefined : rows.splice(i, 1)[0];
    const goals = row?.goals ?? 0, assists = row?.assists ?? 0, sheets = row?.cleanSheets ?? 0;
    const before = p.comp?.league;
    if (!before && !goals && !assists && !sheets) continue;
    const apps = Math.max(before?.apps ?? 0, sheets, goals || assists ? 1 : 0);
    const added = apps - (before?.apps ?? 0);
    const oldSheets = current ? mineSheets(current, p.id) : 0;
    p.seasonGoals += goals - (before?.goals ?? 0);
    p.seasonAssists += assists - (before?.assists ?? 0);
    p.cleanSheets = Math.max(0, (p.cleanSheets ?? 0) - oldSheets) + sheets;
    if (sheets) book.my.push([p.id, sheets]);
    const line = before ?? { apps: 0, goals: 0, assists: 0, ratingSum: 0, yellows: 0, reds: 0 };
    // The old book has no appearances or match ratings. Keep the estimate
    // and use its mean for any games required by a recorded clean sheet.
    const extraRatings = Math.round((line.apps ? line.ratingSum / line.apps : 6.5) * added * 10) / 10;
    if (added) {
      p.apps = (p.apps ?? 0) + added;
      p.ratingSum = Math.round(((p.ratingSum ?? 0) + extraRatings) * 10) / 10;
    }
    p.comp = { ...p.comp, league: { ...line, apps, goals, assists, ratingSum: Math.round((line.ratingSum + extraRatings) * 10) / 10 } };
  }
  for (const r of rows) {
    if (!r.goals && !r.assists && !r.cleanSheets) continue;
    departed.push({
      id: 'prior|' + r.club + '|' + r.name + '|' + r.pos, name: r.name, pos: r.pos, club: r.club, rating: 0,
      leagueId: league, bookRound: null, apps: 0, goals: r.goals, assists: r.assists, sheets: r.cleanSheets, gen: r.gen,
    });
  }
  if (departed.length) state.departedLeagueLines = departed;
  else delete state.departedLeagueLines;
  state.leagueBook = book;
}

// A club can move from watching Europe to playing in the same draw.
// Only existing fixtures can enter its log. Read group scores by venue.
// In a two-leg tie both scores use the first host's orientation.
function addEuropeanResults(state: CareerState) {
  if (!state.uclGroup?.inherited) return;
  const results = [...(state.resultLog ?? [])];
  const played = new Set(results.map(r => r.week));
  for (let week = 0; week < state.week; week++) {
    if (played.has(week)) continue;
    const entry = state.calendar[week];
    if (entry.type !== 'uclGroup' && entry.type !== 'uclKo') continue;
    const stage = entry.type === 'uclGroup' ? null : entry.uclRound;
    const fx = fixtureFor({ ...state, uclKoRound: stage ?? null }, entry);
    if (!fx) continue;
    let mine: number, other: number;
    let settled: 'W' | 'L' | undefined;
    if (entry.type === 'uclGroup') {
      if (entry.round >= state.uclGroup.matchday) continue;
      const key = fx.home ? state.clubName + '|' + fx.opponent : fx.opponent + '|' + state.clubName;
      const score = state.pairResults?.[UCL_GROUP_LEDGER]?.[key];
      if (!score) continue;
      [mine, other] = fx.home ? score : [score[1], score[0]];
    } else {
      const tie = state.uclBracket?.find(t => t.mine && t.round === stage);
      if (!tie) continue;
      const score = tie.legs === 2 ? (entry.uclLeg === 2 ? tie.leg2 : tie.leg1) : tie;
      if (score?.homeGoals == null || score.awayGoals == null) continue;
      const first = tie.home === state.clubName;
      mine = first ? score.homeGoals : score.awayGoals;
      other = first ? score.awayGoals : score.homeGoals;
      if (tie.winner && (tie.legs !== 2 || entry.uclLeg === 2)) settled = tie.winner === state.clubName ? 'W' : 'L';
    }
    const res = mine > other ? 'W' : mine < other ? 'L' : 'D';
    results.push({ week, comp: fx.compLabel, opp: fx.opponent, home: fx.home, competition: entry.type,
      score: mine + '-' + other, res, ...(settled && settled !== res ? { tie: settled } : {}) });
  }
  state.resultLog = results.sort((a, b) => a.week - b.week).slice(-SAVE_CAPS.resultLog);
  state.form = state.resultLog.slice(-5).map(r => r.res);
}

// The cup ledger contains goal totals, not lineups, assists or grades.
// Do not join by name alone, and never treat a shootout as player goals.
function copyCupGoals(state: CareerState, key: 'cup' | 'ucl', race: CupScorerRace) {
  if (race.status === 'unavailable' || race.status === 'ahead') return;
  const games = (state.resultLog ?? []).filter(r => key === 'cup' ? r.competition === 'cup'
    : r.competition === 'uclGroup' || r.competition === 'uclKo');
  const scores = games.map(r => Number(r.score.split('-')[0])).sort((a, b) => b - a);
  const credits = race.rows.filter(r => r.club === state.clubName && r.goals);
  if (!scores.length || credits.reduce((n, r) => n + r.goals, 0) > scores.reduce((a, b) => a + b, 0)) return;
  for (const row of credits) {
    const matches = state.squad.filter(p => p.name === row.name && (
      p.worldRosterKey === row.id || worldRosterKey(state, state.clubName, p, p.worldRosterSince ?? 0) === row.id
      || worldRosterKey(state, state.clubName, p, p.worldRosterSince) === row.id
    ));
    if (matches.length !== 1) continue;
    const p = matches[0];
    if (p.comp?.[key]) continue;
    let apps = 0, left = row.goals;
    while (left > 0 && apps < scores.length) left -= scores[apps++];
    const average = p.apps && p.ratingSum ? p.ratingSum / p.apps : 6.5;
    const ratingSum = Math.round(average * apps * 10) / 10;
    p.seasonGoals += row.goals;
    p.apps = (p.apps ?? 0) + apps;
    p.ratingSum = Math.round(((p.ratingSum ?? 0) + ratingSum) * 10) / 10;
    p.comp = { ...p.comp, [key]: { goals: row.goals, apps, ratingSum, assists: 0, yellows: 0, reds: 0 } };
  }
}

export function inheritCupRecords(state: CareerState, europeanHistory: boolean) {
  copyCupGoals(state, 'cup', domesticCupScorerRace(state));
  if (europeanHistory && state.uclGroup?.inherited) {
    addEuropeanResults(state);
    copyCupGoals(state, 'ucl', championsLeagueScorerRace(state));
  }
}
