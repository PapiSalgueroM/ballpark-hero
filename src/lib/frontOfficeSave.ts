import { isSimulationWorldId } from './simulationWorldId';

type RecordValue = Record<string, unknown>;
const record = (v: unknown): v is RecordValue => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string';
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const count = (v: unknown): v is number => number(v) && Number.isInteger(v) && v >= 0;
const list = (v: unknown, valid: (item: unknown) => boolean): boolean => Array.isArray(v) && v.every(valid);
const optional = (v: unknown, valid: (item: unknown) => boolean): boolean => v == null || valid(v);

const SERIES_FORMATS = {
  MLB: {
    final: 'World Series',
    rounds: [
      { name: /^(AL|NL) Wild Card (3v6|4v5)$/, wins: 2 },
      { name: /^(AL|NL)DS$/, wins: 3 },
      { name: /^(World Series|(AL|NL)CS)$/, wins: 4 },
    ],
  },
  NBA: {
    final: 'NBA Finals',
    rounds: [
      { name: /^(East|West) Play-In (7v8|9v10|final)$/, wins: 1 },
      { name: /^(NBA Finals|(East|West) (R1|Semis|Finals))$/, wins: 4 },
    ],
  },
  NHL: {
    final: 'Stanley Cup Final',
    rounds: [{ name: /^((Atlantic|Metropolitan|Central|Pacific) (Semi|Final)|(Eastern|Western) Final|Stanley Cup Final)$/, wins: 4 }],
  },
};

function hasSeriesWinner(row: RecordValue, target: number): boolean {
  if (!count(row.homeWins) || !count(row.awayWins)) return false;
  const homeWon = row.homeWins === target && row.awayWins < target;
  const awayWon = row.awayWins === target && row.homeWins < target;
  return (homeWon && row.winner === row.home) || (awayWon && row.winner === row.away);
}

type SeriesLeague = {
  season: number;
  teams: Record<string, unknown>;
  champions?: { season: number; team: string }[];
};

/** A partial recap may omit series. Each recorded result still has to settle under its modeled format. */
export function isSavedFrontOfficePostseason(value: unknown, league: SeriesLeague, sport: 'MLB' | 'NBA' | 'NHL'): boolean {
  if (value == null) return true;
  const teamId = (id: unknown) => text(id) && Object.prototype.hasOwnProperty.call(league.teams, id);
  if (!record(value) || !teamId(value.champion) || !Array.isArray(value.series)) return false;
  const format = SERIES_FORMATS[sport];
  const finals = value.series.filter(row => record(row) && row.name === format.final);
  if (finals.length > 1 || (finals[0] && finals[0].winner !== value.champion)
    || league.champions?.some(row => row.season === league.season && row.team !== value.champion)) return false;
  return value.series.every(row => {
    if (!record(row) || !text(row.name) || !teamId(row.home) || !teamId(row.away) || row.home === row.away) return false;
    const { name } = row;
    const target = format.rounds.find(round => round.name.test(name))?.wins;
    return target !== undefined && hasSeriesWinner(row, target);
  });
}

/** Check the NFL/NHL persisted fields before either board commits any state.
 * Optional older fields retain the boards' existing migrations. IDs are left
 * to ensureLeagueIds, which already repairs missing and duplicate IDs.
 */
