import type { YouthWorldCupEdition, YouthWorldCupGroupId, YouthWorldCupStage } from './soccerYouthWorldCup2025';

type MatchDate = YouthWorldCupEdition['calendar'][number]['from'];
type Group = Extract<YouthWorldCupGroupId, 'A' | 'B' | 'C' | 'D' | 'E' | 'F'>;
type KnockoutStage = Exclude<YouthWorldCupStage, 'group' | 'round-of-32'>;
type KnockoutSlot = `${1 | 2}${Group}` | '3A/B/F' | '3A/C/D' | '3B/E/F' | '3C/D/E' | `${'W' | 'L'}${number}`;

interface GroupFixture {
  readonly number: number;
  readonly group: Group;
  readonly round: 1 | 2 | 3;
  readonly date: MatchDate;
  readonly home: string;
  readonly away: string;
}

interface KnockoutFixture {
  readonly number: number;
  readonly stage: KnockoutStage;
  readonly date: MatchDate;
  readonly home: KnockoutSlot;
  readonly away: KnockoutSlot;
  readonly tie: YouthWorldCupEdition['knockoutTie'];
}

const NOV10 = ['2023-11-10', '2023-11-13', '2023-11-16'] as const;
const NOV11 = ['2023-11-11', '2023-11-14', '2023-11-17'] as const;
const NOV12 = ['2023-11-12', '2023-11-15', '2023-11-18'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup Indonesia 2023 regulations Arts. 12.6, 13, 14.2 and 24.2.
// The Japan Football Association draw guide confirms the 24 teams, and Valencia Base confirms the birth cohorts.
export const YOUTH_WORLD_CUP_U17_2023: YouthWorldCupEdition = {
  id: 'u17-2023',
  year: 2023,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'Indonesia',
  birthYears: [2006, 2008],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2023-11-10', through: '2023-11-18' },
    { stage: 'round-of-16', from: '2023-11-20', through: '2023-11-22' },
    { stage: 'quarterfinal', from: '2023-11-24', through: '2023-11-25' },
    { stage: 'semifinal', from: '2023-11-28', through: '2023-11-28' },
    { stage: 'third-place', from: '2023-12-01', through: '2023-12-01' },
    { stage: 'final', from: '2023-12-02', through: '2023-12-02' },
  ],
  groups: [
    { id: 'A', teams: ['Indonesia', 'Ecuador', 'Panama', 'Morocco'], matchdays: NOV10 },
    { id: 'B', teams: ['Spain', 'Canada', 'Mali', 'Uzbekistan'], matchdays: NOV10 },
    { id: 'C', teams: ['Brazil', 'Iran', 'New Caledonia', 'England'], matchdays: NOV11 },
    { id: 'D', teams: ['Japan', 'Poland', 'Argentina', 'Senegal'], matchdays: NOV11 },
    { id: 'E', teams: ['France', 'Burkina Faso', 'South Korea', 'USA'], matchdays: NOV12 },
    { id: 'F', teams: ['Mexico', 'Germany', 'Venezuela', 'New Zealand'], matchdays: NOV12 },
  ],
};

