import { describe, expect, it, vi } from 'vitest';
import { keyedRng } from '@/lib/keyedRng';
import { NBA_ARCHETYPES, nbaCampBattle, nbaSeasonCampBattle, simNbaSeason, startNbaCareer, type NbaCareerPos } from '@/lib/nbaMyCareer';
import { NBA_ROTATION_CAMP as camp, readNbaRotationCampReceipt } from '@/lib/nbaRotationCamp';
import { prepareUsCareerProgramme, saveUsCareerProgramme, usProgrammeDefaults } from '@/lib/usCareerProgramme';

const quality = 80;
const half = () => 0.5;
const good = ['rim', 'left-corner', 'rim', 'right-wing'];
const bad = ['top', 'rim', 'nail', 'left-corner'];
const noDraw = () => { throw Error('Camp drew a second time'); };

function player(pos: NbaCareerPos = 'PG') {
  const c = startNbaCareer('Camp Guard', pos, NBA_ARCHETYPES[pos][0], half);
  Object.assign(c, { year: 2026, team: 'BOS', ovr: 74, role: 'backup' });
  return c;
}
function held(pos: NbaCareerPos = 'PG') {
  const c = player(pos);
  expect(camp.open(c, quality, half)).toBe(true);
  return c;
}
function answer(c: ReturnType<typeof player>, picks: string[]) {
  for (const [index, pick] of picks.entries()) expect(camp.choose(c, quality, index, pick)).toBe(true);
}

