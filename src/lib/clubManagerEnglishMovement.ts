import type { EflSummer } from './clubManagerEfl';
import { englishPoints } from './clubManagerEnglishDeductions';
import { clubKeyOf } from '@/data/clubRivalries';
import { completeLeagueFinish, type LeagueFinish } from './clubManagerLeagueFinish';
import { drawNextPlayoffRound, openChampionshipPlayoffs, openEarlyChampionshipPlayoffs, openNationalPlayoffs, type ChampionshipPlayoffs, type PromotionTie } from './clubManagerChampionshipPlayoffs';
import { neutralLeagueDecider, type GermanDecider } from './clubManagerGermanPlaces';
import { uclTieOutcome } from './uclTieRule';

// Opening membership only. Keep real-world results and final positions out
// of the simulation. See scripts/data/leagueSeasons/championship.json.
const openings: Partial<Record<number, readonly string[]>> = {
  2005: [
    'Brighton', 'Burnley', 'Cardiff City', 'Coventry City', 'Crewe Alexandra', 'Crystal Palace',
    'Derby County', 'Hull City', 'Ipswich Town', 'Leeds United', 'Leicester City', 'Luton Town',
    'Millwall', 'Norwich City', 'Plymouth Argyle', 'Preston North End', 'QPR', 'Reading',
    'Sheffield United', 'Sheffield Wednesday', 'Southampton', 'Stoke City', 'Watford', 'Wolves',
  ],
  2010: [
    'Barnsley', 'Bristol City', 'Burnley', 'Cardiff City', 'Coventry City', 'Crystal Palace',
    'Derby County', 'Doncaster Rovers', 'Hull City', 'Ipswich Town', 'Leeds United', 'Leicester City',
    'Middlesbrough', 'Millwall', 'Norwich City', 'Nottingham Forest', 'Portsmouth', 'Preston North End',
    'QPR', 'Reading', 'Scunthorpe United', 'Sheffield United', 'Swansea City', 'Watford',
  ],
  2015: [
    'Birmingham City', 'Blackburn Rovers', 'Bolton Wanderers', 'Brentford', 'Brighton', 'Bristol City',
    'Burnley', 'Cardiff City', 'Charlton Athletic', 'Derby County', 'Fulham', 'Huddersfield Town',
    'Hull City', 'Ipswich Town', 'Leeds United', 'Middlesbrough', 'Milton Keynes Dons', 'Nottingham Forest',
    'Preston North End', 'QPR', 'Reading', 'Rotherham United', 'Sheffield Wednesday', 'Wolves',
  ],
  2020: [
    'Barnsley', 'Birmingham City', 'Blackburn Rovers', 'Bournemouth', 'Brentford', 'Bristol City',
    'Cardiff City', 'Coventry City', 'Derby County', 'Huddersfield Town', 'Luton Town', 'Middlesbrough',
    'Millwall', 'Norwich City', 'Nottingham Forest', 'Preston North End', 'QPR', 'Reading',
    'Rotherham United', 'Sheffield Wednesday', 'Stoke City', 'Swansea City', 'Watford', 'Wycombe Wanderers',
  ],
};

// Clubs arriving from the Championship at the start of each edition.
// The real squads supply a nationality mix for generated players only.
export const englishArrivals: Partial<Record<number, readonly string[]>> = {
  2005: ['Sunderland', 'West Ham', 'Wigan Athletic'],
  2010: ['Blackpool', 'Newcastle', 'West Brom'],
  2015: ['Bournemouth', 'Norwich City', 'Watford'],
  2020: ['Fulham', 'Leeds United', 'West Brom'],
};

export function englishOpening(year: number, top: readonly string[]) {
  const second = openings[year];
  if (!second || top.length !== 20 || top.some(c => !c?.trim() || c.includes('|'))
    || new Set([...top, ...second].map(clubKeyOf)).size !== 44) return null;
  return { top: [...top], second: [...second] };
}

