import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  engineRegistrations, europeanAwayGoalsApply, finishSeason, loadCareer, playNextEntry,
  restoreEngineRegistrations, sortedUclGroup, startCareer, startNextSeason, trimCareer,
  uclGroupRule, worldYear, type TableRow, type CareerState,
} from '@/lib/clubManager';
import { ensureEraRosters } from '@/lib/clubManagerEras';
import { worldCompView } from '@/lib/clubManagerWorldView';
import { finalNight } from '@/lib/clubManagerFinalNight';
import { noteUclGroupResult, sortedUclGroupTable, UCL_GROUP_LEDGER, uclGroupFootnote } from '@/lib/clubManagerUclGroups';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';
import { groupResults } from './fixtures/soccerEuropeanGroups2010to2014';
import { firstStageShape } from '@/lib/soccerCareerContinental';
import { FALLBACK_CLUBS, initCareer, simulateUCL, type SeasonRecord } from '@/lib/soccerCareerEngine';

const random = Math.random;
const registration = engineRegistrations();
beforeAll(async () => { await ensureEraRosters('era2020'); });
afterEach(() => { Math.random = random; restoreEngineRegistrations(registration); });

function table(games: [string, string, number, number][]) {
  const rows = new Map<string, TableRow>();
  const pairResults: Record<string, Record<string, [number, number]>> = {};
  function add(club: string, gf: number, ga: number) {
    const r = rows.get(club) ?? { club, w: 0, d: 0, l: 0, pts: 0, gf: 0, ga: 0 };
    r.gf += gf;
    r.ga += ga;
    if (gf > ga) { r.pts += 3; r.w++; }
    else if (gf === ga) { r.pts++; r.d++; }
    else r.l++;
    rows.set(club, r);
  }
  for (const [home, away, hg, ag] of games) {
    noteUclGroupResult(pairResults, home, away, hg, ag);
    add(home, hg, ag);
    add(away, ag, hg);
  }
  return { rows: [...rows.values()], pairResults };
}

describe('Historical Champions League tables in both games', () => {
  it.each(groupResults)('matches the published %i group %s from twelve home and away results', (year, _letter, clubs) => {
    const games: [string, string, number, number][] = [];
    clubs.forEach(([home, , scores], i) => {
      const visitors = clubs.filter((_, k) => k !== i);
      scores.forEach(([hg, ag], k) => games.push([home, visitors[k][0], hg, ag]));
    });
    expect(games).toHaveLength(12);
    // A stable sort retaining input order must fail. Supply the rows and the
    // fixture ledger independently of the expected ranking.
    const { rows, pairResults } = table(games.reverse());
    const unordered = rows.sort((a, b) => b.club.localeCompare(a.club));
    const state = { eraId: 'era2010', startYear: 2010, season: year - 2009, europeanSeasonRules: true as const, pairResults };
    const manager = sortedUclGroup(state, unordered);
    const player = sortedUclGroupTable(unordered, firstStageShape(year, true).tiebreak, pairResults[UCL_GROUP_LEDGER]);
    for (const ranked of [manager, player]) {
      expect(ranked.map(r => [r.club, [r.w, r.d, r.l, r.gf, r.ga, r.pts]])).toEqual(clubs.map(([name, line]) => [name, line]));
    }
  });
});

