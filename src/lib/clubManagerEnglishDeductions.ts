import type { EflSummer } from './clubManagerEfl';
import type { LeagueFinish } from './clubManagerLeagueFinish';

type Row = LeagueFinish['table'][number];
type Ruling = { tier: number; day: number; club: string; points: number; reason: string; until?: number };

// Only the effective part of each decision. See clubManagerEnglishScores.py
// for the source dates. An appeal can replace an award without stacking it.
const rulings: Ruling[] = [
  { tier: 2, day: 20210922, club: 'Derby County', points: 12, reason: 'entering administration' },
  { tier: 2, day: 20211116, club: 'Derby County', points: 9, reason: 'breaking financial rules' },
  { tier: 2, day: 20211117, club: 'Reading', points: 6, reason: 'breaking financial rules' },
  { tier: 5, day: 20230301, club: 'Gateshead', points: 1, reason: 'fielding an ineligible player' },
  { tier: 2, day: 20230320, club: 'Wigan Athletic', points: 3, reason: 'paying players late' },
  { tier: 2, day: 20230404, club: 'Reading', points: 6, reason: 'breaking budget rules' },
  // The May 2023 decisions were both for the following season.
  { tier: 3, day: 20230701, club: 'Wigan Athletic', points: 8, reason: 'missing wage payments and a required deposit' },
  { tier: 3, day: 20230816, club: 'Reading', points: 1, reason: 'paying players late' },
  { tier: 5, day: 20230823, club: 'Southend United', points: 10, reason: 'missing a tax payment deadline' },
  { tier: 3, day: 20230913, club: 'Reading', points: 3, reason: 'missing a required wage deposit' },
  { tier: 1, day: 20231117, until: 20240226, club: 'Everton', points: 10, reason: 'breaking spending rules' },
  { tier: 1, day: 20240226, club: 'Everton', points: 6, reason: 'breaking spending rules. An appeal cut the penalty from 10' },
  { tier: 3, day: 20240227, club: 'Reading', points: 2, reason: 'late tax payments' },
  { tier: 1, day: 20240318, club: 'Nottingham Forest', points: 4, reason: 'breaking spending rules' },
  { tier: 1, day: 20240408, club: 'Everton', points: 2, reason: 'a second breach of spending rules' },
  { tier: 2, day: 20251024, club: 'Sheffield Wednesday', points: 12, reason: 'entering administration' },
  { tier: 2, day: 20251201, club: 'Sheffield Wednesday', points: 6, reason: 'missing payments' },
  { tier: 2, day: 20260205, club: 'Leicester City', points: 6, reason: 'breaking spending rules' },
  { tier: 2, day: 20260424, club: 'West Brom', points: 2, reason: 'breaking spending rules' },
  { tier: 2, day: 20260701, club: 'Southampton', points: 4, reason: 'filming other clubs in training without permission' },
];

// The April 2024 agreement takes effect on United's next EFL season.
// Look at the leagues they actually played in, including after relegation.
// The other two points were suspended. No extra flag goes into the save.
function firstEflReturn(season: number, history?: EflSummer) {
  for (let year = season - 1; year >= 5; year--) {
    const leagues = history?.leagues;
    if (!leagues || leagues.length !== 5 || leagues.slice(1, 4).some(l => l.table.some(t => t.club === 'Sheffield United'))) return false;
    history = history?.previous;
  }
  return season >= 5;
}

export function englishRulings(tier: number, season: number, day: number, history?: EflSummer) {
  const start = (2019 + season) * 10000 + 701;
  if (day < start || day >= start + 10000) return [];
  const active = rulings.filter(r => r.tier === tier && r.day >= start && r.day <= day && (!r.until || day < r.until));
  if (tier >= 2 && tier <= 4 && firstEflReturn(season, history)) {
    active.push({ tier, day: start, club: 'Sheffield United', points: 2, reason: 'late payments to other clubs' });
  }
  return active;
}

// Live tables and summer replay both derive points from the raw match record.
// Keep in-game financial hearings separate and never modify a saved row.
export function englishPoints<T extends Row>(rows: readonly T[], tier: number, season: number, day: number, history?: EflSummer): T[] {
  const penalties: Pick<Ruling, 'club' | 'points'>[] = tier === 2 && season === 1 ? [{ club: 'Sheffield Wednesday', points: 6 }]
    : tier === 5 && season === 2 ? [{ club: 'Dover Athletic', points: 12 }]
    : englishRulings(tier, season, day, history);
  return rows.map(t => {
    const points = penalties.reduce((sum, r) => sum + (r.club === t.club ? r.points : 0), 0);
    return points ? { ...t, pts: 3 * t.w + t.d - (t.financialRuling?.deduction ?? 0) - points } : t;
  });
}
