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

const JUNE21 = ['2013-06-21', '2013-06-24', '2013-06-27'] as const;
const JUNE22 = ['2013-06-22', '2013-06-25', '2013-06-28'] as const;
const JUNE23 = ['2013-06-23', '2013-06-26', '2013-06-29'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';
const PENALTIES = 'straight-to-penalties';

// FIFA U-20 World Cup Turkey 2013 regulations Arts. 24 and 26 to 31.
export const YOUTH_WORLD_CUP_2013 = {
  id: 'u20-2013',
  year: 2013,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'Turkey',
  birthYears: [1993, null],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2013-06-21', through: '2013-06-29' },
    { stage: 'round-of-16', from: '2013-07-02', through: '2013-07-03' },
    { stage: 'quarterfinal', from: '2013-07-06', through: '2013-07-07' },
    { stage: 'semifinal', from: '2013-07-10', through: '2013-07-10' },
    { stage: 'third-place', from: '2013-07-13', through: '2013-07-13' },
    { stage: 'final', from: '2013-07-13', through: '2013-07-13' },
  ],
  groups: [
    { id: 'A', teams: ['France', 'Ghana', 'USA', 'Spain'], matchdays: JUNE21 },
    { id: 'B', teams: ['Cuba', 'South Korea', 'Nigeria', 'Portugal'], matchdays: JUNE21 },
    { id: 'C', teams: ['Turkey', 'El Salvador', 'Colombia', 'Australia'], matchdays: JUNE22 },
    { id: 'D', teams: ['Mexico', 'Greece', 'Paraguay', 'Mali'], matchdays: JUNE22 },
    { id: 'E', teams: ['Chile', 'Egypt', 'England', 'Iraq'], matchdays: JUNE23 },
    { id: 'F', teams: ['New Zealand', 'Uzbekistan', 'Uruguay', 'Croatia'], matchdays: JUNE23 },
  ],
} satisfies YouthWorldCupEdition;

// The final technical report gives the numbered fixtures and host-local dates.
export const YOUTH_WORLD_CUP_2013_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'B', round: 1, date: JUNE21[0], home: 'Cuba', away: 'South Korea' },
  { number: 2, group: 'A', round: 1, date: JUNE21[0], home: 'France', away: 'Ghana' },
  { number: 3, group: 'B', round: 1, date: JUNE21[0], home: 'Nigeria', away: 'Portugal' },
  { number: 4, group: 'A', round: 1, date: JUNE21[0], home: 'USA', away: 'Spain' },
  { number: 5, group: 'C', round: 1, date: JUNE22[0], home: 'Colombia', away: 'Australia' },
  { number: 6, group: 'D', round: 1, date: JUNE22[0], home: 'Mexico', away: 'Greece' },
  { number: 7, group: 'C', round: 1, date: JUNE22[0], home: 'Turkey', away: 'El Salvador' },
  { number: 8, group: 'D', round: 1, date: JUNE22[0], home: 'Paraguay', away: 'Mali' },
  { number: 9, group: 'E', round: 1, date: JUNE23[0], home: 'Chile', away: 'Egypt' },
  { number: 10, group: 'F', round: 1, date: JUNE23[0], home: 'New Zealand', away: 'Uzbekistan' },
  { number: 11, group: 'E', round: 1, date: JUNE23[0], home: 'England', away: 'Iraq' },
  { number: 12, group: 'F', round: 1, date: JUNE23[0], home: 'Uruguay', away: 'Croatia' },
  { number: 13, group: 'A', round: 2, date: JUNE21[1], home: 'France', away: 'USA' },
  { number: 14, group: 'B', round: 2, date: JUNE21[1], home: 'Cuba', away: 'Nigeria' },
  { number: 15, group: 'A', round: 2, date: JUNE21[1], home: 'Spain', away: 'Ghana' },
  { number: 16, group: 'B', round: 2, date: JUNE21[1], home: 'Portugal', away: 'South Korea' },
  { number: 17, group: 'C', round: 2, date: JUNE22[1], home: 'Australia', away: 'El Salvador' },
  { number: 18, group: 'D', round: 2, date: JUNE22[1], home: 'Mexico', away: 'Paraguay' },
  { number: 19, group: 'C', round: 2, date: JUNE22[1], home: 'Turkey', away: 'Colombia' },
  { number: 20, group: 'D', round: 2, date: JUNE22[1], home: 'Mali', away: 'Greece' },
  { number: 21, group: 'E', round: 2, date: JUNE23[1], home: 'Chile', away: 'England' },
  { number: 22, group: 'F', round: 2, date: JUNE23[1], home: 'New Zealand', away: 'Uruguay' },
  { number: 23, group: 'E', round: 2, date: JUNE23[1], home: 'Iraq', away: 'Egypt' },
  { number: 24, group: 'F', round: 2, date: JUNE23[1], home: 'Croatia', away: 'Uzbekistan' },
  { number: 25, group: 'B', round: 3, date: JUNE21[2], home: 'South Korea', away: 'Nigeria' },
  { number: 26, group: 'B', round: 3, date: JUNE21[2], home: 'Portugal', away: 'Cuba' },
  { number: 27, group: 'A', round: 3, date: JUNE21[2], home: 'Spain', away: 'France' },
  { number: 28, group: 'A', round: 3, date: JUNE21[2], home: 'Ghana', away: 'USA' },
  { number: 29, group: 'D', round: 3, date: JUNE22[2], home: 'Greece', away: 'Paraguay' },
  { number: 30, group: 'D', round: 3, date: JUNE22[2], home: 'Mali', away: 'Mexico' },
  { number: 31, group: 'C', round: 3, date: JUNE22[2], home: 'Australia', away: 'Turkey' },
  { number: 32, group: 'C', round: 3, date: JUNE22[2], home: 'El Salvador', away: 'Colombia' },
  { number: 33, group: 'F', round: 3, date: JUNE23[2], home: 'Uzbekistan', away: 'Uruguay' },
  { number: 34, group: 'F', round: 3, date: JUNE23[2], home: 'Croatia', away: 'New Zealand' },
  { number: 35, group: 'E', round: 3, date: JUNE23[2], home: 'Iraq', away: 'Chile' },
  { number: 36, group: 'E', round: 3, date: JUNE23[2], home: 'Egypt', away: 'England' },
];

