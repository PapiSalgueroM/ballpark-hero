import { describe, expect, it } from 'vitest';
import { changeCopaLeg, copaMark, playCopaLeg, validCopaSheet, type CopaCalls } from '@/lib/soccerCareerCopaLeg';
import { copaResult, type CopaGame } from '@/lib/soccerCareerCopaField';
import { shootoutScore } from '@/lib/soccerCareerCupMoments';

const a = 'Athletic Bilbao', b = 'Real Madrid';
const onDay = (club: string, year: number, position: string) => ({ club, year, player: {
  position, goalShare: position === 'GK' ? 0 : .25, assistShare: .2, appearances: [],
} });
const game: CopaGame = { a, b, first: [1, 1], extra: [1, 1], kicks: '101010' };
const normal: CopaCalls = { fixture: 'cup', calls: ['fast', 'fast'] };
const extra: CopaCalls = { ...normal, extra: true, calls: ['fast', 'fast', 'fast'] };

describe('Copa single matches', () => {
  for (const stage of ['Round of 16', 'Quarter-final'] as const) {
    it.each([2019, 2020, 2021, 2025])(stage + ' in %i goes to extra time and kicks, even away', year => {
      for (const club of [a, b]) for (const position of ['ST', 'CM', 'CB', 'GK']) {
        const play = (calls: CopaCalls | 'sim') => playCopaLeg(onDay(club, year, position), game, 'cup', stage, 0, calls)!;
        const ninety = play(normal);
        expect(ninety.view.playoff.round).toBe(stage);
        expect(ninety.view.extraNeeded).toBe(true);
        expect(ninety.view.match.home).toBe(club === a);
        expect(ninety.sheet).toBeNull();
        expect(changeCopaLeg(normal, ninety.view, { kind: 'cup-extra', fixture: 'stale' })).toBeNull();
        expect(changeCopaLeg(normal, ninety.view, { kind: 'cup-extra', fixture: 'cup' })).toEqual({ ...normal, extra: true });
        const after = play(extra);
        expect(after.view.shots.filter(([minute]) => minute <= 90)).toEqual(ninety.view.shots);
        expect(after.sheet).toBeNull();
        const { view, sheet } = play({ ...extra, aim: 'left' });
        const duel = view.duel!.result!;
        expect(duel.first).toBe(club === a ? 0 : 1);
        expect(duel.mine).toBe(Number((club === b) !== (position === 'GK')));
        expect(view.playoff.verdict).toContain('on penalties');
        expect(view.playoff.verdict).not.toMatch(/aggregate|away goals/);
        const played = { ...game, kicks: sheet!.kicks };
        expect(copaResult(year, played)?.pens).toEqual(shootoutScore(0, duel.kicks)?.score);
        expect(copaResult(year, played)?.winner === club).toBe(duel.score[0] > duel.score[1]);
        expect(validCopaSheet(sheet!, played, club, false)).toBe(true);
        expect(sheet!.shots.filter(s => s[2] === 'goal')).toHaveLength(4);
        expect(copaMark(sheet!)?.minutes).toBe(120);
        const sim = play('sim').sheet!;
        expect(sim.player).toBeUndefined();
        expect(sim.kicks).toBe(game.kicks);
        expect(validCopaSheet(sim, game, club, false)).toBe(true);
      }
    });

    it.each([a, b])(stage + ' respects the actual home side for %s', club => {
      const league = onDay(club, 2024, 'ST');
      for (const match of [{ ...game, extra: [1, 0] as [number, number], kicks: undefined },
        { a, b, first: [3, 0] as [number, number], extra: undefined }]) {
        const live = playCopaLeg(league, match, 'cup', stage, 0, match.extra ? extra : normal)!;
        expect(live.view.playoff.verdict).toContain(club === a ? 'You’re in the' : 'You’re out');
        expect(live.view.playoff.verdict).not.toContain('aggregate');
        expect(live.sheet!.player!.home).toBe(club === a);
        expect(validCopaSheet(live.sheet!, match, club, false)).toBe(true);
        expect(live.sheet!.shots.filter(([, team, kind]) => kind === 'goal' && !team))
          .toHaveLength(match.extra ? (club === a ? 2 : 1) : (club === a ? 3 : 0));
        expect(playCopaLeg(league, match, 'cup', stage, 0, { ...extra, aim: 'right' })).toBeNull();
      }
    });
  }

  it('blocks invalid fixtures, early extra time and a leg in a single match', () => {
    const league = onDay(b, 2019, 'ST');
    expect(playCopaLeg(league, game, 'cup', false, 0, normal)).toBeNull();
    expect(playCopaLeg(league, game, 'cup', true, 0, normal)).toBeNull();
    expect(playCopaLeg(league, { ...game, second: [1, 1] }, 'cup', 'Round of 16', 0, normal)).toBeNull();
    expect(playCopaLeg(league, game, 'wrong', 'Quarter-final', 0, normal)).toBeNull();
    expect(playCopaLeg(onDay('Malaga', 2025, 'GK'), game, 'cup', 'Quarter-final', 0, normal)).toBeNull();
    expect(playCopaLeg(league, { a, b, first: [0, 2] }, 'cup', 'Quarter-final', 0, extra)).toBeNull();
  });
});
