import {
  YOUTH_WORLD_CUPS_2025,
  type YouthWorldCupEdition,
  type YouthWorldCupGroupId,
  type YouthWorldCupId,
  type YouthWorldCupStage,
} from '@/data/soccerYouthWorldCup2025';
import { YOUTH_WORLD_CUP_2011, YOUTH_WORLD_CUP_2011_KNOCKOUT } from '@/data/soccerYouthWorldCup2011';
import { YOUTH_WORLD_CUP_U17_2011, YOUTH_WORLD_CUP_U17_2011_KNOCKOUT } from '@/data/soccerYouthWorldCupU172011';
import { YOUTH_WORLD_CUP_2013, YOUTH_WORLD_CUP_2013_KNOCKOUT } from '@/data/soccerYouthWorldCup2013';
import { YOUTH_WORLD_CUP_U17_2013, YOUTH_WORLD_CUP_U17_2013_KNOCKOUT } from '@/data/soccerYouthWorldCupU172013';
import { YOUTH_WORLD_CUP_2015, YOUTH_WORLD_CUP_2015_KNOCKOUT } from '@/data/soccerYouthWorldCup2015';
import { YOUTH_WORLD_CUP_U17_2015, YOUTH_WORLD_CUP_U17_2015_KNOCKOUT } from '@/data/soccerYouthWorldCupU172015';
import { YOUTH_WORLD_CUP_2017, YOUTH_WORLD_CUP_2017_KNOCKOUT } from '@/data/soccerYouthWorldCup2017';
import { YOUTH_WORLD_CUP_U17_2017, YOUTH_WORLD_CUP_U17_2017_KNOCKOUT } from '@/data/soccerYouthWorldCupU172017';
import { YOUTH_WORLD_CUP_2019, YOUTH_WORLD_CUP_2019_KNOCKOUT } from '@/data/soccerYouthWorldCup2019';
import { YOUTH_WORLD_CUP_U17_2019, YOUTH_WORLD_CUP_U17_2019_KNOCKOUT } from '@/data/soccerYouthWorldCupU172019';
import { YOUTH_WORLD_CUP_2023, YOUTH_WORLD_CUP_2023_KNOCKOUT } from '@/data/soccerYouthWorldCup2023';
import { YOUTH_WORLD_CUP_U17_2023, YOUTH_WORLD_CUP_U17_2023_KNOCKOUT } from '@/data/soccerYouthWorldCupU172023';

export interface YouthWorldCupGroupFinish {
  readonly group: YouthWorldCupGroupId;
  readonly teams: readonly string[];
}

// Columns give the third-place opponents of winners A, B, C and D respectively.
// FIFA U-20 World Cup regulations Arts. 12.5 to 12.9 and the published fixture slots.
// https://digitalhub.fifa.com/m/26983ccd3059721a/original/Regulations-for-the-FIFA-U20-World-Cup-Chile-2025_EN.pdf#page=21
// FIFA U-20 World Cup fixture slots https://www.fifatrainingcentre.com/media/native/practice/talent-coach-programme/FU20WC25%20Match%20Schedule.pdf
// https://www.rsssf.org/tablesw/wyc2025.html
type U20Group = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
type ThirdPlaceOpponents = readonly [U20Group, U20Group, U20Group, U20Group];
const THIRD_PLACE_OPPONENTS = new Map<string, ThirdPlaceOpponents>([
  ['ABCD', ['C', 'D', 'A', 'B']], ['ABCE', ['C', 'A', 'B', 'E']], ['ABCF', ['C', 'A', 'B', 'F']],
  ['ABDE', ['D', 'A', 'B', 'E']], ['ABDF', ['D', 'A', 'B', 'F']], ['ABEF', ['E', 'A', 'B', 'F']],
  ['ACDE', ['C', 'D', 'A', 'E']], ['ACDF', ['C', 'D', 'A', 'F']], ['ACEF', ['C', 'A', 'F', 'E']],
  ['ADEF', ['D', 'A', 'F', 'E']], ['BCDE', ['C', 'D', 'B', 'E']], ['BCDF', ['C', 'D', 'B', 'F']],
  ['BCEF', ['E', 'C', 'B', 'F']], ['BDEF', ['E', 'D', 'B', 'F']], ['CDEF', ['C', 'D', 'F', 'E']],
]);

