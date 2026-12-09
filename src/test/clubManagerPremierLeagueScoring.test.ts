import { describe, expect, it, vi } from 'vitest';
import {
  careerLeagueOf, finishSeason, fixtureFor, loadCareer, playNextEntry, resumeMatch,
  setHalftimeMentality, startCareer, startNextSeason, startSecondHalf, strengthOf,
  type CareerState, type Competition, type CustomClubSpec, type StartCareerOptions,
} from '@/lib/clubManager';
import { turnOnNoSack } from '@/lib/clubManagerStart';
import { keyedRng } from '@/lib/keyedRng';

const scoring = 'premier-league-scoring-2026-v1';
const settings = { premierLeagueScoring: scoring } as StartCareerOptions;

function seeded<T>(key: string, act: () => T) {
  const random = vi.spyOn(Math, 'random').mockImplementation(keyedRng(key));
  try {
    return { result: act(), draws: random.mock.calls.length };
  } finally {
    random.mockRestore();
  }
}

function fresh(club: string, opts?: StartCareerOptions, custom?: CustomClubSpec) {
  return seeded(`start-${club}`, () => startCareer(club, 'now', custom, undefined, undefined, undefined, opts)).result;
}

function nextOf(career: CareerState, competition: Competition) {
  const week = career.calendar.findIndex((entry, index) => index >= career.week && fixtureFor(career, entry)?.competition === competition);
  expect(week).toBeGreaterThanOrEqual(0);
  return { ...career, week };
}

function plain(state: CareerState) {
  const legacy = { ...state };
  delete legacy.premierLeagueScoring;
  return legacy;
}

function kick(career: CareerState, key: string, competition: Competition = 'league') {
  const start = seeded(key, () => playNextEntry(nextOf(career, competition))).result;
  expect(start.kind).toBe('halftime');
  expect(start.state.live).toBeDefined();
  return { state: start.state, live: start.state.live! };
}

describe('Club Manager Premier League scoring', () => {
  it('stamps a new career and uses the new league rates for the live match and the rest of the round', () => {
    const career = fresh('Arsenal', settings);
    expect(career.premierLeagueScoring).toBe(scoring);
    const opening = kick(career, 'opening');
    const old = kick(plain(career), 'opening');
    expect(opening.live.premierLeagueScoring).toBe(scoring);
    expect(old.live.premierLeagueScoring).toBeUndefined();
    const gap = strengthOf(opening.state, career.clubName) - strengthOf(opening.state, opening.live.opponent);
    expect(opening.live.lamMine! - old.live.lamMine!).toBeCloseTo((0.11 + gap * 0.03) / 2, 8);
    expect(opening.live.lamOpp! - old.live.lamOpp!).toBeCloseTo((0.11 - gap * 0.03) / 2, 8);

    const after = seeded('complete-round', () => resumeMatch(opening.state)).result;
    const afterOld = seeded('complete-round', () => resumeMatch(old.state)).result;
    expect(after.kind).toBe('match');
    const rivals = (state: CareerState) => Object.entries(state.pairResults?.premier ?? {}).filter(([pair]) => !pair.split('|').includes(career.clubName));
    expect(rivals(after.state)).toHaveLength(9);
    expect(rivals(after.state)).not.toEqual(rivals(afterOld.state));
    expect(after.state.table.reduce((sum, row) => sum + row.gf, 0)).toBe(
      Object.values(after.state.pairResults!.premier).reduce((sum, [home, away]) => sum + home + away, 0),
    );
  });

  it('reopens the same live match and still rewards halftime tactics', () => {
    const opening = kick(fresh('Arsenal', settings), 'reload');
    const loaded = loadCareer(JSON.stringify(opening.state));
    expect(loaded?.live?.premierLeagueScoring).toBe(scoring);
    expect(loaded?.live?.h1My).toEqual(opening.live.h1My);
    const uninterrupted = seeded('halftime', () => resumeMatch(opening.state));
    const resumed = seeded('halftime', () => resumeMatch(loaded!));
    expect(resumed.result.report).toEqual(uninterrupted.result.report);
    expect(resumed.draws).toBe(uninterrupted.draws);

    const attack = seeded('tactics', () => startSecondHalf(setHalftimeMentality(loaded!, 'attacking'))).result;
    const defend = seeded('tactics', () => startSecondHalf(setHalftimeMentality(loaded!, 'defensive'))).result;
    expect(attack?.live?.lam2Mine).toBeGreaterThan(defend!.live!.lam2Mine!);
    expect(attack?.live?.lam2Opp).toBeGreaterThan(defend!.live!.lam2Opp!);
  });

  it('keeps the same draw tape for an old save and keeps cups, custom clubs, other leagues and dailies on their existing rules', () => {
    const career = fresh('Arsenal');
    const old = loadCareer(JSON.stringify(career));
    expect(old?.premierLeagueScoring).toBeUndefined();
    const quick = (state: CareerState, competition: Competition) => seeded('legacy', () => playNextEntry(nextOf(state, competition), { skipHalftime: true }));
    const before = quick(career, 'league');
    const resumed = quick(old!, 'league');
    expect(resumed.result.report).toEqual(before.result.report);
    expect(resumed.result.state.table).toEqual(before.result.state.table);
    expect(resumed.draws).toBe(before.draws);
    const marked = fresh('Arsenal', settings);
    const cup = quick(marked, 'cup');
    const oldCup = quick(plain(marked), 'cup');
    expect(cup.result.report).toEqual(oldCup.result.report);
    expect(cup.draws).toBe(oldCup.draws);

    const madrid = fresh('Real Madrid', settings);
    expect(madrid.premierLeagueScoring).toBeUndefined();
    expect(fresh('Arsenal', { ...settings, noWorldComps: true }).premierLeagueScoring).toBeUndefined();
    const custom = fresh('Harbour Town', settings, {
      name: 'Harbour Town', stadium: 'Harbour Park', crest: { initials: 'HT', shape: 0, pattern: 0, color1: '#233044', color2: '#ffffff' },
      budgetTier: 'mid', leagueId: 'premier', replacedClub: 'Coventry City',
    });
    expect(custom.premierLeagueScoring).toBeUndefined();
  });

  it('completes a first season and preserves the rule for a second Premier League season, including a move away', () => {
    const first = turnOnNoSack(fresh('Arsenal', settings))!;
    const finished = seeded('full-season', () => {
      let career = first;
      let steps = 0;
      while (steps <= career.calendar.length) {
        const result = playNextEntry(career, { skipHalftime: true });
        expect(result.blocked).toBeUndefined();
        career = result.state;
        if (result.kind === 'seasonOver') return finishSeason(career).state;
        steps += 1;
      }
      throw new Error('First season did not finish');
    }).result;
    expect(finished.history.at(-1)?.season).toBe(1);
    expect(Object.keys(finished.pairResults!.premier)).toHaveLength(380);

    const yearTwo = seeded('summer', () => startNextSeason(finished)).result;
    expect(yearTwo.season).toBe(2);
    expect(kick(yearTwo, 'year-two').live.premierLeagueScoring).toBe(scoring);

    const newJob = seeded('new-job', () => startNextSeason(finished, 'Real Madrid')).result;
    expect(newJob.clubName).toBe('Real Madrid');
    expect(careerLeagueOf(newJob).id).toBe('laliga');
    expect(kick(newJob, 'job-kickoff').live.premierLeagueScoring).toBeUndefined();
  }, 45000);
});
