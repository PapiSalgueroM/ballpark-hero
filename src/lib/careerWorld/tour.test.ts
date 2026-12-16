import { describe, expect, it } from 'vitest';
import { keyedRng } from '../keyedRng';
import { act, createWorld, endOfSeason, eventContext, standings } from './engine';
import type { EventContext, Job, SportFormat } from './format';
import { tour } from './tour';
import { playSingles } from './tourTennis';

const [tennis, golf, athletics] = tour;
const jobs: Job[] = ['athlete', 'manager'];

function context(format: SportFormat, job: Job, seed: string, round = 0, tactic = 0, role = format.roles[0]): EventContext {
  const world = createWorld(format, job, 'Talia Corven', role, 1, 'tour-field');
  return { ...eventContext(world), round, tactic, rng: keyedRng(seed) };
}

describe('tour career seasons', () => {
  for (const format of tour) {
    for (const job of jobs) {
      it('settles and renews a complete ' + format.name + ' season as ' + job, () => {
        let current = createWorld(format, job, 'Talia Corven', format.roles[2], 1, 'tour-world');
        const opening = current;
        const openingBytes = JSON.stringify(opening);
        for (let event = 0; event < format.calendar.length; event++) {
          const seed = { ...eventContext(current), tactic: event % 3 };
          const sameEvent = () => format.play({ ...seed, rng: keyedRng('deterministic') });
          const result = sameEvent();
          expect(result).toEqual(sameEvent());
          expect(result.performance).toBeGreaterThanOrEqual(0);
          expect(result.performance).toBeLessThanOrEqual(100);
          expect(new Set(result.results.map(r => r.id)).size).toBe(format.field.length);
          expect(result.results.every(r => r.mark && Number.isFinite(r.points))).toBe(true);
          expect(result.stats.length).toBeGreaterThanOrEqual(3);
          expect(result.stats.length).toBeLessThanOrEqual(6);
          const plan = { type: 'compete', plan: { tactic: event % 3, prep: 2, choice: 0 } } as const;
          const played = act(format, current, plan);
          expect(played).toEqual(act(format, current, plan));
          expect(played.events).toHaveLength(event + 1);
          expect(played.events[event].plan).toBe(format.plans[job][event % 3].name);
          current = played;
        }
        expect(JSON.stringify(opening)).toBe(openingBytes);
        expect(endOfSeason(format, current)).toBe(true);
        expect(current.history).toHaveLength(1);
        expect(current.field.every(entry => entry.starts === format.calendar.length)).toBe(true);
        expect(current.history[0].winner).toBe(standings(format, current)[0].name);
        expect(current.history[0].standings.map(row => row.points)).toEqual(
          [...current.field].sort(format.compare).map(row => row.points),
        );
        const renewed = act(format, current, { type: 'renew', index: 0 });
        expect(renewed.season).toBe(2);
        expect(renewed.events).toEqual([]);
        expect(renewed.field.every(entry => entry.starts === 0 && entry.points === 0 && entry.log.length === 0)).toBe(true);
        expect(renewed.history[0]).toEqual(current.history[0]);
      });
    }

    it(format.name + ' has alternate tactics that change actual scoring in both jobs', () => {
      for (const job of jobs) {
        const first = context(format, job, 'paired-tactic-0', 2, 0);
        const other = context(format, job, 'paired-tactic-0', 2, 2);
        const firstScore = format.play(first);
        const otherScore = format.play(other);
        expect({ results: firstScore.results, stats: firstScore.stats }).not.toEqual({ results: otherScore.results, stats: otherScore.stats });
      }
      const scores = (job: Job) => [0, 1, 2, 3, 4, 5].map(i => {
        const played = format.play(context(format, job, 'same-client-' + i, i, i % 3));
        return { results: played.results, stats: played.stats };
      });
      expect(scores('athlete')).not.toEqual(scores('manager'));
    });
  }
});

