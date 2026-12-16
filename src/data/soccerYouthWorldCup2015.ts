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

const MAY30 = ['2015-05-30', '2015-06-02', '2015-06-05'] as const;
const MAY31 = ['2015-05-31', '2015-06-03', '2015-06-06'] as const;
const JUNE1 = ['2015-06-01', '2015-06-04', '2015-06-07'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';
const PENALTIES = 'straight-to-penalties';

// FIFA U-20 World Cup New Zealand 2015 regulations Arts. 14 and 16 to 21.
export const YOUTH_WORLD_CUP_2015 = {
  id: 'u20-2015',
  year: 2015,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'New Zealand',
  birthYears: [1995, null],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2015-05-30', through: '2015-06-07' },
    { stage: 'round-of-16', from: '2015-06-10', through: '2015-06-11' },
    { stage: 'quarterfinal', from: '2015-06-14', through: '2015-06-14' },
    { stage: 'semifinal', from: '2015-06-17', through: '2015-06-17' },
    { stage: 'third-place', from: '2015-06-20', through: '2015-06-20' },
    { stage: 'final', from: '2015-06-20', through: '2015-06-20' },
  ],
  groups: [
    { id: 'A', teams: ['New Zealand', 'Ukraine', 'USA', 'Myanmar'], matchdays: MAY30 },
    { id: 'B', teams: ['Argentina', 'Panama', 'Ghana', 'Austria'], matchdays: MAY30 },
    { id: 'C', teams: ['Qatar', 'Colombia', 'Portugal', 'Senegal'], matchdays: MAY31 },
    { id: 'D', teams: ['Mexico', 'Mali', 'Uruguay', 'Serbia'], matchdays: MAY31 },
    { id: 'E', teams: ['Nigeria', 'Brazil', 'North Korea', 'Hungary'], matchdays: JUNE1 },
    { id: 'F', teams: ['Germany', 'Fiji', 'Uzbekistan', 'Honduras'], matchdays: JUNE1 },
  ],
} satisfies YouthWorldCupEdition;

// Published 23 March fixture schedule, checked against RSSSF's host-local match dates.
export const YOUTH_WORLD_CUP_2015_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: MAY30[0], home: 'New Zealand', away: 'Ukraine' },
  { number: 2, group: 'A', round: 1, date: MAY30[0], home: 'USA', away: 'Myanmar' },
  { number: 3, group: 'B', round: 1, date: MAY30[0], home: 'Argentina', away: 'Panama' },
  { number: 4, group: 'B', round: 1, date: MAY30[0], home: 'Ghana', away: 'Austria' },
  { number: 5, group: 'C', round: 1, date: MAY31[0], home: 'Qatar', away: 'Colombia' },
  { number: 6, group: 'C', round: 1, date: MAY31[0], home: 'Portugal', away: 'Senegal' },
  { number: 7, group: 'D', round: 1, date: MAY31[0], home: 'Mexico', away: 'Mali' },
  { number: 8, group: 'D', round: 1, date: MAY31[0], home: 'Uruguay', away: 'Serbia' },
  { number: 9, group: 'E', round: 1, date: JUNE1[0], home: 'Nigeria', away: 'Brazil' },
  { number: 10, group: 'E', round: 1, date: JUNE1[0], home: 'North Korea', away: 'Hungary' },
  { number: 11, group: 'F', round: 1, date: JUNE1[0], home: 'Germany', away: 'Fiji' },
  { number: 12, group: 'F', round: 1, date: JUNE1[0], home: 'Uzbekistan', away: 'Honduras' },
  { number: 13, group: 'A', round: 2, date: MAY30[1], home: 'New Zealand', away: 'USA' },
  { number: 14, group: 'A', round: 2, date: MAY30[1], home: 'Myanmar', away: 'Ukraine' },
  { number: 15, group: 'B', round: 2, date: MAY30[1], home: 'Argentina', away: 'Ghana' },
  { number: 16, group: 'B', round: 2, date: MAY30[1], home: 'Austria', away: 'Panama' },
  { number: 17, group: 'C', round: 2, date: MAY31[1], home: 'Qatar', away: 'Portugal' },
  { number: 18, group: 'C', round: 2, date: MAY31[1], home: 'Senegal', away: 'Colombia' },
  { number: 19, group: 'D', round: 2, date: MAY31[1], home: 'Mexico', away: 'Uruguay' },
  { number: 20, group: 'D', round: 2, date: MAY31[1], home: 'Serbia', away: 'Mali' },
  { number: 21, group: 'E', round: 2, date: JUNE1[1], home: 'Nigeria', away: 'North Korea' },
  { number: 22, group: 'E', round: 2, date: JUNE1[1], home: 'Hungary', away: 'Brazil' },
  { number: 23, group: 'F', round: 2, date: JUNE1[1], home: 'Germany', away: 'Uzbekistan' },
  { number: 24, group: 'F', round: 2, date: JUNE1[1], home: 'Honduras', away: 'Fiji' },
  { number: 25, group: 'A', round: 3, date: MAY30[2], home: 'Myanmar', away: 'New Zealand' },
  { number: 26, group: 'A', round: 3, date: MAY30[2], home: 'Ukraine', away: 'USA' },
  { number: 27, group: 'B', round: 3, date: MAY30[2], home: 'Austria', away: 'Argentina' },
  { number: 28, group: 'B', round: 3, date: MAY30[2], home: 'Panama', away: 'Ghana' },
  { number: 29, group: 'C', round: 3, date: MAY31[2], home: 'Senegal', away: 'Qatar' },
  { number: 30, group: 'C', round: 3, date: MAY31[2], home: 'Colombia', away: 'Portugal' },
  { number: 31, group: 'D', round: 3, date: MAY31[2], home: 'Serbia', away: 'Mexico' },
  { number: 32, group: 'D', round: 3, date: MAY31[2], home: 'Mali', away: 'Uruguay' },
  { number: 33, group: 'E', round: 3, date: JUNE1[2], home: 'Hungary', away: 'Nigeria' },
  { number: 34, group: 'E', round: 3, date: JUNE1[2], home: 'Brazil', away: 'North Korea' },
  { number: 35, group: 'F', round: 3, date: JUNE1[2], home: 'Honduras', away: 'Germany' },
  { number: 36, group: 'F', round: 3, date: JUNE1[2], home: 'Fiji', away: 'Uzbekistan' },
];

