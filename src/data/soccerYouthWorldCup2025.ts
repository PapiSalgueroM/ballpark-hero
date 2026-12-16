type MatchDate = `${number}-${number}-${number}`;
export type YouthWorldCupId = 'u17-2026' | 'u17-2025' | 'u20-2025' | 'u17-2023' | 'u20-2023' | 'u20-2019' | 'u17-2019' | 'u20-2017' | 'u17-2017' | 'u20-2015' | 'u17-2015' | 'u20-2013' | 'u17-2013' | 'u17-2011' | 'u20-2011';
export type YouthWorldCupStage = 'group' | 'round-of-32' | 'round-of-16' | 'quarterfinal' | 'semifinal' | 'third-place' | 'final';
export type YouthWorldCupGroupId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L';
type Matchdays = readonly [MatchDate, MatchDate, MatchDate];

export interface YouthWorldCupGroup {
  readonly id: YouthWorldCupGroupId;
  readonly teams: readonly [string, string, string, string];
  readonly matchdays: Matchdays;
}

export interface YouthWorldCupEdition {
  readonly id: YouthWorldCupId;
  readonly year: number;
  readonly ageGrade: 17 | 20;
  readonly name: string;
  readonly host: string;
  readonly birthYears: readonly [number, number | null];
  readonly requiresFirstYouthFinals?: true;
  readonly automaticPlacesPerGroup: 2;
  readonly bestThirdPlaces: 4 | 8;
  readonly roundOf: 16 | 32;
  readonly knockoutTie: 'extra-time-then-penalties' | 'straight-to-penalties';
  readonly calendar: readonly { stage: YouthWorldCupStage; from: MatchDate; through: MatchDate }[];
  readonly groups: readonly YouthWorldCupGroup[];
}

const SEP27 = ['2025-09-27', '2025-09-30', '2025-10-03'] as const;
const SEP28 = ['2025-09-28', '2025-10-01', '2025-10-04'] as const;
const SEP29 = ['2025-09-29', '2025-10-02', '2025-10-05'] as const;
const NOV3 = ['2025-11-03', '2025-11-06', '2025-11-09'] as const;
const NOV4 = ['2025-11-04', '2025-11-07', '2025-11-10'] as const;
const NOV5 = ['2025-11-05', '2025-11-08', '2025-11-11'] as const;

