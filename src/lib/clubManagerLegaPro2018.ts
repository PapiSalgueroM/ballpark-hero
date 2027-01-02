import type { TableRow } from './clubManager';
import type { SerieBGame, SerieBTie } from './clubManagerItalianPlayoffs';
import type { Lega2016Period, Lega2016Survival } from './clubManagerLegaPro2016';
import type { Lega2017Edge, Lega2017Promotion, Lega2017Tie } from './clubManagerLegaPro2017';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

type Table = readonly Pick<TableRow, 'club' | 'pts' | 'w' | 'gf' | 'ga'>[];
type Placed = Table[number] & { group: number; rank: number; played: number };
type PromotionStage = Exclude<Lega2017Tie['stage'], 'Semifinal' | 'Survival playoff'>;
export type Lega2018Tie = Omit<SerieBTie, 'stage'> & { stage: PromotionStage };
export type Lega2018Draw = {
  // First-leg hosts first. Each national draw pairs an unseeded side with a seed.
  national1: readonly string[];
  national2: readonly string[];
  // Two pairs of zero-based indexes into the four national second-round ties.
  finals: readonly number[];
};
export type Lega2018Promotion = Omit<Lega2017Promotion, 'ties' | 'semifinals' | 'winner'> & {
  ties: Lega2018Tie[];
  finals: number[];
  winners: string[];
};
export type Lega2018Survival = { groups: Lega2016Survival[]; cross: SerieBTie };

// FIGC 50/A, 1 Feb 2019 governs a full field. After the two exclusions,
// 78/A and 89/A left A with 37 counted matches and C with 36. The ranks
// of the higher sides in the local survival ties did not change.
const survivalRanks = [18, 18, 17];
function standings(tables: readonly Table[], seed: number, play: Lega2016Period) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof play !== 'function'
    || !Array.isArray(tables) || tables.length !== 3) return null;
  const archive = tables[0]?.length === 19;
  const sizes = archive ? [19, 20, 18] : [20, 20, 19];
  const games = archive ? [37, 38, 36] : [38, 38, 36];
  const placed = new Map<string, Placed>();
  for (const [group, table] of tables.entries()) {
    if (!Array.isArray(table) || table.length !== sizes[group]) return null;
    const played = games[group];
    for (const [i, row] of table.entries()) {
      const club = row?.club;
      if (typeof club !== 'string' || !club || club.trim() !== club || club.includes('|') || placed.has(club)
        || !Number.isSafeInteger(row.pts) || row.pts > 3 * played || (i > 0 && row.pts > table[i - 1].pts)
        || ![row.w, row.gf, row.ga].every(n => Number.isSafeInteger(n) && n >= 0) || row.w > played
        || !Number.isSafeInteger(row.pts * 38) || !Number.isSafeInteger(row.gf * 38)) return null;
      placed.set(club, { ...row, group, rank: i + 1, played });
    }
  }
  return { placed, archive };
}

// 265/DIV p.663. Compare fractions by cross multiplication. Display values
// are scaled to a 38-game season only after the deciding criterion is known.
function bestSurvivor(clubs: string[], placed: Map<string, Placed>, seed: number): Lega2017Edge {
  let leaders = clubs.map(c => placed.get(c)!);
  const criteria = [['rank', 'rank'], ['pts', 'points'], ['w', 'wins'], ['gf', 'goals scored']] as const;
  for (const [key, reason] of criteria) {
    const compare = (a: Placed, b: Placed) => key === 'rank' ? a.rank - b.rank
      : b[key] * a.played - a[key] * b.played;
    leaders.sort(compare);
    const [a, b] = leaders;
    if (compare(a, b)) {
      const value = (r: Placed) => key === 'rank' ? r.rank : r[key] * 38 / r.played;
      return { clubs: [a.club, b.club], reason, values: [value(a), value(b)] };
    }
    leaders = leaders.filter(r => compare(a, r) === 0);
  }
  const names = leaders.map(r => r.club).sort();
  const [a, b] = shuffled(names, keyedRng(JSON.stringify(['serie-c-2018-lots', seed, names])));
  return { clubs: [a, b], reason: 'drawing lots', values: null };
}

