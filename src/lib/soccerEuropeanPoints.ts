import { validFrenchSuspension } from './soccerFrenchSuspension';
import type { UCLResult } from './soccerCareerEngine';
import type { WorldCompView } from './clubManagerWorldView';

// UEFA Annex D, 2021-22 to 2023-24. Only the contribution of this Champions League
// campaign. Other cups and the association floor are outside these records.
const rounds = ['md','R16','QF','SF','F'] as const;
type Stage = typeof rounds[number];
export type StagePoints = { stage: Stage; games: number; wins: number; draws: number; bonus: number; earned: number };
export type ClubPoints = {
  club: string;
  stages: StagePoints[];
  games: number;
  bonus: number;
  earned: number;
  total: number;
  pending?: true;
};
type Leg = { stage: Stage; opponent: string; scored: number; conceded: number };
const known = (season?: number) => season === 2021 || season === 2022 || season === 2023;
const goal = (n: number | null) => Number.isSafeInteger(n) && n! >= 0;
const clean = (club: string) => typeof club === 'string' && !!club.trim();

function award(club: string, legs: Leg[], reached: Stage, cancelledReturn = false): ClubPoints | null {
  const row: ClubPoints = { club, stages: [], earned: 0, bonus: 0, games: 0, total: 0 };
  const last = rounds.indexOf(reached);
  if (last < 0 || !clean(club)) return null;
  for (const [i, stage] of rounds.entries()) {
    if (i > last) break;
    const games = legs.filter(l => l.stage === stage);
    const required = i === 0 ? 6 : i === 4 || (stage === 'R16' && cancelledReturn) ? 1 : 2;
    if (games.length > required || (i < last && games.length !== required)) return null;
    const opponents = new Map<string, number>();
    const part: StagePoints = { stage, games: games.length, wins: 0, draws: 0, earned: 0, bonus: [4,5,1,1,1][i] };
    for (const { opponent, scored, conceded } of games) {
      if (!goal(scored) || !goal(conceded) || !clean(opponent) || opponent === club) return null;
      const seen = (opponents.get(opponent) ?? 0) + 1;
      if (seen > 2) return null;
      opponents.set(opponent, seen);
      if (scored === conceded) part.draws++;
      else if (scored > conceded) part.wins++;
    }
    if (opponents.size > (stage === 'md' ? 3 : 1)) return null;
    part.earned = 2 * part.wins + part.draws;
    row.stages.push(part);
    row.earned += part.earned;
    row.bonus += part.bonus;
    row.games += part.games;
  }
  row.total = row.earned + row.bonus;
  return row.games === legs.length ? row : null;
}

export function playerClubPoints(run: UCLResult): ClubPoints | null {
  if (!known(run?.seasonYear) || !run.club || !run.qualified || run.cup !== 'ucl'
    || run.firstStage?.kind !== 'groups' || run.firstStage.stages?.length !== 1 || !Array.isArray(run.matches)) return null;
  const group = run.firstStage.stages[0];
  if (group?.myRow?.club !== run.club || !Array.isArray(group.games) || group.games.length !== 6
    || !Number.isSafeInteger(group.position) || group.position < 1 || group.position > 4
    || run.firstStage.through !== (group.position <= 2)) return null;
  const legs: Leg[] = [];
  for (const [i, match] of group.games.entries()) {
    if (!match || match.matchday !== i + 1) return null;
    legs.push({ stage: 'md', opponent: match.opponent, scored: match.goalsFor, conceded: match.goalsAgainst });
  }
  let reached: Stage = 'md';
  const cancelled = run.matches[0]?.returnCancelled === true;
  if (run.frenchSuspension !== undefined) {
    if (!validFrenchSuspension(run)) return null;
  } else if (cancelled && (run.seasonYear !== 2021 || run.matches[0].opponent !== 'Zenit Saint Petersburg'
    || run.matches[0].decidedBy !== undefined || group.leagueScores?.length !== 24
    || run.matches[1]?.round !== 'QF')) return null;
  if (run.matches.slice(1).some(m => m?.returnCancelled !== undefined)) return null;
  let active = run.firstStage.through;
  let cursor = 0;
  for (const stage of ['R16','QF','SF','F'] as const) {
    if (!active) break;
    reached = stage;
    for (let leg = 1; leg <= (stage === 'F' ? 1 : 2); leg++) {
      const match = run.matches[cursor++];
      if (!match || typeof match.won !== 'boolean' || match.leg !== leg || match.round !== (stage === 'F' ? 'Final' : stage)) return null;
      legs.push({ stage, opponent: match.opponent, scored: match.goalsFor, conceded: match.goalsAgainst });
      if (stage === 'R16' && cancelled) break;
      active = match.won;
    }
  }
  if (cursor !== run.matches.length) return null;
  return award(run.club, legs, reached, cancelled);
}