describe('The 2011 and 2013 changes to Article 7.06', () => {
  const from2010 = { eraId: 'era2010', startYear: 2010 };
  function order(year: number, games: [string, string, number, number][]) {
    const { rows, pairResults } = table(games);
    expect(rows.every(r => r.w + r.d + r.l === 6)).toBe(true);
    const season = year - 2009;
    const state = { ...from2010, season, pairResults, europeanSeasonRules: true as const };
    const player = firstStageShape(year, true).tiebreak;
    expect(uclGroupRule(state)).toBe(player);
    const manager = sortedUclGroup(state, rows);
    expect(sortedUclGroupTable(rows, player, pairResults[UCL_GROUP_LEDGER])).toEqual(manager);
    return manager.map(row => row.club).join('');
  }

  it.each([2011, 2012, 2013, 2014])('plays a %i player debut using the recorded group rule', year => {
    Math.random = keyedRng('European debut');
    const stats = { pace: 80, shooting: 80, passing: 80, dribbling: 80, defending: 80, physical: 80, reflexes: 80 };
    const career = initCareer('Alex', 'Spain', 'CM', '2010s', stats, 85, year, FALLBACK_CLUBS, null, 88);
    Object.assign(career, { historicalLeagueFields: 1, currentClub: 'Real Madrid', currentLeague: 'La Liga',
      currentClubCountry: 'Spain', currentClubTier: 1, seasons: [] });
    const record = { year, club: 'Real Madrid', type: 'playing', ovr: 85, goals: 2, assists: 5,
      leagueApps: 28, apps: 34, rating: 7.3 } as SeasonRecord;
    Math.random = keyedRng('European debut');
    const result = simulateUCL(career, record);
    expect(result.qualified).toBe(true);
    const stage = result.firstStage?.stages[0];
    expect(stage?.games).toHaveLength(6);
    expect(stage?.footnote).toContain(year < 2013 ? 'just two clubs' : 'then goals, then away goals');
  });

  it('leaves existing seasons alone and agrees on the rule for both new careers', () => {
    for (const year of [2010, 2011, 2012, 2013, 2014, 2015]) {
      const season = year - 2009;
      expect(uclGroupRule({ ...from2010, season })).toBe('h2hAway');
      const original = year === 2010 ? 'h2hAway' : year === 2015 ? 'h2hFull' : 'leaguePhase';
      expect(firstStageShape(year).tiebreak).toBe(original);
      const current = year === 2010 ? 'h2hAway' : year < 2013 ? 'h2hPair' : 'h2hFull';
      expect(uclGroupRule({ ...from2010, season, europeanSeasonRules: true })).toBe(current);
      expect(firstStageShape(year, true).tiebreak).toBe(current);
    }
  });

  it('counts five goals for A ahead of four for B from 2011 despite fewer away goals', () => {
    const games: [string, string, number, number][] = [
      ['A','B',3,2], ['A','C',1,0], ['B','A',1,0], ['B','C',1,0], ['C','A',2,1], ['C','B',1,0],
      ['A','D',1,0], ['B','D',1,0], ['C','D',1,0], ['D','A',0,1], ['D','B',0,1], ['D','C',0,1],
    ];
    expect(order(2010, games)).toBe('BACD');
    expect(order(2011, games)).toBe('ABCD');
  });

  it('restarts the comparison for a remaining pair before using the whole group in 2011 and 2012', () => {
    const games: [string, string, number, number][] = [
      ['A','B',1,0], ['A','C',2,0], ['B','A',2,1], ['B','C',1,0], ['C','A',2,0], ['C','B',2,1],
      ['A','D',1,0], ['B','D',5,0], ['C','D',1,0], ['D','A',0,1], ['D','B',0,1], ['D','C',0,1],
    ];
    expect(order(2010, games)).toBe('BACD');
    expect(order(2011, games)).toBe('ABCD');
    expect(order(2012, games)).toBe('ABCD');
    expect(uclGroupFootnote([], 'h2hPair')).toContain('just two clubs');
  });

  it('restarts for three remaining clubs only from 2013', () => {
    // Every team has six draws and three goals. D has three away goals, the others have one each.
    const games: [string, string, number, number][] = [
      ['A','B',0,0], ['A','C',0,0], ['A','D',2,2], ['B','A',0,0], ['B','C',1,1], ['B','D',1,1],
      ['C','A',1,1], ['C','B',1,1], ['C','D',0,0], ['D','A',0,0], ['D','B',0,0], ['D','C',0,0],
    ];
    expect(order(2012, games)).toBe('DABC');
    expect(order(2013, games)).toBe('DCBA');
    expect(order(2014, games)).toBe('DCBA');
  });
});

