import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/lib/clubManagerTactics';
import { addDays, isoDate } from '@/lib/calDate';
import {
  buildMarket, buyPlayer, fixtureFor, loadCareer, matchFacts, playNextEntry, PREMIER_LEAGUE_AVAILABILITY_2026_V1,
  PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1, PREMIER_LEAGUE_SCORING_2026_V1,
  resumeMatch, rivalRosterKey, startCareer, worldRosterFor, type CareerState,
} from '@/lib/clubManager';
import { entryDatesOf } from '@/lib/clubManagerCalendar';
import { keyedRng } from '@/lib/keyedRng';

afterEach(() => vi.restoreAllMocks());

function opening(rivals = true) {
  vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 6, 1));
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('rival-opening'));
  return startCareer('Arsenal', 'now', undefined, undefined, undefined, undefined, {
    premierLeagueScoring: PREMIER_LEAGUE_SCORING_2026_V1,
    premierLeagueAvailability: PREMIER_LEAGUE_AVAILABILITY_2026_V1,
    ...(rivals ? { premierLeagueRivalAvailability: PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1 } : {}),
  });
}

function kick(state: CareerState) {
  vi.spyOn(Math, 'random').mockImplementation(keyedRng('rival-kickoff'));
  const result = playNextEntry(state);
  expect(result.kind).toBe('halftime');
  return result.state;
}

describe('Premier League rival team sheets', () => {
  it('excludes a dated injury from a real opponent sheet and settles the same team after reload', () => {
    const career = opening();
    const fixture = fixtureFor(career, career.calendar[0])!;
    const date = entryDatesOf(career)[0];
    expect(career.premierLeagueRivalAvailability).toBe(PREMIER_LEAGUE_RIVAL_AVAILABILITY_2026_V1);
    const healthy = kick(career);
    const healthyThreat = matchFacts(career)?.oppDanger[0];
    const striker = healthy.live!.oppXi!.find(player => player.n === healthyThreat)!;
    expect(striker?.key).toBeTruthy();
    const injuredOn = isoDate(addDays(date, -1));
    const returnDate = isoDate(addDays(date, 10));
    const injury = { injuredOn, returnDate, days: 10 };
    career.rivalAvailability = {
      ...career.rivalAvailability!, players: [[striker.key!, injuredOn, 0, injury]],
    };
    const paused = kick(career);
    expect(paused.live?.rivalSelectionDate).toEqual(date);
    expect([...paused.live!.oppXi!, ...paused.live!.oppBench!].map(player => player.key)).not.toContain(striker.key);
    expect(matchFacts(career)?.oppDanger).not.toContain(striker.n);
    expect(paused.live!.lamOpp).toBeLessThan(healthy.live!.lamOpp);
    const loaded = loadCareer(JSON.stringify(paused));
    expect(loaded?.live?.oppXi).toEqual(paused.live?.oppXi);
    const settled = resumeMatch(loaded!);
    expect(settled.report?.rivalTeams).toHaveLength(19);
    const team = settled.report!.rivalTeams!.find(row => row.club === fixture.opponent)!;
    expect(team.starters).toEqual(paused.live?.oppXi);
    expect(team.appearances.some(player => player.key === striker.key)).toBe(false);
    expect(settled.state.rivalAvailability?.clubs).toContainEqual([
      fixture.opponent, 0, isoDate(date), team.starters.map(player => player.key),
    ]);
    expect(settled.state.rivalAvailability?.players.find(row => row[0] === striker.key)?.[3]).toEqual(injury);
    expect(settled.state.leagueBook?.fullSquads).toBe(true);
    expect(career.rivalAvailability?.clubs).toEqual([]);
  });

  it('keeps the original team sheet and league book in a save from before the edition', () => {
    const paused = kick(opening(false));
    expect(paused.live?.rivalSelectionDate).toBeUndefined();
    expect(paused.live?.oppXi?.every(player => !player.key)).toBe(true);
    const loaded = loadCareer(JSON.stringify(paused));
    const settled = resumeMatch(loaded!);
    expect(settled.report?.rivalTeams).toBeUndefined();
    expect(settled.state.rivalAvailability).toBeUndefined();
    expect(settled.state.leagueBook?.fullSquads).toBeUndefined();
  });

  it('fills the eleven with a registered spare keeper if only nine outfield players are available', () => {
    const career = opening();
    const opponent = fixtureFor(career, career.calendar[0])!.opponent;
    const roster = worldRosterFor(career, opponent);
    const healthy = [...roster.filter(row => row.p === 'GK').slice(0, 2), ...roster.filter(row => row.p !== 'GK').slice(0, 9)];
    expect(healthy.filter(row => row.p === 'GK')).toHaveLength(2);
    const date = entryDatesOf(career)[0];
    const injuredOn = isoDate(addDays(date, -1));
    const injury = { injuredOn, returnDate: isoDate(addDays(date, 5)), days: 5 };
    career.rivalAvailability = {
      ...career.rivalAvailability!,
      players: roster.filter(row => !healthy.includes(row)).map(row => [rivalRosterKey(career, opponent, row)!, injuredOn, 0, injury]),
    };
    const { live } = kick(career);
    const starterKeys = live!.oppXi!.map(row => row.key).sort();
    expect(starterKeys).toEqual(healthy.map(row => rivalRosterKey(career, opponent, row)).sort());
    expect(live?.oppXi?.filter(row => row.p === 'GK')).toHaveLength(1);
    expect(live?.oppXi?.filter(row => row.emergencyOutfield)).toHaveLength(1);
  });

  it('carries a market signing’s injury onto the new club and keeps him out until cleared', () => {
    const career = { ...opening(), budget: 1000 };
    const fixture = fixtureFor(career, career.calendar[0])!;
    const healthy = kick(career);
    const target = buildMarket(career).find(player => player.club === fixture.opponent
      && healthy.live!.oppXi!.some(line => line.n === player.name))!;
    expect(target).toBeDefined();
    const key = healthy.live!.oppXi!.find(line => line.n === target.name)!.key!;
    const date = entryDatesOf(career)[0];
    const injuredOn = isoDate(addDays(date, -1));
    const injury = { injuredOn, returnDate: isoDate(addDays(date, 5)), days: 5 };
    career.rivalAvailability = { ...career.rivalAvailability!, players: [[key, injuredOn, 0, injury]] };
    const bought = buyPlayer(career, target);
    const player = bought?.squad.find(member => member.name === target.name);
    expect(player?.matchInjury).toEqual(injury);
    expect(player?.injuryWeeks).toBe(1);
    const played = kick(loadCareer(JSON.stringify(bought))!);
    expect(played.live?.startXi).not.toContain(player?.id);
    expect(worldRosterFor(played, target.club).map(member => member.n)).not.toContain(target.name);
  });
});
