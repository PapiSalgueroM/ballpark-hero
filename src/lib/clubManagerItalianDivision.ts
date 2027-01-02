import { ITALIAN_OPENING_2010, type ItalianRole } from '@/data/clubManagerItalianOpening';
import { italianChangeDue2010, italianLoanReturns2010, italianSquad2010, validItalianSeed } from './clubManagerItalianRoster';
import { italianOpeningField } from './clubManagerItalianSlot';
import { sortedTable, type CustomClubSpec } from './clubManager';
import type { LeagueFinish } from './clubManagerLeagueFinish';
import { italianMovement2010, italianPlayoffs2010, italianSecondOrder2010, italianWinner2010, type ItalianTies2010 } from './clubManagerItalianMovement';
import { keyedRng } from './keyedRng';
import { shuffled } from './keyedShuffle';
import { roundRobinRounds, standingsOf } from './season/core';
import { poissonGoals } from './soccerInternational';

type Random = () => number;
interface Player {
  name: string;
  worldRosterKey: string;
  registered: boolean;
  role: ItalianRole;
  rating: number;
  starts: number;
  subApps: number;
  minutes: number;
  goals: number;
}
interface Club { club: string; players: Player[] }
interface Change { out: string; on: string; minute: number }
interface Goal { club: string; name: string; minute: number }
const rounds = roundRobinRounds(22);
const roles = ['GK', 'DEF', 'MID', 'ATT'] as const;
const goalOdds = { GK: 0, DEF: 0.37, MID: 1.25, ATT: 3.6 };
const shapes = [[1, 4, 4, 2], [1, 4, 3, 3], [1, 3, 5, 2], [1, 4, 5, 1]];

// A player's earlier appearances stay with the club that earned them.
// Only current registrations can make the next XI or come off the bench.
function register(team: Club, seed: number, round: number) {
  const active = italianSquad2010(team.club, seed, round);
  if (!active) return false;
  const present = new Set(active.map(p => p.worldRosterKey));
  const previous = new Set(team.players.map(p => p.worldRosterKey));
  if (present.size !== active.length || !shapes.some(shape =>
    roles.every((role, i) => active.filter(p => p.role === role).length >= shape[i]))) return false;
  for (const p of team.players) p.registered = present.has(p.worldRosterKey);
  for (const p of active) {
    if (previous.has(p.worldRosterKey)) continue;
    team.players.push({ name: p.n, role: p.role, rating: p.r, worldRosterKey: p.worldRosterKey, registered: true,
      starts: 0, minutes: 0, subApps: 0, goals: 0 });
  }
  return true;
}

// Consume the original two form draws per source slot, including vacancies.
// Give late arrivals a keyed draw so replacing an unused reserve cannot
// change the opponent, the tactical plan or the score stream.
const slots = new Map(ITALIAN_OPENING_2010.map(t => [t.club, t.players.map(([name]) => name)]));
function select(team: Club, rng: Random, fixture: string) {
  const form = new Map(slots.get(team.club)!.map(name => [name, rng() + rng() - 1]));
  const pool = team.players.filter(p => p.registered).map(p => {
    let roll = form.get(p.name);
    if (roll === undefined) {
      const arrival = keyedRng(fixture + '|arrival|' + p.worldRosterKey);
      roll = arrival() + arrival() - 1;
    }
    return { p, form: p.rating + roll * (p.role === 'GK' ? 6 : 11) };
  })
    .sort((a, b) => b.form - a.form).map(a => a.p);
  const available = shapes.filter(s => roles.every((role, i) => pool.filter(p => p.role === role).length >= s[i]));
  const preferred = shapes[Math.floor(rng() * shapes.length)];
  const shape = available.includes(preferred) ? preferred : available[0];
  const xi = roles.flatMap((role, i) => pool.filter(p => p.role === role).slice(0, shape[i]));
  const bench = pool.filter(p => !xi.includes(p));
  const active = xi.slice();
  const changes: Change[] = [];
  const plan = [53 + Math.floor(rng() * 12), 66 + Math.floor(rng() * 10), 77 + Math.floor(rng() * 12)];
  // Three substitutes in 2010. A substitute cannot be used twice.
  for (const minute of plan) {
    if (rng() < 0.09) continue;
    const options = xi.filter(p => p.role !== 'GK' && active.includes(p) && bench.some(b => b.role === p.role));
    const pick = rng();
    if (!options.length) continue;
    const off = options[Math.floor(pick * options.length)];
    const [on] = bench.splice(bench.findIndex(p => p.role === off.role), 1);
    active[active.indexOf(off)] = on;
    changes.push({ out: off.name, on: on.name, minute });
  }
  const appearances = [...new Set([...xi, ...active])].map(p => {
    const from = changes.find(c => c.on === p.name)?.minute ?? 0;
    const to = changes.find(c => c.out === p.name)?.minute ?? 90;
    if (from) p.subApps++;
    else p.starts++;
    p.minutes += to - from;
    return { p, from, to };
  });
  const weighted = (weights: Record<ItalianRole, number>) => {
    let total = 0, weight = 0;
    for (const { p, from, to } of appearances) {
      const w = weights[p.role] * (to - from);
      total += w * p.rating;
      weight += w;
    }
    return total / weight;
  };
  return { club: team.club, xi: xi.map(p => p.name), changes, appearances,
    attack: weighted({ GK: 0, DEF: 0.2, MID: 1, ATT: 1.6 }),
    defence: weighted({ GK: 1.5, DEF: 1.4, MID: 0.6, ATT: 0.1 }) };
}