// Match 51 preceded the final at the same stadium. Art. 31 sends the bronze tie directly to penalties.
export const YOUTH_WORLD_CUP_2013_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2013-07-02', home: '1A', away: '3C/D/E', tie: EXTRA_TIME },
  { number: 38, stage: 'round-of-16', date: '2013-07-02', home: '1D', away: '3B/E/F', tie: EXTRA_TIME },
  { number: 39, stage: 'round-of-16', date: '2013-07-02', home: '2B', away: '2F', tie: EXTRA_TIME },
  { number: 40, stage: 'round-of-16', date: '2013-07-02', home: '2A', away: '2C', tie: EXTRA_TIME },
  { number: 41, stage: 'round-of-16', date: '2013-07-03', home: '1B', away: '3A/C/D', tie: EXTRA_TIME },
  { number: 42, stage: 'round-of-16', date: '2013-07-03', home: '1F', away: '2E', tie: EXTRA_TIME },
  { number: 43, stage: 'round-of-16', date: '2013-07-03', home: '1C', away: '3A/B/F', tie: EXTRA_TIME },
  { number: 44, stage: 'round-of-16', date: '2013-07-03', home: '1E', away: '2D', tie: EXTRA_TIME },
  { number: 45, stage: 'quarterfinal', date: '2013-07-06', home: 'W40', away: 'W38', tie: EXTRA_TIME },
  { number: 46, stage: 'quarterfinal', date: '2013-07-06', home: 'W39', away: 'W37', tie: EXTRA_TIME },
  { number: 47, stage: 'quarterfinal', date: '2013-07-07', home: 'W44', away: 'W43', tie: EXTRA_TIME },
  { number: 48, stage: 'quarterfinal', date: '2013-07-07', home: 'W41', away: 'W42', tie: EXTRA_TIME },
  { number: 49, stage: 'semifinal', date: '2013-07-10', home: 'W45', away: 'W48', tie: EXTRA_TIME },
  { number: 50, stage: 'semifinal', date: '2013-07-10', home: 'W47', away: 'W46', tie: EXTRA_TIME },
  { number: 51, stage: 'third-place', date: '2013-07-13', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2013-07-13', home: 'W49', away: 'W50', tie: EXTRA_TIME },
];
