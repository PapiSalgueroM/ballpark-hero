import type { TableRow } from './clubManager';
import type { SerieBGame, SerieBPeriod, SerieBTie } from './clubManagerItalianPlayoffs';
import type { Lega2016Edge, Lega2016Period, Lega2016Survival } from './clubManagerLegaPro2016';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';

// FIGC CU 48/A, 11 August 2017, Annex A. CU 94/A, 1 December,
// replaced it after Modena's exclusion. Only the historical replay has
// 18 clubs in B. A simulated season keeps all three groups of 19.
type Table = readonly Pick<TableRow, 'club' | 'pts' | 'w' | 'gf' | 'ga'>[];
type Placed = Table[number] & { rank: number; group: number; short: boolean };
type Score = [number, number];
type Stage = Exclude<SerieBTie['stage'], 'Quarterfinal'> | 'Second round' | 'National first round' | 'National second round';

export type Lega2017Draw = {
  // Flat pairs in first-leg order (unseeded at home, seeded away).
  national1: readonly string[];
  national2: readonly string[];
  // The May 24 draw paired the four quarterfinal paths, not their
  // eventual winners. Each index identifies one tie in national2.
  semifinals: readonly number[];
};
export type Lega2017Edge = Omit<Lega2016Edge, 'reason'> & {
  reason: Exclude<Lega2016Edge['reason'], 'younger mean age'>;
};
export type Lega2017Tie = Omit<SerieBTie, 'stage'> & {
  stage: Stage; neutral?: true; edge?: Lega2017Edge;
};
export type Lega2017Promotion = {
  seeds: string[];
  byes: string[];
  firstFields: string[][];
  cupBerth: string;
  cupSource: 'winner' | 'runnerUp' | 'fourth';
  nationalSeeds: [string[], string[]];
  nationalEdges: [Lega2017Edge, Lega2017Edge];
  finalEight: string[];
  semifinals: number[];
  ties: Lega2017Tie[];
  winner: string;
};

function validGroup(table: Table) {
  if (!Array.isArray(table) || (table.length !== 18 && table.length !== 19)) return false;
  const names = new Set<string>();
  for (const [i, row] of table.entries()) {
    const name = row?.club;
    if (typeof name !== 'string' || !name || name.trim() !== name || name.includes('|') || names.has(name)
      || !Number.isSafeInteger(row.pts) || i > 0 && row.pts > table[i - 1].pts
      || ![row.w, row.gf, row.ga].every(n => Number.isSafeInteger(n) && n >= 0)
      || !Number.isSafeInteger(row.pts * 18) || !Number.isSafeInteger(row.gf * 18)
      || row.w > 2 * (table.length - 1)) return false;
    names.add(name);
  }
  return true;
}

// Section VI. Rank is never prorated. Compare the three scaled measures
// as integers with a common denominator of 17 (36/34 = 18/17).
function comparison(placed: Map<string, Placed>, seed: number) {
  const lots = shuffled([...placed.keys()].sort(), keyedRng('serie-c-2017-lots|' + seed));
  const criteria = [['rank', 'rank'], ['pts', 'points'], ['w', 'wins'], ['gf', 'goals scored']] as const;
  return (clubs: string[]): Lega2017Edge => {
    let candidates = clubs.map(c => placed.get(c)!);
    for (const [key, reason] of criteria) {
      const metric = (row: Placed) => key === 'rank' ? row.rank : row[key] * (row.short ? 18 : 17);
      candidates.sort((a, b) => key === 'rank' ? metric(a) - metric(b) : metric(b) - metric(a));
      const [a, b] = candidates;
      if (metric(a) !== metric(b)) {
        const unit = key === 'rank' ? 1 : 17;
        return { clubs: [a.club, b.club], reason, values: [metric(a) / unit, metric(b) / unit] };
      }
      candidates = candidates.filter(row => metric(row) === metric(a));
    }
    candidates.sort((a, b) => lots.indexOf(a.club) - lots.indexOf(b.club));
    return { clubs: [candidates[0].club, candidates[1].club], reason: 'drawing lots', values: null };
  };
}

