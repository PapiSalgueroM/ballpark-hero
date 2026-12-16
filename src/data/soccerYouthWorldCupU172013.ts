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

const OCT17 = ['2013-10-17', '2013-10-20', '2013-10-23'] as const;
const OCT18 = ['2013-10-18', '2013-10-21', '2013-10-24'] as const;
const OCT19 = ['2013-10-19', '2013-10-22', '2013-10-25'] as const;
const PENALTIES = 'straight-to-penalties';

// FIFA U-17 World Cup UAE 2013 regulations Arts. 24 and 26 to 31.
export const YOUTH_WORLD_CUP_U17_2013 = {
  id: 'u17-2013',
  year: 2013,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'United Arab Emirates',
  birthYears: [1996, null],
  requiresFirstYouthFinals: true,
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: PENALTIES,
  calendar: [
    { stage: 'group', from: '2013-10-17', through: '2013-10-25' },
    { stage: 'round-of-16', from: '2013-10-28', through: '2013-10-29' },
    { stage: 'quarterfinal', from: '2013-11-01', through: '2013-11-02' },
    { stage: 'semifinal', from: '2013-11-05', through: '2013-11-05' },
    { stage: 'third-place', from: '2013-11-08', through: '2013-11-08' },
    { stage: 'final', from: '2013-11-08', through: '2013-11-08' },
  ],
  groups: [
    { id: 'A', teams: ['United Arab Emirates', 'Honduras', 'Brazil', 'Slovakia'], matchdays: OCT17 },
    { id: 'B', teams: ['Uruguay', 'New Zealand', 'Ivory Coast', 'Italy'], matchdays: OCT17 },
    { id: 'C', teams: ['Croatia', 'Morocco', 'Panama', 'Uzbekistan'], matchdays: OCT18 },
    { id: 'D', teams: ['Tunisia', 'Venezuela', 'Russia', 'Japan'], matchdays: OCT18 },
    { id: 'E', teams: ['Canada', 'Austria', 'Iran', 'Argentina'], matchdays: OCT19 },
    { id: 'F', teams: ['Mexico', 'Nigeria', 'Iraq', 'Sweden'], matchdays: OCT19 },
  ],
} satisfies YouthWorldCupEdition;

