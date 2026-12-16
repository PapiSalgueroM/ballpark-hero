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

const JUL29 = ['2011-07-29', '2011-08-01', '2011-08-04'] as const;
const JUL30 = ['2011-07-30', '2011-08-02', '2011-08-05'] as const;
const JUL31 = ['2011-07-31', '2011-08-03', '2011-08-06'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';
const PENALTIES = 'straight-to-penalties';

// FIFA U-20 World Cup Colombia 2011 regulations Arts. 22 and 24 to 29.
export const YOUTH_WORLD_CUP_2011 = {
  id: 'u20-2011',
  year: 2011,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'Colombia',
  birthYears: [1991, null],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2011-07-29', through: '2011-08-06' },
    { stage: 'round-of-16', from: '2011-08-09', through: '2011-08-10' },
    { stage: 'quarterfinal', from: '2011-08-13', through: '2011-08-14' },
    { stage: 'semifinal', from: '2011-08-17', through: '2011-08-17' },
    { stage: 'third-place', from: '2011-08-20', through: '2011-08-20' },
    { stage: 'final', from: '2011-08-20', through: '2011-08-20' },
  ],
  groups: [
    { id: 'A', teams: ['Colombia', 'France', 'Mali', 'South Korea'], matchdays: JUL30 },
    { id: 'B', teams: ['Portugal', 'Uruguay', 'Cameroon', 'New Zealand'], matchdays: JUL30 },
    { id: 'C', teams: ['Australia', 'Ecuador', 'Costa Rica', 'Spain'], matchdays: JUL31 },
    { id: 'D', teams: ['Croatia', 'Saudi Arabia', 'Nigeria', 'Guatemala'], matchdays: JUL31 },
    { id: 'E', teams: ['Brazil', 'Egypt', 'Austria', 'Panama'], matchdays: JUL29 },
    { id: 'F', teams: ['Argentina', 'Mexico', 'England', 'North Korea'], matchdays: JUL29 },
  ],
} satisfies YouthWorldCupEdition;

// Match numbers, host-local dates and side order follow the final technical report.
export const YOUTH_WORLD_CUP_2011_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'E', round: 1, date: JUL29[0], home: 'Brazil', away: 'Egypt' },
  { number: 2, group: 'E', round: 1, date: JUL29[0], home: 'Austria', away: 'Panama' },
  { number: 3, group: 'F', round: 1, date: JUL29[0], home: 'England', away: 'North Korea' },
  { number: 4, group: 'F', round: 1, date: JUL29[0], home: 'Argentina', away: 'Mexico' },
  { number: 5, group: 'B', round: 1, date: JUL30[0], home: 'Cameroon', away: 'New Zealand' },
  { number: 6, group: 'B', round: 1, date: JUL30[0], home: 'Portugal', away: 'Uruguay' },
  { number: 7, group: 'A', round: 1, date: JUL30[0], home: 'Mali', away: 'South Korea' },
  { number: 8, group: 'A', round: 1, date: JUL30[0], home: 'Colombia', away: 'France' },
  { number: 9, group: 'D', round: 1, date: JUL31[0], home: 'Nigeria', away: 'Guatemala' },
  { number: 10, group: 'D', round: 1, date: JUL31[0], home: 'Croatia', away: 'Saudi Arabia' },
  { number: 11, group: 'C', round: 1, date: JUL31[0], home: 'Costa Rica', away: 'Spain' },
  { number: 12, group: 'C', round: 1, date: JUL31[0], home: 'Australia', away: 'Ecuador' },
  { number: 13, group: 'E', round: 2, date: JUL29[1], home: 'Egypt', away: 'Panama' },
  { number: 14, group: 'E', round: 2, date: JUL29[1], home: 'Brazil', away: 'Austria' },
  { number: 15, group: 'F', round: 2, date: JUL29[1], home: 'Mexico', away: 'North Korea' },
  { number: 16, group: 'F', round: 2, date: JUL29[1], home: 'Argentina', away: 'England' },
  { number: 17, group: 'B', round: 2, date: JUL30[1], home: 'Uruguay', away: 'New Zealand' },
  { number: 18, group: 'B', round: 2, date: JUL30[1], home: 'Portugal', away: 'Cameroon' },
  { number: 19, group: 'A', round: 2, date: JUL30[1], home: 'France', away: 'South Korea' },
  { number: 20, group: 'A', round: 2, date: JUL30[1], home: 'Colombia', away: 'Mali' },
  { number: 21, group: 'D', round: 2, date: JUL31[1], home: 'Saudi Arabia', away: 'Guatemala' },
  { number: 22, group: 'D', round: 2, date: JUL31[1], home: 'Croatia', away: 'Nigeria' },
  { number: 23, group: 'C', round: 2, date: JUL31[1], home: 'Ecuador', away: 'Spain' },
  { number: 24, group: 'C', round: 2, date: JUL31[1], home: 'Australia', away: 'Costa Rica' },
  { number: 25, group: 'E', round: 3, date: JUL29[2], home: 'Brazil', away: 'Panama' },
  { number: 26, group: 'F', round: 3, date: JUL29[2], home: 'Mexico', away: 'England' },
  { number: 27, group: 'E', round: 3, date: JUL29[2], home: 'Egypt', away: 'Austria' },
  { number: 28, group: 'F', round: 3, date: JUL29[2], home: 'Argentina', away: 'North Korea' },
  { number: 29, group: 'B', round: 3, date: JUL30[2], home: 'Portugal', away: 'New Zealand' },
  { number: 30, group: 'A', round: 3, date: JUL30[2], home: 'France', away: 'Mali' },
  { number: 31, group: 'B', round: 3, date: JUL30[2], home: 'Uruguay', away: 'Cameroon' },
  { number: 32, group: 'A', round: 3, date: JUL30[2], home: 'Colombia', away: 'South Korea' },
  { number: 33, group: 'C', round: 3, date: JUL31[2], home: 'Ecuador', away: 'Costa Rica' },
  { number: 34, group: 'D', round: 3, date: JUL31[2], home: 'Saudi Arabia', away: 'Nigeria' },
  { number: 35, group: 'D', round: 3, date: JUL31[2], home: 'Croatia', away: 'Guatemala' },
  { number: 36, group: 'C', round: 3, date: JUL31[2], home: 'Australia', away: 'Spain' },
];