describe('sport scoring and standings', () => {
  it('scores legal completed tennis sets and resolves tiebreaks', () => {
    const player = { serve: 78, receive: 77, rally: 75, energy: 1, error: 0 };
    let tiebreaks = 0;
    let thirdSets = 0;
    for (let i = 0; i < 60; i++) {
      const match = playSingles([player, player], { name: 'Practice Court', surface: 'hard', speed: 0.5, heat: 1 }, keyedRng('singles ' + i), 0);
      expect([2, 3]).toContain(match.sets.length);
      expect(match.sets.filter(set => set[match.winner] > set[1 - match.winner])).toHaveLength(2);
      for (const set of match.sets) {
        const hi = Math.max(...set);
        const lo = Math.min(...set);
        expect(hi === 6 ? lo <= 4 : hi === 7 && (lo === 5 || lo === 6)).toBe(true);
      }
      tiebreaks += match.tiebreaks;
      thirdSets += Number(match.sets.length === 3);
    }
    expect(tiebreaks).toBeGreaterThan(5);
    expect(thirdSets).toBeGreaterThan(5);
    const result = tennis.play(context(tennis, 'athlete', 'bracket'));
    expect(result.results.filter(row => row.win)).toHaveLength(1);
    expect(result.results.map(row => row.points).sort((a, b) => a - b)).toEqual([20, 20, 20, 20, 45, 45, 80, 120]);
    expect(result.results.reduce((games, row) => games + (row.log?.[0] ?? 0), 0)).toBe(7);
  });

  it('settles golf cuts, playoff titles and scorecards', () => {
    let playoffs = 0;
    let cuts = 0;
    let madeCut = 0;
    for (let i = 0; i < 40; i++) {
      const result = golf.play(context(golf, 'manager', 'golf ' + i, i % golf.calendar.length, i % 3));
      const winner = result.results.find(row => row.win)!;
      expect(winner.mark).toMatch(/^P1 /);
      expect(winner.points).toBe(110);
      expect(result.results.filter(row => row.win)).toHaveLength(1);
      const missed = result.results.filter(row => row.mark.startsWith('CUT '));
      expect(missed.every(row => row.points === 0)).toBe(true);
      expect(missed.length).toBeLessThanOrEqual(5);
      cuts += missed.length;
      const user = result.results.find(row => row.id === 0)!;
      const rounds = result.highlights.filter(row => row.startsWith('Round '));
      const userMissed = user.mark.startsWith('CUT ');
      expect(rounds).toHaveLength(userMissed ? 2 : 4);
      const strokes = rounds.reduce((total, row) => total + Number(row.match(/· (\d+)/)?.[1]), 0);
      expect(result.stats.find(stat => stat.label === 'Total strokes')?.value).toBe(String(strokes));
      expect(strokes / rounds.length).toBeGreaterThanOrEqual(60);
      expect(strokes / rounds.length).toBeLessThanOrEqual(90);
      madeCut += Number(!userMissed);
      playoffs += Number(result.highlights.some(highlight => highlight.includes('playoff')));
    }
    expect(playoffs).toBeGreaterThan(0);
    expect(cuts).toBeGreaterThan(0);
    expect(madeCut).toBeGreaterThan(0);
  });

  it('times the sprint and middle distance, counts jumps, and excludes wind-assisted records', () => {
    const sprint = athletics.play(context(athletics, 'athlete', 'sprint', 0, 2, '100 m sprint'));
    expect(sprint.results.some(row => /^\d{2}\.\d{2} s$/.test(row.mark))).toBe(true);
    expect(sprint.results.every(row => row.mark === 'DQ' || Number.parseFloat(row.mark) >= 9.65)).toBe(true);
    const distance = athletics.play(context(athletics, 'manager', 'distance', 0, 0, '1500 m middle distance'));
    expect(distance.results.every(row => /^3:\d{2}\.\d{2}$/.test(row.mark) || /^4:\d{2}\.\d{2}$/.test(row.mark))).toBe(true);
    const jump = athletics.play(context(athletics, 'athlete', 'jump', 1, 0, 'Long jump'));
    expect(jump.results.every(row => row.mark === 'NM' || /^\d\.\d{2} m$/.test(row.mark))).toBe(true);
    for (const meet of [sprint, distance, jump]) {
      expect(meet.results.some(row => row.win && row.points === 25)).toBe(true);
      expect(meet.results.every(row => row.log?.every(Number.isFinite))).toBe(true);
    }
    const windy = athletics.play(context(athletics, 'manager', 'strong wind', 1, 2, '100 m sprint'));
    expect(windy.stats.find(stat => stat.label === 'Record eligibility')?.value).toBe('Wind-assisted');
    expect(windy.results.find(row => row.id === 0)?.log?.[1]).toBeUndefined();
    expect(windy.results.find(row => row.id === 0)?.points).toBeGreaterThan(0);
  });
});