describe('NBA rotation camp', () => {
  it('opposite reads of one held comparison earn different minutes, box scores and archived histories', () => {
    const opening = JSON.stringify(held());
    const play = (picks: string[]) => {
      // Resume from disk after the second possession.
      let c = JSON.parse(opening) as ReturnType<typeof player>;
      for (const [i, pick] of picks.entries()) {
        if (i === 2) c = JSON.parse(JSON.stringify(c));
        expect(camp.choose(c, quality, i, pick)).toBe(true);
      }
      expect(c.role).toBe('backup');
      const note = nbaSeasonCampBattle(c, quality, noDraw);
      const after = structuredClone(c);
      expect(nbaSeasonCampBattle(c, quality, noDraw)).toBe(note);
      expect(c).toEqual(after);
      const { line } = simNbaSeason(c, quality, keyedRng('same rotation season'));
      const past = readNbaRotationCampReceipt(JSON.parse(JSON.stringify(line)));
      expect(past?.history).toHaveLength(4);
      expect(c.rotationCamp).toBeUndefined();
      const settled = JSON.stringify(c);
      expect(nbaSeasonCampBattle(c, quality, noDraw)).toBeNull();
      expect(simNbaSeason(c, quality, noDraw).line).toBe(line);
      expect(JSON.stringify(c)).toBe(settled);
      return { c, line, past };
    };
    const won = play(good), lost = play(bad);
    expect(won.past).toMatchObject({ correct: 4, incumbent: 77, ordinaryRole: 'backup', roleAfter: 'starter', status: 'played' });
    expect(lost.past).toMatchObject({ correct: 0, incumbent: 77, ordinaryRole: 'backup', roleAfter: 'backup', status: 'played' });
    expect(won.c.morale).toBeGreaterThan(lost.c.morale);
    expect(won.line.mpg).toBeGreaterThan(lost.line.mpg! * 1.4);
    expect(won.line.ppg).toBeGreaterThan(lost.line.ppg);
    expect(won.line.apg).toBeGreaterThan(lost.line.apg);
    expect(won.line.games).toBe(lost.line.games);
    expect(won.line.clubWins).toBe(lost.line.clubWins);
    expect(won.line.poMpg).toBeGreaterThan(lost.line.poMpg!);
  });

  it.each([
    [74, 'backup', 0.5, 'backup', 2], [74, 'backup', 0.01, 'starter', 1],
    [72, 'backup', 0.01, 'starter', 1], [74, 'starter', 0.5, 'starter', 1],
    [73, 'starter', 0.99, 'backup', 1],
  ] as const)('an unopened and a skipped camp preserve the baseline year and draws (%s, %s, %s)', (ovr, role, draw, expected, draws) => {
    const run = (path: 'original' | 'ordinary' | 'skip') => {
      const c = Object.assign(player(), { ovr, role });
      const campRng = vi.fn(() => draw), seasonRng = keyedRng('season after camp');
      let note: string | null;
      if (path === 'skip') {
        expect(camp.open(c, quality, campRng)).toBe(true);
        expect(camp.finish(c, quality)).toBe(true);
        note = nbaSeasonCampBattle(c, quality, noDraw);
      } else note = (path === 'original' ? nbaCampBattle : nbaSeasonCampBattle)(c, quality, campRng);
      expect(campRng).toHaveBeenCalledTimes(draws);
      expect(c.role).toBe(expected);
      const { line, notes } = simNbaSeason(c, quality, seasonRng);
      if (path === 'skip') {
        expect(readNbaRotationCampReceipt(line)).toMatchObject({ status: 'simmed', roleAfter: expected });
        delete line.rotationCamp;
      }
      return { c, notes, note, next: seasonRng() };
    };
    const before = run('original');
    expect(run('ordinary')).toEqual(before);
    expect(run('skip')).toEqual(before);
  });

  it('holds a partly played camp on ordinary simulation, with no restart or reward for unanswered possessions', () => {
    const c = held();
    expect(camp.view(c, quality)?.scene).toMatchObject({ title: 'Lose your defender', side: 'offense' });
    expect(camp.choose(c, quality, 0, 'rim')).toBe(true);
    const saved = JSON.stringify(c);
    expect(camp.choose(c, quality, 0, 'rim')).toBe(false);
    expect(camp.choose(c, quality, 1, 'not-a-target')).toBe(false);
    expect(camp.open(c, quality, noDraw)).toBe(false);
    expect(JSON.stringify(c)).toBe(saved);
    const fork = JSON.parse(saved);
    expect(camp.view(fork, quality)).toEqual(camp.view(c, quality));
    nbaSeasonCampBattle(c, quality, noDraw);
    expect(camp.view(c, quality)).toMatchObject({ status: 'forfeit', correct: 1, roleAfter: 'backup', index: 1 });
    expect(camp.finish(fork, quality)).toBe(true);
    expect(camp.finish(fork, quality)).toBe(false);
    expect(camp.choose(fork, quality, 1, 'left-corner')).toBe(false);
    nbaSeasonCampBattle(fork, quality, noDraw);
    expect(fork).toEqual(c);
    const tied = held();
    answer(tied, good.slice(0, 2));
    camp.finish(tied, quality);
    expect(camp.view(tied, quality)).toMatchObject({ correct: 2, roleAfter: 'backup' });
  });

  it('keeps a decisive comparison even after four correct reads', () => {
    const c = player();
    c.ovr = 70;
    camp.open(c, quality, half);
    expect(camp.view(c, quality)).toMatchObject({ incumbent: 77, close: false });
    answer(c, good);
    expect(camp.view(c, quality)).toMatchObject({ correct: 4, roleAfter: 'backup' });
  });

  it.each(['starter', 'backup'] as const)('settles all close-camp thresholds against the ordinary %s decision', role => {
    for (const correct of [1, 2, 3]) {
      const c = player();
      c.role = role;
      expect(camp.open(c, quality, half)).toBe(true);
      answer(c, good.map((spot, i) => i < correct ? spot : bad[i]));
      const expected = correct === 2 ? role : correct === 3 ? 'starter' : 'backup';
      expect(camp.view(c, quality)).toMatchObject({ correct, ordinaryRole: role, roleAfter: expected });
    }
  });

  it('supports every position with four different jobs, two on each side and a readable choice at each court target', () => {
    const roles = new Set<string>();
    for (const pos of ['PG', 'SG', 'SF', 'PF', 'C'] as const) {
      const c = held(pos), sides: string[] = [], ids: string[] = [];
      for (let i = 0; i < 4; i++) {
        const s = camp.view(c, quality)!.scene!;
        expect(s.cue.length).toBeGreaterThan(30);
        expect(new Set(s.choices.map(a => a.spot)).size).toBe(3);
        ids.push(s.id); sides.push(s.side);
        camp.choose(c, quality, i, s.choices[0].id);
      }
      expect(new Set(ids).size).toBe(4);
      expect(sides.sort()).toEqual(['defense', 'defense', 'offense', 'offense']);
      roles.add(ids.sort().join(','));
    }
    expect(roles.size).toBe(5);
  });

  it('rejects stale or broken evidence, preserves historical modes, and never draws when gated', () => {
    const c = held();
    for (const changes of [{ year: 2027 }, { team: 'NYK' }, { pos: 'C' }, { ovr: 77 }, { role: 'starter' },
      { summerSalt: 'different' }, { suspendedSeasons: 1 }, { retired: true }, { contractYears: 0 },
      { eraId: 'y2004' }, { retirement: { farewellYear: 2026 } }]) {
      const moved = Object.assign(structuredClone(c), changes), bytes = JSON.stringify(moved);
      expect(camp.view(moved, quality)).toBeNull();
      expect(camp.open(moved, quality, noDraw)).toBe(false);
      expect(camp.finish(moved, quality)).toBe(false);
      expect(nbaSeasonCampBattle(moved, quality, noDraw)).toBeNull();
      expect(JSON.stringify(moved)).toBe(bytes);
    }
    for (const patch of [{ v: 2 }, { incumbent: 94 }, { status: 'played' }, { promotionRoll: -0.1 },
      { picks: ['not-a-target'] }, { applied: true }, { position: '__proto__' }]) {
      const broken = structuredClone(c);
      Object.assign(broken.rotationCamp!, patch);
      const before = JSON.stringify(broken);
      expect(camp.held(broken)).toBe(true);
      expect(camp.view(broken, quality)).toBeNull();
      expect(nbaSeasonCampBattle(broken, quality, noDraw)).toBeNull();
      expect(JSON.stringify(broken)).toBe(before);
    }
    for (const changes of [{ eraId: 'y2004' }, { suspendedSeasons: 2 }, { retired: true }, { contractYears: 0 },
      { retirement: { farewellYear: 2026 } }, { ovr: 97 }]) {
      const ineligible = Object.assign(player(), changes);
      expect(camp.open(ineligible, quality, noDraw)).toBe(false);
      expect(camp.held(ineligible)).toBe(false);
    }
    expect(camp.view(c, quality + 1)).toBeNull();
    expect(readNbaRotationCampReceipt({ year: 2026, team: 'BOS', rotationCamp: c.rotationCamp })).toBeNull();
  });

  it('keeps the regular-season second-unit commitment and the true playoff camp role', () => {
    const c = player();
    c.year -= 1;
    simNbaSeason(c, quality, keyedRng('previous completed season'));
    c.year += 1;
    c.role = 'starter';
    const signed = saveUsCareerProgramme(c, 'nba', { ...usProgrammeDefaults(), tactics: 'second-unit' });
    expect(camp.open(signed, quality, half)).toBe(true);
    expect(camp.finish(signed, quality)).toBe(true);
    nbaSeasonCampBattle(signed, quality, noDraw);
    const prep = prepareUsCareerProgramme(signed, 'nba');
    const { line } = simNbaSeason(signed, quality, keyedRng('same rotation season'), false, prep);
    expect(line.benchAppearances).toBe(line.games);
    expect(line.poMpg).toBeGreaterThan(line.mpg!);
    expect(readNbaRotationCampReceipt(line)?.roleAfter).toBe('starter');
    expect(readNbaRotationCampReceipt({ ...line, team: 'NYK' })).toBeNull();
  });
});
