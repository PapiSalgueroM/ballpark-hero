import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { EUROPEAN_CUP_1960_FINAL } from '@/data/clubManagerEuropeanCup1960Final';
import { keyedRng } from '@/lib/keyedRng';
import { poisson } from '@/lib/clubManager';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

const bilbaoId = 'spain-1950-bilbao-madrid';
export interface HistoricalFixture {
  id: string;
  date: string;
  home: string;
  away: string;
  venue?: string;
  competition: string;
  format: 'spain-1950' | 'european-cup-1960';
  start: { minute: 0 | 45; homeGoals: number; awayGoals: number };
}

export const SPAIN_1950_MATCHES: HistoricalFixture[] = SPAIN_1950_OPENING.fixtures.map(fixture => ({
  ...fixture,
  id: fixture.home === 'Atlético de Bilbao' ? bilbaoId
    : 'spain-1950-' + fixture.home.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-'),
  date: SPAIN_1950_OPENING.date,
  ...(fixture.home === 'Atlético de Bilbao' ? { venue: 'San Mamés' } : {}),
  competition: 'Spanish First Division',
  format: 'spain-1950',
  start: { minute: 0, homeGoals: 0, awayGoals: 0 },
}));
export const SPAIN_1950_MATCH = SPAIN_1950_MATCHES.find(fixture => fixture.id === bilbaoId)!;
export const EUROPEAN_CUP_1960_MATCH: HistoricalFixture = {
  id: EUROPEAN_CUP_1960_FINAL.id,
  date: EUROPEAN_CUP_1960_FINAL.date,
  home: EUROPEAN_CUP_1960_FINAL.home,
  away: EUROPEAN_CUP_1960_FINAL.away,
  venue: EUROPEAN_CUP_1960_FINAL.venue,
  competition: 'European Cup final',
  format: 'european-cup-1960',
  start: { minute: 45, ...EUROPEAN_CUP_1960_FINAL.halfTime },
};
const fixtures = [...SPAIN_1950_MATCHES, EUROPEAN_CUP_1960_MATCH];

export const SPAIN_1950_MATCH_SAVE = 'dukb-cm-historical-match-v1';
export function historicalMatchSaveKey(fixture: HistoricalFixture): string {
  return fixture.id === bilbaoId ? SPAIN_1950_MATCH_SAVE : `${SPAIN_1950_MATCH_SAVE}:${fixture.id}`;
}

const tactics = ['balanced', 'attack', 'defend'] as const;
export type HistoricalTactic = typeof tactics[number];
type Side = 'home' | 'away';
type Half = { tactic: HistoricalTactic; home: number; away: number };

export type HistoricalMatch = {
  version: 1;
  fixtureId: string;
  seed: string;
  managed: Side;
  halves: Half[];
};

export function beginHistoricalMatch(seed: string, managed: Side, fixture = SPAIN_1950_MATCH): HistoricalMatch {
  return { version: 1, fixtureId: fixture.id, seed, managed, halves: [] };
}

// 726 home and 312 away goals in 240 matches, divided across two halves.
// https://www.rsssf.org/tabless/spanhist4959.html
// https://www.bdfutbol.com/en/t/trgpp1.html
const spanishRate = { home: 726 / 480, away: 312 / 480 };
// The 1959/60 cup averaged 218 goals in 52 matches. Split that rate equally at neutral Hampden.
// https://rsssf.org/ec/ec195960det.html
// https://footstat.net/uefa/seasons/1959-60
const europeanRate = 218 / (52 * 4);
const weight = { balanced: [1, 1], attack: [1.3, 1.25], defend: [0.72, 0.64] } as const;

function simulateHalf(match: HistoricalMatch, fixture: HistoricalFixture, index: number, tactic: HistoricalTactic): Half {
  const [own, opponent] = weight[tactic];
  const rate = fixture.format === 'spain-1950' ? spanishRate : { home: europeanRate, away: europeanRate };
  const lengthFactor = fixture.format === 'european-cup-1960' && index === 1 ? 2 / 3 : 1;
  const home = poisson(rate.home * (match.managed === 'home' ? own : opponent) * lengthFactor, keyedRng(`${match.seed}|${match.fixtureId}|${index}|home`));
  const away = poisson(rate.away * (match.managed === 'away' ? own : opponent) * lengthFactor, keyedRng(`${match.seed}|${match.fixtureId}|${index}|away`));
  return { tactic, home, away };
}

export function historicalMatchProgress(match: HistoricalMatch, fixture: HistoricalFixture) {
  let home = fixture.start.homeGoals;
  let away = fixture.start.awayGoals;
  for (const half of match.halves) { home += half.home; away += half.away; }
  const played = match.halves.length;
  if (fixture.format === 'spain-1950') {
    return { home, away, label: ['Kickoff', 'Half-time', 'Full-time'][played],
      next: ['Play first half', 'Play second half'][played] };
  }
  if (played === 0) return { home, away, label: 'Half-time', next: 'Play second half' };
  if (played === 1 && home === away) return { home, away, label: 'Level after 90 minutes', next: 'Play extra time' };
  return { home, away, label: played === 1 ? 'Full-time' : home === away ? 'Replay required' : 'After extra time', next: undefined };
}

export function playHistoricalPeriod(match: HistoricalMatch, period: number, tactic: HistoricalTactic): HistoricalMatch | null {
  const fixture = fixtures.find(entry => entry.id === match.fixtureId);
  if (!fixture || match.halves.length !== period || !tactics.includes(tactic) || !historicalMatchProgress(match, fixture).next) return null;
  return { ...match, halves: [...match.halves, simulateHalf(match, fixture, period, tactic)] };
}

export function readHistoricalMatch(raw: string, fixture?: HistoricalFixture): HistoricalMatch | null {
  try {
    const match = JSON.parse(raw) as HistoricalMatch;
    const reference = fixtures.find(entry => entry.id === match?.fixtureId);
    if (match?.version !== 1 || !reference
      || (fixture && fixture.id !== match.fixtureId) || !isSimulationWorldId(match.seed)
      || (match.managed !== 'home' && match.managed !== 'away') || !Array.isArray(match.halves) || match.halves.length > 2) return null;
    let replay = beginHistoricalMatch(match.seed, match.managed, reference);
    for (const [index, half] of match.halves.entries()) {
      if (!half || !tactics.includes(half.tactic)) return null;
      const next = playHistoricalPeriod(replay, index, half.tactic);
      const expected = next?.halves[index];
      if (!next || half.home !== expected?.home || half.away !== expected.away) return null;
      replay = next;
    }
    return match;
  } catch {
    return null;
  }
}
