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

const MAY20 = ['2023-05-20', '2023-05-23', '2023-05-26'] as const;
const MAY21 = ['2023-05-21', '2023-05-24', '2023-05-27'] as const;
const MAY22 = ['2023-05-22', '2023-05-25', '2023-05-28'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';

// FIFA's 2023 edition regulations, issued before the host changed, Arts. 12.6, 13, 14 and 24.2.
// The archived regulations and translated copy are linked in the tournament verification notes.
// Sporting News confirms the rules applied in Argentina https://www.sportingnews.com/es/futbol/news/mundial-sub-20-2023-formato/swtvlitbc6d8e3xrugswetuv
// Bolavip's Argentina tournament eligibility coverage https://bolavip.com/ar/amp/seleccion/Cuantos-jugadores-conforman-cada-seleccion-en-el-Mundial-Sub-20-en-Argentina-20230410-0037.html
export const YOUTH_WORLD_CUP_2023: YouthWorldCupEdition = {
  id: 'u20-2023',
  year: 2023,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'Argentina',
  birthYears: [2003, 2007],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2023-05-20', through: '2023-05-28' },
    { stage: 'round-of-16', from: '2023-05-30', through: '2023-06-01' },
    { stage: 'quarterfinal', from: '2023-06-03', through: '2023-06-04' },
    { stage: 'semifinal', from: '2023-06-08', through: '2023-06-08' },
    { stage: 'third-place', from: '2023-06-11', through: '2023-06-11' },
    { stage: 'final', from: '2023-06-11', through: '2023-06-11' },
  ],
  groups: [
    { id: 'A', teams: ['Argentina', 'Uzbekistan', 'Guatemala', 'New Zealand'], matchdays: MAY20 },
    { id: 'B', teams: ['USA', 'Ecuador', 'Fiji', 'Slovakia'], matchdays: MAY20 },
    { id: 'C', teams: ['Senegal', 'Japan', 'Israel', 'Colombia'], matchdays: MAY21 },
    { id: 'D', teams: ['Italy', 'Brazil', 'Nigeria', 'Dominican Republic'], matchdays: MAY21 },
    { id: 'E', teams: ['Uruguay', 'Iraq', 'England', 'Tunisia'], matchdays: MAY22 },
    { id: 'F', teams: ['France', 'South Korea', 'Gambia', 'Honduras'], matchdays: MAY22 },
  ],
};

// Official match numbers, Argentina dates and listed home/away order, checked against RSSSF.
// https://fdp.fifa.org/assetspublic/ce89/pdf/CompetitionSummary-Spanish.pdf
// https://www.rsssf.org/tablesw/wyc2023.html
export const YOUTH_WORLD_CUP_2023_GROUP_FIXTURES: readonly GroupFixture[] = [
  { number: 1, group: 'A', round: 1, date: MAY20[0], home: 'Guatemala', away: 'New Zealand' },
  { number: 2, group: 'A', round: 1, date: MAY20[0], home: 'Argentina', away: 'Uzbekistan' },
  { number: 3, group: 'B', round: 1, date: MAY20[0], home: 'USA', away: 'Ecuador' },
  { number: 4, group: 'B', round: 1, date: MAY20[0], home: 'Fiji', away: 'Slovakia' },
  { number: 5, group: 'C', round: 1, date: MAY21[0], home: 'Israel', away: 'Colombia' },
  { number: 6, group: 'C', round: 1, date: MAY21[0], home: 'Senegal', away: 'Japan' },
  { number: 7, group: 'D', round: 1, date: MAY21[0], home: 'Nigeria', away: 'Dominican Republic' },
  { number: 8, group: 'D', round: 1, date: MAY21[0], home: 'Italy', away: 'Brazil' },
  { number: 9, group: 'E', round: 1, date: MAY22[0], home: 'England', away: 'Tunisia' },
  { number: 10, group: 'E', round: 1, date: MAY22[0], home: 'Uruguay', away: 'Iraq' },
  { number: 11, group: 'F', round: 1, date: MAY22[0], home: 'France', away: 'South Korea' },
  { number: 12, group: 'F', round: 1, date: MAY22[0], home: 'Gambia', away: 'Honduras' },
  { number: 13, group: 'A', round: 2, date: MAY20[1], home: 'Uzbekistan', away: 'New Zealand' },
  { number: 14, group: 'A', round: 2, date: MAY20[1], home: 'Argentina', away: 'Guatemala' },
  { number: 15, group: 'B', round: 2, date: MAY20[1], home: 'USA', away: 'Fiji' },
  { number: 16, group: 'B', round: 2, date: MAY20[1], home: 'Ecuador', away: 'Slovakia' },
  { number: 17, group: 'C', round: 2, date: MAY21[1], home: 'Senegal', away: 'Israel' },
  { number: 18, group: 'C', round: 2, date: MAY21[1], home: 'Japan', away: 'Colombia' },
  { number: 19, group: 'D', round: 2, date: MAY21[1], home: 'Italy', away: 'Nigeria' },
  { number: 20, group: 'D', round: 2, date: MAY21[1], home: 'Brazil', away: 'Dominican Republic' },
  { number: 21, group: 'E', round: 2, date: MAY22[1], home: 'Uruguay', away: 'England' },
  { number: 22, group: 'E', round: 2, date: MAY22[1], home: 'Iraq', away: 'Tunisia' },
  { number: 23, group: 'F', round: 2, date: MAY22[1], home: 'France', away: 'Gambia' },
  { number: 24, group: 'F', round: 2, date: MAY22[1], home: 'South Korea', away: 'Honduras' },
  { number: 25, group: 'B', round: 3, date: MAY20[2], home: 'Ecuador', away: 'Fiji' },
  { number: 26, group: 'A', round: 3, date: MAY20[2], home: 'Uzbekistan', away: 'Guatemala' },
  { number: 27, group: 'B', round: 3, date: MAY20[2], home: 'Slovakia', away: 'USA' },
  { number: 28, group: 'A', round: 3, date: MAY20[2], home: 'New Zealand', away: 'Argentina' },
  { number: 29, group: 'D', round: 3, date: MAY21[2], home: 'Brazil', away: 'Nigeria' },
  { number: 30, group: 'C', round: 3, date: MAY21[2], home: 'Colombia', away: 'Senegal' },
  { number: 31, group: 'D', round: 3, date: MAY21[2], home: 'Dominican Republic', away: 'Italy' },
  { number: 32, group: 'C', round: 3, date: MAY21[2], home: 'Japan', away: 'Israel' },
  { number: 33, group: 'E', round: 3, date: MAY22[2], home: 'Iraq', away: 'England' },
  { number: 34, group: 'F', round: 3, date: MAY22[2], home: 'Honduras', away: 'France' },
  { number: 35, group: 'E', round: 3, date: MAY22[2], home: 'Tunisia', away: 'Uruguay' },
  { number: 36, group: 'F', round: 3, date: MAY22[2], home: 'South Korea', away: 'Gambia' },
];