function validScore(score: SerieBGame['goals']) {
  return Array.isArray(score) && score.length === 2 && [score[0], score[1]]
    .every(n => Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n * 2));
}

// Home is the host of the deciding game. A two-leg lead on match points
// always means a lead on aggregate. For split wins or two draws, goal
// difference decides. Only finals and the cross-group playout can go to kicks.
function tie<S extends PromotionStage | 'Survival playoff'>(stage: S, home: string, away: string,
  play: Lega2016Period, cross = false): (Omit<SerieBTie, 'stage'> & { stage: S }) | null {
  const games: SerieBGame[] = [];
  let diff = 0;
  if (stage !== 'First round' && stage !== 'Second round') {
    const goals = play(away, home, 'regulation', false);
    if (!validScore(goals)) return null;
    games.push({ home: away, away: home, goals });
    diff = goals[1] - goals[0];
  }
  const last: SerieBGame = { home, away, goals: play(home, away, 'regulation', false) };
  if (!validScore(last.goals)) return null;
  games.push(last);
  diff += last.goals[0] - last.goals[1];
  if (!diff && (stage === 'Final' || cross)) {
    last.extra = play(home, away, 'extra', false);
    if (!validScore(last.extra)) return null;
    diff = last.extra[0] - last.extra[1];
    if (!diff) {
      last.penalties = play(home, away, 'penalties', false);
      if (!validScore(last.penalties)) return null;
      diff = last.penalties[0] - last.penalties[1];
      if (!diff) return null;
    }
  }
  return { stage, games, winner: diff >= 0 ? home : away,
    decision: last.penalties ? 'penalties' : diff ? 'score' : 'seed' };
}

export function legaPromotion2018(tables: readonly Table[], seed: number, play: Lega2016Period,
  cup: { winner: string; runnerUp: string }, draw?: Lega2018Draw): Lega2018Promotion | null {
  const field = standings(tables, seed, play);
  if (!field || !cup || cup.winner === cup.runnerUp) return null;
  if (draw !== undefined && (!draw || !Array.isArray(draw.national1) || draw.national1.length !== 10
    || !Array.isArray(draw.national2) || draw.national2.length !== 8 || !Array.isArray(draw.finals)
    || draw.finals.length !== 4 || ![0, 1, 2, 3].every(i => draw.finals.includes(i)))) return null;
  const { placed } = field;
  const winner = placed.get(cup.winner), runner = placed.get(cup.runnerUp);
  if (!winner || !runner) return null;

  // 265/DIV pp.659-661. Treat survival positions as unavailable even
  // when a large gap cancels the tie. Shift through eleventh only if
  // someone in the original regional bracket takes the cup berth.
  const eligible = (r: Placed) => r.rank >= 4 && r.rank < survivalRanks[r.group];
  const cupSource = eligible(winner) ? 'winner' : eligible(runner) ? 'runnerUp' : 'fourth';
  const cupBerth = cupSource === 'fourth' ? tables[winner.group][3].club : cup[cupSource];
  const byes = [...tables.map(t => t[1].club), ...tables.map(t => t[2].club), cupBerth];
  const firstFields = tables.map(t => t.slice(3, 11).map(r => r.club).filter(c => c !== cupBerth).slice(0, 7));
  const seeds = [...byes, ...firstFields.flat()];
  const ties: Lega2018Tie[] = [];
  const waiting = firstFields.map(clubs => [clubs[0]]);
  for (const [group, clubs] of firstFields.entries()) {
    for (let i = 1; i <= 3; i++) {
      const result = tie('First round', clubs[i], clubs[7 - i], play);
      if (!result) return null;
      ties.push(result);
      waiting[group].push(result.winner);
    }
  }
  const through: string[] = [];
  for (const clubs of waiting) {
    clubs.sort((a, b) => placed.get(a)!.rank - placed.get(b)!.rank);
    for (let i = 0; i < 2; i++) {
      const result = tie('Second round', clubs[i], clubs[3 - i], play);
      if (!result) return null;
      ties.push(result);
      through.push(result.winner);
    }
  }

  // The seed hosts the return and advances on a level aggregate, even
  // if the other side had a better league finish (e.g. the cup berth).
  function national(stage: 'National first round' | 'National second round', clubs: string[],
    entrants: string[], supplied?: readonly string[]) {
    const edge = bestSurvivor(clubs, placed, seed);
    const seeded = [...entrants, edge.clubs[0]];
    const others = clubs.filter(c => c !== edge.clubs[0]);
    const hosts = shuffled(others, keyedRng('serie-c-2018-' + stage + '|' + seed));
    const pairs = supplied ? [...supplied] : seeded.flatMap((club, i) => [hosts[i], club]);
    if (new Set(pairs).size !== pairs.length
      || pairs.some((club, i) => !(i % 2 ? seeded : others).includes(club))) return null;
    const advancing: string[] = [];
    for (let i = 0; i < pairs.length; i += 2) {
      const result = tie(stage, pairs[i + 1], pairs[i], play);
      if (!result) return null;
      ties.push(result);
      advancing.push(result.winner);
    }
    return { advancing, edge, seeded, pairs };
  }
  const first = national('National first round', through, byes.slice(3), draw?.national1);
  if (!first) return null;
  // 294/DIV p.743. Draw the two final paths before playing the last eight.
  const finals = draw ? [...draw.finals] : shuffled([0, 1, 2, 3], keyedRng('serie-c-2018-finals|' + seed));
  const second = national('National second round', first.advancing, byes.slice(0, 3), draw?.national2);
  if (!second) return null;
  const winners: string[] = [];
  for (let i = 0; i < 4; i += 2) {
    const result = tie('Final', second.advancing[finals[i + 1]], second.advancing[finals[i]], play);
    if (!result) return null;
    ties.push(result);
    winners.push(result.winner);
  }
  return { seeds, byes, firstFields, cupBerth, cupSource, nationalSeeds: [first.seeded, second.seeded],
    nationalEdges: [first.edge, second.edge], finalEight: second.pairs, finals, ties, winners };
}

