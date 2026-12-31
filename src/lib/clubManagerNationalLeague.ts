import { englishPoints } from './clubManagerEnglishDeductions';
import { clubKeyOf } from '@/data/clubRivalries';
import { roundRobinRounds, standingsOf } from './season/core';
import { keyedRng } from './keyedRng';
import { tableOrder } from './leagueCore';
import { poissonGoals } from './soccerInternational';
import { shootoutScore, simulateShootout } from './soccerCareerCupMoments';
import { projectLowerEnglishSide } from './clubManagerEras';
import { englishOrder, englishPyramidExchange, leagueOne2020, leagueTwo2020, type englishPyramidRace } from './clubManagerEnglishMovement';
import { openNationalPlayoffs, type ChampionshipPlayoffs } from './clubManagerChampionshipPlayoffs';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';

// Only the retained 2020-21 fixtures count. Dover's results were annulled
// and Macclesfield never started. Neither can take a promotion place.
export const nationalClubs2020 = [
  'Aldershot Town', 'Altrincham', 'Barnet', 'Boreham Wood', 'Bromley', 'Chesterfield',
  'Dagenham & Redbridge', 'Eastleigh', 'FC Halifax Town', 'Hartlepool United', "King's Lynn Town",
  'Maidenhead United', 'Notts County', 'Solihull Moors', 'Stockport County', 'Sutton United',
  'Torquay United', 'Wealdstone', 'Weymouth', 'Woking', 'Wrexham', 'Yeovil Town',
] as const;

// Keep each intake separate so new arrivals never change existing player names.
const nationalArrivals2022 = ['Gateshead', 'Maidstone United', 'York City', 'Dorking Wanderers'];
const nationalArrivals2023 = ['AFC Fylde', 'Ebbsfleet United', 'Kidderminster Harriers', 'Oxford City'];
const nationalArrivals2024 = ['Tamworth', 'Boston United', 'Braintree Town', 'Chelmsford City'];
const nationalArrivals2025 = ['Brackley Town', 'Truro City', 'Chester', 'Eastbourne Borough'];
const nationalArrivals2026 = ['Worthing', 'Hornchurch', 'South Shields', 'Macclesfield'];
export function nationalArrivals(season: number, active: readonly string[] = []) {
  // The two promoted North clubs can both still be in this save.
  if (season === 6) {
    const north = ['AFC Fylde', 'Kidderminster Harriers', 'South Shields', 'Macclesfield']
      .filter(c => !active.includes(c)).slice(0, 2);
    return ['Worthing', 'Hornchurch', ...north];
  }
  // If a playoff winner is still active, take the highest available
  // 2024-25 finisher from the same regional division.
  if (season === 5) {
    const vacant = (club: string) => !active.includes(club);
    const north = ['Scunthorpe United', 'Kidderminster Harriers', 'Chester'].find(vacant);
    const south = ['Boreham Wood', 'Torquay United', 'Eastbourne Borough'].find(vacant);
    return north && south ? ['Brackley Town', 'Truro City', north, south] : [];
  }
  // Yeovil can still be in a simulated division. If so, South runners-up
  // Chelmsford take that vacancy. Never add a second copy of the same club.
  if (season === 4) return [...nationalArrivals2024.slice(0, 3),
    active.includes('Yeovil Town') ? 'Chelmsford City' : 'Yeovil Town'];
  return season === 2 ? nationalArrivals2022 : season === 3 ? nationalArrivals2023 : [];
}
const pool: readonly string[] = [...leagueOne2020, ...leagueTwo2020, ...nationalClubs2020, 'Dover Athletic'];
export function lowerEnglishSquad2020(seed: number, club: string, years: number) {
  const index = pool.indexOf(club);
  if (!Number.isSafeInteger(seed) || !Number.isSafeInteger(years) || years < 0) return null;
  if (years >= 6 && nationalArrivals2026.includes(club))
    return projectLowerEnglishSide(seed, nationalArrivals2026, club, years, 5, 2026);
  if (years >= 5 && nationalArrivals2025.includes(club))
    return projectLowerEnglishSide(seed, nationalArrivals2025, club, years, 5, 2025);
  if (years >= 4 && nationalArrivals2024.includes(club))
    return projectLowerEnglishSide(seed, nationalArrivals2024, club, years, 5, 2024);
  if (years >= 3 && nationalArrivals2023.includes(club))
    return projectLowerEnglishSide(seed, nationalArrivals2023, club, years, 5, 2023);
  if (index < 0) return years >= 2 && nationalArrivals2022.includes(club)
    ? projectLowerEnglishSide(seed, nationalArrivals2022, club, years, 5, 2022) : null;
  if (!years && club === 'Dover Athletic') return null;
  return projectLowerEnglishSide(seed, pool, club, years, index < 24 ? 3 : index < 48 ? 4 : 5);
}

type Goals = [number, number];
interface Knockout {
  day: number; home: string; away: string; goals: Goals; extra?: Goals; kicks?: string; first?: 0 | 1;
}
export interface NationalRecord {
  results: LeagueFinish['results'];
  ties: Knockout[];
}

