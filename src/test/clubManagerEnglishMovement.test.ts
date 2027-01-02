import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ERA_LEAGUES, leagueRounds, roundPairs, openingEnglishField, sortedWorldTable, type CareerState } from '@/lib/clubManager';
import { conferenceId, eflChange, eflIds, eflMembership, eflRace, eflSummer } from '@/lib/clubManagerEfl';
import { drawNextPlayoffRound, promotionRounds, recordPromotionResult } from '@/lib/clubManagerChampionshipPlayoffs';
import { englishArrivals, englishExchange, englishOpening, englishOrder, englishRace, englishPyramidExchange, englishPyramidRace } from '@/lib/clubManagerEnglishMovement';
import { englishPoints, englishRulings } from '@/lib/clubManagerEnglishDeductions';
import { nationalArrivals, nationalQualifiers, lowerEnglishSquad2020, nationalRace, nationalOrder, nationalSeason2020, englishExchange2020, type NationalRecord } from '@/lib/clubManagerNationalLeague';
import type { LeagueFinish } from '@/lib/clubManagerLeagueFinish';

it('applies Wednesday’s opening penalty once, independently of financial rulings and saved results', () => {
  const state = { startYear: 2020, season: 1, historicalEnglishPyramid: 1 as const };
  const row = { club: 'Sheffield Wednesday', w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  const raw = [row, { ...row, club: 'Coventry City' }];
  const ordered = sortedWorldTable(state, 'championship2020', raw);
  expect(ordered.map(t => [t.club, t.pts])).toEqual([['Coventry City', 0], ['Sheffield Wednesday', -6]]);
  expect(sortedWorldTable(state, 'championship2020', ordered)).toEqual(ordered);
  expect(raw[0].pts).toBe(0);
  for (const alt of [{ ...state, season: 2 }, { ...state, historicalEnglishPyramid: undefined }]) {
    expect(sortedWorldTable(alt, 'championship2020', raw).every(r => r.pts === 0)).toBe(true);
  }
  expect(sortedWorldTable(state, 'premier2020', raw).every(r => r.pts === 0)).toBe(true);
  const played = { ...row, w: 5, d: 1, pts: 13, financialRuling: {
    response: 'settle' as const, deduction: 3, season: 1, fee: 1, week: 7, previousRank: 6, newRank: 9,
  } };
  expect(sortedWorldTable(state, 'championship2020', [played])[0].pts).toBe(7);
  expect(played.pts).toBe(13);
});

interface Data { clubs: readonly string[]; grid: readonly string[] }
interface Season {
  startYear: number; verified: boolean; sources: { host: string }[];
  clubs: { pos: number; printed: string[] }[];
}
const read = (file: string) => JSON.parse(readFileSync('scripts/data/' + file + '.json', 'utf8'));
const scores: Record<number, { E0: Data; E1: Data; E2?: Data & { next: string[] }; E3?: Data & { next: string[] } }> = read('clubManagerEnglishScores');
const first: Season[] = read('leagueSeasons/premier-league').seasons;
const second: Season[] = read('leagueSeasons/championship').seasons;
const aliases: Record<string, string> = {
  'Charlton Atletic': 'Charlton Athletic',
  'Brighton & Hove Albion': 'Brighton', 'Queens Park Rangers': 'QPR', 'AFC Bournemouth': 'Bournemouth',
  'Newcastle United': 'Newcastle', 'Tottenham Hotspur': 'Tottenham', 'West Bromwich Albion': 'West Brom',
  'West Ham United': 'West Ham', 'Wolverhampton Wanderers': 'Wolves', 'Wigan Athleitc': 'Wigan Athletic',
};

function archive(league: Season[], start: number) {
  const edition = league.find(s => s.startYear === start)!;
  expect(edition.verified).toBe(true);
  expect(new Set(edition.sources.map(s => s.host)).size).toBeGreaterThanOrEqual(2);
  return edition.clubs.map((team, i) => {
    expect(team.pos).toBe(i + 1);
    const [a, b] = team.printed;
    const club = aliases[b] ?? b;
    const spelling = Object.keys(aliases).find(key => key.toLowerCase() === a.toLowerCase());
    expect((spelling ? aliases[spelling] : a).toLowerCase()).toBe(club.toLowerCase());
    return club;
  });
}

it.each([2005, 2010, 2015, 2020])('samples only clubs newly promoted into the %i Premier League', year => {
  const old = archive(first, year - 1);
  expect(archive(first, year).filter(c => !old.includes(c)).sort()).toEqual(englishArrivals[year]);
});

function finish({ clubs, grid }: Data): LeagueFinish {
  const table = clubs.map(club => ({ club, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 }));
  const results: LeagueFinish['results'] = {};
  for (const [i, home] of table.entries()) {
    const row = grid[i].split('').map(Number);
    for (const away of table) {
      if (home === away) continue;
      const gf = row.shift()!, ga = row.shift()!;
      results[home.club + '|' + away.club] = [gf, ga];
      home.gf += gf;
      home.ga += ga;
      away.gf += ga;
      away.ga += gf;
      if (gf === ga) {
        home.d++;
        away.d++;
        home.pts++;
        away.pts++;
      } else {
        const [winner, loser] = gf > ga ? [home, away] : [away, home];
        winner.pts += 3;
        winner.w++;
        loser.l++;
      }
    }
    expect(row).toHaveLength(0);
  }
  return { season: 1, table: table.reverse(), clubs, results };
}

// RSSSF promotion playoff section of each first source in championship.json.
// Each semi is [first host, visitor, return host, visitor], then the neutral
// score in semifinal draw order, irrespective of the published billing.
const playoffs = [
  { year: 2005, legs: [[0, 3, 0, 0], [1, 1, 0, 2]], score: [3, 0], winner: 'Watford' },
  { year: 2010, legs: [[0, 0, 3, 1], [0, 0, 0, 3]], score: [4, 2], winner: 'Swansea City' },
  { year: 2015, legs: [[2, 0, 1, 1], [0, 3, 0, 2]], score: [0, 1], winner: 'Hull City' },
  { year: 2020, legs: [[1, 0, 3, 1], [0, 1, 1, 1]], score: [2, 0], winner: 'Brentford' },
];

it.each(playoffs)('checks every $year league score, the five playoff games and all six moves', ({ year, legs, score, winner }) => {
  const top = finish(scores[year].E0), lower = finish(scores[year].E1);
  const original = ERA_LEAGUES['era' + year].find(l => l.id === 'premier' + year)!.clubs;
  const opening = englishOpening(year, original)!;
  expect([...opening.top].sort()).toEqual(top.clubs);
  expect(opening.second).toEqual(lower.clubs);
  const race = englishRace(year, top, lower)!;
  expect(race.premier.map(r => r.club)).toEqual(archive(first, year));
  expect(race.championship.map(r => r.club)).toEqual(archive(second, year));
  if (year === 2020) {
    expect(race.championship.at(-1)).toMatchObject({ club: 'Sheffield Wednesday', pts: 41 });
    expect(lower.table.find(r => r.club === 'Sheffield Wednesday')!.pts).toBe(47);
    expect(englishRace(year, top, lower)).toEqual(race);
  }
  const played = structuredClone(race.playoff);
  expect(played.seeds).toHaveLength(4);
  expect(played.ties).toHaveLength(2);
  expect(englishExchange(race, played)).toBeNull();
  played.ties.forEach((tie, i) => {
    const [a, b, c, d] = legs[i];
    expect([tie.home, tie.away]).toEqual([played.seeds[3 - i], played.seeds[i]]);
    recordPromotionResult(tie, 1, tie.home, a, b, false, false, false);
    recordPromotionResult(tie, 2, tie.away, c, d, b + c > a + d, false, false);
  });
  drawNextPlayoffRound(played, 2);
  const final = played.ties[2];
  expect(final.stage).toBe('final');
  expect(englishExchange(race, played)).toBeNull();
  recordPromotionResult(final, 3, final.home, score[0], score[1], score[0] > score[1], false, false);
  const moved = englishExchange(race, JSON.parse(JSON.stringify(played)))!;
  expect(moved.up[2]).toBe(winner);
  expect([...moved.top].sort()).toEqual(archive(first, year + 1).sort());
  const nextSecond = archive(second, year + 1);
  expect(moved.down.every(t => nextSecond.includes(t))).toBe(true);
  expect(moved.second).toHaveLength(24);
  if (year === 2020) {
    const third = finish(scores[2020].E2!);
    const fourth = finish(scores[2020].E3!);
    const linked = englishPyramidRace(top, lower, third, fourth)!;
    expect(linked.upper).toEqual(race);
    expect(linked.one.table.slice(5, 7).map(t => [t.club, t.pts, t.gf - t.ga])).toEqual([
      ['Oxford United', 74, 21], ['Charlton Athletic', 74, 14],
    ]);
    expect(linked.one.table.slice(19, 21).map(t => [t.club, t.pts])).toEqual([['Wigan Athletic', 48], ['Rochdale', 47]]);
    const bracket = structuredClone(linked.one.playoff);
    const feeder = structuredClone(linked.two.playoff);
    const exchange = () => englishPyramidExchange(linked, played, bracket, feeder);
    expect(feeder.seeds).toEqual(['Morecambe', 'Newport County', 'Forest Green Rovers', 'Tranmere Rovers']);
    expect(feeder.ties.map(t => [t.home, t.away])).toEqual([
      ['Tranmere Rovers', 'Morecambe'], ['Newport County', 'Forest Green Rovers'],
    ]);
    const leagueTwoInYear = (season: number) => {
      const [a, b, c, d] = [top, lower, third, fourth].map(field => ({ ...field, season }));
      return englishPyramidRace(a, b, c, d)!.two;
    };
    expect(leagueTwoInYear(2).playoff.ties[1].home).toBe('Forest Green Rovers');
    expect(leagueTwoInYear(7).playoff.seeds).toEqual(feeder.seeds);
    feeder.ties.forEach((tie, i) => {
      const [a, b, c, d] = [[1, 2, 1, 1], [2, 0, 4, 3]][i];
      recordPromotionResult(tie, 1, tie.home, a, b, false, false, false);
      recordPromotionResult(tie, 2, tie.away, c, d, b + c > a + d, i === 1, false);
    });
    drawNextPlayoffRound(feeder, 2);
    const decider = feeder.ties[2];
    expect([decider.home, decider.away]).toEqual(['Morecambe', 'Newport County']);
    expect(feeder.ties[1]).toMatchObject({ homeGoals: 5, awayGoals: 4, winner: 'Newport County', aet: true });
    expect(bracket.seeds).toEqual(['Blackpool', 'Sunderland', 'Lincoln City', 'Oxford United']);
    expect(exchange()).toBeNull();
    bracket.ties.forEach((tie, i) => {
      const [a, b, c, d] = [[0, 3, 3, 3], [2, 0, 2, 1]][i];
      recordPromotionResult(tie, 1, tie.home, a, b, false, false, false);
      recordPromotionResult(tie, 2, tie.away, c, d, b + c > a + d, false, false);
    });
    drawNextPlayoffRound(bracket, 2);
    const last = bracket.ties[2];
    expect([last.home, last.away]).toEqual(['Blackpool', 'Lincoln City']);
    expect(exchange()).toBeNull();
    recordPromotionResult(last, 3, last.home, 2, 1, true, false, false);
    expect(exchange()).toBeNull();
    recordPromotionResult(decider, 3, decider.home, 1, 0, true, true, false);
    const result = exchange()!;
    const api = (saved: NationalRecord) => englishExchange2020(linked, played, bracket, feeder, 13, { saved });
    const record = historicalFifth();
    const exchange2020 = api(record)!;
    expect(exchange2020.fourth.sort()).toEqual(scores[2020].E3!.next);
    expect(exchange2020.national.sort()).toEqual(national.next);
    expect(exchange2020.fifth.up).toEqual(['Sutton United', 'Hartlepool United']);
    expect(api(JSON.parse(JSON.stringify(record)))).toMatchObject({ fifth: exchange2020.fifth });
    const alternate = structuredClone(record);
    alternate.ties[4].kicks = '00001111111101';
    const changed = api(alternate)!;
    expect(changed.fifth.up).toEqual(['Sutton United', 'Torquay United']);
    expect(changed.fourth).not.toContain('Hartlepool United');
    expect(changed.national).toContain('Hartlepool United');
    expect(changed.third).toEqual(result.third);
    expect(changed.second).toEqual(result.second);
    // Replay the summer from the saved score record, independently of the
    // order of the tables. A different playoff winner must change the field.
    const leagues = [top, lower, third, fourth];
    const opening2020 = openingEnglishField('era2020', 1)!;
    const season = {
      season: 1, startYear: 2020, historicalEfl: 1, worldSeed: 13, clubName: 'Everton',
      leagueOverrides: opening2020, championshipPlayoffs: played,
      eflPlayoffs: { one: bracket, two: feeder, national: record },
      table: top.table,
      world: Object.fromEntries(eflIds.map((id, i) => [id, { table: leagues[i].table }])),
      pairResults: Object.fromEntries(eflIds.map((id, i) => [id, leagues[i].results])),
    } as unknown as CareerState;
    const destination = {
      premier2020: archive(first, 2021), championship2020: nextSecond,
      leagueOne2020: scores[2020].E2!.next, leagueTwo2020: scores[2020].E3!.next, conference2020: national.next,
    };
    const summer = { ...season, season: 2, leagueOverrides: destination, eflSummer: eflSummer(season) };
    const resume = () => eflMembership(JSON.parse(JSON.stringify(summer)), opening2020);
    expect(resume()).toEqual(destination);
    replayReturn(summer);
    expect(new Set(Object.values(destination).flat()).size).toBe(115);
    expect(summer.eflSummer.leagues.reduce((total, row) => total + row.goals.length / 2, 0)).toBe(2036);
    for (const table of summer.eflSummer.leagues) {
      table.goals[0]++;
      expect(resume()).toBeNull();
      table.goals[0]--;
    }
    for (const draw of [summer.eflSummer.championship, summer.eflSummer.playoffs.one, summer.eflSummer.playoffs.two]) {
      const final = draw.ties[2], winner = final.winner;
      final.winner = winner === final.home ? final.away : final.home;
      expect(resume()).toBeNull();
      final.winner = winner;
    }
    expect(resume()).toEqual(destination);
    summer.eflSummer.playoffs.national = alternate;
    expect(resume()).toBeNull();
    summer.leagueOverrides = { ...destination, leagueTwo2020: changed.fourth, conference2020: changed.national };
    expect(resume()).toEqual(summer.leagueOverrides);
    const ratings = Object.fromEntries(national.clubs.map((name, i) => [name, 52 + i % 9]));
    const sim = englishExchange2020(linked, played, bracket, feeder, 13, { ratings })!;
    expect(sim.fourth).not.toEqual(expect.arrayContaining(exchange2020.fifth.up));
    expect(sim.fourth).toEqual(expect.arrayContaining(sim.fifth.up));
    expect(api(JSON.parse(JSON.stringify(sim.fifth.record)))).toEqual(sim);

    expect(result.promotedFromBelow).toEqual(['Cheltenham Town', 'Cambridge United', 'Bolton Wanderers', 'Morecambe']);
    expect(result.bottomTwo).toEqual(['Southend United', 'Grimsby Town']);
    expect(result.top).toEqual(moved.top);
    expect(result.second.sort()).toEqual(nextSecond.sort());
    expect(result.up).toEqual(['Hull City', 'Peterborough United', 'Blackpool']);
    expect(result.down).toEqual(['Wycombe Wanderers', 'Rotherham United', 'Sheffield Wednesday']);
    expect(result.relegated).toEqual(['Rochdale', 'Northampton Town', 'Swindon Town', 'Bristol Rovers']);
    expect(result.third).toHaveLength(24);
    expect([...result.third].sort()).toEqual(scores[2020].E2!.next);
    expect(new Set([...result.top, ...result.second, ...result.third]).size).toBe(68);
    // Only the historical test fills the two National League places. The
    // simulation must play for them without reading the real-world winners.
    const departures = [...result.promotedFromBelow, ...result.bottomTwo];
    const retained = fourth.clubs.filter(c => !departures.includes(c));
    expect(retained).toHaveLength(18);
    const arrivals = scores[2020].E3!.next.filter(c => !retained.includes(c) && !result.relegated.includes(c));
    expect(arrivals).toEqual(['Hartlepool United', 'Sutton United']);
    const nextFourth = [...retained, ...result.relegated, ...arrivals];
    expect(nextFourth.sort()).toEqual(scores[2020].E3!.next);
    expect(new Set([...result.top, ...result.second, ...result.third, ...nextFourth]).size).toBe(92);
    for (const damage of ['missing', 'order', 'leg', 'winner', 'seed', 'season']) {
      const bad = structuredClone(feeder);
      if (damage === 'missing') bad.ties.pop();
      if (damage === 'order') {
        // Still 5-4 on aggregate to Newport. Only the leg order is wrong.
        const tie = bad.ties[1];
        [tie.home, tie.away] = [tie.away, tie.home];
        [tie.homeGoals, tie.awayGoals] = [tie.awayGoals, tie.homeGoals];
        [tie.leg1, tie.leg2] = [tie.leg2, tie.leg1];
      }
      if (damage === 'leg') bad.ties[1].leg2!.awayGoals--;
      if (damage === 'winner') bad.ties[2].winner = 'Newport County';
      if (damage === 'seed') bad.seeds.reverse();
      if (damage === 'season') bad.season++;
      expect(englishPyramidExchange(linked, played, bracket, bad), damage).toBeNull();
    }
    bracket.ties[0].leg2!.homeGoals++;
    expect(exchange()).toBeNull();
    for (const bad of ['Rochdale', 'morecambe', 'Rovers|FC', '', '__proto__', 'constructor', ' Wigan Athletic']) {
      const data = scores[2020].E3!;
      const changed = finish({ ...data, clubs: [bad, ...data.clubs.slice(1)] });
      for (const season of [1, 2]) {
        const [a, b, c, d] = [top, lower, third, changed].map(field => ({ ...field, season }));
        expect(englishPyramidRace(a, b, c, d)).toBeNull();
      }
    }
    expect(englishPyramidRace(top, lower, third, { ...fourth, season: 2 })).toBeNull();
    expect(englishPyramidRace(top, lower, { ...third, season: 2 }, fourth)).toBeNull();
    const copy = structuredClone(fourth);
    delete copy.results[Object.keys(copy.results)[0]];
    expect(englishPyramidRace(top, lower, third, copy)).toBeNull();
    delete third.results[Object.keys(third.results)[0]];
    expect(englishPyramidRace(top, lower, third, fourth)).toBeNull();
  }
  expect([...moved.top, ...moved.second].sort()).toEqual([...top.clubs, ...lower.clubs].sort());

  for (const change of ['leg', 'seed', 'away', 'winner', 'final', 'year']) {
    const copy = structuredClone(played);
    if (change === 'leg') copy.ties[1].leg2!.homeGoals++;
    if (change === 'seed') copy.seeds[3] = race.championship[6].club;
    if (change === 'away') copy.ties[0].byAwayGoals = true;
    if (change === 'winner') copy.ties[2].winner = 'Everton';
    if (change === 'final') copy.ties[2].home = copy.ties[2].away;
    if (change === 'year') copy.season++;
    expect(englishExchange(race, copy)).toBeNull();
  }
  delete lower.results[Object.keys(lower.results)[0]];
  expect(englishRace(year, top, lower)).toBeNull();
});

it('uses played results, keeps both Sheffield teams distinct and never awards a place by name', () => {
  const top = finish(scores[2015].E0);
  const lower = finish(scores[2015].E1);
  const swap = (c: string) => c === 'Everton' ? 'Newcastle' : c === 'Newcastle' ? 'Everton' : c;
  const moved = {
    ...top, table: top.table.map(t => ({ ...t, club: swap(t.club) })),
    results: Object.fromEntries(Object.entries(top.results).map(([key, v]) => [key.split('|').map(swap).join('|'), v])),
  };
  const race = englishRace(2015, moved, lower)!;
  expect(race.down).toEqual(['Everton', 'Norwich City', 'Aston Villa']);
  expect(race.playoff.seeds).toEqual(['Brighton', 'Hull City', 'Derby County', 'Sheffield Wednesday']);
  expect(englishRace(2015, { ...top, season: 2 }, lower)).toBeNull();
  expect(englishRace(2015, top, finish(scores[2010].E1))).toBeNull();
  expect(englishOpening(2020, scores[2020].E0.clubs)!.second).toContain('Sheffield Wednesday');
  expect(englishOpening(2020, scores[2020].E0.clubs)!.top).toContain('Sheffield United');
  expect(englishOpening(2015, [...top.clubs.slice(1), 'Reading'])).toBeNull();
  // Make every fixture goalless. Points and both goal criteria cannot determine 17th.
  const tied = finish({ clubs: top.clubs, grid: top.clubs.map(() => '00'.repeat(19)) });
  expect(englishRace(2015, tied, lower)).toBeNull();
});

it('uses a separate decider for the old Premier League and both meetings for the modern rule', () => {
  const rows = ['City', 'Rovers'].map(club => ({ club, w: 2, d: 0, l: 2, pts: 6, gf: 4, ga: 4 }));
  const results: LeagueFinish['results'] = { 'City|Rovers': [0, 1], 'Rovers|City': [1, 0] };
  const old = englishOrder(rows, results, 2015, false, 1234);
  expect(old.deciders).toHaveLength(1);
  expect(old.table[0].club).toBe(old.deciders[0].winner);
  expect(englishOrder(rows.slice().reverse(), results, 2015, false, 1234)).toEqual(old);
  expect(englishOrder(rows, results, 2019, false, 1234)).toEqual({ table: [rows[1], rows[0]], deciders: [] });
});

it('adds the eliminators in 2026 and reseeds the lower ranked survivor into the first semi', () => {
  const top = finish(scores[2015].E0), lower = finish(scores[2015].E1);
  const season = (season: number) => englishRace(2015, { ...top, season }, { ...lower, season }, 11)!;
  expect(season(11).playoff.seeds).toHaveLength(4);
  const race = season(12);
  const played = structuredClone(race.playoff);
  expect(played.seeds).toHaveLength(6);
  const [a, b] = played.ties;
  recordPromotionResult(a, 0, a.away, 1, 0, true, false, false);
  recordPromotionResult(b, 0, b.home, 2, 1, true, false, false);
  drawNextPlayoffRound(played, 0);
  expect(played.ties[2]).toMatchObject({ stage: 'semi', home: a.away, away: played.seeds[0] });
  expect(played.ties[3]).toMatchObject({ stage: 'semi', home: b.home, away: played.seeds[1] });
  for (const tie of played.ties.slice(2)) {
    recordPromotionResult(tie, 1, tie.home, 2, 1, false, false, false);
    recordPromotionResult(tie, 2, tie.away, 0, 0, false, false, false);
  }
  drawNextPlayoffRound(played, 2);
  const final = played.ties[4];
  recordPromotionResult(final, 3, final.home, 1, 0, true, false, false);
  expect(englishExchange(race, played)?.up).toEqual([...race.up, a.away]);
  a.winner = a.home;
  expect(englishExchange(race, played)).toBeNull();
});

// These 380 results are from the isolated WebKit appointment replay, year
// two of the retained 2015-16 Everton save. No personal or browser data.
// The old game had no second tier. Give it a separate, simulated lower
// table solely to exercise the movement rules without modifying that save.
it('replays Everton one point short of safety and checks the winner after two shootouts', () => {
  const original: LeagueFinish = read('clubManagerEvertonDrop');
  const previous = JSON.stringify(original);
  const clubs = englishOpening(2015, original.clubs)!.second;
  // A deterministic home-and-away season with no tied promotion places.
  const grid = clubs.map((_, i) => clubs.map((_, j) => i === j ? '' : i < j ? '10' : '01').join(''));
  const lower = { ...finish({ clubs, grid }), season: 2 };
  const race = englishRace(2015, original, lower)!;
  expect(race.premier.slice(16, 18).map(r => [r.club, r.pts])).toEqual([['Norwich City', 36], ['Everton', 35]]);
  expect(race.down).toEqual(['Everton', 'West Brom', 'Bournemouth']);
  const played = structuredClone(race.playoff);
  const [a, b] = played.ties;
  recordPromotionResult(a, 1, a.home, 1, 1, false, false, false);
  // 0-0 at the return host. Away goals do not put that team through.
  recordPromotionResult(a, 2, a.away, 0, 0, false, true, true);
  recordPromotionResult(b, 1, b.home, 1, 0, false, false, false);
  recordPromotionResult(b, 2, b.away, 3, 0, true, false, false);
  drawNextPlayoffRound(played, 2);
  const final = played.ties[2];
  expect([final.home, final.away]).toEqual([a.home, b.away]);
  recordPromotionResult(final, 3, final.away, 2, 2, true, true, true);
  const moved = englishExchange(race, played)!;
  expect(moved.up).toEqual([clubs[0], clubs[1], b.away]);
  expect(moved.second).toContain('Everton');
  expect(moved.top).not.toContain('Everton');
  expect(JSON.stringify(original)).toBe(previous);
  final.pens = false;
  expect(englishExchange(race, played)).toBeNull();
  final.pens = true;
  a.aet = false;
  expect(englishExchange(race, played)).toBeNull();
  original.results['Everton|Arsenal'][0]++;
  expect(englishRace(2015, original, lower)).toBeNull();
});

const national: Data & { next: string[]; nextGrid: string[]; nextOrder: string[] } = read('clubManagerNationalLeague');

it('replays all 506 games and applies the Dover deduction only once after the first summer', () => {
  const clubs = national.next;
  const field = finish({ clubs, grid: national.nextGrid });
  const rows = field.table.map(({ club, pts, w, d, l, gf, ga }) => ({ club, pts, w, d, l, gf, ga }));
  const raw = structuredClone(rows);
  const pairs = new Set(Object.keys(field.results));
  const byes = new Map(clubs.map(c => [c, 0]));
  expect(leagueRounds(clubs.length)).toBe(46);
  for (let day = 0; day < 46; day++) {
    const games = roundPairs(clubs, day, true);
    const playing = new Set(games.flat());
    expect(playing.size).toBe(22);
    for (const [a, b] of games) expect(pairs.delete(a + '|' + b)).toBe(true);
    for (const c of clubs) if (!playing.has(c)) byes.set(c, byes.get(c)! + 1);
  }
  expect(pairs.size).toBe(0);
  expect([...byes.values()]).toEqual(Array(23).fill(2));
  const id = 'conference2020';
  const state = { startYear: 2020, season: 2, worldSeed: 143, historicalEnglishPyramid: 1 as const,
    historicalEfl: 1 as const, pairResults: { [id]: field.results } };
  const sorted = sortedWorldTable(state, id, rows);
  expect(sorted.map(t => t.club)).toEqual(national.nextOrder);
  expect(sorted.at(-1)).toMatchObject({ club: 'Dover Athletic', pts: 1, w: 2, d: 7, l: 35 });
  expect(sortedWorldTable(state, id, sorted)).toEqual(sorted);
  expect(rows).toEqual(raw);
  const dover = rows.find(t => t.club === 'Dover Athletic')!;
  expect(dover.pts).toBe(13);
  const ruling = { response: 'settle' as const, deduction: 3, fee: 1, season: 2, week: 7, previousRank: 21, newRank: 23 };
  const hearing = sortedWorldTable(state, id, [{ ...dover, pts: 10, financialRuling: ruling }]);
  expect(hearing[0].pts).toBe(-2);
  expect(sortedWorldTable(state, id, hearing)).toEqual(hearing);
  expect(sortedWorldTable({ ...state, season: 3 }, id, rows).find(t => t.club === dover.club)?.pts).toBe(13);
  expect(sortedWorldTable(state, id, [{ ...dover, w: 0, d: 0, l: 0, pts: 0 }])[0].pts).toBe(-12);
});
function historicalFifth(): NationalRecord {
  const { results } = finish(national);
  return { results, ties: [
    { day: 5, home: 'Notts County', away: 'Chesterfield', goals: [3, 2] },
    { day: 6, home: 'Hartlepool United', away: 'Bromley', goals: [3, 2] },
    { day: 12, home: 'Torquay United', away: 'Notts County', goals: [2, 2], extra: [2, 0] },
    { day: 13, home: 'Stockport County', away: 'Hartlepool United', goals: [0, 1] },
    { day: 20, home: 'Torquay United', away: 'Hartlepool United', goals: [1, 1], extra: [0, 0],
      first: 1, kicks: '00001111111110' },
  ] };
}

it('rejects missing games, incorrect qualifiers and impossible National League playoff records', () => {
  const saved = historicalFifth();
  const valid = () => nationalSeason2020(13, { saved });
  expect(valid()!.rows[0]).toMatchObject({ club: 'Sutton United', pts: 84, w: 25, d: 9, l: 8, gf: 72, ga: 36 });
  expect(valid()!.rows.slice(-2).map(r => r.club)).toEqual(["King's Lynn Town", 'Barnet']);
  const final = saved.ties[4];
  const replay = valid()!;
  expect(replay.record.ties[4]).not.toBe(final);
  expect(replay.record.ties[4].goals).not.toBe(final.goals);
  for (const bad of [{ kicks: '000011111111' }, { kicks: final.kicks + '0' }, { first: 2 }, { day: 19 },
    { home: 'Dover Athletic' }, { extra: [0, 1] }, { goals: [1, 0] }, { extra: undefined }]) {
    saved.ties[4] = { ...final, ...bad } as typeof final;
    expect(valid()).toBeNull();
  }
  saved.ties[4] = final;
  saved.results['Dover Athletic|Barnet'] = [1, 0];
  expect(valid()).toBeNull();
  delete saved.results['Dover Athletic|Barnet'];
  delete saved.results['Barnet|Wrexham'];
  expect(valid()).toBeNull();
});

it('uses wins before head-to-head at the National League title boundary', () => {
  const field = finish(national);
  const [a, b] = field.clubs;
  const row = { club: a, pts: 20, gf: 17, ga: 12, w: 5, d: 5, l: 2 };
  field.results[a + '|' + b] = [0, 1];
  field.results[b + '|' + a] = [1, 0];
  const race = (w: number) => nationalOrder({ ...field, table: [{ ...row, club: b, w }, row] }, 13);
  expect(race(4).rows[0].club).toBe(a);
  expect(race(5).rows[0].club).toBe(b);
});

it('generates independent seasons with a real playoff and reopens every score', () => {
  const ratings = Object.fromEntries(national.clubs.map((club, i) => [club, 52 + i % 9]));
  const champions = new Set(), promoted = new Set();
  for (let seed = 0; seed < 40; seed++) {
    const run = nationalSeason2020(seed, { ratings })!;
    expect(Object.keys(run.record.results)).toHaveLength(462);
    expect(run.rows.every(t => t.w + t.d + t.l === 42)).toBe(true);
    expect(run.up[0]).toBe(run.rows[0].club);
    expect(run.rows.slice(1, 7).map(r => r.club)).toContain(run.up[1]);
    champions.add(run.up[0]);
    promoted.add(run.up[1]);
    expect(nationalSeason2020(seed, { saved: JSON.parse(JSON.stringify(run.record)) })).toEqual(run);
    expect(nationalSeason2020(seed, { ratings })).toEqual(run);
  }
  expect(champions.size).toBeGreaterThan(3);
  expect(promoted.size).toBeGreaterThan(3);
  delete ratings.Barnet;
  expect(nationalSeason2020(0, { ratings })).toBeNull();
});

it('charges United only on their first return to EFL jurisdiction, including delayed relegation', () => {
  const row = { club: 'Sheffield United', pts: 10, w: 4, d: 1, l: 0, gf: 10, ga: 4,
    financialRuling: { response: 'settle', deduction: 3, season: 5 } };
  const draw = { season: 5, seeds: [], ties: [] };
  const prior = (tier: number): NonNullable<CareerState['eflSummer']> => ({
    championship: draw, playoffs: { one: draw, two: draw },
    leagues: [1, 2, 3, 4, 5].map(i => ({ table: i === tier ? [row] : [], goals: [] })),
  });
  expect(englishRulings(2, 4, 20240630)).toEqual([]);
  expect(englishRulings(2, 5, 20240630)).toEqual([]);
  for (const tier of [1, 2, 3, 4, 5]) {
    const efl = tier >= 2 && tier <= 4;
    const opening = englishPoints([row], tier, 5, 20240701);
    expect(opening[0].pts).toBe(efl ? 8 : 10);
    expect(englishPoints(opening, tier, 5, 20250630)).toEqual(opening);
    const next = englishPoints([row], 2, 6, 20250701, prior(tier));
    expect(next[0].pts).toBe(efl ? 10 : 8);
    expect(englishPoints([row], 3, 7, 20260701, { ...prior(1), previous: prior(tier) })).toEqual(next);
  }
  const state = { startYear: 2020, season: 6, week: 0, calendar: [{ type: 'league' as const, round: 0 }],
    historicalEnglishPyramid: 1 as const, historicalEfl: 1 as const, eflSummer: prior(1) };
  const blades = { club: row.club, pts: 3, w: 1, d: 0, l: 0, gf: 2, ga: 1 };
  const raw = [blades, { ...blades, club: 'Hull City', w: 0, d: 2, pts: 2, gf: 1 }];
  const table = (s: Parameters<typeof sortedWorldTable>[0], id = 'championship2020') => sortedWorldTable(s, id, raw);
  for (const id of ['championship2020', 'leagueOne2020', 'leagueTwo2020']) {
    expect(table(state, id).map(t => [t.club, t.pts])).toEqual([['Hull City', 2], [row.club, 1]]);
    expect(table({ ...state, eflSummer: prior(2) }, id)).toEqual(raw);
    expect(table({ ...state, historicalEfl: undefined }, id)).toEqual(raw);
  }
  expect(table(state, 'premier2020')).toEqual(raw);
  expect(row.pts).toBe(10);
  expect(blades.pts).toBe(3);
});

it('restores Gateshead’s eligibility when the next National League season starts', () => {
  const data: Data = read('clubManagerEfl2025')[4];
  const clubs = data.clubs.map(c => c === 'York City' ? 'Gateshead' : c === 'Gateshead' ? 'York City' : c);
  const field = finish({ ...data, clubs });
  const race = nationalRace({ ...field, season: 5 }, 13)!;
  expect(race.playoff.seeds[0]).toBe('Gateshead');
  expect(race.playoff.ties).toHaveLength(2);
  expect(race.playoff.seeds).toHaveLength(6);
});

it('fills each vacant regional place without cloning a club or regenerating a returning squad', () => {
  const first = ['Brackley Town', 'Truro City'];
  const busy = ['Scunthorpe United', 'Boreham Wood'];
  const next = ['Kidderminster Harriers', 'Torquay United'];
  const reserve = ['Chester', 'Eastbourne Borough'];
  expect(nationalArrivals(5)).toEqual([...first, ...busy]);
  expect(nationalArrivals(5, busy)).toEqual([...first, ...next]);
  expect(nationalArrivals(5, [...busy, ...next])).toEqual([...first, ...reserve]);
  expect(nationalArrivals(5, [...busy, ...next, 'Chester'])).toEqual([]);
  for (const club of [...first, ...reserve]) {
    expect(lowerEnglishSquad2020(143, club, 4)).toBeNull();
    const team = lowerEnglishSquad2020(143, club, 5)!;
    expect(team).toHaveLength(24);
    expect(team.every(t => t.n.includes('Simulated NL25'))).toBe(true);
    expect(new Set(team.map(t => t.worldRosterKey)).size).toBe(24);
  }
  for (const club of [...busy, ...next]) {
    const players = lowerEnglishSquad2020(143, club, 4)!.map(t => t.worldRosterKey);
    expect(lowerEnglishSquad2020(143, club, 5)!.filter(t => players.includes(t.worldRosterKey)).length).toBeGreaterThan(11);
  }
});

it('uses only the points in force on each decision date in the linked Championship', () => {
  const row = { club: '', w: 1, d: 5, l: 12, pts: 8, gf: 14, ga: 36 };
  for (const [club, before, day, old, loss] of [
    ['Sheffield Wednesday', 20251023, 20251024, 0, 12],
    ['Sheffield Wednesday', 20251130, 20251201, 12, 18],
    ['Leicester City', 20260204, 20260205, 0, 6],
    ['West Brom', 20260423, 20260424, 0, 2],
    ['Southampton', 20260630, 20260701, 0, 4],
  ] as const) {
    const team = { ...row, club };
    const season = day === 20260701 ? 7 : 6;
    expect(englishPoints([team], 2, 6, before)[0].pts).toBe(8 - old);
    const table = englishPoints([team], 2, season, day);
    expect(table[0].pts).toBe(8 - loss);
    expect(englishPoints(table, 2, season, day)).toEqual(table);
    for (const tier of [1, 3, 4, 5]) expect(englishPoints([team], tier, season, day)).toEqual([team]);
    expect(englishPoints([team], 2, season + 1, day + 10000)).toEqual([team]);
  }
});

it('keeps both South places and fills North vacancies from the 2025-26 standings', () => {
  const promoted = ['AFC Fylde', 'Kidderminster Harriers'];
  const south = ['Worthing', 'Hornchurch'];
  expect(nationalArrivals(6)).toEqual([...south, ...promoted]);
  for (const team of promoted) {
    expect(nationalArrivals(6, [team])).toEqual([...south, ...promoted.filter(t => t !== team), 'South Shields']);
  }
  const full = [...south, 'South Shields', 'Macclesfield'];
  expect(nationalArrivals(6, promoted)).toEqual(full);
  for (const club of full) {
    expect(lowerEnglishSquad2020(1, club, 5)).toBeNull();
    const side = lowerEnglishSquad2020(1, club, 6)!;
    expect(new Set(side.map(p => p.worldRosterKey)).size).toBe(24);
    expect(side.every(p => p.n.includes('Simulated NL26'))).toBe(true);
  }
});

it('projects promotion outside the five active divisions and keeps snapshots independent of input order', () => {
  const opening = openingEnglishField('era2020', 1)!;
  const original = [...opening.premier2020, ...opening.championship2020];
  const field: Data[] = read('clubManagerEfl2026');
  const active = field.flatMap(f => [...f.clubs]);
  const run = (year: number, seed: number) => nationalQualifiers(year, seed, original, active);
  expect(run(6, 143)).toEqual([]);
  expect(run(7, NaN)).toEqual([]);
  expect(nationalQualifiers(7, 143, original, active.slice(1))).toEqual([]);
  const first = run(7, 143);
  expect(first).toHaveLength(2);
  expect(nationalQualifiers(7, 143, [...original].reverse(), [...active].reverse())).toEqual(first);
  const promoted = new Set<string>();
  const cases = new Set<string>();
  for (let season = 7; season <= 26; season++) {
    const groups = run(season, 143);
    const clubs = groups.flatMap(g => g.rows.map(t => t.club));
    expect(new Set(clubs).size).toBe(clubs.length);
    expect(clubs.every(c => !active.includes(c))).toBe(true);
    for (const { rows, up } of groups) {
      expect(rows.every(t => t.w + t.d + t.l === (rows.length - 1) * 2)).toBe(true);
      expect(rows.reduce((sum, t) => sum + t.gf - t.ga, 0)).toBe(0);
      expect(rows.reduce((sum, t) => sum + t.w - t.l, 0)).toBe(0);
      expect(up[0]).toBe(rows[0].club);
      expect(rows.slice(1, 7).map(t => t.club)).toContain(up[1]);
      up.forEach(c => promoted.add(c));
    }
    const coming = groups.flatMap(g => g.up);
    expect(new Set(coming).size).toBe(4);
    cases.add(coming.sort().join('|'));
  }
  expect(promoted.size).toBeGreaterThan(12);
  expect(cases.size).toBeGreaterThan(12);
  expect(run(7, 143)).toEqual(first);
  expect(run(7, 144)).not.toEqual(first);
});

// RSSSF eng2022 through eng2026, promotion sections 2prom through 5prom. Each pair of leg
// scores is in first host order. Only the neutral final uses draw order.
function replayReturn(start: CareerState) {
  const ids = [...eflIds, conferenceId];
  const third = start.season === 3, fourth = start.season === 4;
  const seasonFive = start.season === 5;
  const sixth = start.season === 6;
  const data: (Data & { order: number[]; next: number[]; awarded?: [string, string] })[] =
    read(start.season === 2 ? 'clubManagerEflReturn' : 'clubManagerEfl' + (2020 + start.season));
  const fields = data.map(finish);
  const state = {
    ...start, table: fields[0].table,
    world: Object.fromEntries(ids.map((id, i) => [id, { table: fields[i].table }])),
    pairResults: Object.fromEntries(ids.map((id, i) => [id, fields[i].results])),
  } as unknown as CareerState;
  const race = eflRace(state)!;
  const fifth = race.fifth!;
  [race.upper.premier, race.upper.championship, race.one.table, race.two.table, fifth.rows]
    .forEach((table, i) => expect(table.map(t => t.club)).toEqual(data[i].order.map(k => data[i].clubs[k])));
  const conference = fifth.playoff;
  state.championshipPlayoffs = race.upper.playoff;
  state.eflPlayoffs = { one: race.one.playoff, two: race.two.playoff, conference };
  const draws = [race.upper.playoff, race.one.playoff, race.two.playoff];
  const legs = sixth ? [
    [[0, 0, 2, 0], [0, 0, 1, 2]],
    [[0, 1, 0, 2], [1, 0, 1, 0]],
    [[1, 2, 2, 2], [0, 1, 0, 0]],
  ] : seasonFive ? [
    [[0, 3, 0, 3], [1, 2, 1, 1]],
    [[2, 2, 1, 1], [0, 0, 0, 1]],
    [[0, 2, 1, 2], [0, 1, 0, 1]],
  ] : fourth ? [
    [[0, 0, 0, 4], [0, 0, 1, 3]],
    // Oxford's 1-0 first leg is confirmed in the 8 May match report.
    [[1, 3, 3, 2], [1, 0, 1, 1]],
    [[3, 0, 5, 1], [0, 2, 2, 0]],
  ] : third ? [
    [[2, 1, 0, 2], [0, 0, 1, 0]],
    [[4, 0, 1, 5], [1, 1, 0, 1]],
    [[1, 0, 1, 2], [1, 0, 1, 3]],
  ] : [
    [[1, 1, 0, 1], [1, 2, 2, 1]],
    [[2, 0, 0, 1], [1, 0, 1, 1]],
    [[2, 1, 1, 0], [2, 1, 0, 1]],
  ];
  for (const [i, draw] of draws.entries()) {
    for (const [j, tie] of draw.ties.entries()) {
      const [a, b, c, d] = legs[i][j];
      const pens = a + c === b + d;
      recordPromotionResult(tie, 1, tie.home, a, b, false, false, false);
      const extra = pens || (third && i === 2 && j === 1) || (seasonFive && i === 0 && j === 1)
        || (sixth && ((i === 0 && j === 1) || (i === 2 && j === 0)));
      const crewe = fourth && i === 2 && j === 1;
      if (crewe) expect(tie.home).toBe('Crewe Alexandra');
      const orient = seasonFive && i === 1 && j === 0;
      if (orient) expect(tie.home).toBe('Leyton Orient');
      recordPromotionResult(tie, 2, tie.home, c, d, a + c > b + d || crewe || orient, extra, pens);
    }
    drawNextPlayoffRound(draw, 2);
    const final = draw.ties[2];
    if (sixth) recordPromotionResult(final, 3, final.home, i === 2 ? 0 : 1, [0, 4, 3][i], i === 0, false, false);
    else if (seasonFive) recordPromotionResult(final, 3, final.home, i === 0 ? 1 : 0, i === 0 ? 2 : 1, false, false, false);
    else if (fourth) recordPromotionResult(final, 3, final.home, i === 2 ? 2 : 0, i === 2 ? 0 : i + 1, i === 2, false, false);
    else if (third) recordPromotionResult(final, 3, final.home, 1, i === 1 ? 0 : 1, i !== 2, true, i !== 1);
    else recordPromotionResult(final, 3, final.home, 0, i + 1, false, false, false);
  }
  expect(eflChange(state)).toBeNull();
  if (fourth) {
    expect(conference.seeds).toEqual(['Barnet', 'Bromley', 'Altrincham', 'Solihull Moors', 'FC Halifax Town']);
    expect(conference.ties).toHaveLength(1);
    expect(promotionRounds(conference, 2)).toEqual([2, 3]);
    expect(promotionRounds(conference, 3)).toEqual([0, 2, 3]);
    expect(conference.ties[0]).toMatchObject({ home: 'Solihull Moors', away: 'FC Halifax Town' });
  }
  const ties = sixth ? [[1, 0, 1], [1, 0, 0], [2, 1, 0], [1, 2, 1], [2, 2, 1]]
    : seasonFive ? [[3, 4, 1], [4, 0, 0], [0, 3, 0], [2, 2, 1], [3, 2, 1]]
    : fourth ? [[4, 2, 0], [0, 4, 0], [3, 1, 0], [2, 2, 1]]
    : third ? [[1, 2, 0], [1, 2, 0], [3, 2, 1], [3, 2, 1], [2, 2, 1]]
    : [[1, 2, 0], [1, 2, 1], [4, 5, 1], [3, 1, 0], [2, 1, 1]];
  for (const [i, [a, b, extra]] of ties.entries()) {
    const t = conference.ties[i];
    recordPromotionResult(t, 0, t.home, a, b, a > b || (a === b && !fourth && !seasonFive), !!extra, a === b);
    drawNextPlayoffRound(conference, t.stage === 'eliminator' ? 0 : 2);
  }
  const moves = eflChange(state)!;
  const next = { ...state, season: start.season + 1, leagueOverrides: moves.fields, eflSummer: eflSummer(state) };
  const resume = () => eflMembership(next, openingEnglishField('era2020', 1)!);
  expect(resume()).toEqual(moves.fields);
  const arrivals = sixth ? ['Worthing', 'Hornchurch', 'AFC Fylde', 'Kidderminster Harriers']
    : seasonFive ? ['Brackley Town', 'Truro City', 'Scunthorpe United', 'Boreham Wood']
    : fourth ? ['Tamworth', 'Yeovil Town', 'Boston United', 'Braintree Town']
    : third ? ['AFC Fylde', 'Ebbsfleet United', 'Kidderminster Harriers', 'Oxford City']
    : ['Gateshead', 'York City', 'Maidstone United', 'Dorking Wanderers'];
  ids.forEach((id, i) => {
    const teams = data.flatMap(f => f.clubs.filter((_, k) => f.next[k] === i + 1));
    if (i === 4) teams.push(...arrivals);
    expect([...moves.fields[id]].sort()).toEqual(teams.sort());
  });
  if (sixth) {
    const championship = race.upper.championship;
    expect(championship.slice(-4).map(t => [t.club, t.pts]))
      .toEqual([['West Brom', 51], ['Oxford United', 47], ['Leicester City', 46], ['Sheffield Wednesday', 0]]);
    expect(draws.map(d => d.ties[2].winner)).toEqual(['Hull City', 'Bolton Wanderers', 'Notts County']);
    const draw = draws[0];
    expect(draw.ties[1]).toMatchObject({ winner: 'Southampton', homeGoals: 1, awayGoals: 2, aet: true });
    expect(draw.ties[2]).toMatchObject({ home: 'Hull City', away: 'Middlesbrough' });
    expect(conference.ties[4]).toMatchObject({ winner: 'Rochdale', pens: true });
    // The raw feed has 2-1 at abandonment. The official win carries no
    // goals. Check the official order independently of the simulation.
    expect(data[4].awarded).toEqual(['Scunthorpe United', 'Wealdstone']);
    const [iron, stones] = data[4].awarded!;
    expect(fields[4].results[iron + '|' + stones]).toEqual([2, 1]);
    expect(fields[4].results[stones + '|' + iron]).toEqual([1, 1]);
    const table = fields[4].table.map(row => row.club === iron ? { ...row, gf: row.gf - 2, ga: row.ga - 1 }
      : row.club === stones ? { ...row, gf: row.gf - 1, ga: row.ga - 2 } : row);
    const official = nationalOrder({ ...fields[4], season: 6, table }, 143).rows;
    expect(official[4]).toMatchObject({ club: iron, gf: 77, ga: 62, pts: 82 });
    expect(official[14]).toMatchObject({ club: stones, gf: 67, ga: 74, pts: 56 });
    expect(official.map(t => t.club)).toEqual(data[4].order.map(i => data[4].clubs[i]));
    const played = next.eflSummer.championship;
    delete played.southamptonDecision;
    expect(resume()).toBeNull();
    played.southamptonDecision = true;
    expect(resume()).toEqual(moves.fields);
    played.ties[2].away = 'Southampton';
    expect(resume()).toBeNull();
    return;
  }
  if (seasonFive) {
    replayReturn(next);
    expect(race.upper.championship.slice(0, 3).map(t => [t.club, t.pts]))
      .toEqual([['Leeds United', 100], ['Burnley', 100], ['Sheffield United', 90]]);
    expect(fields[1].table.find(t => t.club === 'Sheffield United')!.pts).toBe(92);
    expect(draws.map(d => d.ties.at(-1)?.winner)).toEqual(['Sunderland', 'Charlton Athletic', 'AFC Wimbledon']);
    expect(conference.ties[3]).toMatchObject({ winner: 'Southend United', pens: true });
    expect(conference.ties[4]).toMatchObject({ winner: 'Oldham Athletic', homeGoals: 3, awayGoals: 2 });
    const late = next.eflSummer;
    late.playoffs.conference!.ties.pop();
    expect(resume()).toBeNull();
    return;
  }
  if (fourth) {
    replayReturn(next);
    expect(race.upper.premier[14]).toMatchObject({ club: 'Everton', pts: 40 });
    expect(race.upper.premier[16]).toMatchObject({ club: 'Nottingham Forest', pts: 32 });
    expect(race.one.table[11]).toMatchObject({ club: 'Wigan Athletic', pts: 62 });
    expect(race.one.table[16]).toMatchObject({ club: 'Reading', pts: 53 });
    expect(fifth.rows[8]).toMatchObject({ club: 'Southend United', pts: 65 });
    expect(conference.ties[2]).toMatchObject({ home: 'Bromley', away: 'Altrincham' });
    expect(conference.ties[3]).toMatchObject({ winner: 'Bromley', pens: true });
    expect(moves.fields.leagueTwo2020).toContain('Bromley');
    expect(moves.fields.conference2020).toContain('Gateshead');
    const archived = next.eflSummer.playoffs.conference!;
    archived.seeds.splice(4, 0, 'Gateshead');
    expect(resume()).toBeNull();
    archived.seeds.splice(4, 1);
    expect(resume()).toEqual(moves.fields);
    archived.ties.splice(1, 0, { ...archived.ties[0], home: 'Altrincham', away: 'Gateshead' });
    expect(resume()).toBeNull();
    return;
  }
  if (third) {
    expect(race.upper.championship.slice(-3).map(t => [t.club, t.pts]))
      .toEqual([['Reading', 44], ['Blackpool', 44], ['Wigan Athletic', 42]]);
    expect(fifth.rows[13].pts).toBe(59);
    replayReturn(next);
    return;
  }
  replayReturn(next);
  next.eflSummer.previous!.leagues[0].goals[0]++;
  expect(resume()).toBeNull();
  next.eflSummer.previous!.leagues[0].goals[0]--;
  next.eflSummer.playoffs.conference!.ties[2].legs = 2;
  expect(resume()).toBeNull();
  const final = conference.ties[4];
  recordPromotionResult(final, 3, final.home, 1, 2, false, true, false);
  expect(eflChange(state)?.fields.leagueTwo2020).toContain('Solihull Moors');
}
