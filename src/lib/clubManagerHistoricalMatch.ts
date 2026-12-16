import { SPAIN_1950_OPENING } from '@/data/clubManagerSpain1950Opening';
import { SPAIN_1950_LEAGUE_CALENDAR } from '@/data/clubManagerSpain1950Calendar';
import { SPAIN_1950_SECOND_ROUND_LINEUPS } from '@/data/clubManagerSpain1950SecondRoundLineups';
import { SPAIN_1950_THIRD_ROUND_LINEUPS } from '@/data/clubManagerSpain1950ThirdRoundLineups';
import { SPAIN_1950_FOURTH_ROUND_LINEUPS } from '@/data/clubManagerSpain1950FourthRoundLineups';
import { SPAIN_1950_FIFTH_ROUND_LINEUPS } from '@/data/clubManagerSpain1950FifthRoundLineups';
import { EUROPEAN_CUP_1960_FINAL } from '@/data/clubManagerEuropeanCup1960Final';
import { EUROPEAN_CUP_1974_FINAL } from '@/data/clubManagerEuropeanCup1974Final';
import { EUROPEAN_CUP_1984_FINAL } from '@/data/clubManagerEuropeanCup1984Final';
import { EUROPEAN_CUP_1992_FINAL } from '@/data/clubManagerEuropeanCup1992Final';
import { keyedRng } from '@/lib/keyedRng';
import { poisson, runShootout } from '@/lib/clubManager';
import { isSimulationWorldId } from '@/lib/simulationWorldId';

const bilbaoId = 'spain-1950-bilbao-madrid';
export interface HistoricalFixture {
  id: string;
  date: string;
  home: string;
  away: string;
  venue?: string;
  competition: string;
  format: 'league' | 'cup-replay' | 'cup-penalties';
  halfGoals: { home: number; away: number };
  start: { minute: 0 | 45; homeGoals: number; awayGoals: number };
}

// Spain's 240 matches produced 726 home goals and 312 away goals.
// https://www.rsssf.org/tabless/spanhist4959.html
// https://www.bdfutbol.com/en/t/trgpp1.html
function spanishFixture({ home, away }: { home: string; away: string }, date: string, round: number): HistoricalFixture {
  const slug = home.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-');
  const bilbao = round === 1 && home === 'Atlético de Bilbao';
  return {
    home, away, date,
    id: bilbao ? bilbaoId : `spain-1950-${round === 1 ? '' : `round-${round}-`}${slug}`,
    ...(bilbao ? { venue: 'San Mamés' } : {}),
    competition: 'Spanish First Division',
    format: 'league',
    halfGoals: { home: 726 / 480, away: 312 / 480 },
    start: { minute: 0, homeGoals: 0, awayGoals: 0 },
  };
}

