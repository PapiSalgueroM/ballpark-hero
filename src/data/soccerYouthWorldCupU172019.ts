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

const OCT26 = ['2019-10-26', '2019-10-29', '2019-11-01'] as const;
const OCT27 = ['2019-10-27', '2019-10-30', '2019-11-02'] as const;
const OCT28 = ['2019-10-28', '2019-10-31', '2019-11-03'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup Brazil 2019 regulations Arts. 12, 13, 14.2 and 24.2.
export const YOUTH_WORLD_CUP_U17_2019 = {
  id: 'u17-2019',
  year: 2019,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'Brazil',
  birthYears: [2002, 2004],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2019-10-26', through: '2019-11-03' },
    { stage: 'round-of-16', from: '2019-11-05', through: '2019-11-07' },
    { stage: 'quarterfinal', from: '2019-11-10', through: '2019-11-11' },
    { stage: 'semifinal', from: '2019-11-14', through: '2019-11-14' },
    { stage: 'third-place', from: '2019-11-17', through: '2019-11-17' },
    { stage: 'final', from: '2019-11-17', through: '2019-11-17' },
  ],
  groups: [
    { id: 'A', teams: ['Brazil', 'Canada', 'New Zealand', 'Angola'], matchdays: OCT26 },
    { id: 'B', teams: ['Nigeria', 'Hungary', 'Ecuador', 'Australia'], matchdays: OCT26 },
    { id: 'C', teams: ['South Korea', 'Haiti', 'France', 'Chile'], matchdays: OCT27 },
    { id: 'D', teams: ['USA', 'Senegal', 'Japan', 'Netherlands'], matchdays: OCT27 },
    { id: 'E', teams: ['Spain', 'Argentina', 'Tajikistan', 'Cameroon'], matchdays: OCT28 },
    { id: 'F', teams: ['Solomon Islands', 'Italy', 'Paraguay', 'Mexico'], matchdays: OCT28 },
  ],
} satisfies YouthWorldCupEdition;

// The final numbered schedule gives the fixture order. RSSSF confirms the dates and sides.
export const YOUTH_WORLD_CUP_U17_2019_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: OCT26[0], home: 'Brazil', away: 'Canada' },
  { number: 2, group: 'A', round: 1, date: OCT26[0], home: 'New Zealand', away: 'Angola' },
  { number: 3, group: 'B', round: 1, date: OCT26[0], home: 'Nigeria', away: 'Hungary' },
  { number: 4, group: 'B', round: 1, date: OCT26[0], home: 'Ecuador', away: 'Australia' },
  { number: 5, group: 'C', round: 1, date: OCT27[0], home: 'South Korea', away: 'Haiti' },
  { number: 6, group: 'C', round: 1, date: OCT27[0], home: 'France', away: 'Chile' },
  { number: 7, group: 'D', round: 1, date: OCT27[0], home: 'USA', away: 'Senegal' },
  { number: 8, group: 'D', round: 1, date: OCT27[0], home: 'Japan', away: 'Netherlands' },
  { number: 9, group: 'E', round: 1, date: OCT28[0], home: 'Spain', away: 'Argentina' },
  { number: 10, group: 'E', round: 1, date: OCT28[0], home: 'Tajikistan', away: 'Cameroon' },
  { number: 11, group: 'F', round: 1, date: OCT28[0], home: 'Solomon Islands', away: 'Italy' },
  { number: 12, group: 'F', round: 1, date: OCT28[0], home: 'Paraguay', away: 'Mexico' },
  { number: 13, group: 'A', round: 2, date: OCT26[1], home: 'Brazil', away: 'New Zealand' },
  { number: 14, group: 'A', round: 2, date: OCT26[1], home: 'Angola', away: 'Canada' },
  { number: 15, group: 'B', round: 2, date: OCT26[1], home: 'Nigeria', away: 'Ecuador' },
  { number: 16, group: 'B', round: 2, date: OCT26[1], home: 'Australia', away: 'Hungary' },
  { number: 17, group: 'C', round: 2, date: OCT27[1], home: 'South Korea', away: 'France' },
  { number: 18, group: 'C', round: 2, date: OCT27[1], home: 'Chile', away: 'Haiti' },
  { number: 19, group: 'D', round: 2, date: OCT27[1], home: 'USA', away: 'Japan' },
  { number: 20, group: 'D', round: 2, date: OCT27[1], home: 'Netherlands', away: 'Senegal' },
  { number: 21, group: 'E', round: 2, date: OCT28[1], home: 'Spain', away: 'Tajikistan' },
  { number: 22, group: 'E', round: 2, date: OCT28[1], home: 'Cameroon', away: 'Argentina' },
  { number: 23, group: 'F', round: 2, date: OCT28[1], home: 'Solomon Islands', away: 'Paraguay' },
  { number: 24, group: 'F', round: 2, date: OCT28[1], home: 'Mexico', away: 'Italy' },
  { number: 25, group: 'A', round: 3, date: OCT26[2], home: 'Angola', away: 'Brazil' },
  { number: 26, group: 'A', round: 3, date: OCT26[2], home: 'Canada', away: 'New Zealand' },
  { number: 27, group: 'B', round: 3, date: OCT26[2], home: 'Australia', away: 'Nigeria' },
  { number: 28, group: 'B', round: 3, date: OCT26[2], home: 'Hungary', away: 'Ecuador' },
  { number: 29, group: 'C', round: 3, date: OCT27[2], home: 'Chile', away: 'South Korea' },
  { number: 30, group: 'C', round: 3, date: OCT27[2], home: 'Haiti', away: 'France' },
  { number: 31, group: 'D', round: 3, date: OCT27[2], home: 'Netherlands', away: 'USA' },
  { number: 32, group: 'D', round: 3, date: OCT27[2], home: 'Senegal', away: 'Japan' },
  { number: 33, group: 'E', round: 3, date: OCT28[2], home: 'Cameroon', away: 'Spain' },
  { number: 34, group: 'E', round: 3, date: OCT28[2], home: 'Argentina', away: 'Tajikistan' },
  { number: 35, group: 'F', round: 3, date: OCT28[2], home: 'Mexico', away: 'Solomon Islands' },
  { number: 36, group: 'F', round: 3, date: OCT28[2], home: 'Italy', away: 'Paraguay' },
];

// Arts. 12.5 through 12.9 give the feeders. The final schedule and results agree on the local dates.
export const YOUTH_WORLD_CUP_U17_2019_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2019-11-05', home: '2A', away: '2C', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2019-11-05', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2019-11-06', home: '1E', away: '2D', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2019-11-06', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2019-11-06', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2019-11-06', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2019-11-07', home: '2B', away: '2F', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2019-11-07', home: '1F', away: '2E', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2019-11-10', home: 'W38', away: 'W44', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2019-11-10', home: 'W37', away: 'W40', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2019-11-11', home: 'W39', away: 'W42', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2019-11-11', home: 'W43', away: 'W41', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2019-11-14', home: 'W46', away: 'W45', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2019-11-14', home: 'W47', away: 'W48', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2019-11-17', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2019-11-17', home: 'W49', away: 'W50', tie: PENALTIES },
];