// Match numbers, host-local dates and side order follow the final technical report.
export const YOUTH_WORLD_CUP_U17_2013_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: OCT17[0], home: 'Brazil', away: 'Slovakia' },
  { number: 2, group: 'B', round: 1, date: OCT17[0], home: 'Uruguay', away: 'New Zealand' },
  { number: 3, group: 'A', round: 1, date: OCT17[0], home: 'United Arab Emirates', away: 'Honduras' },
  { number: 4, group: 'B', round: 1, date: OCT17[0], home: 'Ivory Coast', away: 'Italy' },
  { number: 5, group: 'C', round: 1, date: OCT18[0], home: 'Croatia', away: 'Morocco' },
  { number: 6, group: 'D', round: 1, date: OCT18[0], home: 'Tunisia', away: 'Venezuela' },
  { number: 7, group: 'C', round: 1, date: OCT18[0], home: 'Panama', away: 'Uzbekistan' },
  { number: 8, group: 'D', round: 1, date: OCT18[0], home: 'Russia', away: 'Japan' },
  { number: 9, group: 'E', round: 1, date: OCT19[0], home: 'Canada', away: 'Austria' },
  { number: 10, group: 'F', round: 1, date: OCT19[0], home: 'Mexico', away: 'Nigeria' },
  { number: 11, group: 'E', round: 1, date: OCT19[0], home: 'Iran', away: 'Argentina' },
  { number: 12, group: 'F', round: 1, date: OCT19[0], home: 'Iraq', away: 'Sweden' },
  { number: 13, group: 'A', round: 2, date: OCT17[1], home: 'Slovakia', away: 'Honduras' },
  { number: 14, group: 'B', round: 2, date: OCT17[1], home: 'Uruguay', away: 'Ivory Coast' },
  { number: 15, group: 'A', round: 2, date: OCT17[1], home: 'United Arab Emirates', away: 'Brazil' },
  { number: 16, group: 'B', round: 2, date: OCT17[1], home: 'Italy', away: 'New Zealand' },
  { number: 17, group: 'C', round: 2, date: OCT18[1], home: 'Croatia', away: 'Panama' },
  { number: 18, group: 'D', round: 2, date: OCT18[1], home: 'Tunisia', away: 'Russia' },
  { number: 19, group: 'C', round: 2, date: OCT18[1], home: 'Uzbekistan', away: 'Morocco' },
  { number: 20, group: 'D', round: 2, date: OCT18[1], home: 'Japan', away: 'Venezuela' },
  { number: 21, group: 'E', round: 2, date: OCT19[1], home: 'Canada', away: 'Iran' },
  { number: 22, group: 'F', round: 2, date: OCT19[1], home: 'Mexico', away: 'Iraq' },
  { number: 23, group: 'E', round: 2, date: OCT19[1], home: 'Argentina', away: 'Austria' },
  { number: 24, group: 'F', round: 2, date: OCT19[1], home: 'Sweden', away: 'Nigeria' },
  { number: 25, group: 'B', round: 3, date: OCT17[2], home: 'New Zealand', away: 'Ivory Coast' },
  { number: 26, group: 'B', round: 3, date: OCT17[2], home: 'Italy', away: 'Uruguay' },
  { number: 27, group: 'A', round: 3, date: OCT17[2], home: 'Slovakia', away: 'United Arab Emirates' },
  { number: 28, group: 'A', round: 3, date: OCT17[2], home: 'Honduras', away: 'Brazil' },
  { number: 29, group: 'D', round: 3, date: OCT18[2], home: 'Venezuela', away: 'Russia' },
  { number: 30, group: 'D', round: 3, date: OCT18[2], home: 'Japan', away: 'Tunisia' },
  { number: 31, group: 'C', round: 3, date: OCT18[2], home: 'Uzbekistan', away: 'Croatia' },
  { number: 32, group: 'C', round: 3, date: OCT18[2], home: 'Morocco', away: 'Panama' },
  { number: 33, group: 'F', round: 3, date: OCT19[2], home: 'Nigeria', away: 'Iraq' },
  { number: 34, group: 'F', round: 3, date: OCT19[2], home: 'Sweden', away: 'Mexico' },
  { number: 35, group: 'E', round: 3, date: OCT19[2], home: 'Argentina', away: 'Canada' },
  { number: 36, group: 'E', round: 3, date: OCT19[2], home: 'Austria', away: 'Iran' },
];

// The official numbered schedule defines these feeder slots.
export const YOUTH_WORLD_CUP_U17_2013_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2013-10-28', home: '2B', away: '2F', tie: PENALTIES },
  { number: 38, stage: 'round-of-16', date: '2013-10-28', home: '1D', away: '3B/E/F', tie: PENALTIES },
  { number: 39, stage: 'round-of-16', date: '2013-10-28', home: '1A', away: '3C/D/E', tie: PENALTIES },
  { number: 40, stage: 'round-of-16', date: '2013-10-28', home: '2A', away: '2C', tie: PENALTIES },
  { number: 41, stage: 'round-of-16', date: '2013-10-29', home: '1B', away: '3A/C/D', tie: PENALTIES },
  { number: 42, stage: 'round-of-16', date: '2013-10-29', home: '1C', away: '3A/B/F', tie: PENALTIES },
  { number: 43, stage: 'round-of-16', date: '2013-10-29', home: '1E', away: '2D', tie: PENALTIES },
  { number: 44, stage: 'round-of-16', date: '2013-10-29', home: '1F', away: '2E', tie: PENALTIES },
  { number: 45, stage: 'quarterfinal', date: '2013-11-01', home: 'W39', away: 'W37', tie: PENALTIES },
  { number: 46, stage: 'quarterfinal', date: '2013-11-01', home: 'W40', away: 'W38', tie: PENALTIES },
  { number: 47, stage: 'quarterfinal', date: '2013-11-02', home: 'W41', away: 'W44', tie: PENALTIES },
  { number: 48, stage: 'quarterfinal', date: '2013-11-02', home: 'W43', away: 'W42', tie: PENALTIES },
  { number: 49, stage: 'semifinal', date: '2013-11-05', home: 'W46', away: 'W47', tie: PENALTIES },
  { number: 50, stage: 'semifinal', date: '2013-11-05', home: 'W48', away: 'W45', tie: PENALTIES },
  { number: 51, stage: 'third-place', date: '2013-11-08', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2013-11-08', home: 'W49', away: 'W50', tie: PENALTIES },
];
