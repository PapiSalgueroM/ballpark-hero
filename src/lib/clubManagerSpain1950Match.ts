import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { keyedRng } from '@/lib/keyedRng';
import { poisson } from '@/lib/clubManager';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

const bilbaoId = 'spain-1950-bilbao-madrid';
export const SPAIN_1950_MATCHES = SPAIN_1950_OPENING.fixtures.map(fixture => ({
  ...fixture,
  id: fixture.home === 'Atlético de Bilbao' ? bilbaoId
    : 'spain-1950-' + fixture.home.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-'),
  date: SPAIN_1950_OPENING.date,
}));
export type Spain1950Fixture = typeof SPAIN_1950_MATCHES[number];
export const SPAIN_1950_MATCH = SPAIN_1950_MATCHES.find(fixture => fixture.id === bilbaoId)!;
export const SPAIN_1950_MATCH_SAVE = 'dukb-cm-historical-match-v1';

export function spain1950MatchSaveKey(fixture: Spain1950Fixture): string {
  return fixture.id === bilbaoId ? SPAIN_1950_MATCH_SAVE : `${SPAIN_1950_MATCH_SAVE}:${fixture.id}`;
}

const tactics = ['balanced', 'attack', 'defend'] as const;
export type HistoricalTactic = typeof tactics[number];
type Side = 'home' | 'away';
type Half = { tactic: HistoricalTactic; home: number; away: number };

export type Spain1950Match = {
  version: 1;
  fixtureId: typeof SPAIN_1950_MATCH.id;
  seed: string;
  managed: Side;
  halves: Half[];
};

export function beginSpain1950Match(seed: string, managed: Side, fixture = SPAIN_1950_MATCH): Spain1950Match {
  return { version: 1, fixtureId: fixture.id, seed, managed, halves: [] };
}

// 726 home and 312 away goals in 240 matches, divided across two halves.
// https://www.rsssf.org/tabless/spanhist4959.html
// https://www.bdfutbol.com/en/t/trgpp1.html
const rate = { home: 726 / 480, away: 312 / 480 };
const weight = { balanced: [1, 1], attack: [1.3, 1.25], defend: [0.72, 0.64] } as const;

function simulateHalf(match: Spain1950Match, index: number, tactic: HistoricalTactic): Half {
  const [own, opponent] = weight[tactic];
  const home = poisson(rate.home * (match.managed === 'home' ? own : opponent), keyedRng(`${match.seed}|${match.fixtureId}|${index}|home`));
  const away = poisson(rate.away * (match.managed === 'away' ? own : opponent), keyedRng(`${match.seed}|${match.fixtureId}|${index}|away`));
  return { tactic, home, away };
}

export function playSpain1950Half(match: Spain1950Match, half: number, tactic: HistoricalTactic): Spain1950Match | null {
  if (match.halves.length !== half || half >= 2 || !tactics.includes(tactic)) return null;
  return { ...match, halves: [...match.halves, simulateHalf(match, half, tactic)] };
}

export function readSpain1950Match(raw: string, fixture?: Spain1950Fixture): Spain1950Match | null {
  try {
    const match = JSON.parse(raw) as Spain1950Match;
    if (match?.version !== 1 || !SPAIN_1950_MATCHES.some(entry => entry.id === match.fixtureId)
      || (fixture && fixture.id !== match.fixtureId) || !isSimulationWorldId(match.seed)
      || (match.managed !== 'home' && match.managed !== 'away') || !Array.isArray(match.halves) || match.halves.length > 2) return null;
    for (const [index, half] of match.halves.entries()) {
      if (!half || !tactics.includes(half.tactic)) return null;
      const expected = simulateHalf(match, index, half.tactic);
      if (half.home !== expected.home || half.away !== expected.away) return null;
    }
    return match;
  } catch {
    return null;
  }
}
