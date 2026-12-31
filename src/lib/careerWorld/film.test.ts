import { describe, expect, it } from 'vitest';
import { formats } from './catalog';
import { modes } from './directory';
import { act, createWorld, endOfSeason, previewPlan, type World } from './engine';
import { filmClip, mastered, type FilmAction } from './film';
import { readWorld } from './storage';
import { campaignScore, seasonScore } from './score';

const plan = { choice: 0, tactic: 0, prep: 2 };
function call(w: World, skill: number, correct = true): FilmAction {
  const answer = filmClip(w, skill).correct;
  return { type: 'study', skill, answer: correct ? answer : 1 - answer, season: w.season, round: w.events.length };
}
describe('film room and completed season scoring', () => {
  it('has 60 different situations and two distinct options on each', () => {
    const situations = new Set<string>();
    for (const f of formats) for (const job of modes) {
      const w = createWorld(f, job, 'Avery', f.roles[0], 0, 'sample');
      for (const i of [0, 1, 2]) {
        const clip = filmClip(w, i);
        situations.add(clip.situation);
        expect(new Set(clip.answers).size).toBe(2);
        expect(clip.reason).toBeTruthy();
      }
    }
    expect(situations.size).toBe(60);
  });
  for (const f of formats) for (const job of modes) {
    it(f.id + ' ' + job + ' awards once, carries over, and never applies off tactic', () => {
      let w = createWorld(f, job, 'Avery', f.roles[0], 0, 'film-' + job);
      const wrong = act(f, w, call(w, 0, false));
      expect(wrong.xp).toBe(w.xp);
      expect(act(f, wrong, call(wrong, 0))).toBe(wrong);
      expect(act(f, wrong, call(wrong, 1))).toBe(wrong);
      expect(seasonScore(wrong)).toBeUndefined();
      w = act(f, wrong, { type: 'compete', plan });
      expect(act(f, w, call(wrong, 0))).toBe(w);
      expect(act(f, w, call(w, 0, false))).toBe(w);
      for (const i of [0, 1, 2]) {
        const route = { ...plan, tactic: i };
        const before = previewPlan(w, route)!;
        const next = act(f, w, call(w, i));
        expect(next.xp).toBe(w.xp + (i ? 20 : 0));
        const loaded = readWorld(JSON.stringify(next), f, job)!;
        expect(mastered(loaded, i)).toBe(true);
        const quote = previewPlan(loaded, route)!;
        expect(quote.filmGain).toBe(Math.min(3, 99 - before.effective.skills[i]));
        expect(quote.effective.skills[i]).toBe(before.effective.skills[i] + quote.filmGain);
        if (!i) expect(previewPlan(loaded, { ...plan, tactic: 2 })!.filmGain).toBe(0);
        w = act(f, loaded, { type: 'compete', plan: route });
        expect(w.events.at(-1)?.highlights.some(s => s.includes('Film room'))).toBe(true);
        expect(act(f, w, call(w, i))).toBe(w);
      }
      for (let j = 0; j < f.calendar.length && !endOfSeason(f, w); j++) {
        w = act(f, w, { type: 'compete', plan });
      }
      expect(seasonScore(w)).toBe(Math.round(100 * (w.field.length - w.history[0].finish) / (w.field.length - 1)));
      const fresh = act(f, w, { type: 'renew', index: 0 });
      expect(seasonScore(fresh)).toBeUndefined();
      expect(readWorld(JSON.stringify(fresh), f, job)?.film).toEqual(w.film);
    });
  }
  it('rejects out-of-order, malformed and repeated film decisions', () => {
    const f = formats[0];
    const w = createWorld(f, 'manager', 'Avery', f.roles[0], 1, 'sample');
    const initial = call(w, 1);
    for (const film of [[initial, initial], [{ ...initial, round: 1 }], [null], [{ ...initial, answer: 3 }], [{ ...initial, skill: -1 }]]) {
      expect(readWorld(JSON.stringify({ ...w, film }), f, w.job)).toBeNull();
    }
    const live = act(f, w, { type: 'playHalf', season: 1, round: 0, plan });
    expect(live.live).toBeTruthy();
    expect(act(f, live, initial)).toBe(live);
    expect(readWorld(JSON.stringify({ ...w, importedFromFile: false }), f, w.job)).toBeNull();
  });
  it('scores only completed historical campaigns by points available', () => {
    const campaign = { schedule: [1, 2, 3], score: 5, finished: false };
    expect(campaignScore(campaign)).toBeUndefined();
    expect(campaignScore({ ...campaign, finished: true })).toBe(83);
    expect(campaignScore({ ...campaign, finished: true, score: 6 })).toBe(100);
  });
});