function validScore(score: Score) {
  return Array.isArray(score) && score.length === 2 && Number.isSafeInteger(score[0]) && score[0] >= 0
    && Number.isSafeInteger(score[1]) && score[1] >= 0;
}

// Home is the second-leg host for a two-leg tie. National seeding gives
// that venue, but the better league record decides a level aggregate.
// A cup winner can therefore lose a drawn tie at home. No away goals.
function tie<S extends Stage>(stage: S, home: string, away: string, play: Lega2016Period,
  edge?: Lega2017Edge): (Lega2017Tie & { stage: S }) | null {
  const neutral = stage === 'Final';
  const games: SerieBGame[] = [];
  let diff = 0;
  if (!neutral && stage !== 'First round' && stage !== 'Second round') {
    const goals = play(away, home, 'regulation', false);
    if (!validScore(goals)) return null;
    games.push({ home: away, away: home, goals });
    diff = goals[1] - goals[0];
  }
  const last: SerieBGame = { home, away, goals: play(home, away, 'regulation', neutral) };
  if (!validScore(last.goals)) return null;
  games.push(last);
  diff += last.goals[0] - last.goals[1];
  if (!diff && (neutral || stage === 'Semifinal')) {
    last.extra = play(home, away, 'extra', neutral);
    if (!validScore(last.extra)) return null;
    diff = last.extra[0] - last.extra[1];
    if (!diff) {
      last.penalties = play(home, away, 'penalties', neutral);
      if (!validScore(last.penalties)) return null;
      diff = last.penalties[0] - last.penalties[1];
      if (!diff) return null;
    }
  }
  return { stage, games, ...(neutral && { neutral: true }), ...(edge && { edge }),
    winner: diff ? diff > 0 ? home : away : edge?.clubs[0] ?? home,
    decision: last.penalties ? 'penalties' : diff ? 'score' : 'seed' };
}

function drawPairs(seeds: string[], unseeded: string[], rng: () => number, supplied?: readonly string[]) {
  if (!supplied) {
    const others = shuffled(unseeded, rng);
    return seeds.flatMap((club, i) => [others[i], club]);
  }
  if (new Set(supplied).size !== supplied.length) return null;
  for (const [i, club] of supplied.entries()) {
    if (!(i % 2 ? seeds : unseeded).includes(club)) return null;
  }
  return [...supplied];
}

