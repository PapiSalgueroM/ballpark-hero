import type { YouthWorldCupEdition, YouthWorldCupGroupId } from './soccerYouthWorldCup2025';

interface GroupFixture {
  readonly number: number;
  readonly group: YouthWorldCupGroupId;
  readonly round: 1 | 2 | 3;
  readonly date: YouthWorldCupEdition['calendar'][number]['from'];
  readonly home: string;
  readonly away: string;
}

const NOV19 = ['2026-11-19', '2026-11-22', '2026-11-25'] as const;
const NOV20 = ['2026-11-20', '2026-11-23', '2026-11-26'] as const;
const NOV21 = ['2026-11-21', '2026-11-24', '2026-11-27'] as const;

// FIFA U-17 World Cup Qatar 2025-2029 regulations Arts. 12 to 14 and 24.
// The Nov 12 schedule and played reports place the Dominican Republic in the former USA slot.
export const YOUTH_WORLD_CUP_U17_2026 = {
  id: 'u17-2026',
  year: 2026,
  ageGrade: 17,
  name: 'U-17 World Cup',
  host: 'Qatar',
  birthYears: [2009, 2011],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 8,
  roundOf: 32,
  knockoutTie: 'straight-to-penalties',
  calendar: [
    { stage: 'group', from: '2026-11-19', through: '2026-11-27' },
    { stage: 'round-of-32', from: '2026-11-30', through: '2026-12-01' },
    { stage: 'round-of-16', from: '2026-12-03', through: '2026-12-04' },
    { stage: 'quarterfinal', from: '2026-12-07', through: '2026-12-07' },
    { stage: 'semifinal', from: '2026-12-10', through: '2026-12-10' },
    { stage: 'third-place', from: '2026-12-13', through: '2026-12-13' },
    { stage: 'final', from: '2026-12-13', through: '2026-12-13' },
  ],
  groups: [
    { id: 'A', teams: ['Qatar', 'Panama', 'Egypt', 'Greece'], matchdays: NOV19 },
    { id: 'B', teams: ['South Korea', 'Uganda', 'New Caledonia', 'Ecuador'], matchdays: NOV19 },
    { id: 'C', teams: ['Argentina', 'Australia', 'Mozambique', 'Denmark'], matchdays: NOV19 },
    { id: 'D', teams: ['France', 'Haiti', 'Saudi Arabia', 'Uruguay'], matchdays: NOV19 },
    { id: 'E', teams: ['Italy', 'Jamaica', 'Ivory Coast', 'Uzbekistan'], matchdays: NOV20 },
    { id: 'F', teams: ['Senegal', 'Croatia', 'Cuba', 'Tajikistan'], matchdays: NOV20 },
    { id: 'G', teams: ['Mali', 'New Zealand', 'Belgium', 'Vietnam'], matchdays: NOV20 },
    { id: 'H', teams: ['Spain', 'China', 'Fiji', 'Morocco'], matchdays: NOV20 },
    { id: 'I', teams: ['Brazil', 'Ireland', 'Tanzania', 'Costa Rica'], matchdays: NOV21 },
    { id: 'J', teams: ['Dominican Republic', 'Montenegro', 'Chile', 'Algeria'], matchdays: NOV21 },
    { id: 'K', teams: ['Mexico', 'Romania', 'Cameroon', 'Venezuela'], matchdays: NOV21 },
    { id: 'L', teams: ['Japan', 'Colombia', 'Serbia', 'Honduras'], matchdays: NOV21 },
  ],
} satisfies YouthWorldCupEdition;

