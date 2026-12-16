import type { YouthWorldCupEdition, YouthWorldCupStage } from './soccerYouthWorldCup2025';

const MAY23 = ['2019-05-23', '2019-05-26', '2019-05-29'] as const;
const MAY24 = ['2019-05-24', '2019-05-27', '2019-05-30'] as const;
const MAY25 = ['2019-05-25', '2019-05-28', '2019-05-31'] as const;
const EXTRA_TIME = 'extra-time-then-penalties';

export const YOUTH_WORLD_CUP_2019: YouthWorldCupEdition = {
  id: 'u20-2019',
  year: 2019,
  ageGrade: 20,
  name: 'U-20 World Cup',
  host: 'Poland',
  birthYears: [1999, 2003],
  automaticPlacesPerGroup: 2,
  bestThirdPlaces: 4,
  roundOf: 16,
  knockoutTie: EXTRA_TIME,
  calendar: [
    { stage: 'group', from: '2019-05-23', through: '2019-05-31' },
    { stage: 'round-of-16', from: '2019-06-02', through: '2019-06-04' },
    { stage: 'quarterfinal', from: '2019-06-07', through: '2019-06-08' },
    { stage: 'semifinal', from: '2019-06-11', through: '2019-06-11' },
    { stage: 'third-place', from: '2019-06-14', through: '2019-06-14' },
    { stage: 'final', from: '2019-06-15', through: '2019-06-15' },
  ],
  groups: [
    { id: 'A', teams: ['Poland', 'Colombia', 'Tahiti', 'Senegal'], matchdays: MAY23 },
    { id: 'B', teams: ['Mexico', 'Italy', 'Japan', 'Ecuador'], matchdays: MAY23 },
    { id: 'C', teams: ['Honduras', 'New Zealand', 'Uruguay', 'Norway'], matchdays: MAY24 },
    { id: 'D', teams: ['Qatar', 'Nigeria', 'Ukraine', 'USA'], matchdays: MAY24 },
    { id: 'E', teams: ['Panama', 'Mali', 'France', 'Saudi Arabia'], matchdays: MAY25 },
    { id: 'F', teams: ['Portugal', 'South Korea', 'Argentina', 'South Africa'], matchdays: MAY25 },
  ],
};

type MatchDate = YouthWorldCupEdition['calendar'][number]['from'];
type KnockoutStage = Exclude<YouthWorldCupStage, 'group' | 'round-of-32'>;
const KNOCKOUT_SLOTS = [
  [37, 'round-of-16', '2019-06-02', '1B', '3A/C/D'],
  [38, 'round-of-16', '2019-06-02', '2A', '2C'],
  [39, 'round-of-16', '2019-06-03', '1A', '3C/D/E'],
  [40, 'round-of-16', '2019-06-03', '1C', '3A/B/F'],
  [41, 'round-of-16', '2019-06-03', '1D', '3B/E/F'],
  [42, 'round-of-16', '2019-06-04', '2B', '2F'],
  [43, 'round-of-16', '2019-06-04', '1E', '2D'],
  [44, 'round-of-16', '2019-06-04', '1F', '2E'],
  [45, 'quarterfinal', '2019-06-07', 'W38', 'W41'],
  [46, 'quarterfinal', '2019-06-07', 'W37', 'W44'],
  [47, 'quarterfinal', '2019-06-08', 'W43', 'W40'],
  [48, 'quarterfinal', '2019-06-08', 'W42', 'W39'],
  [49, 'semifinal', '2019-06-11', 'W45', 'W46'],
  [50, 'semifinal', '2019-06-11', 'W47', 'W48'],
  [51, 'third-place', '2019-06-14', 'L49', 'L50'],
  [52, 'final', '2019-06-15', 'W49', 'W50'],
] as const satisfies readonly (readonly [number, KnockoutStage, MatchDate, string, string])[];

// The third-place match preceded the final by a day, so it also uses extra time.
export const YOUTH_WORLD_CUP_2019_KNOCKOUT = KNOCKOUT_SLOTS.map(([number, stage, date, home, away]) => ({
  number, stage, date, home, away, tie: EXTRA_TIME,
} as const));