// Match 51 directly preceded the final in Bogotá. Art. 29 sends a bronze tie straight to penalties.
export const YOUTH_WORLD_CUP_2011_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2011-08-09', home: '2B', away: '2F', tie: EXTRA_TIME },
  { number: 38, stage: 'round-of-16', date: '2011-08-09', home: '1B', away: '3A/C/D', tie: EXTRA_TIME },
  { number: 39, stage: 'round-of-16', date: '2011-08-09', home: '1A', away: '3C/D/E', tie: EXTRA_TIME },
  { number: 40, stage: 'round-of-16', date: '2011-08-09', home: '1F', away: '2E', tie: EXTRA_TIME },
  { number: 41, stage: 'round-of-16', date: '2011-08-10', home: '1D', away: '3B/E/F', tie: EXTRA_TIME },
  { number: 42, stage: 'round-of-16', date: '2011-08-10', home: '1C', away: '3A/B/F', tie: EXTRA_TIME },
  { number: 43, stage: 'round-of-16', date: '2011-08-10', home: '1E', away: '2D', tie: EXTRA_TIME },
  { number: 44, stage: 'round-of-16', date: '2011-08-10', home: '2A', away: '2C', tie: EXTRA_TIME },
  { number: 45, stage: 'quarterfinal', date: '2011-08-13', home: 'W37', away: 'W39', tie: EXTRA_TIME },
  { number: 46, stage: 'quarterfinal', date: '2011-08-13', home: 'W38', away: 'W40', tie: EXTRA_TIME },
  { number: 47, stage: 'quarterfinal', date: '2011-08-14', home: 'W43', away: 'W42', tie: EXTRA_TIME },
  { number: 48, stage: 'quarterfinal', date: '2011-08-14', home: 'W44', away: 'W41', tie: EXTRA_TIME },
  { number: 49, stage: 'semifinal', date: '2011-08-17', home: 'W47', away: 'W45', tie: EXTRA_TIME },
  { number: 50, stage: 'semifinal', date: '2011-08-17', home: 'W48', away: 'W46', tie: EXTRA_TIME },
  { number: 51, stage: 'third-place', date: '2011-08-20', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2011-08-20', home: 'W49', away: 'W50', tie: EXTRA_TIME },
];