// The Nov 12 schedule and the final match reports agree on the match numbers and sides.
export const YOUTH_WORLD_CUP_U17_2026_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: NOV19[0], home: 'Qatar', away: 'Panama' },
  { number: 2, group: 'A', round: 1, date: NOV19[0], home: 'Egypt', away: 'Greece' },
  { number: 3, group: 'B', round: 1, date: NOV19[0], home: 'South Korea', away: 'Uganda' },
  { number: 4, group: 'B', round: 1, date: NOV19[0], home: 'New Caledonia', away: 'Ecuador' },
  { number: 5, group: 'C', round: 1, date: NOV19[0], home: 'Argentina', away: 'Australia' },
  { number: 6, group: 'C', round: 1, date: NOV19[0], home: 'Mozambique', away: 'Denmark' },
  { number: 7, group: 'D', round: 1, date: NOV19[0], home: 'France', away: 'Haiti' },
  { number: 8, group: 'D', round: 1, date: NOV19[0], home: 'Saudi Arabia', away: 'Uruguay' },
  { number: 9, group: 'E', round: 1, date: NOV20[0], home: 'Italy', away: 'Jamaica' },
  { number: 10, group: 'E', round: 1, date: NOV20[0], home: 'Ivory Coast', away: 'Uzbekistan' },
  { number: 11, group: 'F', round: 1, date: NOV20[0], home: 'Senegal', away: 'Croatia' },
  { number: 12, group: 'F', round: 1, date: NOV20[0], home: 'Cuba', away: 'Tajikistan' },
  { number: 13, group: 'G', round: 1, date: NOV20[0], home: 'Mali', away: 'New Zealand' },
  { number: 14, group: 'G', round: 1, date: NOV20[0], home: 'Belgium', away: 'Vietnam' },
  { number: 15, group: 'H', round: 1, date: NOV20[0], home: 'Spain', away: 'China' },
  { number: 16, group: 'H', round: 1, date: NOV20[0], home: 'Fiji', away: 'Morocco' },
  { number: 17, group: 'I', round: 1, date: NOV21[0], home: 'Brazil', away: 'Ireland' },
  { number: 18, group: 'I', round: 1, date: NOV21[0], home: 'Tanzania', away: 'Costa Rica' },
  { number: 19, group: 'J', round: 1, date: NOV21[0], home: 'Dominican Republic', away: 'Montenegro' },
  { number: 20, group: 'J', round: 1, date: NOV21[0], home: 'Chile', away: 'Algeria' },
  { number: 21, group: 'K', round: 1, date: NOV21[0], home: 'Mexico', away: 'Romania' },
  { number: 22, group: 'K', round: 1, date: NOV21[0], home: 'Cameroon', away: 'Venezuela' },
  { number: 23, group: 'L', round: 1, date: NOV21[0], home: 'Japan', away: 'Colombia' },
  { number: 24, group: 'L', round: 1, date: NOV21[0], home: 'Serbia', away: 'Honduras' },
  { number: 25, group: 'A', round: 2, date: NOV19[1], home: 'Qatar', away: 'Egypt' },
  { number: 26, group: 'A', round: 2, date: NOV19[1], home: 'Greece', away: 'Panama' },
  { number: 27, group: 'B', round: 2, date: NOV19[1], home: 'South Korea', away: 'New Caledonia' },
  { number: 28, group: 'B', round: 2, date: NOV19[1], home: 'Ecuador', away: 'Uganda' },
  { number: 29, group: 'C', round: 2, date: NOV19[1], home: 'Argentina', away: 'Mozambique' },
  { number: 30, group: 'C', round: 2, date: NOV19[1], home: 'Denmark', away: 'Australia' },
  { number: 31, group: 'D', round: 2, date: NOV19[1], home: 'France', away: 'Saudi Arabia' },
  { number: 32, group: 'D', round: 2, date: NOV19[1], home: 'Uruguay', away: 'Haiti' },
  { number: 33, group: 'E', round: 2, date: NOV20[1], home: 'Italy', away: 'Ivory Coast' },
  { number: 34, group: 'E', round: 2, date: NOV20[1], home: 'Uzbekistan', away: 'Jamaica' },
  { number: 35, group: 'F', round: 2, date: NOV20[1], home: 'Senegal', away: 'Cuba' },
  { number: 36, group: 'F', round: 2, date: NOV20[1], home: 'Tajikistan', away: 'Croatia' },
  { number: 37, group: 'G', round: 2, date: NOV20[1], home: 'Mali', away: 'Belgium' },
  { number: 38, group: 'G', round: 2, date: NOV20[1], home: 'Vietnam', away: 'New Zealand' },
  { number: 39, group: 'H', round: 2, date: NOV20[1], home: 'Spain', away: 'Fiji' },
  { number: 40, group: 'H', round: 2, date: NOV20[1], home: 'Morocco', away: 'China' },
  { number: 41, group: 'I', round: 2, date: NOV21[1], home: 'Brazil', away: 'Tanzania' },
  { number: 42, group: 'I', round: 2, date: NOV21[1], home: 'Costa Rica', away: 'Ireland' },
  { number: 43, group: 'J', round: 2, date: NOV21[1], home: 'Dominican Republic', away: 'Chile' },
  { number: 44, group: 'J', round: 2, date: NOV21[1], home: 'Algeria', away: 'Montenegro' },
  { number: 45, group: 'K', round: 2, date: NOV21[1], home: 'Mexico', away: 'Cameroon' },
  { number: 46, group: 'K', round: 2, date: NOV21[1], home: 'Venezuela', away: 'Romania' },
  { number: 47, group: 'L', round: 2, date: NOV21[1], home: 'Japan', away: 'Serbia' },
  { number: 48, group: 'L', round: 2, date: NOV21[1], home: 'Honduras', away: 'Colombia' },
  { number: 49, group: 'A', round: 3, date: NOV19[2], home: 'Greece', away: 'Qatar' },
  { number: 50, group: 'A', round: 3, date: NOV19[2], home: 'Panama', away: 'Egypt' },
  { number: 51, group: 'B', round: 3, date: NOV19[2], home: 'Ecuador', away: 'South Korea' },
  { number: 52, group: 'B', round: 3, date: NOV19[2], home: 'Uganda', away: 'New Caledonia' },
  { number: 53, group: 'C', round: 3, date: NOV19[2], home: 'Denmark', away: 'Argentina' },
  { number: 54, group: 'C', round: 3, date: NOV19[2], home: 'Australia', away: 'Mozambique' },
  { number: 55, group: 'D', round: 3, date: NOV19[2], home: 'Uruguay', away: 'France' },
  { number: 56, group: 'D', round: 3, date: NOV19[2], home: 'Haiti', away: 'Saudi Arabia' },
  { number: 57, group: 'E', round: 3, date: NOV20[2], home: 'Uzbekistan', away: 'Italy' },
  { number: 58, group: 'E', round: 3, date: NOV20[2], home: 'Jamaica', away: 'Ivory Coast' },
  { number: 59, group: 'F', round: 3, date: NOV20[2], home: 'Tajikistan', away: 'Senegal' },
  { number: 60, group: 'F', round: 3, date: NOV20[2], home: 'Croatia', away: 'Cuba' },
  { number: 61, group: 'G', round: 3, date: NOV20[2], home: 'Vietnam', away: 'Mali' },
  { number: 62, group: 'G', round: 3, date: NOV20[2], home: 'New Zealand', away: 'Belgium' },
  { number: 63, group: 'H', round: 3, date: NOV20[2], home: 'Morocco', away: 'Spain' },
  { number: 64, group: 'H', round: 3, date: NOV20[2], home: 'China', away: 'Fiji' },
  { number: 65, group: 'I', round: 3, date: NOV21[2], home: 'Costa Rica', away: 'Brazil' },
  { number: 66, group: 'I', round: 3, date: NOV21[2], home: 'Ireland', away: 'Tanzania' },
  { number: 67, group: 'J', round: 3, date: NOV21[2], home: 'Algeria', away: 'Dominican Republic' },
  { number: 68, group: 'J', round: 3, date: NOV21[2], home: 'Montenegro', away: 'Chile' },
  { number: 69, group: 'K', round: 3, date: NOV21[2], home: 'Venezuela', away: 'Mexico' },
  { number: 70, group: 'K', round: 3, date: NOV21[2], home: 'Romania', away: 'Cameroon' },
  { number: 71, group: 'L', round: 3, date: NOV21[2], home: 'Honduras', away: 'Japan' },
  { number: 72, group: 'L', round: 3, date: NOV21[2], home: 'Colombia', away: 'Serbia' },
];
