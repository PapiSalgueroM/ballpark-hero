import { YOUTH_WORLD_CUPS_2025, type YouthWorldCupGroupId, type YouthWorldCupId, type YouthWorldCupStage } from '@/data/soccerYouthWorldCup2025';

interface Seed {
  readonly group: YouthWorldCupGroupId;
  readonly nation: string;
}

interface U17KnockoutRanks {
  readonly editionId: YouthWorldCupId;
  readonly rankedWinners: readonly Seed[];
  readonly rankedRunnersUp: readonly Seed[];
  readonly rankedThirds: readonly Seed[];
}

interface U17KnockoutMatch {
  readonly id: string;
  readonly number: number;
  readonly stage: Exclude<YouthWorldCupStage, 'group'>;
  readonly date: `2025-11-${number}`;
  readonly home: string;
  readonly away: string;
}

// FIFA U-17 World Cup regulations Arts. 12.5 to 12.9 use separately ranked seed pools.
// The match numbers and host-local dates are from the official fixture schedule and match archive.
// https://digitalhub.fifa.com/m/5c308779ec05eb77/original/FU17WC25-regulations_EN-1.pdf#page=23
// https://digitalhub.fifa.com/m/414541883e7c2c3b/original/Match-Schedule-FIFA-U-17-World-Cup-Qatar-2025.pdf
// https://www.rsssf.org/tablesw/wc-u17-2025.html
const OPENING_NIGHT = new Set([73, 76, 77, 80, 81, 84, 85, 88]);

/** Keep the next opponent in seed order when it permits a complete draw without a group rematch. */
function noGroupRematch(winners: readonly Seed[], rankedOpponents: readonly Seed[]): Seed[] | null {
  const [winner, ...waiting] = winners;
  if (!winner) return [];
  for (const [index, candidate] of rankedOpponents.entries()) {
    if (candidate.group === winner.group) continue;
    const rest = noGroupRematch(waiting, rankedOpponents.filter((_, other) => other !== index));
    if (rest) return [candidate, ...rest];
  }
  return null;
}

export function drawU17WorldCupKnockout2025(
  { editionId, rankedWinners, rankedRunnersUp, rankedThirds }: U17KnockoutRanks,
  winners: Readonly<Partial<Record<number, string>>> = {},
): readonly U17KnockoutMatch[] | null {
  if (editionId !== 'u17-2025') return null;
  const edition = YOUTH_WORLD_CUPS_2025.find(edition => edition.id === editionId)!;
  const groups = new Map(edition.groups.map(group => [group.id, group.teams]));
  const seeds = [...rankedWinners, ...rankedRunnersUp, ...rankedThirds];
  const complete = (pool: readonly Seed[], count: number) => pool.length === count
    && new Set(pool.map(row => row.group)).size === count;
  if (!complete(rankedWinners, 12) || !complete(rankedRunnersUp, 12) || !complete(rankedThirds, 8)
    || new Set(seeds.map(row => row.nation)).size !== seeds.length
    || !seeds.every(row => groups.get(row.group)?.includes(row.nation))) return null;

  const topOpponents = noGroupRematch(rankedWinners.slice(0, 8), [...rankedThirds].reverse());
  const remainingOpponents = noGroupRematch(rankedWinners.slice(8), rankedRunnersUp.slice(8).reverse());
  if (!topOpponents || !remainingOpponents) return null;
  const opponents = [...topOpponents, ...remainingOpponents, ...rankedRunnersUp.slice(4, 8).reverse()];
  const homeSeeds = [...rankedWinners, ...rankedRunnersUp.slice(0, 4)];
  const matches = new Map<number, U17KnockoutMatch>();
  const add = (number: number, stage: U17KnockoutMatch['stage'], date: U17KnockoutMatch['date'], home?: string, away?: string) => {
    if (home && away) matches.set(number, { id: `${editionId}:knockout:${number}`, number, stage, date, home, away });
  };
  for (const [index, seed] of homeSeeds.entries()) {
    const number = 73 + index;
    add(number, 'round-of-32', OPENING_NIGHT.has(number) ? '2025-11-14' : '2025-11-15', seed.nation, opponents[index].nation);
  }

  const won = (number: number) => {
    const match = matches.get(number);
    const winner = winners[number];
    return match && (winner === match.home || winner === match.away) ? winner : undefined;
  };
  const lost = (number: number) => {
    const winner = won(number);
    const match = matches.get(number);
    return match && winner ? (winner === match.home ? match.away : match.home) : undefined;
  };
  for (let slot = 0; slot < 8; slot++) add(89 + slot, 'round-of-16', '2025-11-18', won(73 + slot), won(88 - slot));
  for (let slot = 0; slot < 4; slot++) add(97 + slot, 'quarterfinal', '2025-11-21', won(89 + slot), won(96 - slot));
  add(101, 'semifinal', '2025-11-24', won(97), won(100));
  add(102, 'semifinal', '2025-11-24', won(98), won(99));
  add(103, 'third-place', '2025-11-27', lost(101), lost(102));
  add(104, 'final', '2025-11-27', won(101), won(102));
  for (const [number, winner] of Object.entries(winners)) {
    if (winner === undefined || won(Number(number)) !== winner) return null;
  }
  return [...matches.values()];
}