// Host association's published bracket and official match reports, checked against actual RSSSF fixtures.
// https://www.afa.com.ar/es/posts/horarios-confirmados-de-los-partidos-del-mundial-sub-20-argentina-2023
export const YOUTH_WORLD_CUP_2023_KNOCKOUT: readonly KnockoutFixture[] = [
  { number: 37, stage: 'round-of-16', date: '2023-05-30', home: '2A', away: '2C', tie: EXTRA_TIME },
  { number: 38, stage: 'round-of-16', date: '2023-05-30', home: '1B', away: '3A/C/D', tie: EXTRA_TIME },
  { number: 39, stage: 'round-of-16', date: '2023-05-31', home: '1E', away: '2D', tie: EXTRA_TIME },
  { number: 40, stage: 'round-of-16', date: '2023-05-31', home: '1D', away: '3B/E/F', tie: EXTRA_TIME },
  { number: 41, stage: 'round-of-16', date: '2023-05-31', home: '1A', away: '3C/D/E', tie: EXTRA_TIME },
  { number: 42, stage: 'round-of-16', date: '2023-05-31', home: '1C', away: '3A/B/F', tie: EXTRA_TIME },
  { number: 43, stage: 'round-of-16', date: '2023-06-01', home: '2B', away: '2F', tie: EXTRA_TIME },
  { number: 44, stage: 'round-of-16', date: '2023-06-01', home: '1F', away: '2E', tie: EXTRA_TIME },
  { number: 45, stage: 'quarterfinal', date: '2023-06-04', home: 'W38', away: 'W44', tie: EXTRA_TIME },
  { number: 46, stage: 'quarterfinal', date: '2023-06-03', home: 'W37', away: 'W40', tie: EXTRA_TIME },
  { number: 47, stage: 'quarterfinal', date: '2023-06-03', home: 'W42', away: 'W39', tie: EXTRA_TIME },
  { number: 48, stage: 'quarterfinal', date: '2023-06-04', home: 'W43', away: 'W41', tie: EXTRA_TIME },
  { number: 49, stage: 'semifinal', date: '2023-06-08', home: 'W45', away: 'W46', tie: EXTRA_TIME },
  { number: 50, stage: 'semifinal', date: '2023-06-08', home: 'W47', away: 'W48', tie: EXTRA_TIME },
  // Art. 14.4 skips extra time when the bronze match directly precedes the final.
  { number: 51, stage: 'third-place', date: '2023-06-11', home: 'L49', away: 'L50', tie: 'straight-to-penalties' },
  { number: 52, stage: 'final', date: '2023-06-11', home: 'W49', away: 'W50', tie: EXTRA_TIME },
];