const newWorld = { eraId: 'era2020', startYear: 2020, europeanSeasonRules: true as const };

describe('European seasons at the end of the away goals rule', () => {
  it.each([2005, 2010, 2015, 2020])('keeps %i unmarked saves unchanged and reads the current year of a new career', year => {
    const start = { eraId: 'era' + year, startYear: year };
    for (const cutoff of [2020, 2021, 2022, 2023]) {
      const legacy = { ...start, season: cutoff - year + 1 };
      const active = { ...legacy, europeanSeasonRules: true as const };
      expect(europeanAwayGoalsApply(legacy)).toBe(true);
      expect(uclGroupRule(legacy)).toBe(year < 2015 ? 'h2hAway' : 'h2hFull');
      expect(europeanAwayGoalsApply(active)).toBe(cutoff === 2020);
      expect(uclGroupRule(active)).toBe(cutoff === 2020 ? 'h2hFull' : 'h2h2021');
      expect(firstStageShape(cutoff, true).tiebreak).toBe(uclGroupRule(active));
    }
    expect(firstStageShape(2021).tiebreak).toBe('leaguePhase');
    expect(firstStageShape(2024, true)).toMatchObject({ kind: 'leaguePhase', games: 8, tiebreak: 'leaguePhase' });
  });

  it('does not award a place for an extra away goal in the two direct meetings after 2020-21', () => {
    const { rows, pairResults } = table([
      ['East','West',1,0], ['West','East',2,1],
      ['North','West',0,4], ['West','North',3,0], ['East','North',1,0], ['North','East',0,1],
      ['South','East',0,1], ['West','South',2,0], ['East','South',1,0], ['South','West',0,1],
      ['North','South',0,0], ['South','North',0,0],
    ]);
    const order = (season: number) => sortedUclGroup({ ...newWorld, season, pairResults }, rows).map(r => r.club);
    expect(order(1).slice(0,2)).toEqual(['East', 'West']);
    expect(order(2).slice(0,2)).toEqual(['West', 'East']);
    expect(uclGroupFootnote(rows, 'h2h2021', pairResults[UCL_GROUP_LEDGER])).toContain('group goal difference');
  });

  it('reconstructs Group H in 2022-23 and ranks Benfica above PSG on nine group away goals to six', () => {
    const { rows, pairResults } = table([
      ['Benfica','Maccabi Haifa',2,0], ['PSG','Juventus',2,1], ['Juventus','Benfica',1,2],
      ['Maccabi Haifa','PSG',1,3], ['Benfica','PSG',1,1], ['Juventus','Maccabi Haifa',3,1],
      ['PSG','Benfica',1,1], ['Maccabi Haifa','Juventus',2,0], ['Benfica','Juventus',4,3],
      ['PSG','Maccabi Haifa',7,2], ['Juventus','PSG',1,2], ['Maccabi Haifa','Benfica',1,6],
    ]);
    const rule = firstStageShape(2022, true).tiebreak;
    const pairs = pairResults[UCL_GROUP_LEDGER];
    const away = (club: string) => Object.entries(pairs).reduce((n, [key, score]) =>
      n + (key.endsWith('|' + club) ? score[1] : 0), 0);
    expect([away('Benfica'), away('PSG')]).toEqual([9, 6]);
    const ranked = sortedUclGroupTable(rows, rule, pairs, (a,b) => b.localeCompare(a));
    expect(ranked.slice(0,2).map(r => [r.club,r.pts,r.gf,r.ga])).toEqual([['Benfica',14,16,7],['PSG',14,16,7]]);
    expect(sortedUclGroup({ ...newWorld, season: 3, pairResults }, rows)).toEqual(ranked);
  });

  let summer: string | undefined;
  function afterSummer() {
    if (summer) return loadCareer(summer)!;
    Math.random = keyedRng('European season transition');
    let state = turnOnNoSack(startCareer('Real Madrid', 'era2020', undefined, undefined, undefined, undefined,
      { europeanSeasonRules: true, historicUclField: true }));
    expect(europeanAwayGoalsApply(state)).toBe(true);
    expect(state.europeanSeasonRules).toBe(true);
    for (let n = 0; n < 160 && state.week < state.calendar.length; n++)
      state = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
    expect(state.week).toBe(state.calendar.length);
    const next = startNextSeason(finishSeason(state).state);
    summer = JSON.stringify(trimCareer(next));
    return loadCareer(summer)!;
  }

  it('plays through the 2020 summer and reopens with the 2021 European rule', () => {
    const reopened = afterSummer();
    expect(worldYear(reopened)).toBe(2021);
    expect(europeanAwayGoalsApply(reopened)).toBe(false);
    expect(uclGroupRule(reopened)).toBe('h2h2021');
    expect(reopened.history[0].season).toBe(1);
    const older = loadCareer(JSON.stringify({ ...trimCareer(reopened), europeanSeasonRules: undefined }))!;
    expect(europeanAwayGoalsApply(older)).toBe(true);
    expect(uclGroupRule(older)).toBe('h2hFull');
  });

  it('rebuilds the eight tables in the second season from the final night scores, including a reload', () => {
    let state: CareerState = afterSummer();
    Math.random = keyedRng('2021 European group stage');
    expect(state.uclGroup).toBeTruthy();
    const playUntil = (target: number) => {
      for (let i = 0; i < 100 && (state.uclGroup?.matchday ?? -1) < target; i++)
        state = playNextEntry(state, { skipHalftime: true, noCoach: true }).state;
      expect(state.uclGroup?.matchday).toBe(target);
    };
    playUntil(5);
    state = loadCareer(JSON.stringify(trimCareer(state)))!;
    const rule = uclGroupRule(state);
    expect(rule).toBe('h2h2021');
    const before = worldCompView(state, 'ucl')!;
    expect(before.groups).toHaveLength(8);
    playUntil(6);
    const after = worldCompView(state, 'ucl')!;
    const last = after.nights.filter(n => n.stage === 'md').at(-1)!.fixtures;
    expect(last).toHaveLength(16);
    for (const g of before.groups!) {
      const projection = finalNight(before, rule, g.letter)!;
      expect(projection.matches).toHaveLength(2);
      const rows = projection.calculate(projection.matches.map(m => {
        const actual = last.find(f => f.home === m.home && f.away === m.away)!;
        return [actual.homeGoals!, actual.awayGoals!];
      }));
      expect(rows).toEqual(after.groups!.find(row => row.letter === g.letter)!.rows);
    }
  });

  it('uses six group games in the first 2021 player season, even with no previous records', () => {
    Math.random = keyedRng('European debut');
    const stats = { pace: 80, shooting: 80, passing: 80, dribbling: 80, defending: 80, physical: 80, reflexes: 80 };
    const career = initCareer('Alex', 'Spain', 'CM', '2020s', stats, 85, 2021, FALLBACK_CLUBS, null, 88);
    Object.assign(career, { historicalLeagueFields: 1, currentClub: 'Real Madrid', currentLeague: 'La Liga',
      currentClubCountry: 'Spain', currentClubTier: 1, seasons: [] });
    const record = { year: 2021, club: 'Real Madrid', type: 'playing', ovr: 85, goals: 2, assists: 5,
      leagueApps: 28, apps: 34, rating: 7.3 } as SeasonRecord;
    Math.random = keyedRng('European first season');
    // The first qualification roll here is 0.996. Keep this missed
    // qualification as a control as well as checking a successful draw.
    expect(simulateUCL(career, record)).toMatchObject({ qualified: false, matches: [] });
    Math.random = keyedRng('European debut');
    const result = simulateUCL(career, record);
    expect(result.qualified).toBe(true);
    expect(result.firstStage?.kind).toBe('groups');
    expect(result.firstStage?.stages[0].games).toHaveLength(6);
    expect(result.firstStage?.stages[0].footnote).toContain('group goal difference');
  });
});
