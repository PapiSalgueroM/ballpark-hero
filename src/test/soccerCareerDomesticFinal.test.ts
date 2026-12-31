import { expect, it } from 'vitest';
import { simulateDomesticFinal, changeDomesticFinal, readDomesticFinal, type DomesticFinal } from '@/lib/soccerCareerDomesticFinal';
import { savedCupMoments, shootoutScore } from '@/lib/soccerCareerCupMoments';
import { savedSeasonCompetitions } from '@/lib/soccerSeasonCompetitions';
import { savedCupSteps } from '@/lib/soccerCareerCupPlayback';
import { readCupRun, type CupRun } from '@/lib/soccerCareerCup';
import type { SeasonRecord } from '@/lib/soccerCareerEngine';

function base(index: number, position = 'ST'): DomesticFinal {
  return { v: 1, fixture: 'test-' + index, year: 2026, club: 'Arsenal', cup: 'FA Cup', opponent: 'Spurs',
    position, gap: 0, goalShare: position === 'GK' ? 0 : .33, assistShare: .12, calls: [] };
}

function finish(f: DomesticFinal) {
  let game = f;
  for (let step = 0; step < 6; step++) {
    const play = simulateDomesticFinal(game)!;
    if (play.result) return { game, result: play.result, view: play.view };
    const { match, extraNeeded } = play.view;
    const fixture = game.fixture;
    const next = changeDomesticFinal(game, match.stop ? { kind: 'cup-call', id: match.stop.id, choice: step % 2 ? 'support' : 'commit' }
      : extraNeeded ? { kind: 'cup-extra', fixture } : { kind: 'cup-kick', fixture, aim: 'left' })!;
    const after = simulateDomesticFinal(next)!.view;
    const through = match.stop ? match.stop.minute - 1 : extraNeeded ? 90 : 120;
    expect(after.shots.filter(([minute]) => minute <= through)).toEqual(play.view.shots);
    expect(after.match.goals.filter(g => g.minute <= through)).toEqual(match.goals);
    game = next;
  }
  throw Error('Unsettled domestic cup');
}

it('ends a five-pair shootout when won, and sudden death on even kicks only', () => {
  expect(shootoutScore(0, '101010')).toEqual({ score: [3, 0], finished: true });
  expect(shootoutScore(0, '1010100')).toBeNull();
  expect(shootoutScore(0, '10101')?.finished).toBe(false);
  expect(shootoutScore(1, '11111111111')?.finished).toBe(false);
  expect(shootoutScore(1, '111111111110')).toEqual({ score: [5, 6], finished: true });
  expect(shootoutScore(1, '1111111111100')).toBeNull();
  expect(shootoutScore(1, '1111x')).toBeNull();
  expect(shootoutScore(1, '1'.repeat(61))).toBeNull();
});

it('refuses early, stale, out-of-order and unsupported calls without disclosing danger goals', () => {
  const f = base(1, 'GK');
  const match = simulateDomesticFinal(f)!.view.match;
  expect(match.goals.every(g => g.minute < match.stop!.minute)).toBe(true);
  expect(changeDomesticFinal(f, { kind: 'cup-call', id: 'old', choice: 'commit' })).toBeNull();
  expect(changeDomesticFinal(f, { kind: 'cup-call', id: match.stop!.id, choice: 'left' })).toBeNull();
  expect(changeDomesticFinal(f, { kind: 'cup-kick', fixture: f.fixture, aim: 'centre' })).toBeNull();
  expect(changeDomesticFinal(f, { kind: 'cup-extra', fixture: f.fixture })).toBeNull();
  expect(simulateDomesticFinal({ ...f, extra: true })).toBeNull();
  expect(simulateDomesticFinal({ ...f, v: 2 } as unknown as DomesticFinal)).toBeNull();
  expect(simulateDomesticFinal({ ...f, gap: NaN })).toBeNull();
  expect(simulateDomesticFinal({ ...f, goalShare: 1 })).toBeNull();
  expect(f.calls).toEqual([]);
});

for (const position of ['ST', 'CM', 'CB', 'GK']) it(position + ' decisions and saved moments agree across 160 neutral finals', () => {
  let extra = 0, shootouts = 0, wins = 0;
  for (let i = 0; i < 160; i++) {
    const { game, result, view } = finish(base(i, position));
    const { final, won, mark } = result;
    const run: CupRun = { cup: game.cup, final, stages: [{ stage: 'early', won: true }, { stage: 'F', opp: game.opponent, won }],
      moments: { v: 1, year: game.year, club: game.club, cup: game.cup, ties: [result.game] } };
    const row = { year: game.year, club: game.club, domesticCup: won, cupRun: run, playedDomesticFinal: game,
      apps: 1, goals: mark.scored, assists: mark.assists, cleanSheets: Number(mark.clean) } as SeasonRecord;
    const saved = JSON.parse(JSON.stringify(row)) as SeasonRecord;
    const record = savedCupMoments(saved.cupRun?.moments, readCupRun(saved)!, saved.year, saved.club, 1);
    expect(record?.goals).toEqual([final.for, final.against]);
    expect(readDomesticFinal(saved)?.mark).toEqual(mark);
    expect(mark.minutes).toBe(game.extra ? 120 : 90);
    expect(mark.scored + mark.assists).toBeLessThanOrEqual(final.for);
    expect(mark.clean).toBe((position === 'CB' || position === 'GK') && !final.against);
    expect(view.match.plays).toHaveLength(game.extra ? 3 : 2);
    expect(view.match.goals).toHaveLength(final.for + final.against);
    expect(view.match.goals.filter(g => g.credit === 'player')).toHaveLength(mark.scored);
    expect(view.match.goals.filter(g => g.credit === 'assist')).toHaveLength(mark.assists);
    if (game.extra) extra++;
    if (won) wins++;
    if (!game.aim) continue;
    const duel = view.duel!;
    expect(duel.keeper).toBe(position === 'GK');
    expect(duel.result?.kicks[duel.result.mine]).toBe(duel.result?.scored ? '1' : '0');
    expect(final.for).toBe(final.against);
    expect(final.pensFor! > final.pensAgainst!).toBe(won);
    if (!shootouts++) {
      const source = { lastUCLResult: null };
      const cup = savedSeasonCompetitions(source, saved).find(c => c.id === 'domestic')!;
      expect(cup.matches[1].playerGoals).toBe(mark.scored);
      const steps = savedCupSteps(source, saved, cup, 1);
      expect(steps.filter(s => s.shootout)).toHaveLength(duel.result!.kicks.length);
      expect(steps.at(-1)?.score).toEqual(duel.result!.score);
      expect(steps.filter(s => s.detail?.includes(position === 'GK' ? 'You went left' : 'You aimed left'))).toHaveLength(1);
      expect(steps.filter(s => s.detail?.includes('You scored'))).toHaveLength(mark.scored);
      saved.cupRun!.moments!.ties[0].shootout!.kicks += '0';
      expect(readDomesticFinal(saved)).toBeNull();
      expect(readCupRun(saved)?.final).toEqual(final);
    }
  }
  expect(extra).toBeGreaterThan(shootouts);
  expect(shootouts).toBeGreaterThan(0);
  expect(wins).toBeGreaterThan(48);
  expect(wins).toBeLessThan(112);
});
