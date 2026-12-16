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

const OCT6 = ['2017-10-06', '2017-10-09', '2017-10-12'] as const;
const OCT7 = ['2017-10-07', '2017-10-10', '2017-10-13'] as const;
const OCT8 = ['2017-10-08', '2017-10-11', '2017-10-14'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup India 2017 regulations Arts. 14, 16 through 21.
export const YOUTH_WORLD_CUP_U17_2017 = {
  id: 'u17-2017',
  year: 2017,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'India',
  birthYears: [2000, 2002],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2017-10-06', through: '2017-10-14' },
    { stage: 'round-of-16', from: '2017-10-16', through: '2017-10-18' },
    { stage: 'quarterfinal', from: '2017-10-21', through: '2017-10-22' },
    { stage: 'semifinal', from: '2017-10-25', through: '2017-10-25' },
    { stage: 'third-place', from: '2017-10-28', through: '2017-10-28' },
    { stage: 'final', from: '2017-10-28', through: '2017-10-28' },
  ],
  groups: [
    { id: 'A', teams: ['India', 'USA', 'Colombia', 'Ghana'], matchdays: OCT6 },
    { id: 'B', teams: ['Paraguay', 'Mali', 'New Zealand', 'Turkey'], matchdays: OCT6 },
    { id: 'C', teams: ['Iran', 'Guinea', 'Germany', 'Costa Rica'], matchdays: OCT7 },
    { id: 'D', teams: ['North Korea', 'Niger', 'Brazil', 'Spain'], matchdays: OCT7 },
    { id: 'E', teams: ['Honduras', 'Japan', 'New Caledonia', 'France'], matchdays: OCT8 },
    { id: 'F', teams: ['Iraq', 'Mexico', 'Chile', 'England'], matchdays: OCT8 },
  ],
} satisfies YouthWorldCupEdition;

// The September 26 numbered schedule sets fixture order. RSSSF confirms the local dates and sides.
export const YOUTH_WORLD_CUP_U17_2017_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: OCT6[0], home: 'Colombia', away: 'Ghana' },
  { number: 2, group: 'A', round: 1, date: OCT6[0], home: 'India', away: 'USA' },
  { number: 3, group: 'B', round: 1, date: OCT6[0], home: 'New Zealand', away: 'Turkey' },
  { number: 4, group: 'B', round: 1, date: OCT6[0], home: 'Paraguay', away: 'Mali' },
  { number: 5, group: 'C', round: 1, date: OCT7[0], home: 'Germany', away: 'Costa Rica' },
  { number: 6, group: 'C', round: 1, date: OCT7[0], home: 'Iran', away: 'Guinea' },
  { number: 7, group: 'D', round: 1, date: OCT7[0], home: 'Brazil', away: 'Spain' },
  { number: 8, group: 'D', round: 1, date: OCT7[0], home: 'North Korea', away: 'Niger' },
  { number: 9, group: 'E', round: 1, date: OCT8[0], home: 'New Caledonia', away: 'France' },
  { number: 10, group: 'E', round: 1, date: OCT8[0], home: 'Honduras', away: 'Japan' },
  { number: 11, group: 'F', round: 1, date: OCT8[0], home: 'Chile', away: 'England' },
  { number: 12, group: 'F', round: 1, date: OCT8[0], home: 'Iraq', away: 'Mexico' },
  { number: 13, group: 'A', round: 2, date: OCT6[1], home: 'Ghana', away: 'USA' },
  { number: 14, group: 'A', round: 2, date: OCT6[1], home: 'India', away: 'Colombia' },
  { number: 15, group: 'B', round: 2, date: OCT6[1], home: 'Turkey', away: 'Mali' },
  { number: 16, group: 'B', round: 2, date: OCT6[1], home: 'Paraguay', away: 'New Zealand' },
  { number: 17, group: 'C', round: 2, date: OCT7[1], home: 'Costa Rica', away: 'Guinea' },
  { number: 18, group: 'C', round: 2, date: OCT7[1], home: 'Iran', away: 'Germany' },
  { number: 19, group: 'D', round: 2, date: OCT7[1], home: 'Spain', away: 'Niger' },
  { number: 20, group: 'D', round: 2, date: OCT7[1], home: 'North Korea', away: 'Brazil' },
  { number: 21, group: 'E', round: 2, date: OCT8[1], home: 'France', away: 'Japan' },
  { number: 22, group: 'E', round: 2, date: OCT8[1], home: 'Honduras', away: 'New Caledonia' },
  { number: 23, group: 'F', round: 2, date: OCT8[1], home: 'England', away: 'Mexico' },
  { number: 24, group: 'F', round: 2, date: OCT8[1], home: 'Iraq', away: 'Chile' },
  { number: 25, group: 'A', round: 3, date: OCT6[2], home: 'Ghana', away: 'India' },
  { number: 26, group: 'A', round: 3, date: OCT6[2], home: 'USA', away: 'Colombia' },
  { number: 27, group: 'B', round: 3, date: OCT6[2], home: 'Mali', away: 'New Zealand' },
  { number: 28, group: 'B', round: 3, date: OCT6[2], home: 'Turkey', away: 'Paraguay' },
  { number: 29, group: 'C', round: 3, date: OCT7[2], home: 'Costa Rica', away: 'Iran' },
  { number: 30, group: 'C', round: 3, date: OCT7[2], home: 'Guinea', away: 'Germany' },
  { number: 31, group: 'D', round: 3, date: OCT7[2], home: 'Niger', away: 'Brazil' },
  { number: 32, group: 'D', round: 3, date: OCT7[2], home: 'Spain', away: 'North Korea' },
  { number: 33, group: 'E', round: 3, date: OCT8[2], home: 'France', away: 'Honduras' },
  { number: 34, group: 'E', round: 3, date: OCT8[2], home: 'Japan', away: 'New Caledonia' },
  { number: 35, group: 'F', round: 3, date: OCT8[2], home: 'Mexico', away: 'Chile' },
  { number: 36, group: 'F', round: 3, date: OCT8[2], home: 'England', away: 'Iraq' },
];

// The tournament organizer moved match 49 from Guwahati to Kolkata on the same local date.
export const YOUTH_WORLD_CUP_U17_2017_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2017-10-16', home: '2A', away: '2C', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2017-10-16', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2017-10-17', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2017-10-17', home: '1E', away: '2D', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2017-10-17', home: '1F', away: '2E', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2017-10-18', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2017-10-17', home: '2B', away: '2F', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2017-10-18', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2017-10-21', home: 'W38', away: 'W41', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2017-10-22', home: 'W37', away: 'W44', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2017-10-22', home: 'W40', away: 'W39', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2017-10-21', home: 'W43', away: 'W42', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2017-10-25', home: 'W46', away: 'W45', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2017-10-25', home: 'W48', away: 'W47', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2017-10-28', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2017-10-28', home: 'W49', away: 'W50', tie: PENALTIES },
];
