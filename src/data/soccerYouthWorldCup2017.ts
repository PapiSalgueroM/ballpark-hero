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

const MAY20 = ['2017-05-20', '2017-05-23', '2017-05-26'] as const;
const MAY21 = ['2017-05-21', '2017-05-24', '2017-05-27'] as const;
const MAY22 = ['2017-05-22', '2017-05-25', '2017-05-28'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';
const PENALTIES = 'straight-to-penalties';

// FIFA U-20 World Cup Korea Republic 2017 regulations Arts. 14, 16 to 21.
export const YOUTH_WORLD_CUP_2017 = {
  id: 'u20-2017',
  year: 2017,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'South Korea',
  birthYears: [1997, 2001],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2017-05-20', through: '2017-05-28' },
    { stage: 'round-of-16', from: '2017-05-30', through: '2017-06-01' },
    { stage: 'quarterfinal', from: '2017-06-04', through: '2017-06-05' },
    { stage: 'semifinal', from: '2017-06-08', through: '2017-06-08' },
    { stage: 'third-place', from: '2017-06-11', through: '2017-06-11' },
    { stage: 'final', from: '2017-06-11', through: '2017-06-11' },
  ],
  groups: [
    { id: 'A', teams: ['South Korea', 'Guinea', 'Argentina', 'England'], matchdays: MAY20 },
    { id: 'B', teams: ['Venezuela', 'Germany', 'Vanuatu', 'Mexico'], matchdays: MAY20 },
    { id: 'C', teams: ['Zambia', 'Portugal', 'Iran', 'Costa Rica'], matchdays: MAY21 },
    { id: 'D', teams: ['South Africa', 'Japan', 'Italy', 'Uruguay'], matchdays: MAY21 },
    { id: 'E', teams: ['France', 'Honduras', 'Vietnam', 'New Zealand'], matchdays: MAY22 },
    { id: 'F', teams: ['Ecuador', 'USA', 'Saudi Arabia', 'Senegal'], matchdays: MAY22 },
  ],
} satisfies YouthWorldCupEdition;

// The final numbered schedule establishes fixture order. RSSSF confirms match dates and sides.
export const YOUTH_WORLD_CUP_2017_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: MAY20[0], home: 'South Korea', away: 'Guinea' },
  { number: 2, group: 'A', round: 1, date: MAY20[0], home: 'Argentina', away: 'England' },
  { number: 3, group: 'B', round: 1, date: MAY20[0], home: 'Venezuela', away: 'Germany' },
  { number: 4, group: 'B', round: 1, date: MAY20[0], home: 'Vanuatu', away: 'Mexico' },
  { number: 5, group: 'C', round: 1, date: MAY21[0], home: 'Zambia', away: 'Portugal' },
  { number: 6, group: 'C', round: 1, date: MAY21[0], home: 'Iran', away: 'Costa Rica' },
  { number: 7, group: 'D', round: 1, date: MAY21[0], home: 'South Africa', away: 'Japan' },
  { number: 8, group: 'D', round: 1, date: MAY21[0], home: 'Italy', away: 'Uruguay' },
  { number: 9, group: 'E', round: 1, date: MAY22[0], home: 'France', away: 'Honduras' },
  { number: 10, group: 'E', round: 1, date: MAY22[0], home: 'Vietnam', away: 'New Zealand' },
  { number: 11, group: 'F', round: 1, date: MAY22[0], home: 'Ecuador', away: 'USA' },
  { number: 12, group: 'F', round: 1, date: MAY22[0], home: 'Saudi Arabia', away: 'Senegal' },
  { number: 13, group: 'A', round: 2, date: MAY20[1], home: 'South Korea', away: 'Argentina' },
  { number: 14, group: 'A', round: 2, date: MAY20[1], home: 'England', away: 'Guinea' },
  { number: 15, group: 'B', round: 2, date: MAY20[1], home: 'Venezuela', away: 'Vanuatu' },
  { number: 16, group: 'B', round: 2, date: MAY20[1], home: 'Mexico', away: 'Germany' },
  { number: 17, group: 'C', round: 2, date: MAY21[1], home: 'Zambia', away: 'Iran' },
  { number: 18, group: 'C', round: 2, date: MAY21[1], home: 'Costa Rica', away: 'Portugal' },
  { number: 19, group: 'D', round: 2, date: MAY21[1], home: 'South Africa', away: 'Italy' },
  { number: 20, group: 'D', round: 2, date: MAY21[1], home: 'Uruguay', away: 'Japan' },
  { number: 21, group: 'E', round: 2, date: MAY22[1], home: 'France', away: 'Vietnam' },
  { number: 22, group: 'E', round: 2, date: MAY22[1], home: 'New Zealand', away: 'Honduras' },
  { number: 23, group: 'F', round: 2, date: MAY22[1], home: 'Ecuador', away: 'Saudi Arabia' },
  { number: 24, group: 'F', round: 2, date: MAY22[1], home: 'Senegal', away: 'USA' },
  { number: 25, group: 'A', round: 3, date: MAY20[2], home: 'England', away: 'South Korea' },
  { number: 26, group: 'A', round: 3, date: MAY20[2], home: 'Guinea', away: 'Argentina' },
  { number: 27, group: 'B', round: 3, date: MAY20[2], home: 'Mexico', away: 'Venezuela' },
  { number: 28, group: 'B', round: 3, date: MAY20[2], home: 'Germany', away: 'Vanuatu' },
  { number: 29, group: 'C', round: 3, date: MAY21[2], home: 'Costa Rica', away: 'Zambia' },
  { number: 30, group: 'C', round: 3, date: MAY21[2], home: 'Portugal', away: 'Iran' },
  { number: 31, group: 'D', round: 3, date: MAY21[2], home: 'Uruguay', away: 'South Africa' },
  { number: 32, group: 'D', round: 3, date: MAY21[2], home: 'Japan', away: 'Italy' },
  { number: 33, group: 'E', round: 3, date: MAY22[2], home: 'New Zealand', away: 'France' },
  { number: 34, group: 'E', round: 3, date: MAY22[2], home: 'Honduras', away: 'Vietnam' },
  { number: 35, group: 'F', round: 3, date: MAY22[2], home: 'Senegal', away: 'Ecuador' },
  { number: 36, group: 'F', round: 3, date: MAY22[2], home: 'USA', away: 'Saudi Arabia' },
];

