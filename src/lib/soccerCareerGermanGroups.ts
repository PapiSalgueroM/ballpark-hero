import { bundesligaCalendar, germanGroupDrawYear, germanMatchWindows } from './soccerBundesligaCalendar';
import { isLisbonRound } from './uclTieRule';
import { keyedRng } from './keyedRng';
import {
  firstStageShape, gauss, OPPONENT_SPREAD, playMatch, scoreGroup,
  type FirstStageResult, type GroupDay, type GroupSnapshot, type Rng, type StageRow,
} from './soccerCareerContinental';
import { verifiedContinentalFinalKick } from './soccerCareerContinentalShootout';
import { leaguePathView, validLeaguePath } from './soccerEuropeanQualifying';
import { drawAssociation, germanEuropeanDraw } from './soccerCareerGermanDraw';
import { projectPath, revealDraw, validKnockoutRoute, type LegWindow, type Round, type Tie, type Walk } from './soccerCareerGermanKnockout';
import type { UCLResult } from './soccerCareerEngine';
import type { PlayedLeague } from './soccerCareerPlayedLeague';

function shuffle<T>(list: T[], rng: Rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// One matching per pot. If a club needs an occupied slot, move its
// occupant to another legal slot. No retries or last-pick exceptions.
function match(clubs: string[], allowed: (slot: number, club: string) => boolean, rng: Rng) {
  const choices = clubs.map(() => shuffle(clubs.map((_, i) => i), rng));
  const assigned: number[] = [];
  function place(i: number, seen: Set<number>): boolean {
    for (const slot of choices[i]) {
      if (seen.has(slot) || !allowed(slot, clubs[i])) continue;
      seen.add(slot);
      if (assigned[slot] === undefined || place(assigned[slot], seen)) {
        assigned[slot] = i;
        return true;
      }
    }
    return false;
  }
  if (!clubs.every((_, i) => place(i, new Set()))) return;
  return assigned.map(i => clubs[i]);
}

const same = (row: StageRow, saved?: StageRow) => saved?.club === row.club && saved.pts === row.pts
  && saved.w === row.w && saved.d === row.d && saved.l === row.l && saved.gf === row.gf && saved.ga === row.ga;

// The player's group keeps its original opponent and scorer stream. The
// rest of the field uses only the saved seed, entrant and assigned group.
function field(first: FirstStageResult, league: PlayedLeague, through = 0) {
  const year = germanGroupDrawYear(league);
  if (!year || first.kind !== 'groups' || first.playoff !== undefined || !Array.isArray(first.stages) || first.stages.length !== 1) return;
  const archived = bundesligaCalendar(league)?.archivedClub;
  const draw = archived && germanEuropeanDraw(year, archived, league.germanCalendar === 'bundesliga-qualifying-v1', true);
  const stage = first.stages[0];
  const scores = stage?.leagueScores;
  if (!draw || !Array.isArray(scores) || scores.length !== 24 || scores.some(g => !Number.isSafeInteger(g) || g < 0 || g > 99)
    || !Array.isArray(stage.games) || stage.games.length !== 6 || !Array.isArray(stage.table) || stage.table.length !== 4
    || stage.label !== 'Group stage' || stage.of !== 4 || stage.runnerUpOut !== undefined) return;
  const { club, seed } = league;
  const opponents = [0, 2, 1].map(i => stage.games[i]?.opponent);
  if (!opponents.every((team, i) => draw.candidates(i, opponents.slice(0, i)).includes(team))) return;
  const mine = [club, ...opponents];
  const shape = firstStageShape(year, true);
  // These partial tables are view data only. Do not put the other 84
  // results into a save or send a future matchday to the browser.
  const history: GroupDay[][] = [];
  function snapshot(): GroupSnapshot | undefined {
    if (!through) return;
    const days: GroupDay[] = [];
    history.push(days);
    return { through, days, results: [] };
  }
  let cursor = 0;
  const rebuilt = scoreGroup(mine, shape, () => [scores[cursor++], scores[cursor++]], () => 0, 'Group stage', snapshot());
  if (stage.position !== rebuilt.position || first.through !== (rebuilt.position <= 2)
    || !same(rebuilt.myRow, stage.myRow) || !rebuilt.table!.every((row, i) => same(row, stage.table?.[i]))) return;
  for (const [i, game] of rebuilt.games.entries()) {
    const g = stage.games[i];
    if (g?.matchday !== game.matchday || g.opponent !== game.opponent || g.home !== game.home
      || g.goalsFor !== game.goalsFor || g.goalsAgainst !== game.goalsAgainst
      || !Number.isSafeInteger(g.playerGoals) || g.playerGoals < 0 || g.playerGoals > g.goalsFor) return;
  }

  const country = new Map<string, string>();
  const pots = draw.pots.map(pot => pot.map(([name, nation]) => {
    const entrant = name === draw.slot ? club : name;
    country.set(entrant, drawAssociation(year, entrant, nation));
    return entrant;
  }));
  if (country.size !== 32 || country.get(club) !== 'Germany') return;
  const key = ['german-groups', year, seed, ...mine].join('|');
  const rng = keyedRng(key);
  const others: string[][] = Array.from({ length: 7 }, () => []);
  // Protect every group and both sides of the seeded draw. The player's
  // own three candidates have already passed this restriction in the pots.
  const compatible = (a: string, b: string) => {
    const home = country.get(a), away = country.get(b);
    return home !== away && !(year >= 2014
      && (home === 'Russia' && away === 'Ukraine' || home === 'Ukraine' && away === 'Russia'));
  };
  for (const pot of pots) {
    const rest = pot.filter(name => !mine.includes(name));
    if (rest.length !== 7) return;
    const picks = match(rest, (i, team) => others[i].every(other => compatible(other, team)), rng);
    if (!picks) return;
    picks.forEach((team, i) => others[i].push(team));
  }
  const groups = [rebuilt.table!, ...others.map(names => {
    const strengths = names.map(() => gauss(rng) * OPPONENT_SPREAD);
    return scoreGroup(names, shape, (h, a) => playMatch(strengths[h], strengths[a], rng), () => 0, 'Group stage', snapshot()).table!;
  })];
  const runners = groups.map(group => group[1].club);
  const seeded = match(groups.map(group => group[0].club),
    (i, team) => groups[i][0].club !== team && compatible(runners[i], team), rng);
  if (!seeded) return;
  const last16 = shuffle(runners.map((home, i) => ({ home, away: seeded[i] })), rng);
  const secondWeek = germanMatchWindows[year]?.secondWeek ?? [];
  if (year >= 2009 && year !== 2023) {
    // The four 2021 entrants use the first set of dates. The five 2022
    // entrants split three and two. Retain shuffle order within each half.
    const half = ({ home, away }: typeof last16[number]) => {
      const german = [home, away].find(team => country.get(team) === 'Germany');
      if (!german) return 0;
      return secondWeek.includes(german === club ? archived : german) ? 1 : -1;
    };
    last16.sort((a, b) => half(a) - half(b));
  } else if (year === 2023) {
    // Keep the original tie order for 2023-24 saves.
    const slot = last16.findIndex(tie => tie.home === club || tie.away === club);
    if (slot >= 0 && (slot >= 4) !== secondWeek.includes(archived)) {
      const other = (slot + 4) % 8;
      [last16[slot], last16[other]] = [last16[other], last16[slot]];
    }
  }
  const walk: Walk = play => {
    let ties = last16;
    for (const round of ['R16', 'QF', 'SF', 'Final'] as const) {
      const winners: string[] = [];
      for (const tie of ties) {
        // UEFA suspended Russian clubs on 28 February 2022. The first
        // leg was in February. No March return is played in this branch.
        const suspended = year === 2021 && round === 'R16'
          && [tie.home, tie.away].find(team => country.get(team) === 'Russia');
        const neutral = round !== 'Final' && isLisbonRound(1, year, round);
        const winner = play(round, neutral ? { ...tie, neutral: true } : suspended ? { ...tie, suspended } : tie);
        if (winner) winners.push(winner);
      }
      if (winners.length !== ties.length || round === 'Final') return;
      const order = shuffle(winners, keyedRng(key + '|' + round));
      ties = Array.from({ length: order.length / 2 }, (_, i) => ({ home: order[2 * i], away: order[2 * i + 1] }));
    }
  };
  return { groups, walk, history, last16, awayGoals: year >= 2005 && year <= 2020 };
}

export function liveGermanGroups(first: FirstStageResult, league: PlayedLeague, through: number) {
  if (!Number.isInteger(through) || through < 1 || through >= 6) return;
  return field(first, league, through)?.history;
}

// A finalist can come from any of the eight groups. Rebuild the same
// 32 clubs from the saved group scores and the original draw seed.
export function germanFinalField(first: FirstStageResult, league: PlayedLeague) {
  if (!first.through) return;
  return field(first, league)?.groups.flat();
}

export function germanGroupPath(first: FirstStageResult, league: PlayedLeague) {
  const result = field(first, league);
  if (!result) throw new Error('Incomplete Champions League field for ' + league.year);
  return projectPath(result.groups.flat(), league.club, league.seed, result.walk, result.awayGoals);
}

function checkedField(run: UCLResult, league: PlayedLeague, through = 0) {
  if (!run.qualified || run.club !== league.club || run.seasonYear !== league.year || run.competition !== 'Champions League'
    || !Array.isArray(run.matches) || !run.firstStage
    || (run.finalKick !== undefined && !verifiedContinentalFinalKick(run, league.year, league.club))) return;
  if (league.year >= 2005 && league.year <= 2017) {
    const path = run.qualifying;
    if (league.germanCalendar === 'bundesliga-qualifying-v1') {
      if (!validLeaguePath(path) || !path.german || path.year !== league.year || path.club !== league.club
        || path.calls.length !== 2 || !leaguePathView(path).through) return;
    } else if (path !== undefined) return;
  }
  const result = field(run.firstStage, league, through);
  if (!result) return;
  if (!run.firstStage.through) return run.matches.length === 0 && run.result === 'Group Stage' ? result : undefined;
  const path = projectPath(result.groups.flat(), league.club, league.seed, result.walk, result.awayGoals);
  return validKnockoutRoute(run, path, false, result.awayGoals) ? result : undefined;
}

export function validGermanGroups(run: UCLResult, league: PlayedLeague) {
  return !!checkedField(run, league);
}

export function germanGroupBoard(run: UCLResult, league: PlayedLeague,
  windowFor: (round: Round, tie: Tie, last16: readonly Tie[]) => ReturnType<LegWindow>) {
  const result = checkedField(run, league, 6);
  if (!result) return;
  const board = revealDraw(result.groups.flat(), run, league.club, league.seed, result.walk,
    (round, tie) => windowFor(round, tie, result.last16), result.awayGoals);
  if (!board.length) return;
  board[0].groups = result.groups;
  board[0].groupHistory = result.history;
  return board;
}