export const SPAIN_1950_MATCHES = SPAIN_1950_OPENING.fixtures.map(fixture => spanishFixture(fixture, SPAIN_1950_OPENING.date, 1));
function spanishRoundMatches(round: number, verifiedLineups: readonly { home: string; away: string }[]): HistoricalFixture[] {
  return SPAIN_1950_LEAGUE_CALENDAR.filter(day => day.round === round)
    .flatMap(({ date, fixtures }) => fixtures
      .filter(fixture => verifiedLineups.some(lineup => lineup.home === fixture.home && lineup.away === fixture.away))
      .map(fixture => spanishFixture(fixture, date, round)));
}
export const SPAIN_1950_SECOND_ROUND_MATCHES = spanishRoundMatches(2, SPAIN_1950_SECOND_ROUND_LINEUPS);
export const SPAIN_1950_THIRD_ROUND_MATCHES = spanishRoundMatches(3, SPAIN_1950_THIRD_ROUND_LINEUPS);
export const SPAIN_1950_FOURTH_ROUND_MATCHES = spanishRoundMatches(4, SPAIN_1950_FOURTH_ROUND_LINEUPS);
export const SPAIN_1950_FIFTH_ROUND_MATCHES = spanishRoundMatches(5, SPAIN_1950_FIFTH_ROUND_LINEUPS);
export const SPAIN_1950_MATCH = SPAIN_1950_MATCHES.find(fixture => fixture.id === bilbaoId)!;
export const EUROPEAN_CUP_1960_MATCH: HistoricalFixture = {
  id: EUROPEAN_CUP_1960_FINAL.id,
  date: EUROPEAN_CUP_1960_FINAL.date,
  home: EUROPEAN_CUP_1960_FINAL.home,
  away: EUROPEAN_CUP_1960_FINAL.away,
  venue: EUROPEAN_CUP_1960_FINAL.venue,
  competition: 'European Cup final',
  format: 'cup-replay',
  // Both clubs start at the same neutral rate, using 218 goals in 52 matches.
  // https://rsssf.org/ec/ec195960det.html and https://footstat.net/uefa/seasons/1959-60
  halfGoals: { home: 218 / (52 * 4), away: 218 / (52 * 4) },
  start: { minute: 45, ...EUROPEAN_CUP_1960_FINAL.halfTime },
};
export const EUROPEAN_CUP_1974_MATCH: HistoricalFixture = {
  id: EUROPEAN_CUP_1974_FINAL.id,
  date: EUROPEAN_CUP_1974_FINAL.date,
  home: EUROPEAN_CUP_1974_FINAL.home,
  away: EUROPEAN_CUP_1974_FINAL.away,
  venue: EUROPEAN_CUP_1974_FINAL.venue,
  competition: 'European Cup final',
  format: 'cup-replay',
  // The competition's 180 goals across 60 matches give each side 0.75 per half.
  // https://www.uefa.com/uefachampionsleague/history/seasons/1973/statistics/
  // https://footstat.net/uefa/seasons/1973-74
  halfGoals: { home: 180 / (60 * 4), away: 180 / (60 * 4) },
  start: { minute: EUROPEAN_CUP_1974_FINAL.takeoverMinute, ...EUROPEAN_CUP_1974_FINAL.halfTime },
};
export const EUROPEAN_CUP_1984_MATCH: HistoricalFixture = {
  id: EUROPEAN_CUP_1984_FINAL.id,
  date: EUROPEAN_CUP_1984_FINAL.date,
  home: EUROPEAN_CUP_1984_FINAL.home,
  away: EUROPEAN_CUP_1984_FINAL.away,
  venue: EUROPEAN_CUP_1984_FINAL.venue,
  competition: 'European Cup final',
  format: 'cup-penalties',
  // Model a small home-ground advantage for Roma from the period's 165 goals over 59 matches.
  // https://www.uefa.com/uefachampionsleague/history/seasons/1983/statistics/
  // https://footstat.net/uefa/seasons/1983-84
  halfGoals: { home: (165 / (59 * 2)) * 0.45, away: (165 / (59 * 2)) * 0.55 },
  start: { minute: EUROPEAN_CUP_1984_FINAL.takeoverMinute, ...EUROPEAN_CUP_1984_FINAL.halfTime },
};
const wembleyHalfGoals = EUROPEAN_CUP_1992_FINAL.seasonTotals.goals / (EUROPEAN_CUP_1992_FINAL.seasonTotals.matches * 4);
export const EUROPEAN_CUP_1992_MATCH: HistoricalFixture = {
  id: EUROPEAN_CUP_1992_FINAL.id,
  date: EUROPEAN_CUP_1992_FINAL.date,
  home: EUROPEAN_CUP_1992_FINAL.home,
  away: EUROPEAN_CUP_1992_FINAL.away,
  venue: EUROPEAN_CUP_1992_FINAL.venue,
  competition: 'European Cup final',
  format: 'cup-penalties',
  halfGoals: { home: wembleyHalfGoals, away: wembleyHalfGoals },
  start: { minute: EUROPEAN_CUP_1992_FINAL.takeoverMinute, ...EUROPEAN_CUP_1992_FINAL.halfTime },
};
export const HISTORICAL_CUP_FINALS = [EUROPEAN_CUP_1960_MATCH, EUROPEAN_CUP_1974_MATCH, EUROPEAN_CUP_1984_MATCH, EUROPEAN_CUP_1992_MATCH];
const fixtures = [
  ...SPAIN_1950_MATCHES, ...SPAIN_1950_SECOND_ROUND_MATCHES, ...SPAIN_1950_THIRD_ROUND_MATCHES,
  ...SPAIN_1950_FOURTH_ROUND_MATCHES, ...SPAIN_1950_FIFTH_ROUND_MATCHES, ...HISTORICAL_CUP_FINALS,
];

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
  shootout?: { home: number; away: number };
};