export function legaSurvival2018(tables: readonly Table[], seed: number, play: Lega2016Period,
  firstCrossHost?: string): Lega2018Survival | null {
  const field = standings(tables, seed, play);
  if (!field) return null;
  const groups: Lega2016Survival[] = [];
  const survivors: string[] = [];
  for (const [group, table] of tables.entries()) {
    const rank = survivalRanks[group];
    const high = table[rank - 1], low = table[rank];
    const gap = high.pts - low.pts;
    const direct = table.slice(rank + 1).map(r => r.club);
    const ties: SerieBTie[] = [];
    let survivor = high.club;
    if (gap > 8) {
      direct.unshift(low.club);
    } else {
      const result = tie('Survival playoff', high.club, low.club, play);
      if (!result) return null;
      ties.push(result);
      survivor = result.winner;
    }
    const out = [...direct];
    if (ties.length) out.unshift(survivor === high.club ? low.club : high.club);
    groups.push({ ties, direct, out, gaps: [gap] });
    // 50/A and 78/A both require this decider even after two byes.
    if (group === 0 || group === (field.archive ? 2 : 1)) survivors.push(survivor);
  }
  if (firstCrossHost !== undefined && !survivors.includes(firstCrossHost)) return null;
  const [first, second] = firstCrossHost === undefined
    ? shuffled(survivors, keyedRng('serie-c-2018-cross|' + seed))
    : [firstCrossHost, survivors.find(c => c !== firstCrossHost)!];
  const cross = tie('Survival playoff', second, first, play, true);
  if (!cross) return null;
  const loser = cross.winner === first ? second : first;
  const { group } = field.placed.get(loser)!;
  groups[group].out.push(loser);
  groups[group].out.sort((a, b) => field.placed.get(a)!.rank - field.placed.get(b)!.rank);
  return { groups, cross };
}
