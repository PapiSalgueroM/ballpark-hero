import { afterEach, expect, it, vi } from 'vitest';
import * as cm from '@/lib/clubManager';

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

it.each([
  { history: [0, 0, 0], mood: 'Furious', delta: -3.9, old: true },
  { history: [], mood: 'Too early to say', delta: 0.6 },
  { history: [0, 0, 0], mood: 'Furious', delta: -4.5 },
  { history: [1, 1, 1, 0], mood: 'Not happy', delta: (3 / 5 - 0.88) * 5.6 },
  { history: [1, 1, 1], mood: 'Getting restless', delta: (3 / 4 - 0.88) * 5.6 + 0.6 },
  { history: Array(9).fill(1), mood: 'Happy enough', delta: (9 / 10 - 0.88) * 3.2 + 0.6 },
])('settles a promise at the same level shown in the squad, $mood ($delta)', ({ history, mood, delta, old }) => {
  vi.spyOn(Math, 'random').mockReturnValue(0.6);
  const opening = cm.startCareer('Manchester City', 'now', undefined, undefined, undefined, undefined,
    old ? undefined : { roleMorale: 1 });
  const game = cm.playNextEntry(opening).state;
  const [subject, control] = game.squad.filter(p => !game.live!.startXi.includes(p.id)
    && cm.isAvailable(p) && !p.isYouth && cm.deservedRole(game, p) === 'backup');
  expect(control).toBeDefined();
  // The same result and dressing room apply to both reserves. Only one
  // has been promised a star role. The other is too new to judge.
  Object.assign(subject, { role: 'star', morale: 70, lastTen: history });
  Object.assign(control, { role: 'backup', morale: 70, lastTen: [] });
  const saved = cm.loadCareer(JSON.stringify(cm.trimCareer(game)))!;
  expect(saved.roleMorale).toBe(old ? undefined : 1);
  expect(cm.loadCareer(JSON.stringify({ ...saved, roleMorale: 2 }))).toBeNull();
  const { state } = cm.resumeMatch(cm.startSecondHalf(saved)!, true);
  const player = state.squad.find(p => p.id === subject.id)!;
  const other = state.squad.find(p => p.id === control.id)!;
  expect(player.lastTen).toEqual([...history, 0]);
  expect(other.lastTen).toEqual([0]);
  expect(cm.promiseMood(player).text).toBe(mood);
  expect(player.morale - other.morale).toBeCloseTo(delta, 6);
});