export function isFrontOfficeSave(value: unknown, sport: 'NFL' | 'NHL', regularPeriods: number): boolean {
  if (!record(value) || !record(value.league)) return false;
  const s = value, lg = value.league;
  if (s.worldId !== undefined && !isSimulationWorldId(s.worldId)) return false;
  const positions = sport === 'NFL' ? ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB'] : ['C', 'W', 'D', 'G'];
  const player = (v: unknown) => record(v) && text(v.name) && positions.includes(v.pos as string)
    && ['age', 'ovr', 'salary', 'years', 'out', 'pot'].every(k => number(v[k]) && (v[k] as number) >= 0);
  const prospect = (v: unknown) => record(v) && text(v.name)
    && [...positions, ...(sport === 'NFL' ? ['DEF'] : [])].includes(v.pos as string)
    && ['age', 'grade', 'trueOvr'].every(k => number(v[k]));
  const team = (v: unknown) => record(v) && text(v.abbr) && list(v.players, player)
    && count(v.wins) && count(v.losses) && (sport === 'NFL' || count(v.otLosses)) && list(v.picks, count)
    && optional(v.deadCap, entries => list(entries, entry => record(entry) && text(entry.playerId) && text(entry.name) && number(entry.amount) && count(entry.seasonsLeft)))
    && optional(v.releasedThisSeason, entries => list(entries, text))
    && (sport !== 'NFL' || optional(v.depth, order => record(order) && Object.values(order).every(ids => list(ids, text))));
  if (!record(lg.teams) || !text(s.myTeam) || !Object.prototype.hasOwnProperty.call(lg.teams, s.myTeam)
    || !Object.entries(lg.teams).every(([abbr, tm]) => team(tm) && (tm as RecordValue).abbr === abbr)
    || !list(lg.freeAgents, player) || !count(lg.season) || !number(lg.cap) || lg.cap <= 0) return false;
  const teams = lg.teams;
  const teamId = (v: unknown) => text(v) && Object.prototype.hasOwnProperty.call(teams, v);
  const game = (v: unknown, allowsUnplayed: boolean) => record(v) && teamId(v.home) && teamId(v.away) && v.home !== v.away
    && count(v.week) && count(v.homeScore) && count(v.awayScore)
    && (v.winner === '' ? allowsUnplayed && v.homeScore === 0 && v.awayScore === 0
      : v.homeScore !== v.awayScore && v.winner === (v.homeScore > v.awayScore ? v.home : v.away));
  if (!list(lg.champions, v => record(v) && count(v.season) && teamId(v.team))) return false;
  if (sport === 'NFL') {
    const lastPeriod = s.phase === 'hub' && s.playoffs == null ? regularPeriods : regularPeriods + 1; /* Round 1309: a hub save in the bracket holds its block */
    if (!count(lg.week) || lg.week < 1 || lg.week > lastPeriod
      || !Array.isArray(lg.schedule) || lg.schedule.length !== regularPeriods
      || !lg.schedule.every(week => list(week, entry => game(entry, true)))) return false;
    if (lg.ratingReview != null) {
      const review = lg.ratingReview;
      if (!record(review) || !count(review.week) || review.week < 1 || review.week > regularPeriods || review.week > lg.week
        || !optional(review.team, teamId) || !Array.isArray(review.changes) || review.changes.length > 128
        || !review.changes.every(row => Array.isArray(row) && row.length === 2 && text(row[0]) && row[0].length > 0
          && row[0].length <= 160 && (row[1] === 1 || row[1] === -1))) return false;
    }
  } else if (!count(lg.round) || lg.round < 1 || lg.round > regularPeriods) return false;
  if (!['pick', 'hub', 'draft', 'recap', 'fired'].includes(s.phase as string)
    || !optional(s.titles, count) || !optional(s.seasonsPlayed, count) || !optional(s.picksLeft, count)
    || !optional(s.draftClass, v => list(v, prospect)) || (s.phase === 'draft' && !Array.isArray(s.draftClass))
    || !optional(s.trust, v => number(v) && v >= 0 && v <= 100)
    || !optional(s.fired, v => typeof v === 'boolean') || !optional(s.pressTilt, v => v === -1 || v === 0 || v === 1)
    || !optional(s.seasonTradeLine, text)
    || !optional(s.mandate, v => record(v) && ['title', 'contend', 'playoffs', 'respect', 'rebuild'].includes(v.tier as string)
      && text(v.text) && count(v.winFloor) && count(v.reqLevel) && count(v.season))) return false;
  if (s.postseason != null) {
    if (!record(s.postseason) || !teamId(s.postseason.champion) || !optional(s.postseason.gradeLine, text)) return false;
    if (sport === 'NFL') {
      if (!list(s.postseason.rounds, v => record(v) && text(v.name) && list(v.games, entry => game(entry, false)))) return false;
    } else if (!list(s.postseason.series, v => record(v) && text(v.name) && teamId(v.home) && teamId(v.away) && v.home !== v.away
      && hasSeriesWinner(v, 4))) return false;
  }
  return true;
}