function goalsFor(side: ReturnType<typeof select>, count: number, rng: Random): Goal[] {
  return Array.from({ length: count }, () => {
    const minute = 1 + Math.floor(rng() * 90);
    const options = side.appearances.filter(a => a.from < minute && a.to >= minute && a.p.role !== 'GK');
    const weights = options.map(({ p }) => goalOdds[p.role] * Math.exp((p.rating - 65) / 14));
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    const { p } = options.find((_, i) => (roll -= weights[i]) < 0) ?? options[options.length - 1];
    p.goals++;
    return { minute, name: p.name, club: side.club };
  });
}

function match(home: Club, away: Club, key: string) {
  const fixture = key + '|' + home.club + '|' + away.club;
  const rng = keyedRng(fixture);
  const h = select(home, rng, fixture), a = select(away, rng, fixture);
  // 2006-10 Serie B, 2,574 home goals and 1,922 away in 1,848 games.
  // A small log correction offsets the spread in team strengths.
  // Include a small low-score correction that preserves each side's mean.
  const homeMean = 2574 / 1848 * Math.exp((h.attack - a.defence) / 27 - 0.025);
  const awayMean = 1922 / 1848 * Math.exp((a.attack - h.defence) / 27 - 0.025);
  let hg = poissonGoals(homeMean, rng), ag = poissonGoals(awayMean, rng);
  if (hg + ag === 1 && rng() < 0.18 * (hg ? awayMean : homeMean)) {
    const level = Number(rng() < 0.5);
    hg = level;
    ag = level;
  }
  const goals = [...goalsFor(h, hg, rng), ...goalsFor(a, ag, rng)].sort((x, y) => x.minute - y.minute);
  return { home: h.club, away: a.club, hg, ag, goals, homeXI: h.xi, awayXI: a.xi,
    homeChanges: h.changes, awayChanges: a.changes };
}

// Derive only the requested rounds. A reload, a scouting visit or skipping
// ahead does not consume any of the parent career's random draws.
export function italianDivision2010(seed: number, completed: number) {
  if (!validItalianSeed(seed) || !Number.isInteger(completed)
    || completed < 0 || completed > 42 || ITALIAN_OPENING_2010.length !== 22) return null;
  const key = 'ita2-2010-v1|' + seed;
  const teams: Club[] = shuffled(ITALIAN_OPENING_2010, keyedRng(key)).map(({ club }) => ({ club, players: [] }));
  if (teams.some(t => !register(t, seed, 1))) return null;
  const reports: ReturnType<typeof match>[][] = [];
  const results: LeagueFinish['results'] = {};
  const played: [number, number, number, number][][] = [];
  for (const [index, pairs] of rounds.slice(0, completed).entries()) {
    if (teams.some(t => italianChangeDue2010(t.club, index + 1) && !register(t, seed, index + 1))) return null;
    const games = pairs.map(([h, a]) => match(teams[h], teams[a], key + '|round|' + index));
    reports.push(games);
    played.push(games.map(({ home, away, hg, ag }, i): [number, number, number, number] => {
      results[home + '|' + away] = [hg, ag];
      return [...pairs[i], hg, ag];
    }));
  }
  const table = standingsOf(played, 22, { win: 3, draw: 1, loss: 0 }, completed)
    .map(({ slot, w, d, l, gf, ga, pts }) => ({ club: teams[slot].club, w, d, l, gf, ga, pts }));
  const field = { clubs: teams.map(t => t.club), results, table, season: 1 };
  const ranked = completed === 42 ? italianSecondOrder2010(field, seed) : sortedTable(table, { rule: 'h2h', pairs: results });
  if (!ranked) return null;
  return { field: { ...field, table: ranked }, teams, reports };
}

// The playoff games have separate minutes and scorers from the regular
// season. Keep these outside the pair ledger used by the tiebreak checks.
export function italianSecondFinish2010(seed: number) {
  const season = italianDivision2010(seed, 42);
  if (!season) return null;
  const { field } = season;
  const table = field.table;
  const rules = italianPlayoffs2010(table[2].pts - table[3].pts, table[17].pts - table[18].pts);
  if (!rules) return null;
  const key = 'ita2-2010-v1|' + seed;
  const clubs: Club[] = table.map(({ club }) => ({ club, players: [] }));
  if (clubs.some(t => !register(t, seed, 43))) return null;
  function tie(high: number, low: number, name: string) {
    return [match(clubs[low], clubs[high], key + name + '|1'), match(clubs[high], clubs[low], key + name + '|2')];
  }
  const ties: ItalianTies2010 = {};
  if (rules.promotion) {
    ties.thirdSixth = tie(2, 5, '|semi');
    ties.fourthFifth = tie(3, 4, '|semi');
    const winners = [italianWinner2010(clubs[2].club, clubs[5].club, ties.thirdSixth),
      italianWinner2010(clubs[3].club, clubs[4].club, ties.fourthFifth)];
    const final = clubs.flatMap((t, i) => winners.includes(t.club) ? [i] : []);
    if (final.length !== 2) return null;
    ties.final = tie(final[0], final[1], '|final');
  }
  if (rules.survival) ties.survival = tie(17, 18, '|survival');
  return { field, ties, playoffTeams: clubs };
}

// Calculate a proposed first summer from the actual 2010 top flight.
// No mutation or application to an existing save. Later years must use the
// field and players carried over by that career, never the opening list.
export function italianOpeningExchange2010(first: LeagueFinish, seed: number, custom?: CustomClubSpec) {
  if (first?.season !== 1 || !italianOpeningField(first.clubs, custom)) return null;
  const second = italianSecondFinish2010(seed);
  if (!second) return null;
  const changes = italianMovement2010(first, second.field, second.ties, 'career', seed);
  const returns = italianLoanReturns2010(seed);
  return changes && returns && { changes, second, returns };
}