/** Host-local calendar dates and published draw slots. These describe the competition, without importing its results. */
export const YOUTH_WORLD_CUPS_2025: readonly YouthWorldCupEdition[] = [
  {
    // FIFA U-20 World Cup regulations Arts. 12, 14 and 24, checked against the official schedule,
    // RSSSF match records and Soccer King’s separate account of age eligibility.
    // https://digitalhub.fifa.com/m/26983ccd3059721a/original/Regulations-for-the-FIFA-U20-World-Cup-Chile-2025_EN.pdf
    // https://digitalhub.fifa.com/m/35a71bef3ce6b0a/original/FIFA-U-20-World-Cup-Chile-2025-Match-Schedule.pdf
    // https://www.rsssf.org/tablesw/wyc2025.html
    // https://www.soccer-king.jp/news/japan/national/fixed/2067140.html
    id: 'u20-2025',
    year: 2025,
    ageGrade: 20,
    name: 'U-20 World Cup',
    host: 'Chile',
    birthYears: [2005, 2009],
    automaticPlacesPerGroup: 2,
    bestThirdPlaces: 4,
    roundOf: 16,
    knockoutTie: 'extra-time-then-penalties',
    calendar: [
      { stage: 'group', from: '2025-09-27', through: '2025-10-05' },
      { stage: 'round-of-16', from: '2025-10-07', through: '2025-10-09' },
      { stage: 'quarterfinal', from: '2025-10-11', through: '2025-10-12' },
      { stage: 'semifinal', from: '2025-10-15', through: '2025-10-15' },
      { stage: 'third-place', from: '2025-10-18', through: '2025-10-18' },
      { stage: 'final', from: '2025-10-19', through: '2025-10-19' },
    ],
    groups: [
      { id: 'A', teams: ['Chile', 'New Zealand', 'Japan', 'Egypt'], matchdays: SEP27 },
      { id: 'B', teams: ['South Korea', 'Ukraine', 'Paraguay', 'Panama'], matchdays: SEP27 },
      { id: 'C', teams: ['Brazil', 'Mexico', 'Morocco', 'Spain'], matchdays: SEP28 },
      { id: 'D', teams: ['Italy', 'Australia', 'Cuba', 'Argentina'], matchdays: SEP28 },
      { id: 'E', teams: ['USA', 'New Caledonia', 'France', 'South Africa'], matchdays: SEP29 },
      { id: 'F', teams: ['Colombia', 'Saudi Arabia', 'Norway', 'Nigeria'], matchdays: SEP29 },
    ],
  },
  {
    // FIFA U-17 World Cup regulations Arts. 12, 14 and 24, checked against the official schedule,
    // Al Jazeera and RSSSF match records. The CAF media guide confirms the birth cohort.
    // https://digitalhub.fifa.com/m/5c308779ec05eb77/original/FU17WC25-regulations_EN-1.pdf
    // https://digitalhub.fifa.com/m/414541883e7c2c3b/original/Match-Schedule-FIFA-U-17-World-Cup-Qatar-2025.pdf
    // FIFA U-17 World Cup coverage https://www.aljazeera.com/sports/2025/10/30/fifa-u-17-world-cup-qatar-2025-full-match-schedule-teams-start-format
    // https://www.rsssf.org/tablesw/wc-u17-2025.html
    // https://www.cafonline.com/media/iuipv5oy/caf-u17-media-guide_compressed.pdf#page=30
    id: 'u17-2025',
    year: 2025,
    ageGrade: 17,
    name: 'U-17 World Cup',
    host: 'Qatar',
    // The regulations allow individual lower-age exceptions. Standard entries use the published cohort.
    birthYears: [2008, 2010],
    automaticPlacesPerGroup: 2,
    bestThirdPlaces: 8,
    roundOf: 32,
    knockoutTie: 'straight-to-penalties',
    calendar: [
      { stage: 'group', from: '2025-11-03', through: '2025-11-11' },
      { stage: 'round-of-32', from: '2025-11-14', through: '2025-11-15' },
      { stage: 'round-of-16', from: '2025-11-18', through: '2025-11-18' },
      { stage: 'quarterfinal', from: '2025-11-21', through: '2025-11-21' },
      { stage: 'semifinal', from: '2025-11-24', through: '2025-11-24' },
      { stage: 'third-place', from: '2025-11-27', through: '2025-11-27' },
      { stage: 'final', from: '2025-11-27', through: '2025-11-27' },
    ],
    groups: [
      { id: 'A', teams: ['Qatar', 'Italy', 'South Africa', 'Bolivia'], matchdays: NOV3 },
      { id: 'B', teams: ['Japan', 'Morocco', 'New Caledonia', 'Portugal'], matchdays: NOV3 },
      { id: 'C', teams: ['Senegal', 'Croatia', 'Costa Rica', 'United Arab Emirates'], matchdays: NOV3 },
      { id: 'D', teams: ['Argentina', 'Belgium', 'Tunisia', 'Fiji'], matchdays: NOV3 },
      { id: 'E', teams: ['England', 'Venezuela', 'Haiti', 'Egypt'], matchdays: NOV4 },
      { id: 'F', teams: ['Mexico', 'South Korea', 'Ivory Coast', 'Switzerland'], matchdays: NOV4 },
      { id: 'G', teams: ['Germany', 'Colombia', 'North Korea', 'El Salvador'], matchdays: NOV4 },
      { id: 'H', teams: ['Brazil', 'Honduras', 'Indonesia', 'Zambia'], matchdays: NOV4 },
      { id: 'I', teams: ['USA', 'Burkina Faso', 'Tajikistan', 'Czech Republic'], matchdays: NOV5 },
      { id: 'J', teams: ['Paraguay', 'Uzbekistan', 'Panama', 'Ireland'], matchdays: NOV5 },
      { id: 'K', teams: ['France', 'Chile', 'Canada', 'Uganda'], matchdays: NOV5 },
      { id: 'L', teams: ['Mali', 'New Zealand', 'Austria', 'Saudi Arabia'], matchdays: NOV5 },
    ],
  },
];