export function englishChallengers(start: number) {
  return openings[start];
}

export function englishMembership(raw: Record<string, string[]>, start: number, original: readonly string[], season: number) {
  const opening = englishOpening(start, original);
  const a = 'premier' + start, b = 'championship' + start;
  if (!opening || !Array.isArray(raw[a]) || raw[a].length !== 20 || !Array.isArray(raw[b]) || raw[b].length !== 24) return null;
  const pool = new Set([...opening.top, ...opening.second]);
  if (!raw[a].every(c => pool.delete(c)) || !raw[b].every(c => pool.delete(c))) return null;
  if (season === 1 && !opening.top.every(c => raw[a].includes(c))) return null;
  return { [a]: [...raw[a]], [b]: [...raw[b]] };
}

type Standing = LeagueFinish['table'][number];
function order(a: Standing, b: Standing) {
  return b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf;
}

// A tied boundary needs a separate decision. Never give a promotion place,
// home leg or reprieve to whichever club happened to load first.
function unresolved(table: Standing[], cuts: number[]) {
  return cuts.some(i => order(table[i - 1], table[i]) === 0);
}

// Resolve only consequential dead heats after both fixtures between each
// pair. Neutral deciders use a separate stream and never consume a match roll.
export function englishOrder<T extends Standing>(rows: readonly T[], results: LeagueFinish['results'],
  year: number, lower: boolean, seed: number, boundaries?: number[]) {
  const table = [...rows].sort((a, b) => order(a, b) || (a.club < b.club ? -1 : a.club > b.club ? 1 : 0));
  const deciders: GermanDecider[] = [];
  const cuts = boundaries ?? (lower ? (year >= 2026 ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3, 4, 5, 6]) : [1, 4, 5, 17]);
  for (let i = 0; i < table.length;) {
    let j = i + 1;
    while (j < table.length && !order(table[i], table[j])) j++;
    const group = table.slice(i, j);
    if (j > i + 1 && cuts.some(c => c > i && c < j)
      && group.every(a => group.every(b => a === b || !!results[a.club + '|' + b.club]))) {
      const ranked = group.map(row => {
        let points = 0, away = 0;
        if (lower || year >= 2019) for (const other of group) {
          if (other === row) continue;
          const [a, b] = results[row.club + '|' + other.club];
          const [c, d] = results[other.club + '|' + row.club];
          points += (a > b ? 3 : Number(a === b)) + (d > c ? 3 : Number(d === c));
          if (!lower) away += d;
        }
        return { row, points, away };
      });
      ranked.sort((a, b) => b.points - a.points || b.away - a.away);
      for (let k = 0; k < ranked.length; k++) {
        for (let m = k + 1; m < ranked.length; m++) {
          if (ranked[m].points !== ranked[k].points || ranked[m].away !== ranked[k].away) break;
          const game = neutralLeagueDecider(ranked[k].row.club, ranked[m].row.club, 'england|' + year + '|' + seed + '|' + (i + k));
          deciders.push(game);
          if (game.winner === ranked[m].row.club) [ranked[k], ranked[m]] = [ranked[m], ranked[k]];
        }
      }
      table.splice(i, group.length, ...ranked.map(t => t.row));
    }
    i = j;
  }
  return { table, deciders };
}

export function championshipPoints<T extends Standing>(rows: readonly T[], start: number, season: number, day = 0, history?: EflSummer): T[] {
  return start === 2020 ? englishPoints(rows, 2, season, day, history) : [...rows];
}

// Use the same tiebreaks on screen and when settling a linked EFL season.
export function eflBoundaries(tier: 2 | 3 | 4, year: number) {
  if (tier === 2) return [1, 2, 3, 4, 5, 6, ...(year >= 2026 ? [7, 8] : []), 21];
  return tier === 3 ? [1, 2, 3, 4, 5, 6, 20] : [1, 2, 3, 4, 5, 6, 7, 22];
}