// Resolve all 32 from one read of the calendar. Future fixtures give no points.
// Advancement earns the bonus immediately, even if the next match hasn't kicked off.
export function managerClubPoints(year: number, view: WorldCompView): ClubPoints[] | null {
  if (!known(year) || !Array.isArray(view?.clubs) || view?.format !== 'g8' || view.clubs?.length !== 32 || !Array.isArray(view.nights)
    || !Array.isArray(view.ties) || !Array.isArray(view.groups) || view.groups.length !== 8) return null;
  if (!Number.isSafeInteger(view.nightsDone) || view.nightsDone < 0 || view.nightsDone > 13) return null;
  const records = new Map(view.clubs.map(c => [c, [] as Leg[]]));
  const pending = new Set<string>();
  const stages = new Map<string, Stage>(view.clubs.map(c => [c, 'md']));
  if (records.size !== 32 || view.nights.filter(n => n?.played).length !== view.nightsDone) return null;
  for (const [i, night] of view.nights.entries()) {
    if (i >= view.nightsDone) break;
    if (!night?.played || night.stage === 'PO' || !Array.isArray(night.fixtures)) return null;
    const expected: Stage = i < 6 ? 'md' : i < 8 ? 'R16' : i < 10 ? 'QF' : i < 12 ? 'SF' : 'F';
    if (night.stage !== expected) return null;
    const stage = night.stage;
    const played = new Set<string>();
    for (const fx of night.fixtures) {
      if (!fx || fx.home === fx.away || !records.has(fx.home) || !records.has(fx.away)
        || played.has(fx.home) || played.has(fx.away)) return null;
      played.add(fx.home);
      played.add(fx.away);
      // On a managed first leg only our own score may have been settled.
      // The other first legs are recorded on the return night. Never fill in 0-0.
      if (fx.homeGoals === null && fx.awayGoals === null && view.mode === 'in'
        && i === view.nightsDone - 1 && night.twoLegs && night.leg === 1 && stage !== 'md') {
        pending.add(fx.home);
        pending.add(fx.away);
        continue;
      }
      if (!goal(fx.homeGoals) || !goal(fx.awayGoals)) return null;
      records.get(fx.home)!.push({ stage, opponent: fx.away, scored: fx.homeGoals!, conceded: fx.awayGoals! });
      records.get(fx.away)!.push({ stage, opponent: fx.home, scored: fx.awayGoals!, conceded: fx.homeGoals! });
    }
    if (played.size !== [32,16,8,4,2][rounds.indexOf(stage)]) return null;
  }
  if (view.nightsDone >= 6) {
    const grouped = new Set<string>();
    for (const group of view.groups) {
      if (!Array.isArray(group?.rows) || group.rows.length !== 4) return null;
      for (const [i, row] of group.rows.entries()) {
        if (!row || !records.has(row.club) || grouped.has(row.club)) return null;
        grouped.add(row.club);
        if (i <= 1) stages.set(row.club, 'R16');
      }
    }
  }
  for (const [index, round] of (['R16','QF','SF'] as const).entries()) {
    if (view.nightsDone < 8 + index * 2) break;
    const settled = view.ties.filter(t => t?.round === round);
    if (settled.length !== 8 / 2 ** index) return null;
    for (const t of settled) {
      if (!t.winner || ![t.home, t.away].includes(t.winner) || stages.get(t.winner) !== round) return null;
      stages.set(t.winner, rounds[index + 2]);
    }
  }
  const all: ClubPoints[] = [];
  for (const [club, legs] of records) {
    const row = award(club, legs, stages.get(club)!);
    if (!row) return null;
    if (pending.has(club)) row.pending = true;
    all.push(row);
  }
  return all.sort((a,b) => b.total - a.total || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0));
}