interface YouthKnockoutMatch {
  readonly id: string;
  readonly number: number;
  readonly stage: Exclude<YouthWorldCupStage, 'group' | 'round-of-32'>;
  readonly date: `${number}-${number}-${number}`;
  readonly home: string;
  readonly away: string;
  readonly tie?: YouthWorldCupEdition['knockoutTie'];
}

function validatedGroupFinishes(edition: YouthWorldCupEdition, groupFinishes: readonly YouthWorldCupGroupFinish[]) {
  const standings = new Map(groupFinishes.map(finish => [finish.group, finish.teams]));
  if (standings.size !== edition.groups.length || groupFinishes.length !== standings.size) return null;
  for (const group of edition.groups) {
    const teams = standings.get(group.id);
    if (!teams || teams.length !== group.teams.length || !group.teams.every(team => teams.includes(team))) return null;
  }
  return standings;
}

/** Draws the Chile bracket only after complete group tables and a settled best-third ranking. */
export function drawYouthWorldCupKnockout2025(
  editionId: YouthWorldCupId,
  groupFinishes: readonly YouthWorldCupGroupFinish[],
  bestThirdGroups: readonly YouthWorldCupGroupId[],
  winners: Readonly<Partial<Record<number, string>>> = {},
): readonly YouthKnockoutMatch[] | null {
  if (editionId !== 'u20-2025') return null;
  const thirdOpponents = THIRD_PLACE_OPPONENTS.get([...bestThirdGroups].sort().join(''));
  if (!thirdOpponents) return null;

  const edition = YOUTH_WORLD_CUPS_2025.find(edition => edition.id === editionId)!;
  const standings = validatedGroupFinishes(edition, groupFinishes);
  if (!standings) return null;
  const place = (group: U20Group, index: 0 | 1 | 2) => standings.get(group)![index];
  const [againstA, againstB, againstC, againstD] = thirdOpponents;
  const matches = new Map<number, YouthKnockoutMatch>();
  const add = (number: number, stage: YouthKnockoutMatch['stage'], date: YouthKnockoutMatch['date'], home?: string, away?: string) => {
    if (home && away) matches.set(number, { id: `${editionId}:knockout:${number}`, number, stage, date, home, away });
  };

  add(37, 'round-of-16', '2025-10-07', place('A', 1), place('C', 1));
  add(38, 'round-of-16', '2025-10-08', place('D', 0), place(againstD, 2));
  add(39, 'round-of-16', '2025-10-07', place('B', 0), place(againstB, 2));
  add(40, 'round-of-16', '2025-10-08', place('F', 0), place('E', 1));
  add(41, 'round-of-16', '2025-10-09', place('E', 0), place('D', 1));
  add(42, 'round-of-16', '2025-10-09', place('C', 0), place(againstC, 2));
  add(43, 'round-of-16', '2025-10-08', place('B', 1), place('F', 1));
  add(44, 'round-of-16', '2025-10-08', place('A', 0), place(againstA, 2));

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
  add(45, 'quarterfinal', '2025-10-11', won(37), won(38));
  add(46, 'quarterfinal', '2025-10-11', won(39), won(40));
  add(47, 'quarterfinal', '2025-10-12', won(41), won(42));
  add(48, 'quarterfinal', '2025-10-12', won(43), won(44));
  add(49, 'semifinal', '2025-10-15', won(45), won(46));
  add(50, 'semifinal', '2025-10-15', won(47), won(48));
  add(51, 'third-place', '2025-10-18', lost(49), lost(50));
  add(52, 'final', '2025-10-19', won(49), won(50));
  for (const [number, winner] of Object.entries(winners)) {
    if (winner === undefined || won(Number(number)) !== winner) return null;
  }
  return [...matches.values()];
}