// The traditional draw has four teams. The 2026 format has a separate
// eliminator, with six teams and a redraw before the semi-finals.
export function englishRace(start: number, top: LeagueFinish, second: LeagueFinish, seed?: number, linkedThird = false, history?: EflSummer) {
  const season = top.season;
  if (!openings[start] || season === undefined || !Number.isSafeInteger(season) || season < 1
    || season !== second.season
    || !completeLeagueFinish(top, 20) || !completeLeagueFinish(second, 24)
    || new Set([...top.clubs, ...second.clubs].map(clubKeyOf)).size !== 44) return null;
  if (season === 1 && !openings[start]!.every(c => second.clubs.includes(c))) return null;
  const year = start + season - 1;
  const topRows = linkedThird && start === 2020
    ? englishPoints(top.table, 1, season, (year + 1) * 10000 + 630) : top.table;
  const topOrder = seed === undefined ? undefined : englishOrder(topRows, top.results, year, false, seed);
  const premier = topOrder?.table ?? [...topRows].sort(order);
  const adjusted = championshipPoints(second.table, start, season, linkedThird ? (year + 1) * 10000 + 630 : 0, history).sort(order);
  const boundaries = linkedThird ? eflBoundaries(2, year) : undefined;
  const lowerOrder = seed === undefined ? undefined : englishOrder(adjusted, second.results, year, true, seed, boundaries);
  const championship = lowerOrder?.table ?? adjusted;
  const modern = year >= 2026;
  if (seed === undefined && (unresolved(premier, [17])
    || (linkedThird && unresolved(championship, [21]))
    || unresolved(championship, modern ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6]))) return null;
  const playoff = modern ? openChampionshipPlayoffs(season, championship.slice(2, 8).map(t => t.club))
    : openEarlyChampionshipPlayoffs(season, championship.slice(2, 6).map(t => t.club));
  if (linkedThird && start === 2020 && year === 2025 && playoff.ties.some(tie =>
    [tie.home, tie.away].includes('Middlesbrough') && [tie.home, tie.away].includes('Southampton'))) {
    playoff.southamptonDecision = true;
  }
  return {
    season, premier, championship,
    deciders: [...(topOrder?.deciders ?? []), ...(lowerOrder?.deciders ?? [])],
    up: championship.slice(0, 2).map(t => t.club),
    down: premier.slice(-3).map(t => t.club),
    playoff,
  };
}

