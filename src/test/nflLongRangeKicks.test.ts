import { describe, expect, it } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { ARCHETYPES, progress, simSeason, startCareer, type CareerPos } from '@/lib/nflMyCareer';
import { NFL_CAREER_SPORT } from '@/lib/nflCareerSport';
import { deriveSeasonOrWhy, disagreements, soFar } from '@/lib/season/core';
import { NFL_SEASON } from '@/lib/season/nfl';
import { buildUsSeason, type UsRow } from '@/lib/season/us';
import {
  currentUsCareerProgramme, prepareUsCareerProgramme, restoreUsCareerProgramme, saveUsCareerProgramme,
  settleUsCareerProgramme, usProgrammeDefaults, usProgrammeMenus,
} from '@/lib/usCareerProgramme';

const tactics = 'long-range-kicks' as const;
const longRangeChoice = { ...usProgrammeDefaults(), tactics };

function makePlayer(pos: CareerPos = 'K', name = 'Jules Ashgrove', ovr = 84) {
  const career = startCareer(name, pos, ARCHETYPES[pos][0], keyedRng('long range draft'), null, 'now');
  return { ...career, team: 'KC', role: 'starter' as const, ovr, pot: 91, health: 99, contractYears: 1 };
}

function play(source: ReturnType<typeof makePlayer>, takeLongRange: boolean) {
  const booked = saveUsCareerProgramme(source, 'nfl', takeLongRange ? longRangeChoice : usProgrammeDefaults());
  const career: typeof booked = JSON.parse(JSON.stringify(booked));
  const prep = prepareUsCareerProgramme(career, 'nfl');
  let draws = 0;
  const rng = () => { draws += 1; return 0.78; };
  const { line } = simSeason(career, 92, rng, true, prep);
  restoreUsCareerProgramme(career, prep);
  progress(career, rng, line.seasonRating);
  const receipt = settleUsCareerProgramme(career, line, 'nfl', prep);
  return { line, career, receipt, prep, draws };
}

describe('NFL My Career long-range kicking', () => {
  it('books the assignment for an available kicker and reads it back for the same season and team', () => {
    const source = makePlayer();
    const menu = usProgrammeMenus(source, 'nfl').find(section => section.id === 'tactics');
    expect(menu?.options.map(option => option.id)).toContain(tactics);
    const booked = saveUsCareerProgramme(source, 'nfl', longRangeChoice);
    const loaded: typeof booked = JSON.parse(JSON.stringify(booked));
    expect(currentUsCareerProgramme(loaded, 'nfl')).toMatchObject({ tactics, year: source.year, team: source.team });
    expect(currentUsCareerProgramme({ ...loaded, year: source.year + 1 }, 'nfl')).toBeNull();
    expect(currentUsCareerProgramme({ ...loaded, team: 'BUF' }, 'nfl')).toBeNull();
    const receiver = makePlayer('WR');
    expect(saveUsCareerProgramme(receiver, 'nfl', longRangeChoice)).toBe(receiver);
    const suspended = { ...source, suspendedSeasons: 1 };
    expect(saveUsCareerProgramme(suspended, 'nfl', longRangeChoice)).toBe(suspended);
    const unsigned = { ...source, contractYears: 0 };
    expect(saveUsCareerProgramme(unsigned, 'nfl', longRangeChoice)).toBe(unsigned);
  });

  it('replaces ordinary kicks and reconciles the saved stats with the game-by-game score ledger', () => {
    const source = makePlayer();
    const usual = play(source, false);
    const deep = play(source, true);
    const kicks = deep.line.longRangeKicks;
    expect(usual.line.longRangeKicks).toBeUndefined();
    expect(kicks).toBeDefined();
    if (!kicks) throw new Error('Missing long-range kicking receipt');
    expect(kicks.attempts).toBeGreaterThan(0);
    expect(kicks.attempts).toBeLessThanOrEqual(3);
    expect(kicks.replacedMakes).toBeLessThanOrEqual(usual.line.fgMade! - 1);
    expect(kicks.attempts - kicks.replacedMakes).toBeLessThanOrEqual(usual.line.fgAtt! - usual.line.fgMade!);
    expect(deep.line.fgAtt).toBe(usual.line.fgAtt);
    expect(deep.line.fgMade).toBe(usual.line.fgMade! - kicks.replacedMakes + kicks.made);
    expect(deep.line.longFg).toBe(Math.max(usual.line.longFg!, kicks.longestMade ?? 0));
    expect(deep.draws).toBe(usual.draws);
    expect(deep.line.teamResult).toBe(usual.line.teamResult);
    expect(usual.line.poStats?.fgAtt).toBeGreaterThan(0);
    expect(deep.line.poStats).toEqual(usual.line.poStats);
    expect(deep.career.contractYears).toBe(0);
    expect(deep.receipt?.decisions).toEqual([expect.objectContaining({ section: 'tactics', outcome: 'completed', actual: kicks.made })]);
    expect(deep.career.programme).toBeUndefined();
    const saved: typeof deep.career = JSON.parse(JSON.stringify(deep.career));
    const line = saved.seasons.at(-1)!;
    expect(line.longRangeKicks).toEqual(kicks);
    expect(settleUsCareerProgramme(saved, line, 'nfl', deep.prep)).toBeNull();
    expect(saved.programmeResults).toHaveLength(1);

    const row = line as unknown as UsRow;
    const replay = buildUsSeason(NFL_SEASON, saved, row, NFL_CAREER_SPORT.teamLabelOf);
    if (replay.ok === false) throw new Error(replay.line);
    const season = deriveSeasonOrWhy(replay.sport, row, replay.ctx);
    if (typeof season === 'string') throw new Error(season);
    expect(disagreements(replay.sport, row, replay.ctx, season)).toEqual([]);
    expect(soFar(season, season.games.length)).toMatchObject({ fgMade: line.fgMade, fgAtt: line.fgAtt });
  });

  it('trades some makes for the chance at longer kicks across paired seasons', () => {
    let ordinaryMakes = 0, deepMakes = 0, cleanMisses = 0, newLongs = 0;
    for (let index = 1; index <= 96; index++) {
      const source = makePlayer('K', `Jules Ashgrove ${index}`, 65);
      const usual = play(source, false).line;
      const deep = play(source, true).line;
      const kicks = deep.longRangeKicks;
      expect(kicks?.attempts).toBeGreaterThan(0);
      if (!kicks) throw new Error('Missing long-range kicking receipt');
      ordinaryMakes += kicks.replacedMakes;
      deepMakes += kicks.made;
      if (kicks.made === 0) {
        cleanMisses++;
        expect(kicks.longestMade).toBeUndefined();
        expect(deep.longFg).toBe(usual.longFg);
      }
      if ((deep.longFg ?? 0) > (usual.longFg ?? 0)) newLongs++;
    }
    expect(deepMakes).toBeLessThan(ordinaryMakes);
    expect(cleanMisses).toBeGreaterThan(0);
    expect(newLongs).toBeGreaterThan(0);
    console.log(`96 paired kicker seasons: ${ordinaryMakes} ordinary and ${deepMakes} deep makes, ${cleanMisses} all-miss receipts, ${newLongs} longer season bests`);
  });
});