function score(pair: Goals) {
  return Array.isArray(pair) && pair.length === 2 && [...pair].every(g => Number.isSafeInteger(g) && g >= 0 && g <= 11);
}

// FA 2020-21 Standardised Rules 12.2: wins precede head-to-head.
// Reuse the English mini-table only within a group still tied after wins.
export function nationalOrder<T extends LeagueFinish['table'][number]>(
  field: Omit<LeagueFinish, 'table'> & { table: readonly T[] }, seed: number) {
  const rows = [...field.table].sort((a, b) => tableOrder(a, b) || b.w - a.w);
  const deciders = [];
  for (let i = 0; i < ((field.season ?? 1) >= 2 ? rows.length : Math.min(7, rows.length));) {
    let j = i + 1;
    while (j < rows.length && !tableOrder(rows[i], rows[j]) && rows[i].w === rows[j].w) j++;
    if (j > i + 1) {
      const group = rows.slice(i, j);
      const sorted = englishOrder(group, field.results, 2019 + (field.season ?? 1), true, seed, group.map((_, k) => k + 1));
      rows.splice(i, j - i, ...sorted.table);
      deciders.push(...sorted.deciders);
    }
    i = j;
  }
  return { rows, deciders };
}

export function nationalPoints<T extends LeagueFinish['table'][number]>(rows: readonly T[], season: number, day: number) {
  return englishPoints(rows, 5, season, day);
}

export function nationalRace(field: LeagueFinish, seed: number) {
  const season = field.season;
  if ((season === undefined || !Number.isSafeInteger(season) || season < 2) || !completeLeagueFinish(field, season === 2 ? 23 : 24)) return null;
  const table = nationalPoints(field.table, season, (2020 + season) * 10000 + 630);
  const { rows, deciders } = nationalOrder({ ...field, table }, seed);
  const eligible = rows.slice(0, 7).map(t => t.club)
    .filter(club => season !== 4 || club !== 'Gateshead');
  const playoff = openNationalPlayoffs(season, eligible.slice(1));
  return { rows, deciders, season, direct: eligible[0], playoff };
}

// Beyond the last complete historical season the sixth tier is modelled
// as two qualifying groups. Use the same world seed on load and never put
// a side still playing in the five divisions into either group.
export function nationalQualifiers(season: number, seed: number, original: readonly string[], active: readonly string[]) {
  if (!Number.isSafeInteger(season) || season < 7 || !Number.isSafeInteger(seed)) return [];
  const playing = new Set(active);
  if (playing.size !== 116 || new Set(original).size !== 44) return [];
  const outside = [...new Set([...original, ...pool, ...nationalArrivals2022, ...nationalArrivals2023,
    ...nationalArrivals2024, ...nationalArrivals2025, ...nationalArrivals2026])].filter(c => !playing.has(c)).sort();
  if (outside.length < 14) return [];
  const random = keyedRng('qualifiers|' + season + '|' + seed);
  for (let i = outside.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [outside[i], outside[j]] = [outside[j], outside[i]];
  }
  const half = Math.ceil(outside.length / 2);
  return [outside.slice(0, half), outside.slice(half)].map(clubs => {
    // A club has a persistent base and a fresh season of form. These are
    // projection weights, independent of any subsequently signed players.
    const strength = new Map(clubs.map(c => [c, keyedRng('feeder|' + seed + '|' + c)() * 0.6 + random() * 0.4]));
    function play(home: string, away: string, scale = 1): Goals {
      const gap = strength.get(home)! - strength.get(away)!;
      return [poissonGoals((1.435 + gap) * scale, random), poissonGoals((1.264 - gap) * scale, random)];
    }
    const results: LeagueFinish['results'] = {};
    const scores = roundRobinRounds(clubs.length).map(round => round.map(([i, j]): [number, number, number, number] => {
      const goals = play(clubs[i], clubs[j]);
      results[clubs[i] + '|' + clubs[j]] = goals;
      return [i, j, ...goals];
    }));
    const table = standingsOf(scores, clubs.length, { win: 3, draw: 1, loss: 0 }, scores.length)
      .map(({ slot, w, d, l, gf, ga, pts }) => ({ club: clubs[slot], w, d, l, gf, ga, pts }));
    const { rows } = nationalOrder({ season, clubs, table, results }, seed);
    const [champion, second, third, fourth, fifth, sixth, seventh] = rows.map(t => t.club);
    function winner(home: string, away: string) {
      let [a, b] = play(home, away);
      if (a === b) [a, b] = play(home, away, 1 / 3);
      if (a === b) [a, b] = simulateShootout(random).score;
      return a > b ? home : away;
    }
    const left = winner(second, winner(fifth, sixth));
    const right = winner(third, winner(fourth, seventh));
    const hostFirst = rows.findIndex(r => r.club === left) < rows.findIndex(r => r.club === right);
    const promoted = hostFirst ? winner(left, right) : winner(right, left);
    return { rows, up: [champion, promoted] };
  });
}

