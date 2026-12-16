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

const OCT17 = ['2015-10-17', '2015-10-20', '2015-10-23'] as const;
const OCT18 = ['2015-10-18', '2015-10-21', '2015-10-24'] as const;
const OCT19 = ['2015-10-19', '2015-10-22', '2015-10-25'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup Chile 2015 regulations Arts. 14 and 16 to 21.
export const YOUTH_WORLD_CUP_U17_2015 = {
  id: 'u17-2015',
  year: 2015,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'Chile',
  birthYears: [1998, null],
  requiresFirstYouthFinals: true,
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2015-10-17', through: '2015-10-25' },
    { stage: 'round-of-16', from: '2015-10-28', through: '2015-10-29' },
    { stage: 'quarterfinal', from: '2015-11-01', through: '2015-11-02' },
    { stage: 'semifinal', from: '2015-11-05', through: '2015-11-05' },
    { stage: 'third-place', from: '2015-11-08', through: '2015-11-08' },
    { stage: 'final', from: '2015-11-08', through: '2015-11-08' },
  ],
  groups: [
    { id: 'A', teams: ['Chile', 'Croatia', 'Nigeria', 'USA'], matchdays: OCT17 },
    { id: 'B', teams: ['England', 'Guinea', 'Brazil', 'South Korea'], matchdays: OCT17 },
    { id: 'C', teams: ['Australia', 'Germany', 'Mexico', 'Argentina'], matchdays: OCT18 },
    { id: 'D', teams: ['Belgium', 'Mali', 'Honduras', 'Ecuador'], matchdays: OCT18 },
    { id: 'E', teams: ['South Africa', 'Costa Rica', 'North Korea', 'Russia'], matchdays: OCT19 },
    { id: 'F', teams: ['New Zealand', 'France', 'Syria', 'Paraguay'], matchdays: OCT19 },
  ],
} satisfies YouthWorldCupEdition;

// Match numbers, host-local dates and side order follow the final technical report.
export const YOUTH_WORLD_CUP_U17_2015_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: OCT17[0], home: 'Nigeria', away: 'USA' },
  { number: 2, group: 'B', round: 1, date: OCT17[0], home: 'England', away: 'Guinea' },
  { number: 3, group: 'A', round: 1, date: OCT17[0], home: 'Chile', away: 'Croatia' },
  { number: 4, group: 'B', round: 1, date: OCT17[0], home: 'Brazil', away: 'South Korea' },
  { number: 5, group: 'C', round: 1, date: OCT18[0], home: 'Australia', away: 'Germany' },
  { number: 6, group: 'D', round: 1, date: OCT18[0], home: 'Belgium', away: 'Mali' },
  { number: 7, group: 'C', round: 1, date: OCT18[0], home: 'Mexico', away: 'Argentina' },
  { number: 8, group: 'D', round: 1, date: OCT18[0], home: 'Honduras', away: 'Ecuador' },
  { number: 9, group: 'E', round: 1, date: OCT19[0], home: 'South Africa', away: 'Costa Rica' },
  { number: 10, group: 'F', round: 1, date: OCT19[0], home: 'New Zealand', away: 'France' },
  { number: 11, group: 'E', round: 1, date: OCT19[0], home: 'North Korea', away: 'Russia' },
  { number: 12, group: 'F', round: 1, date: OCT19[0], home: 'Syria', away: 'Paraguay' },
  { number: 13, group: 'A', round: 2, date: OCT17[1], home: 'USA', away: 'Croatia' },
  { number: 14, group: 'B', round: 2, date: OCT17[1], home: 'England', away: 'Brazil' },
  { number: 15, group: 'A', round: 2, date: OCT17[1], home: 'Chile', away: 'Nigeria' },
  { number: 16, group: 'B', round: 2, date: OCT17[1], home: 'South Korea', away: 'Guinea' },
  { number: 17, group: 'C', round: 2, date: OCT18[1], home: 'Australia', away: 'Mexico' },
  { number: 18, group: 'D', round: 2, date: OCT18[1], home: 'Belgium', away: 'Honduras' },
  { number: 19, group: 'C', round: 2, date: OCT18[1], home: 'Argentina', away: 'Germany' },
  { number: 20, group: 'D', round: 2, date: OCT18[1], home: 'Ecuador', away: 'Mali' },
  { number: 21, group: 'E', round: 2, date: OCT19[1], home: 'South Africa', away: 'North Korea' },
  { number: 22, group: 'F', round: 2, date: OCT19[1], home: 'New Zealand', away: 'Syria' },
  { number: 23, group: 'E', round: 2, date: OCT19[1], home: 'Russia', away: 'Costa Rica' },
  { number: 24, group: 'F', round: 2, date: OCT19[1], home: 'Paraguay', away: 'France' },
  { number: 25, group: 'B', round: 3, date: OCT17[2], home: 'Guinea', away: 'Brazil' },
  { number: 26, group: 'B', round: 3, date: OCT17[2], home: 'South Korea', away: 'England' },
  { number: 27, group: 'A', round: 3, date: OCT17[2], home: 'USA', away: 'Chile' },
  { number: 28, group: 'A', round: 3, date: OCT17[2], home: 'Croatia', away: 'Nigeria' },
  { number: 29, group: 'D', round: 3, date: OCT18[2], home: 'Mali', away: 'Honduras' },
  { number: 30, group: 'D', round: 3, date: OCT18[2], home: 'Ecuador', away: 'Belgium' },
  { number: 31, group: 'C', round: 3, date: OCT18[2], home: 'Argentina', away: 'Australia' },
  { number: 32, group: 'C', round: 3, date: OCT18[2], home: 'Germany', away: 'Mexico' },
  { number: 33, group: 'F', round: 3, date: OCT19[2], home: 'France', away: 'Syria' },
  { number: 34, group: 'F', round: 3, date: OCT19[2], home: 'Paraguay', away: 'New Zealand' },
  { number: 35, group: 'E', round: 3, date: OCT19[2], home: 'Russia', away: 'South Africa' },
  { number: 36, group: 'E', round: 3, date: OCT19[2], home: 'Costa Rica', away: 'North Korea' },
];

// The official numbered schedule supplies the feeders and the final report confirms the side order.
export const YOUTH_WORLD_CUP_U17_2015_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2015-10-28', home: '2B', away: '2F', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2015-10-28', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2015-10-28', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2015-10-28', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2015-10-29', home: '2A', away: '2C', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2015-10-29', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2015-10-29', home: '1E', away: '2D', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2015-10-29', home: '1F', away: '2E', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2015-11-01', home: 'W37', away: 'W39', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2015-11-01', home: 'W41', away: 'W42', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2015-11-02', home: 'W43', away: 'W38', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2015-11-02', home: 'W40', away: 'W44', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2015-11-05', home: 'W46', away: 'W48', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2015-11-05', home: 'W47', away: 'W45', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2015-11-08', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2015-11-08', home: 'W49', away: 'W50', tie: PENALTIES },
];
