import { describe, expect, it } from 'vitest';
import { act, createWorld } from './engine';
import { offers } from './market';
import { recordedSeasons, teamStats } from './teamStats';
import { teamSports } from './teamSports';

const plan = { prep: 2, choice: 0, tactic: 0 };
const f = teamSports[0];
const w = createWorld(f, 'athlete', 'Mika', f.roles[0], 0, 'stats');
const event = act(f, w, { type: 'compete', plan }).events[0];
const game = (mark: string, made: string, yards: string) => ({
  ...event, marks: [mark], stats: [{ label: 'Completions / attempts', value: made }, { label: 'Rushing yards', value: yards }],
});

describe('team statistics', () => {
  it('uses cumulative attempts, preserves negative yardage and skips byes and untracked games', () => {
    const result = teamStats([game('W 22-19', '1/1', '-3'), game('L 3-7', '1/7', '5'),
      { ...event, marks: ['D 6-6'], stats: [] }, game('Bye', '9/9', '12')]);
    expect(result).toMatchObject({ wins: 1, draws: 1, losses: 1, scored: 31, allowed: 32, games: 3 });
    expect(result.rows).toMatchObject([
      { games: 2, total: '2/8', average: '25.0%', high: null },
      { games: 2, total: '2', average: '1.0', high: 5 },
    ]);
    expect(teamStats([game('L 0-7', '0/0', '0')]).rows[0].average).toBe('N/A');
  });

  it('reconstructs tries per completed set from recorded sets, excluding games without this stat', () => {
    const stats = [{ label: 'Tries', value: '4' }, { label: 'Completed sets', value: '30/36' }];
    const ratio = { label: 'Tries per completed set', value: '0.13' };
    const result = teamStats([{ ...event, stats }, { ...event, stats: [...stats, ratio] }]);
    expect(result.rows[2]).toMatchObject({ games: 1, total: '4/30', average: '0.13' });
  });

  for (const format of teamSports) for (const job of ['athlete', 'manager'] as const) {
    it(format.id + ' ' + job + ' tracks seasons once across renewals and moves', () => {
      const start = createWorld(format, job, 'Mika', format.roles[0], 0, 'stats');
      const done = act(format, start, { type: 'simulate', plan, until: 'season' });
      const seasons = recordedSeasons(done);
      expect(seasons).toHaveLength(1);
      expect(teamStats(seasons[0].events).games).toBe(format.calendar.length);
      const renewed = act(format, done, { type: 'renew', index: 0, destination: offers(done)[0].index });
      const after = act(format, renewed, { type: 'compete', plan });
      const all = recordedSeasons(after);
      expect(all[0].team).not.toEqual(all[1].team);
      expect(all[0].team).toBe(start.field[0].team);
      const stats = teamStats(all.flatMap(s => s.events));
      expect(stats.games).toBe(format.calendar.length + 1);
      expect(stats.rows.length).toBeGreaterThanOrEqual(3);
      expect(stats.wins).toBe(done.field[0].wins + after.field[0].wins);
    });
  }
});