export function legaPromotion2017(tables: readonly Table[], seed: number, play: Lega2016Period,
  cup: { winner: string; runnerUp: string }, _ages?: Readonly<Record<string, number>>, draw?: Lega2017Draw): Lega2017Promotion | null {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof play !== 'function'
    || !Array.isArray(tables) || tables.length !== 3 || !Array.from(tables).every(validGroup)
    || tables[0].length !== 19 || tables[2].length !== 19 || !cup || cup.winner === cup.runnerUp) return null;
  if (draw !== undefined && (!draw || !Array.isArray(draw.national1) || draw.national1.length !== 10
    || !Array.isArray(draw.national2) || draw.national2.length !== 8 || !Array.isArray(draw.semifinals)
    || draw.semifinals.length !== 4 || ![0, 1, 2, 3].every(index => draw.semifinals.includes(index)))) return null;
  const placed = new Map<string, Placed>();
  for (const [group, table] of tables.entries()) {
    for (const [i, row] of table.entries()) {
      if (placed.has(row.club)) return null;
      placed.set(row.club, { ...row, rank: i + 1, group, short: table.length === 18 });
    }
  }
  const winner = placed.get(cup.winner), runner = placed.get(cup.runnerUp);
  if (!winner || !runner) return null;

  // Sections II–III. The two finalists are tested in turn. If neither
  // qualifies, use fourth in the winner's group. Only a displaced place
  // admits an eleventh club. Each list includes its first-round bye.
  const eligible = (row: Placed) => row.rank >= 4 && row.rank <= (row.short ? 16 : 15);
  const cupSource = eligible(winner) ? 'winner' : eligible(runner) ? 'runnerUp' : 'fourth';
  const cupBerth = cupSource === 'fourth' ? tables[winner.group][3].club : cup[cupSource];
  const byes = [...tables.map(t => t[1].club), ...tables.map(t => t[2].club), cupBerth];
  const firstFields = tables.map((t: Table) => t.slice(3, 11).map(r => r.club).filter(c => c !== cupBerth).slice(0, 7));
  const seeds = [...byes, ...firstFields.flat()];
  const ties: Lega2017Tie[] = [];
  const waiting = firstFields.map(field => [field[0]]);
  for (const [group, field] of firstFields.entries()) {
    for (let i = 1; i <= 3; i++) {
      const result = tie('First round', field[i], field[7 - i], play);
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

  // Section IV. The best survivor receives the last seed at each draw.
  const edge = comparison(placed, seed);
  const national = (stage: 'National first round' | 'National second round', pairs: string[]) => {
    const advancing: string[] = [];
    for (let i = 0; i < pairs.length; i += 2) {
      const [away, home] = [pairs[i], pairs[i + 1]];
      const result = tie(stage, home, away, play, edge([home, away]));
      if (!result) return null;
      ties.push(result);
      advancing.push(result.winner);
    }
    return advancing;
  };
  const firstEdge = edge(through);
  const national1 = [...byes.slice(3), firstEdge.clubs[0]];
  const first = drawPairs(national1, through.filter(c => !national1.includes(c)),
    keyedRng('serie-c-2017-national-1|' + seed), draw?.national1);
  if (!first) return null;
  const qualified = national('National first round', first);
  if (!qualified) return null;
  const secondEdge = edge(qualified);
  const national2 = [...byes.slice(0, 3), secondEdge.clubs[0]];
  const finalEight = drawPairs(national2, qualified.filter(c => !national2.includes(c)),
    keyedRng('serie-c-2017-national-2|' + seed), draw?.national2);
  if (!finalEight) return null;

  // Section V. The semifinal paths are drawn before the quarterfinals.
  const semifinals = draw ? [...draw.semifinals] : shuffled([0, 1, 2, 3], keyedRng('serie-c-2017-semifinals|' + seed));
  const lastFour = national('National second round', finalEight);
  if (!lastFour) return null;
  const finalists: string[] = [];
  for (let i = 0; i < 4; i += 2) {
    const result = tie('Semifinal', lastFour[semifinals[i + 1]], lastFour[semifinals[i]], play);
    if (!result) return null;
    ties.push(result);
    finalists.push(result.winner);
  }
  const final = tie('Final', finalists[0], finalists[1], play);
  if (!final) return null;
  ties.push(final);
  return { seeds, byes, firstFields, cupBerth, cupSource, nationalSeeds: [national1, national2],
    nationalEdges: [firstEdge, secondEdge], finalEight, semifinals, ties, winner: final.winner };
}

// A two-leg lead on match points always implies a lead on aggregate.
// Two draws or split wins are level on points, then goals decide.
// Only a gap strictly greater than eight cancels an individual tie.
export function legaSurvival2017(table: Table, play: SerieBPeriod): Lega2016Survival | null {
  if (!validGroup(table) || typeof play !== 'function') return null;
  const out = new Set<string>(), direct = new Set<string>();
  const ties: SerieBTie[] = [], gaps: number[] = [];
  const pairs = table.length === 18 ? [[16, 17]] : [[15, 18], [16, 17]];
  for (const [i, j] of pairs) {
    const high = table[i], low = table[j], gap = high.pts - low.pts;
    gaps.push(gap);
    if (gap > 8) {
      direct.add(low.club);
      out.add(low.club);
    } else {
      const result = tie('Survival playoff', high.club, low.club, play);
      if (!result) return null;
      ties.push(result);
      out.add(result.winner === high.club ? low.club : high.club);
    }
  }
  const order = table.map(r => r.club);
  return { out: order.filter(c => out.has(c)), ties, direct: order.filter(c => direct.has(c)), gaps };
}