const HISTORICAL_YOUTH_WORLDS = {
  'u17-2011': { edition: YOUTH_WORLD_CUP_U17_2011, bracket: YOUTH_WORLD_CUP_U17_2011_KNOCKOUT },
  'u20-2011': { edition: YOUTH_WORLD_CUP_2011, bracket: YOUTH_WORLD_CUP_2011_KNOCKOUT },
  'u20-2013': { edition: YOUTH_WORLD_CUP_2013, bracket: YOUTH_WORLD_CUP_2013_KNOCKOUT },
  'u17-2013': { edition: YOUTH_WORLD_CUP_U17_2013, bracket: YOUTH_WORLD_CUP_U17_2013_KNOCKOUT },
  'u20-2015': { edition: YOUTH_WORLD_CUP_2015, bracket: YOUTH_WORLD_CUP_2015_KNOCKOUT },
  'u17-2015': { edition: YOUTH_WORLD_CUP_U17_2015, bracket: YOUTH_WORLD_CUP_U17_2015_KNOCKOUT },
  'u20-2017': { edition: YOUTH_WORLD_CUP_2017, bracket: YOUTH_WORLD_CUP_2017_KNOCKOUT },
  'u17-2017': { edition: YOUTH_WORLD_CUP_U17_2017, bracket: YOUTH_WORLD_CUP_U17_2017_KNOCKOUT },
  'u20-2019': { edition: YOUTH_WORLD_CUP_2019, bracket: YOUTH_WORLD_CUP_2019_KNOCKOUT },
  'u17-2019': { edition: YOUTH_WORLD_CUP_U17_2019, bracket: YOUTH_WORLD_CUP_U17_2019_KNOCKOUT },
  'u20-2023': { edition: YOUTH_WORLD_CUP_2023, bracket: YOUTH_WORLD_CUP_2023_KNOCKOUT },
  'u17-2023': { edition: YOUTH_WORLD_CUP_U17_2023, bracket: YOUTH_WORLD_CUP_U17_2023_KNOCKOUT },
};

export function drawHistoricalYouthWorldCupKnockout(
  editionId: keyof typeof HISTORICAL_YOUTH_WORLDS,
  groupFinishes: readonly YouthWorldCupGroupFinish[],
  bestThirdGroups: readonly YouthWorldCupGroupId[],
  winners: Readonly<Partial<Record<number, string>>> = {},
): readonly YouthKnockoutMatch[] | null {
  const { edition, bracket } = HISTORICAL_YOUTH_WORLDS[editionId];
  const standings = validatedGroupFinishes(edition, groupFinishes);
  const thirds = THIRD_PLACE_OPPONENTS.get([...bestThirdGroups].sort().join(''));
  if (!standings || !thirds) return null;
  const matches = new Map<number, YouthKnockoutMatch>();
  const resolve = (slot: string, opponent: string) => {
    const position = slot[0];
    if (position === 'W' || position === 'L') {
      const number = Number(slot.slice(1));
      const match = matches.get(number);
      const winner = winners[number];
      if (!match || (winner !== match.home && winner !== match.away)) return undefined;
      return position === 'W' ? winner : winner === match.home ? match.away : match.home;
    }
    const group = position === '3' ? thirds['ABCD'.indexOf(opponent[1])] : slot[1];
    if (position === '3' && (!group || !slot.slice(1).split('/').includes(group))) return undefined;
    return standings.get(group as U20Group)?.[Number(position) - 1];
  };
  for (const { number, date, stage, home: homeSlot, away: awaySlot, tie } of bracket) {
    const home = resolve(homeSlot, awaySlot);
    const away = resolve(awaySlot, homeSlot);
    if (home && away) matches.set(number, { id: `${editionId}:knockout:${number}`, number, stage, date, home, away, tie });
    else if (stage === 'round-of-16') return null;
  }
  for (const [number, winner] of Object.entries(winners)) {
    const match = matches.get(Number(number));
    if (!match || (winner !== match.home && winner !== match.away)) return null;
  }
  return [...matches.values()];
}
