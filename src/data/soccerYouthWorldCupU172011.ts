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

const JUN18 = ['2011-06-18', '2011-06-21', '2011-06-24'] as const;
const JUN19 = ['2011-06-19', '2011-06-22', '2011-06-25'] as const;
const JUN20 = ['2011-06-20', '2011-06-23', '2011-06-26'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup Mexico 2011 regulations Arts. 22 and 24 to 29.
export const YOUTH_WORLD_CUP_U17_2011 = {
  id: 'u17-2011',
  year: 2011,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'Mexico',
  birthYears: [1994, null],
  requiresFirstYouthFinals: true,
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2011-06-18', through: '2011-06-27' },
    { stage: 'round-of-16', from: '2011-06-29', through: '2011-06-30' },
    { stage: 'quarterfinal', from: '2011-07-03', through: '2011-07-04' },
    { stage: 'semifinal', from: '2011-07-07', through: '2011-07-07' },
    { stage: 'third-place', from: '2011-07-10', through: '2011-07-10' },
    { stage: 'final', from: '2011-07-10', through: '2011-07-10' },
  ],
  groups: [
    { id: 'A', teams: ['Mexico', 'North Korea', 'Congo', 'Netherlands'], matchdays: JUN18 },
    { id: 'B', teams: ['Japan', 'Jamaica', 'France', 'Argentina'], matchdays: JUN18 },
    { id: 'C', teams: ['Uruguay', 'Canada', 'Rwanda', 'England'], matchdays: JUN19 },
    { id: 'D', teams: ['USA', 'Czech Republic', 'Uzbekistan', 'New Zealand'], matchdays: JUN19 },
    { id: 'E', teams: ['Burkina Faso', 'Panama', 'Germany', 'Ecuador'], matchdays: JUN20 },
    { id: 'F', teams: ['Australia', 'Ivory Coast', 'Brazil', 'Denmark'], matchdays: JUN20 },
  ],
} satisfies YouthWorldCupEdition;

// Match numbers, host-local dates and side order follow the final technical report.
export const YOUTH_WORLD_CUP_U17_2011_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: JUN18[0], home: 'Congo', away: 'Netherlands' },
  { number: 2, group: 'A', round: 1, date: JUN18[0], home: 'Mexico', away: 'North Korea' },
  { number: 3, group: 'B', round: 1, date: JUN18[0], home: 'France', away: 'Argentina' },
  { number: 4, group: 'B', round: 1, date: JUN18[0], home: 'Japan', away: 'Jamaica' },
  { number: 5, group: 'C', round: 1, date: JUN19[0], home: 'Rwanda', away: 'England' },
  { number: 6, group: 'C', round: 1, date: JUN19[0], home: 'Uruguay', away: 'Canada' },
  { number: 7, group: 'D', round: 1, date: JUN19[0], home: 'Uzbekistan', away: 'New Zealand' },
  { number: 8, group: 'D', round: 1, date: JUN19[0], home: 'USA', away: 'Czech Republic' },
  { number: 9, group: 'E', round: 1, date: JUN20[0], home: 'Germany', away: 'Ecuador' },
  { number: 10, group: 'E', round: 1, date: JUN20[0], home: 'Burkina Faso', away: 'Panama' },
  { number: 11, group: 'F', round: 1, date: JUN20[0], home: 'Brazil', away: 'Denmark' },
  { number: 12, group: 'F', round: 1, date: JUN20[0], home: 'Australia', away: 'Ivory Coast' },
  { number: 13, group: 'A', round: 2, date: JUN18[1], home: 'North Korea', away: 'Netherlands' },
  { number: 14, group: 'A', round: 2, date: JUN18[1], home: 'Mexico', away: 'Congo' },
  { number: 15, group: 'B', round: 2, date: JUN18[1], home: 'Japan', away: 'France' },
  { number: 16, group: 'B', round: 2, date: JUN18[1], home: 'Jamaica', away: 'Argentina' },
  { number: 17, group: 'C', round: 2, date: JUN19[1], home: 'Uruguay', away: 'Rwanda' },
  { number: 18, group: 'C', round: 2, date: JUN19[1], home: 'Canada', away: 'England' },
  { number: 19, group: 'D', round: 2, date: JUN19[1], home: 'USA', away: 'Uzbekistan' },
  { number: 20, group: 'D', round: 2, date: JUN19[1], home: 'Czech Republic', away: 'New Zealand' },
  { number: 21, group: 'E', round: 2, date: JUN20[1], home: 'Burkina Faso', away: 'Germany' },
  { number: 22, group: 'E', round: 2, date: JUN20[1], home: 'Panama', away: 'Ecuador' },
  { number: 23, group: 'F', round: 2, date: JUN20[1], home: 'Australia', away: 'Brazil' },
  { number: 24, group: 'F', round: 2, date: JUN20[1], home: 'Ivory Coast', away: 'Denmark' },
  { number: 25, group: 'A', round: 3, date: JUN18[2], home: 'North Korea', away: 'Congo' },
  { number: 26, group: 'A', round: 3, date: JUN18[2], home: 'Mexico', away: 'Netherlands' },
  { number: 27, group: 'B', round: 3, date: JUN18[2], home: 'Japan', away: 'Argentina' },
  { number: 28, group: 'B', round: 3, date: JUN18[2], home: 'Jamaica', away: 'France' },
  { number: 29, group: 'C', round: 3, date: JUN19[2], home: 'Uruguay', away: 'England' },
  { number: 30, group: 'C', round: 3, date: JUN19[2], home: 'Canada', away: 'Rwanda' },
  { number: 31, group: 'D', round: 3, date: JUN19[2], home: 'USA', away: 'New Zealand' },
  { number: 32, group: 'D', round: 3, date: JUN19[2], home: 'Czech Republic', away: 'Uzbekistan' },
  { number: 33, group: 'E', round: 3, date: JUN20[2], home: 'Burkina Faso', away: 'Ecuador' },
  { number: 34, group: 'E', round: 3, date: JUN20[2], home: 'Panama', away: 'Germany' },
  // The abandoned 26 June match was replayed in full the next day.
  { number: 35, group: 'F', round: 3, date: '2011-06-27', home: 'Australia', away: 'Denmark' },
  { number: 36, group: 'F', round: 3, date: JUN20[2], home: 'Ivory Coast', away: 'Brazil' },
];

// The published draw defines the feeder slots. The final report gives the played dates.
export const YOUTH_WORLD_CUP_U17_2011_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2011-06-29', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2011-06-29', home: '1F', away: '2E', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2011-06-29', home: '2A', away: '2C', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2011-06-29', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2011-06-30', home: '1E', away: '2D', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2011-06-30', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2011-06-30', home: '2B', away: '2F', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2011-06-30', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2011-07-03', home: 'W39', away: 'W37', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2011-07-03', home: 'W40', away: 'W38', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2011-07-04', home: 'W41', away: 'W42', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2011-07-04', home: 'W43', away: 'W44', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2011-07-07', home: 'W45', away: 'W46', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2011-07-07', home: 'W47', away: 'W48', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2011-07-10', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2011-07-10', home: 'W49', away: 'W50', tie: PENALTIES },
];
