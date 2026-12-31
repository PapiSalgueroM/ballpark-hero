import { expect, it, vi } from 'vitest';
import { FALLBACK_CLUBS, type SeasonRecord } from '@/lib/soccerCareerEngine';
import { archiveLastCup, cupRecording, type ArchivedCup } from '@/lib/soccerCareerCupArchive';
import { cupFor, drawCupRun, readCupRun } from '@/lib/soccerCareerCup';
import { recordedCupTotals, savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { competitionCareer, cupSeason } from './fixtures/soccerSeasonCompetitions1173';

function season(seed: number, won = true) {
  const cupRun = drawCupRun({ status: cupFor('England', 2027), club: 'Arsenal', year: 2027, won, chance: .3,
    clubs: FALLBACK_CLUBS, goals: 14, apps: 42, seedKey: 'archive-' + seed, includeOpening: true, recordMoments: true })!;
  return { ...cupSeason, domesticCup: won, cupRun };
}

it('replays every recorded attempt in order through a JSON save, including the deciding kick', () => {
  const draw = vi.spyOn(Math, 'random');
  let penalties = 0, exits = 0, games = 0;
  try {
    for (let n = 0; n < 256; n++) {
      const original = season(n, n % 3 !== 0);
      const before = JSON.stringify(original);
      const held = [original];
      const compact = archiveLastCup(held);
      expect(compact).not.toBe(held);
      expect(JSON.stringify(original)).toBe(before);
      expect(JSON.stringify(compact[0]).length).toBeLessThan(before.length);
      const reload: SeasonRecord[] = JSON.parse(JSON.stringify(compact));
      expect(archiveLastCup(reload)).toBe(reload);
      const row = reload[0], cup = readCupRun(row)!;
      expect(cup).toEqual(readCupRun(original));
      expect(cupRecording(row, cup)).toEqual(original.cupRun.moments);
      expect(recordedCupTotals(row)).toEqual(recordedCupTotals(original));
      const live = savedSeasonCompetitions(competitionCareer, original).find(c => c.id === 'domestic')!;
      const saved = savedSeasonCompetitions(competitionCareer, row).find(c => c.id === 'domestic')!;
      expect(saved).toEqual(live);
      if (cup.final?.decidedBy === 'penalties') penalties++;
      if (cup.stages.length === 1) exits++;
      for (let index = 0; index < live.matches.length; index++) {
        expect(savedCupSteps(competitionCareer, row, saved, index))
          .toEqual(savedCupSteps(competitionCareer, original, live, index));
        games++;
      }
    }
    expect(penalties).toBeGreaterThan(0);
    expect(exits).toBeGreaterThan(0);
    expect(games).toBeGreaterThan(650);
    expect(draw).not.toHaveBeenCalled();
  } finally { draw.mockRestore(); }
});

it('keeps old rows, unknown fields and unfinished or damaged records unchanged', () => {
  const older = season(1);
  for (const change of [{ moments: undefined }, { unknown: true },
    { moments: { ...older.cupRun.moments!, extraData: true } }, { stages: [] }]) {
    const rows = [older, { ...older, cupRun: { ...older.cupRun, ...change } }];
    expect(archiveLastCup(rows)).toBe(rows);
  }
  const rows = [older, season(2)];
  expect(archiveLastCup(rows)[0]).toBe(older);
  expect(readCupRun(older)).not.toBeNull();
  for (const cupRun of ['old', 1, { ...older.cupRun, stages: [older.cupRun.stages[0], null] }]) {
    const damaged = [{ ...older, cupRun } as unknown as SeasonRecord];
    expect(archiveLastCup(damaged)).toBe(damaged);
    expect(readCupRun(damaged[0])).toBeNull();
  }
});

it('rejects damaged scores, but retains the result when only the replay is corrupt', () => {
  const saved: SeasonRecord = JSON.parse(JSON.stringify(archiveLastCup([season(3)])[0]));
  const run = saved.cupRun as ArchivedCup;
  expect(run.replay).toBeTruthy();
  for (const replay of [undefined, null, {}, 'x'.repeat(1025), run.replay!.slice(0, -1), run.replay + 'q']) {
    const row = { ...saved, cupRun: { ...run, replay } } as SeasonRecord;
    expect(readCupRun(row)).toEqual(readCupRun(saved));
    expect(recordedCupTotals(row)).toBeNull();
  }
  for (const broken of [{ opening: [] }, { stages: [] }, { pokalScores: {} }, { roundsV1: [null] }, { roundsV1: run.roundsV1.slice().reverse() }]) {
    expect(readCupRun({ ...saved, cupRun: { ...run, ...broken } })).toBeNull();
  }
  expect(recordedCupTotals({ ...saved, year: saved.year + 1 })).toBeNull();
});
