import type { SettleableTie } from './worldCompetition';
import { uclTieOutcome } from './uclTieRule';
import { germanTableOrder } from './clubManagerGermanPlaces';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';

export function historicGermanRules(year: number) {
  return { direct: year < 2008 ? 3 : 2, playoff: year >= 2008, awayGoals: year >= 2008 && year < 2021 };
}

export type GermanField = LeagueFinish;

// Every fixture must have been played once at either ground. A table alone
// cannot identify the playoff clubs if the score ledger is incomplete.
export function checkedGermanFinish(field: GermanField, key: string, boundaries: readonly number[]) {
  if (!completeLeagueFinish(field, 18)) return null;
  const { table, results } = field;
  const order = germanTableOrder(table, results, { key, boundaries });
  return boundaries.some(position => order.tied.has(position)) ? null : order;
}

export function germanRace(year: number, seed: number, top: GermanField, second: GermanField) {
  if (!Number.isSafeInteger(year) || year < 2005 || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
  const { direct, playoff, awayGoals } = historicGermanRules(year);
  const key = year + '|' + seed;
  const a = checkedGermanFinish(top, 'top|' + key, playoff ? [15, 16] : [15]);
  const b = checkedGermanFinish(second, 'second|' + key, playoff ? [2, 3] : [3]);
  if (!a || !b || new Set([...top.clubs, ...second.clubs]).size !== 36) return null;
  return {
    year, awayGoals,
    top: [...top.clubs], second: [...second.clubs],
    up: b.table.slice(0, direct).map(t => t.club),
    down: a.table.slice(-direct).map(t => t.club),
    tie: playoff ? { home: a.table[15].club, away: b.table[2].club } : null,
    deciders: [...a.deciders, ...b.deciders],
  };
}

export function germanExchange(race: NonNullable<ReturnType<typeof germanRace>>, result?: SettleableTie) {
  const down = [...race.down], up = [...race.up];
  if (race.tie) {
    if (!result?.leg1 || !result.leg2 || result.home !== race.tie.home || result.away !== race.tie.away
      || ![result.home, result.away].includes(result.winner ?? '')
      || ![result.leg1, result.leg2].every(s => [s.homeGoals, s.awayGoals].every(n => Number.isSafeInteger(n) && n >= 0))) return null;
    const outcome = uclTieOutcome(result, race.awayGoals);
    if (outcome.homeAgg !== result.homeGoals || outcome.awayAgg !== result.awayGoals
      || (outcome.winner === null ? !result.pens : !!result.pens || result.winner !== result[outcome.winner])) return null;
    if (result.winner === result.away) {
      down.push(result.home);
      up.push(result.away);
    }
  } else if (result) return null;
  const top = [...race.top.filter(n => !down.includes(n)), ...up];
  const second = [...race.second.filter(n => !up.includes(n)), ...down];
  if (top.length !== 18 || second.length !== 18 || new Set([...top, ...second]).size !== 36) return null;
  return { top, second, up, down };
}
