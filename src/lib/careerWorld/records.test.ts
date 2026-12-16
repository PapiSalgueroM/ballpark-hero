import { expect, it } from 'vitest';
import { formats } from './catalog';
import { createWorld, act } from './engine';
import { recordBook } from './records';
import { offers } from './market';

const plan = { prep: 2, tactic: 1, choice: 0 };
const finish = { type: 'simulate', plan, until: 'season' } as const;
for (const f of formats) {
  it(f.name + ' keeps the original result, opponent list and affiliation after a change of team', () => {
    const w = createWorld(f, 'manager', 'Riley', f.roles[0], 1, 'history');
    expect(recordBook(w).count).toBe(0);
    const final = act(f, w, finish);
    const book = recordBook(final);
    expect(book.wins).toBe(final.field[0].wins);
    expect(book.count).toBe(f.calendar.length);
    expect(book.records.length).toBeGreaterThan(2);
    const peak = book.records.find(r => r.label === 'Best performance')!;
    expect(peak.value).toBe(Math.max(...final.events.map(e => e.performance)) + '/100');
    const next = act(f, final, { type: 'renew', index: 0, destination: offers(final)[0].index });
    const moved = act(f, next, { type: 'compete', plan });
    const now = recordBook(moved);
    expect(now.count).toBe(f.calendar.length + 1);
    expect(now.milestones[0]).toMatchObject({ label: 'Debut', team: w.field[0].team, event: final.events[0] });
    expect(now.milestones.find(m => m.label === 'New team')).toMatchObject({ season: 2, team: moved.field[0].team });
    for (const row of [...now.records, ...now.milestones]) {
      const year = row.season === 1 ? moved.history[0] : moved;
      expect(row.event).toBe(year.events[row.round]);
    }
  });
}
it('excludes wind-assisted marks, preserves ties and uses the shortest legal time', () => {
  const f = formats.find(f => f.id === 'athletics')!;
  const initial = createWorld(f, 'athlete', 'Robin', f.roles[0], 1, 'track');
  const final = act(f, initial, finish);
  const w = { ...initial, events: ['9.86 s', '10.22 s', '10.03 s', '10.03 s', 'DQ'].map((mark, i) =>
    ({ ...final.events[0], marks: [mark], stats: [{ label: 'Record eligibility', value: i ? 'Eligible mark' : 'Wind-assisted' }] })) };
  expect(recordBook(w).records[0]).toMatchObject({ round: 2, value: '10.03 s' });
});

for (const f of formats) {
  it(f.name + ' enforces eligibility and retraining costs without rewriting past box scores', () => {
    const position = f.roles[1] ?? f.roles[0];
    const renew = { type: 'renew', index: 0, position } as const;
    const manager = act(f, createWorld(f, 'manager', 'Mika', f.roles[0], 0, 'switch'), finish);
    expect(act(f, manager, renew)).toBe(manager);
    const final = act(f, createWorld(f, 'athlete', 'Mika', f.roles[0], 0, 'switch'), finish);
    const before = JSON.stringify(final);
    const destination = offers(final)[0].index;
    const moved = act(f, final, { ...renew, destination });
    if (!['cfb', 'cbb', 'afl', 'nrl'].includes(f.id)) {
      expect(moved).toBe(final);
      return;
    }
    expect(JSON.stringify(final)).toBe(before);
    expect(moved.role).toBe(position);
    expect(moved.xp).toBe(final.xp - 90);
    expect(moved.history[0].events.every(e => e.role === f.roles[0])).toBe(true);
    const poor = { ...final, xp: 89 };
    expect(act(f, poor, { ...renew, destination })).toBe(poor);
    expect(act(f, final, { ...renew, position: 'Invented position' })).toBe(final);
    const same = act(f, final, { ...renew, position: f.roles[0] });
    expect(same.xp).toBe(final.xp);
    const open = act(f, moved, { type: 'compete', plan });
    expect(open.events[0].role).toBe(position);
    expect(recordBook(open).milestones.find(m => m.label === 'Position change')?.value).toBe(position);
  });
}