// Match 51 and the final were a double-header. Art. 21 sends only the bronze tie directly to penalties.
export const YOUTH_WORLD_CUP_2015_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2015-06-10', home: '1B', away: '3A/C/D', tie: EXTRA_TIME },
  { number: 38, stage: 'round-of-16', date: '2015-06-10', home: '1D', away: '3B/E/F', tie: EXTRA_TIME },
  { number: 39, stage: 'round-of-16', date: '2015-06-10', home: '2A', away: '2C', tie: EXTRA_TIME },
  { number: 40, stage: 'round-of-16', date: '2015-06-10', home: '1A', away: '3C/D/E', tie: EXTRA_TIME },
  { number: 41, stage: 'round-of-16', date: '2015-06-11', home: '1F', away: '2E', tie: EXTRA_TIME },
  { number: 42, stage: 'round-of-16', date: '2015-06-11', home: '2B', away: '2F', tie: EXTRA_TIME },
  { number: 43, stage: 'round-of-16', date: '2015-06-11', home: '1C', away: '3A/B/F', tie: EXTRA_TIME },
  { number: 44, stage: 'round-of-16', date: '2015-06-11', home: '1E', away: '2D', tie: EXTRA_TIME },
  { number: 45, stage: 'quarterfinal', date: '2015-06-14', home: 'W44', away: 'W43', tie: EXTRA_TIME },
  { number: 46, stage: 'quarterfinal', date: '2015-06-14', home: 'W37', away: 'W41', tie: EXTRA_TIME },
  { number: 47, stage: 'quarterfinal', date: '2015-06-14', home: 'W39', away: 'W38', tie: EXTRA_TIME },
  { number: 48, stage: 'quarterfinal', date: '2015-06-14', home: 'W42', away: 'W40', tie: EXTRA_TIME },
  { number: 49, stage: 'semifinal', date: '2015-06-17', home: 'W45', away: 'W48', tie: EXTRA_TIME },
  { number: 50, stage: 'semifinal', date: '2015-06-17', home: 'W47', away: 'W46', tie: EXTRA_TIME },
  { number: 51, stage: 'third-place', date: '2015-06-20', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2015-06-20', home: 'W49', away: 'W50', tie: EXTRA_TIME },
];
