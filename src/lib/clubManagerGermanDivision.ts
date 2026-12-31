import { GERMAN_OPENING_ROSTERS, type BroadRole, type GermanOpeningClub } from '@/data/clubManagerGermanOpening';
import { keyedRng } from '@/lib/keyedRng';
import { shuffled } from '@/lib/keyedShuffle';
import { roundRobinRounds, standingsOf } from '@/lib/season/core';
import { poissonGoals } from '@/lib/soccerInternational';

type Random = () => number;
const groups = ['GK', 'DEF', 'MID', 'ATT'] as const;
const shapes = ['4-4-2', '4-3-3', '3-5-2', '5-3-2', '4-5-1', '5-4-1', '3-4-3'];
const points = { win: 3, draw: 1, loss: 0 };
const route = roundRobinRounds(18);
const goalsWeight: Record<BroadRole, number> = { GK: 0, DEF: 0.42, MID: 1.3, ATT: 3.4 };

export interface GermanDivisionPlayer {
  name: string;
  role: BroadRole;
  age: number;
  rating: number;
  starts: number;
  goals: number;
}
interface Goal { minute: number; club: string; name: string }
interface Game {
  home: string; away: string; hg: number; ag: number;
  homeXI: string[]; awayXI: string[]; goals: Goal[];
}

export function germanOpeningTeam(source: GermanOpeningClub, year: number, seed: number) {
  const key = JSON.stringify(['german-opener-v1', year, seed, source.club]);
  const previous = source.previous;
  const base = previous === 'down' ? 71 : previous === 'up' ? 61 : 69 - 0.45 * previous;
  const strength = base + keyedRng(key)() * 4 - 2;
  const players = source.players.map(([name, birth, role, usd]): GermanDivisionPlayer => {
    const random = keyedRng(key + name);
    const age = year - birth - 1;
    const peak = role === 'GK' ? 31 : role === 'DEF' ? 29 : 27;
    const ageCost = Math.max(0, Math.abs(peak - age) - 4) * 0.7;
    // Ability is modelled. No recorded valuation is a neutral input.
    const evidence = usd ? Math.min(5, Math.log2(1 + usd / 1000000)) : 0;
    const rating = Math.round(Math.min(86, Math.max(45, strength + evidence + (random() + random() - 1) * 9 - ageCost)));
    return { name, role, age, rating, starts: 0, goals: 0 };
  });
  const choices = shapes.filter(s => [1, ...s.split('-').map(Number)].every((n, i) =>
    players.filter(p => p.role === groups[i]).length >= n));
  const formation = choices[Math.floor(keyedRng(key + '|shape')() * choices.length)];
  return { club: source.club, players, formation };
}

function teamSheet(team: ReturnType<typeof germanOpeningTeam>, random: Random) {
  const counts = [1, ...team.formation.split('-').map(Number)];
  const options = team.players.map(p => ({ p, form: p.rating + (random() + random() - 1) * 8 }));
  options.sort((a, b) => b.form - a.form);
  const xi = groups.flatMap((group, i) => options.filter(o => o.p.role === group).slice(0, counts[i]).map(o => o.p));
  for (const p of xi) p.starts++;
  const rating = (weights: Record<BroadRole, number>) =>
    xi.reduce((s, p) => s + p.rating * weights[p.role], 0) / xi.reduce((s, p) => s + weights[p.role], 0);
  return {
    club: team.club, xi,
    attack: rating({ GK: 0, DEF: 0.3, MID: 1, ATT: 1.6 }),
    defence: rating({ GK: 2, DEF: 1.4, MID: 0.6, ATT: 0.1 }),
  };
}

function scorers(side: ReturnType<typeof teamSheet>, count: number, random: Random) {
  const weights = side.xi.map(p => goalsWeight[p.role] * Math.exp((p.rating - 65) / 14));
  const sum = weights.reduce((a, b) => a + b, 0);
  return Array.from({ length: count }, (): Goal => {
    let pick = random() * sum;
    const player = side.xi.find((_, i) => (pick -= weights[i]) < 0) ?? side.xi[side.xi.length - 1];
    player.goals++;
    return { minute: 1 + Math.floor(random() * 90), club: side.club, name: player.name };
  });
}

// Low-score correction (Dixon-Coles, rho = -0.11). Move equal probability
// mass from each one-goal win to 0-0 and 1-1, preserving both goal means.
function score(home: number, away: number, random: Random): [number, number] {
  const hg = poissonGoals(home, random), ag = poissonGoals(away, random);
  if (hg + ag === 1 && random() < 0.11 * (hg ? away : home)) {
    const level = random() < 0.5 ? 0 : 1;
    return [level, level];
  }
  return [hg, ag];
}

// Only play the completed rounds. The order never depends on real final positions,
// the order the manager opens screens, or the random stream of the parent career.
export function germanDivisionAt(year: number, seed: number, completed: number) {
  if (!Number.isSafeInteger(year) || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff
    || !Number.isInteger(completed) || completed < 0 || completed > 34) return null;
  const field = GERMAN_OPENING_ROSTERS[year];
  if (!field || field.length !== 18) return null;
  const key = JSON.stringify(['german-second-v1', year, seed]);
  const teams = shuffled(field, keyedRng(key)).map(club => germanOpeningTeam(club, year, seed));
  if (teams.some(t => !t.formation)) return null;
  const rounds: [number, number, number, number][][] = [];
  const reports: Game[][] = [];
  for (const [i, matches] of route.slice(0, completed).entries()) {
    const games: Game[] = [];
    const results: [number, number, number, number][] = [];
    for (const [h, a] of matches) {
      const rng = keyedRng(key + '|' + i + '|' + h + '|' + a);
      const home = teamSheet(teams[h], rng);
      const away = teamSheet(teams[a], rng);
      const [hg, ag] = score(1.49 * Math.exp((home.attack - away.defence) / 26),
        1.18 * Math.exp((away.attack - home.defence) / 26), rng);
      const goals = [...scorers(home, hg, rng), ...scorers(away, ag, rng)].sort((x, y) => x.minute - y.minute);
      games.push({ home: home.club, away: away.club, hg, ag, goals,
        homeXI: home.xi.map(p => p.name), awayXI: away.xi.map(p => p.name) });
      results.push([h, a, hg, ag]);
    }
    reports.push(games);
    rounds.push(results);
  }
  const table = standingsOf(rounds, 18, points, completed).map(row => ({ ...row, ...teams[row.slot] }));
  // Equal records display alphabetically. Never decide a promotion on that fallback.
  table.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf
    || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0));
  return { year, completed, table, reports };
}