// Numbered FIFA U-17 World Cup fixtures, checked against the organizer's results, RSSSF and Global Sports Archive.
export const YOUTH_WORLD_CUP_U17_2023_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: NOV10[0], home: 'Indonesia', away: 'Ecuador' },
  { number: 2, group: 'A', round: 1, date: NOV10[0], home: 'Panama', away: 'Morocco' },
  { number: 3, group: 'B', round: 1, date: NOV10[0], home: 'Spain', away: 'Canada' },
  { number: 4, group: 'B', round: 1, date: NOV10[0], home: 'Mali', away: 'Uzbekistan' },
  { number: 5, group: 'C', round: 1, date: NOV11[0], home: 'Brazil', away: 'Iran' },
  { number: 6, group: 'C', round: 1, date: NOV11[0], home: 'New Caledonia', away: 'England' },
  { number: 7, group: 'D', round: 1, date: NOV11[0], home: 'Japan', away: 'Poland' },
  { number: 8, group: 'D', round: 1, date: NOV11[0], home: 'Argentina', away: 'Senegal' },
  { number: 9, group: 'E', round: 1, date: NOV12[0], home: 'France', away: 'Burkina Faso' },
  { number: 10, group: 'E', round: 1, date: NOV12[0], home: 'South Korea', away: 'USA' },
  { number: 11, group: 'F', round: 1, date: NOV12[0], home: 'Mexico', away: 'Germany' },
  { number: 12, group: 'F', round: 1, date: NOV12[0], home: 'Venezuela', away: 'New Zealand' },
  { number: 13, group: 'A', round: 2, date: NOV10[1], home: 'Indonesia', away: 'Panama' },
  { number: 14, group: 'A', round: 2, date: NOV10[1], home: 'Morocco', away: 'Ecuador' },
  { number: 15, group: 'B', round: 2, date: NOV10[1], home: 'Spain', away: 'Mali' },
  { number: 16, group: 'B', round: 2, date: NOV10[1], home: 'Uzbekistan', away: 'Canada' },
  { number: 17, group: 'C', round: 2, date: NOV11[1], home: 'Brazil', away: 'New Caledonia' },
  { number: 18, group: 'C', round: 2, date: NOV11[1], home: 'England', away: 'Iran' },
  { number: 19, group: 'D', round: 2, date: NOV11[1], home: 'Japan', away: 'Argentina' },
  { number: 20, group: 'D', round: 2, date: NOV11[1], home: 'Senegal', away: 'Poland' },
  { number: 21, group: 'E', round: 2, date: NOV12[1], home: 'France', away: 'South Korea' },
  { number: 22, group: 'E', round: 2, date: NOV12[1], home: 'USA', away: 'Burkina Faso' },
  { number: 23, group: 'F', round: 2, date: NOV12[1], home: 'Mexico', away: 'Venezuela' },
  { number: 24, group: 'F', round: 2, date: NOV12[1], home: 'New Zealand', away: 'Germany' },
  { number: 25, group: 'A', round: 3, date: NOV10[2], home: 'Morocco', away: 'Indonesia' },
  { number: 26, group: 'A', round: 3, date: NOV10[2], home: 'Ecuador', away: 'Panama' },
  { number: 27, group: 'B', round: 3, date: NOV10[2], home: 'Uzbekistan', away: 'Spain' },
  { number: 28, group: 'B', round: 3, date: NOV10[2], home: 'Canada', away: 'Mali' },
  { number: 29, group: 'C', round: 3, date: NOV11[2], home: 'England', away: 'Brazil' },
  { number: 30, group: 'C', round: 3, date: NOV11[2], home: 'Iran', away: 'New Caledonia' },
  { number: 31, group: 'D', round: 3, date: NOV11[2], home: 'Senegal', away: 'Japan' },
  { number: 32, group: 'D', round: 3, date: NOV11[2], home: 'Poland', away: 'Argentina' },
  { number: 33, group: 'E', round: 3, date: NOV12[2], home: 'USA', away: 'France' },
  { number: 34, group: 'E', round: 3, date: NOV12[2], home: 'Burkina Faso', away: 'South Korea' },
  { number: 35, group: 'F', round: 3, date: NOV12[2], home: 'New Zealand', away: 'Mexico' },
  { number: 36, group: 'F', round: 3, date: NOV12[2], home: 'Germany', away: 'Venezuela' },
];

// The organizer's numbered schedule gives the feeders. The recorded results independently confirm the fixture dates and sides.
export const YOUTH_WORLD_CUP_U17_2023_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2023-11-20', home: '2A', away: '2C', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2023-11-20', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2023-11-22', home: '1E', away: '2D', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2023-11-21', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2023-11-21', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2023-11-22', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2023-11-21', home: '2B', away: '2F', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2023-11-21', home: '1F', away: '2E', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2023-11-24', home: 'W38', away: 'W44', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2023-11-24', home: 'W37', away: 'W40', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2023-11-25', home: 'W39', away: 'W42', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2023-11-25', home: 'W43', away: 'W41', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2023-11-28', home: 'W46', away: 'W45', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2023-11-28', home: 'W47', away: 'W48', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2023-12-01', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2023-12-02', home: 'W49', away: 'W50', tie: PENALTIES },
];
