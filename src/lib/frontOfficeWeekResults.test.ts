import { describe, expect, it } from 'vitest';
import { FO_DEPTH } from '@/data/frontOfficeDepth';
import {
  initLeague, injuryPass, readNflGameInjuries, readNflGameRatings, readNflSettledWeek, REGULAR_WEEKS, reviewNflWeekRatings,
  setPracticeElevation, settleNflWeekResults, simGame, withPracticeElevations, type LeagueState, type NflInjuryDiagnosis,
} from '@/lib/frontOffice';
import { isFrontOfficeSave } from '@/lib/frontOfficeSave';
import { keyedRng } from '@/lib/keyedRng';

const team = 'KC';
const clone = (league: LeagueState): LeagueState => JSON.parse(JSON.stringify(league));
const ownGame = (league: LeagueState, week: number) =>
  league.schedule[week - 1].find(game => game.home === team || game.away === team)!;

it('keeps an elevated player’s adjusted diagnosis and original weekly draws after he returns to practice', () => {
  const league = initLeague(keyedRng('NFL elevated injury receipt'), { depth: FO_DEPTH, userTeam: team });
  const elevated = league.teams[team].practice![0];
  expect(setPracticeElevation(league, team, elevated.id, true)).toBe(true);
  const run = (keepInjuries: boolean) => {
    const world = clone(league);
    const entries: NflInjuryDiagnosis[] = [];
    let draws = 0;
    const news = withPracticeElevations(world, team, () => {
      const active = Object.values(world.teams).flatMap(club => club.players.filter(player => player.out === 0));
      const index = active.findIndex(player => player.id === elevated.id);
      expect(index).toBeGreaterThanOrEqual(0);
      return injuryPass(world.teams, () => {
        const draw = draws++;
        if (draw === index) return 0.001;
        if (draw === index + 1) return 0.99;
        return 0.5;
      }, (_club, _player, weeks) => weeks - 1, keepInjuries ? { team, entries } : undefined);
    });
    const played = world.schedule[0].map(game => simGame(game, world.teams, () => { draws++; return 0.42; }));
    world.schedule[0] = settleNflWeekResults(world, played, team, entries);
    return { world, news, entries, draws };
  };
  const withReport = run(true), withoutReport = run(false);
  expect(withReport.news).toEqual([{ team, player: elevated.name, weeks: 3 }]);
  expect(withReport.news).toEqual(withoutReport.news);
  expect(withReport.draws).toBe(withoutReport.draws);
  expect(withReport.world.teams[team].players.some(player => player.id === elevated.id)).toBe(false);
  expect(withReport.world.teams[team].practice?.find(player => player.id === elevated.id)?.out).toBe(3);
  expect(readNflGameInjuries(ownGame(withReport.world, 1), team, league.season)?.entries).toEqual([[elevated.id, elevated.name, 3]]);
  expect(readNflGameInjuries(ownGame(withReport.world, 1), team, league.season + 1)).toBeUndefined();
  delete ownGame(withReport.world, 1).injuryReport;
  expect(withReport.world).toEqual(withoutReport.world);
});

describe('NFL weekly results rating history', () => {
  it('saves exact review deltas only on the user fixture while keeping the scored results identical', () => {
    const fixture = initLeague(() => 0.42);
    const before = clone(fixture);
    const after = clone(fixture);
    let oldDraws = 0;
    let newDraws = 0;
    for (let week = 1; week <= REGULAR_WEEKS; week += 1) {
      before.week = week;
      after.week = week;
      const beforeGames = before.schedule[week - 1].map(game => simGame(game, before.teams, () => { oldDraws++; return 0.42; }));
      const afterGames = after.schedule[week - 1].map(game => simGame(game, after.teams, () => { newDraws++; return 0.42; }));
      const roster = after.teams[team].players;
      const oldRatings = roster.map(player => player.ovr);
      reviewNflWeekRatings(before, team);
      reviewNflWeekRatings(after, team);
      before.schedule[week - 1] = beforeGames;
      after.schedule[week - 1] = settleNflWeekResults(after, afterGames, team);
      expect(after.schedule[week - 1].filter(game => game.ratingChanges)).toEqual([ownGame(after, week)]);
      expect(readNflGameRatings(ownGame(after, week), team)).toEqual(before.ratingReview?.changes);
      expect(readNflGameRatings(ownGame(after, week), team)).toEqual(roster.flatMap((player, i) => player.ovr !== oldRatings[i]
        ? [[player.name, player.ovr - oldRatings[i]]]
        : []));
    }
    expect(after.schedule.flatMap(games => games.flatMap(game => game.ratingChanges?.changes ?? [])).length).toBeGreaterThan(0);
    expect(readNflGameRatings(ownGame(after, 1), team)).toEqual([]);
    expect(newDraws).toBe(oldDraws);
    const roundTrip = clone(after);
    expect(isFrontOfficeSave({ league: roundTrip, myTeam: team, phase: 'recap' }, 'NFL', REGULAR_WEEKS)).toBe(true);
    expect(readNflSettledWeek(roundTrip, 17)).toEqual(after.schedule[16]);
    for (const week of after.schedule) for (const game of week) delete game.ratingChanges;
    expect(after).toEqual(before);
  });

  it('treats legacy, mismatched and malformed data as unavailable without discarding a valid score', () => {
    const league = initLeague(() => 0.42);
    const games = league.schedule[0].map(game => simGame(game, league.teams, () => 0.42));
    league.schedule[0] = games;
    const played = ownGame(league, 1);
    expect(readNflSettledWeek(league, 1)).toEqual(games);
    expect(readNflSettledWeek(league, 2)).toEqual([]);
    expect(readNflGameRatings(played, team)).toBeNull();
    league.ratingReview = { week: 2, team, changes: [['Simulated mover', 1]] };
    expect(settleNflWeekResults(league, games, team)).toBe(games);
    played.ratingChanges = { team: played.home === team ? played.away : played.home, changes: [] };
    expect(readNflGameRatings(played, team)).toBeNull();
    played.ratingChanges = { team, changes: [['', 1]] };
    expect(readNflGameRatings(played, team)).toBeNull();
    const upcoming = ownGame(league, 2);
    upcoming.ratingChanges = { team, changes: [] };
    expect(readNflGameRatings(upcoming, team)).toBeNull();
    expect(readNflSettledWeek(league, 1)).toEqual(games);
  });
});