// The third-place match immediately preceded the final, so Art. 21.2 sends that tie straight to penalties.
export const YOUTH_WORLD_CUP_2017_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2017-05-30', home: '1B', away: '3A/C/D', tie: EXTRA_TIME },
  { number: 38, stage: 'round-of-16', date: '2017-05-30', home: '2A', away: '2C', tie: EXTRA_TIME },
  { number: 39, stage: 'round-of-16', date: '2017-05-31', home: '1A', away: '3C/D/E', tie: EXTRA_TIME },
  { number: 40, stage: 'round-of-16', date: '2017-05-31', home: '1C', away: '3A/B/F', tie: EXTRA_TIME },
  { number: 41, stage: 'round-of-16', date: '2017-05-31', home: '1D', away: '3B/E/F', tie: EXTRA_TIME },
  { number: 42, stage: 'round-of-16', date: '2017-06-01', home: '2B', away: '2F', tie: EXTRA_TIME },
  { number: 43, stage: 'round-of-16', date: '2017-06-01', home: '1E', away: '2D', tie: EXTRA_TIME },
  { number: 44, stage: 'round-of-16', date: '2017-06-01', home: '1F', away: '2E', tie: EXTRA_TIME },
  { number: 45, stage: 'quarterfinal', date: '2017-06-04', home: 'W38', away: 'W41', tie: EXTRA_TIME },
  { number: 46, stage: 'quarterfinal', date: '2017-06-04', home: 'W37', away: 'W44', tie: EXTRA_TIME },
  { number: 47, stage: 'quarterfinal', date: '2017-06-05', home: 'W43', away: 'W40', tie: EXTRA_TIME },
  { number: 48, stage: 'quarterfinal', date: '2017-06-05', home: 'W42', away: 'W39', tie: EXTRA_TIME },
  { number: 49, stage: 'semifinal', date: '2017-06-08', home: 'W45', away: 'W46', tie: EXTRA_TIME },
  { number: 50, stage: 'semifinal', date: '2017-06-08', home: 'W47', away: 'W48', tie: EXTRA_TIME },
  { number: 51, stage: 'third-place', date: '2017-06-11', home: 'L49', away: 'L50', tie: PENALTIES },
  { number: 52, stage: 'final', date: '2017-06-11', home: 'W49', away: 'W50', tie: EXTRA_TIME },
];