function score(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function settled(tie: PromotionTie, stage: PromotionTie['stage'], national = false) {
  if (!tie || tie.byAwayGoals || !score(tie.homeGoals) || !score(tie.awayGoals)
    || tie.stage !== stage) return false;
  if (stage === 'semi' && !national) {
    if (tie.legs !== 2 || !tie.leg1 || !tie.leg2
      || ![tie.leg1, tie.leg2].every(t => score(t.homeGoals) && score(t.awayGoals))) return false;
    const result = uclTieOutcome(tie, false);
    if (result.homeAgg !== tie.homeGoals || result.awayAgg !== tie.awayGoals) return false;
  } else if (tie.leg1 || tie.leg2 || tie.legs === 2) return false;
  if (tie.homeGoals === tie.awayGoals) return tie.aet === true && tie.pens === true
    && (tie.winner === tie.home || tie.winner === tie.away);
  return !tie.pens && tie.winner === (tie.homeGoals! > tie.awayGoals! ? tie.home : tie.away);
}

// Reconstruct the bracket from the standings rather than trusting a winner
// string in a saved tie. The final is neutral.
export function validEnglishDraw(race: { season: number; playoff: ChampionshipPlayoffs; tier?: 3 | 4 }, played: ChampionshipPlayoffs) {
  if (!played || played.season !== race.season || !Array.isArray(played.seeds) || !Array.isArray(played.ties)) return null;
  const seeds = race.playoff.seeds;
  const modern = seeds.length === 6;
  if (played.national !== race.playoff.national || played.southamptonDecision !== race.playoff.southamptonDecision) return false;
  const draw = played.national ? openNationalPlayoffs(race.season, [...seeds])
    : modern ? openChampionshipPlayoffs(race.season, [...seeds]) : lowerDraw(race.season, seeds, race.tier);
  if (race.playoff.southamptonDecision) draw.southamptonDecision = true;
  if (played.seeds.length !== seeds.length || !seeds.every((club, i) => club === played.seeds[i])
    || played.ties.length < draw.ties.length || played.ties.length > seeds.length - 1) return false;
  for (const [i, tie] of played.ties.entries()) {
    const expected = draw.ties[i];
    if (!expected || !tie || tie.stage !== expected.stage || tie.home !== expected.home || tie.away !== expected.away) return false;
    if (played.national && (tie.legs === 2 || tie.leg1 || tie.leg2)) return false;
    if (!tie.winner) {
      if (tie.winner !== null || tie.homeGoals !== null || tie.awayGoals !== null || tie.byAwayGoals || tie.leg2
        || tie.aet || tie.pens || (tie.leg1 && (tie.stage !== 'semi' || tie.legs !== 2
          || !score(tie.leg1.homeGoals) || !score(tie.leg1.awayGoals)))) return false;
      continue;
    }
    if (!settled(tie, expected.stage, played.national)) return false;
    expected.winner = tie.winner;
    if (tie.stage !== 'final') drawNextPlayoffRound(draw, tie.stage === 'semi' ? 2 : 0);
  }
  return played.ties.length === draw.ties.length && played.ties.every(tie => played.ties
    .filter(t => t.stage === tie.stage).every(t => !!t.winner === !!tie.winner && !!t.leg1 === !!tie.leg1));
}

export function englishExchange(race: NonNullable<ReturnType<typeof englishRace>>, played: ChampionshipPlayoffs) {
  if (!validEnglishDraw(race, played)) return null;
  const final = played.ties[played.ties.length - 1];
  if (final.stage !== 'final' || !final.winner) return null;
  const up = [...race.up, final.winner!];
  const down = [...race.down];
  const top = [...race.premier.map(t => t.club).filter(c => !down.includes(c)), ...up];
  const second = [...race.championship.map(t => t.club).filter(c => !up.includes(c)), ...down];
  if (top.length !== 20 || second.length !== 24 || new Set([...top, ...second].map(clubKeyOf)).size !== 44) return null;
  return { top, second, up, down };
}

// 2020-21 opening field only. Keep results, future entrants and final positions
// out of the game data. Old two-division careers use englishRace unchanged.
export const leagueOne2020 = [
  'AFC Wimbledon', 'Accrington Stanley', 'Blackpool', 'Bristol Rovers', 'Burton Albion',
  'Charlton Athletic', 'Crewe Alexandra', 'Doncaster Rovers', 'Fleetwood Town', 'Gillingham',
  'Hull City', 'Ipswich Town', 'Lincoln City', 'Milton Keynes Dons', 'Northampton Town',
  'Oxford United', 'Peterborough United', 'Plymouth Argyle', 'Portsmouth', 'Rochdale',
  'Shrewsbury Town', 'Sunderland', 'Swindon Town', 'Wigan Athletic',
] as const;

export const leagueTwo2020 = [
  'Barrow', 'Bolton Wanderers', 'Bradford City', 'Cambridge United', 'Carlisle United', 'Cheltenham Town',
  'Colchester United', 'Crawley Town', 'Exeter City', 'Forest Green Rovers', 'Grimsby Town', 'Harrogate Town',
  'Leyton Orient', 'Mansfield Town', 'Morecambe', 'Newport County', 'Oldham Athletic', 'Port Vale',
  'Salford City', 'Scunthorpe United', 'Southend United', 'Stevenage', 'Tranmere Rovers', 'Walsall',
] as const;

function lowerDraw(season: number, seeds: string[], tier?: 3 | 4) {
  const draw = openEarlyChampionshipPlayoffs(season, seeds);
  // On 18 May 2021 Newport hosted Forest Green first despite finishing fifth.
  // Do not reverse a different pairing or carry the venue change into later years.
  if (tier === 4 && season === 1 && seeds[1] === 'Newport County' && seeds[2] === 'Forest Green Rovers') {
    const tie = draw.ties[1];
    [tie.home, tie.away] = [tie.away, tie.home];
  }
  return draw;
}

function lowerRace(field: LeagueFinish, season: number, tier: 3 | 4, seed?: number, history?: EflSummer) {
  const opening = tier === 3 ? leagueOne2020 : leagueTwo2020;
  if (season !== field.season || !completeLeagueFinish(field, 24)
    || (season === 1 && !opening.every(c => field.clubs.includes(c)))) return null;
  const cuts = eflBoundaries(tier, 2019 + season);
  const rows = englishPoints(field.table, tier, season, (2020 + season) * 10000 + 630, history);
  const ordered = seed === undefined ? undefined : englishOrder(rows, field.results, 2019 + season, true, seed, cuts);
  const table = ordered?.table ?? rows.sort(order);
  if (!ordered && unresolved(table, cuts)) return null;
  const seeds = table.slice(tier - 1, tier + 3).map(t => t.club);
  return { tier, season, table, deciders: ordered?.deciders ?? [], playoff: lowerDraw(season, seeds, tier) };
}

export function englishPyramidRace(top: LeagueFinish, second: LeagueFinish, third: LeagueFinish, fourth: LeagueFinish, seed?: number, history?: EflSummer) {
  const fields = [top, second, third, fourth];
  if (fields.some(f => !Array.isArray(f?.clubs))) return null;
  const clubs = fields.flatMap(f => [...f.clubs]);
  if (clubs.some(c => typeof c !== 'string' || c.trim() !== c || c in Object.prototype || !clubKeyOf(c))
    || new Set(clubs.map(clubKeyOf)).size !== 92) return null;
  const upper = englishRace(2020, top, second, seed, true, history);
  if (!upper) return null;
  const one = lowerRace(third, upper.season, 3, seed, history);
  const two = lowerRace(fourth, upper.season, 4, seed, history);
  return one && two ? { upper, one, two } : null;
}

// Only the top three divisions can close here. Returning the two teams going
// down still leaves two vacancies for the National League to settle.
export function englishPyramidExchange(race: NonNullable<ReturnType<typeof englishPyramidRace>>,
  championship: ChampionshipPlayoffs, leagueOne: ChampionshipPlayoffs, leagueTwo: ChampionshipPlayoffs) {
  const upper = englishExchange(race.upper, championship);
  if (!upper || !validEnglishDraw(race.one, leagueOne) || !validEnglishDraw(race.two, leagueTwo)) return null;
  const last = leagueOne.ties.at(-1), feeder = leagueTwo.ties.at(-1);
  if (last?.stage !== 'final' || !last.winner || feeder?.stage !== 'final' || !feeder.winner) return null;
  const field = race.one.table.map(t => t.club);
  const lower = race.two.table.map(t => t.club);
  const down = race.upper.championship.slice(-3).map(t => t.club);
  const up = [...field.slice(0, 2), last.winner];
  const promotedFromBelow = [...lower.slice(0, 3), feeder.winner];
  const second = [...upper.second.filter(c => !down.includes(c)), ...up];
  const third = [...field.slice(0, 20).filter(c => !up.includes(c)), ...down, ...promotedFromBelow];
  const leagueTwoCore = [...lower.slice(0, -2).filter(c => !promotedFromBelow.includes(c)), ...field.slice(-4)];
  return { top: upper.top, second, third, down, up, leagueTwoCore, relegated: field.slice(-4), promotedFromBelow, bottomTwo: lower.slice(-2) };
}