export function beginHistoricalMatch(seed: string, managed: Side, fixture = SPAIN_1950_MATCH): HistoricalMatch {
  return { version: 1, fixtureId: fixture.id, seed, managed, halves: [] };
}

const weight = { balanced: [1, 1], attack: [1.3, 1.25], defend: [0.72, 0.64] } as const;

function simulateHalf(match: HistoricalMatch, fixture: HistoricalFixture, index: number, tactic: HistoricalTactic): Half {
  const [own, opponent] = weight[tactic];
  const rate = fixture.halfGoals;
  const lengthFactor = fixture.format !== 'league' && index === 1 ? 2 / 3 : 1;
  const home = poisson(rate.home * (match.managed === 'home' ? own : opponent) * lengthFactor, keyedRng(`${match.seed}|${match.fixtureId}|${index}|home`));
  const away = poisson(rate.away * (match.managed === 'away' ? own : opponent) * lengthFactor, keyedRng(`${match.seed}|${match.fixtureId}|${index}|away`));
  return { tactic, home, away };
}

export function historicalMatchProgress(match: HistoricalMatch, fixture: HistoricalFixture) {
  let home = fixture.start.homeGoals;
  let away = fixture.start.awayGoals;
  for (const half of match.halves) { home += half.home; away += half.away; }
  const played = match.halves.length;
  if (fixture.format === 'league') {
    return { home, away, label: ['Kickoff', 'Half-time', 'Full-time'][played],
      next: ['Play first half', 'Play second half'][played] };
  }
  if (played === 0) return { home, away, label: 'Half-time', next: 'Play second half' };
  if (played === 1 && home === away) return { home, away, label: 'Level after 90 minutes', next: 'Play extra time' };
  if (fixture.format === 'cup-penalties' && played === 2 && home === away) {
    return { home, away, label: match.shootout ? 'After penalties' : 'Level after extra time',
      next: match.shootout ? undefined : 'Play shootout' };
  }
  return { home, away, label: played === 1 ? 'Full-time' : home === away ? 'Replay required' : 'After extra time', next: undefined };
}

export function playHistoricalPeriod(match: HistoricalMatch, period: number, tactic: HistoricalTactic): HistoricalMatch | null {
  const fixture = fixtures.find(entry => entry.id === match.fixtureId);
  if (!fixture || period >= 2 || match.halves.length !== period || !tactics.includes(tactic) || !historicalMatchProgress(match, fixture).next) return null;
  return { ...match, halves: [...match.halves, simulateHalf(match, fixture, period, tactic)] };
}

export function playHistoricalShootout(match: HistoricalMatch): HistoricalMatch | null {
  const fixture = fixtures.find(entry => entry.id === match.fixtureId);
  if (!fixture || historicalMatchProgress(match, fixture).next !== 'Play shootout') return null;
  const random = keyedRng(`${match.seed}|${fixture.id}|shootout`);
  const teams = { takers: [], keeperRating: null };
  const result = runShootout({ mine: teams, theirs: teams, myFirst: random() < 0.5 }, random);
  return { ...match, shootout: { home: result.mine, away: result.theirs } };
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
    if (match.shootout !== undefined) {
      const expected = playHistoricalShootout(replay)?.shootout;
      if (!expected || !match.shootout || match.shootout.home !== expected.home || match.shootout.away !== expected.away) return null;
    }
    return match;
  } catch {
    return null;
  }
}