// A fixture owns its random stream. Replaying a saved season never rolls
// replacements for missing results or consumes the manager's next match.
export function nationalSeason2020(seed: number, source: { ratings: Record<string, number> } | { saved: NationalRecord }) {
  const clubs = nationalClubs2020;
  if (!Number.isSafeInteger(seed) || !source || typeof source !== 'object'
    || ('saved' in source) === ('ratings' in source)) return null;
  const ratings = 'ratings' in source ? source.ratings : null;
  const saved = 'saved' in source ? source.saved : null;
  if (ratings ? saved || !clubs.every(c => ratings[c] >= 1 && ratings[c] <= 99 && Number.isFinite(ratings[c]))
    : !saved?.results || Object.keys(saved.results).length !== 462 || !Array.isArray(saved.ties) || saved.ties.length !== 5) return null;
  function play(home: string, away: string, day: number): Knockout {
    const random = keyedRng(JSON.stringify(['national2020', seed, day, home, away]));
    const gap = Math.tanh((ratings![home] - ratings![away]) / 16);
    // The 462 valid scores averaged 1.435 home and 1.264 away. Neutral final.
    const h = (day === 20 ? 1.35 : 1.435) + gap;
    const a = (day === 20 ? 1.35 : 1.264) - gap;
    const roll = (period: number): Goals => [poissonGoals(h * period, random), poissonGoals(a * period, random)];
    const tie: Knockout = { day, home, away, goals: roll(1) };
    if (day && tie.goals[0] === tie.goals[1]) {
      tie.extra = roll(1 / 3);
      if (tie.extra[0] === tie.extra[1]) {
        tie.first = random() < 0.5 ? 0 : 1;
        tie.kicks = simulateShootout(random).kicks;
      }
    }
    return tie;
  }

  const results: NationalRecord['results'] = {};
  const rounds: [number, number, number, number][][] = [];
  for (const round of roundRobinRounds(clubs.length)) {
    const scores: [number, number, number, number][] = [];
    for (const [i, j] of round) {
      const home = clubs[i], away = clubs[j], key = home + '|' + away;
      const goals = saved ? saved.results[key] : play(home, away, 0).goals;
      if (!score(goals)) return null;
      results[key] = [...goals];
      scores.push([i, j, ...goals]);
    }
    rounds.push(scores);
  }
  const table = standingsOf(rounds, clubs.length, { win: 3, draw: 1, loss: 0 }, 42)
    .map(({ slot, w, d, l, gf, ga, pts }) => ({ club: clubs[slot], w, d, l, gf, ga, pts }));
  const field = { clubs, results, table, season: 1 };
  if (!completeLeagueFinish(field, clubs.length)) return null;
  const { rows, deciders } = nationalOrder(field, seed);
  const [champion, second, third, fourth, fifth, sixth, seventh] = rows.map(t => t.club);
  const ties: Knockout[] = [];
  function winner(day: number, home: string, away: string) {
    const game = saved ? saved.ties[ties.length] : play(home, away, day);
    if (!game || game.day !== day || game.home !== home || game.away !== away || !score(game.goals)) return null;
    ties.push(saved ? structuredClone(game) : game);
    let [a, b] = game.goals;
    if (a === b) {
      if (!game.extra || !score(game.extra)) return null;
      [a, b] = game.extra;
    } else if (game.extra !== undefined) return null;
    if (a === b) {
      if (game.first !== 0 && game.first !== 1) return null;
      const shootout = shootoutScore(game.first, game.kicks ?? '');
      if (!shootout?.finished) return null;
      [a, b] = shootout.score;
    } else if (game.kicks !== undefined || game.first !== undefined) return null;
    return a > b ? home : away;
  }
  const left = winner(5, fifth, sixth), right = winner(6, fourth, seventh);
  if (!left || !right) return null;
  const first = winner(12, second, left), other = winner(13, third, right);
  if (!first || !other) return null;
  const promoted = winner(20, first, other);
  return promoted ? { rows, deciders, record: { results, ties }, up: [champion, promoted] } : null;
}

export function englishExchange2020(race: NonNullable<ReturnType<typeof englishPyramidRace>>,
  championship: ChampionshipPlayoffs, one: ChampionshipPlayoffs, two: ChampionshipPlayoffs,
  seed: number, source: Parameters<typeof nationalSeason2020>[1]) {
  if (race.upper.season !== 1) return null;
  const moves = englishPyramidExchange(race, championship, one, two);
  if (!moves) return null;
  const fifth = nationalSeason2020(seed, source);
  if (!fifth) return null;
  const fourth = [...moves.leagueTwoCore, ...fifth.up];
  const national = [...nationalClubs2020.filter(c => !fifth.up.includes(c)), ...moves.bottomTwo, 'Dover Athletic'];
  const all = [...moves.top, ...moves.second, ...moves.third, ...fourth, ...national];
  if (fourth.length !== 24 || national.length !== 23 || new Set(all.map(clubKeyOf)).size !== 115) return null;
  return { ...moves, fourth, national, fifth };
}
