import { describe, expect, it, vi } from 'vitest';
import { assess, appointment, GAMES, excludedOption, officialPhase, newOfficial, officiate, readOfficial,
  seasonAssessment, type OfficialCareer, type Track } from '@/lib/refereeCareer';
import { CALLS_PER_GAME, incidentAt } from '@/lib/refereeIncidents';

function season(c: OfficialCareer, right: boolean) {
  let s = c;
  for (let game = 0; game < GAMES; game++) {
    s = officiate(s, { type: 'prepare', prep: 2 })!;
    for (let call = 0; call < CALLS_PER_GAME; call++) {
      const incident = assess(s, game).current!;
      s = officiate(s, { type: 'call', option: right ? incident.correct : excludedOption(incident) })!;
      s = officiate(s, { type: 'continue' })!;
    }
  }
  return s;
}

describe('Referee Career', () => {
  it('deals five distinct scenes with valid, unique responses and no draws from player careers', () => {
    const rng = vi.spyOn(Math, 'random');
    let line = 0;
    const seen = new Set<string>();
    try {
      for (let seed = 0; seed < 1024; seed++) {
        const scenes = new Set<string>();
        let last = 0;
        for (let n = 0; n < CALLS_PER_GAME; n++) {
          const i = incidentAt(seed, 2, n, seed % 4);
          scenes.add(i.scene);
          seen.add(i.detail);
          expect(i.minute).toBeGreaterThan(last);
          last = i.minute;
          expect(new Set(i.options.map(o => o.label)).size).toBe(i.options.length);
          expect(i.options[i.correct]).toBeDefined();
          expect(excludedOption(i)).not.toBe(i.correct);
          if (i.offside) {
            const { ball, runner, defender } = i.offside;
            const foul = !i.detail.includes('throw-in') && runner < ball && runner < defender;
            expect(i.options[i.correct].effect).toBe(foul ? 'restart' : 'goal');
            line++;
          }
        }
        expect(scenes.size).toBe(CALLS_PER_GAME);
      }
      expect(line).toBeGreaterThan(480);
      expect(seen.size).toBeGreaterThan(150);
      expect(rng).not.toHaveBeenCalled();
    } finally { rng.mockRestore(); }
  });

  it('persists a limited crew briefing and film, refuses a crossed-out option or duplicate call, and hides the next incident', () => {
    const start = newOfficial(19);
    const initial = officiate(start, { type: 'prepare', prep: 1 })!;
    expect(officiate(initial, { type: 'prepare', prep: 2 })).toBeNull();
    const consult = officiate(initial, { type: 'consult' })!;
    expect(officiate(consult, { type: 'consult' })).toBeNull();
    const film = officiate(consult, { type: 'film' })!;
    const call = assess(film, 0).current!;
    expect(readOfficial(JSON.stringify(film))).toEqual(film);
    expect(officiate(film, { type: 'call', option: excludedOption(call) })).toBeNull();
    const ruling = officiate(film, { type: 'call', option: call.correct })!;
    expect(officiate(ruling, { type: 'call', option: call.correct })).toBeNull();
    expect(assess(ruling, 0).current).toBeUndefined();
    expect(assess(readOfficial(JSON.stringify(ruling))!, 0)).toEqual(assess(ruling, 0));
    const after = officiate(ruling, { type: 'continue' })!;
    expect(assess(after, 0).advice).toBe(0);
    expect(assess(after, 0).film).toBe(1);
    expect(officiate(after, { type: 'consult' })).toBeNull();
    expect(start.games).toHaveLength(0);
  });

  it('uses the actual call to award a goal, resolve a penalty and reduce open play chances after a dismissal', () => {
    const effects = new Set<string>();
    let changed = false;
    for (let seed = 0; seed < 512; seed++) {
      const c = officiate(newOfficial(seed), { type: 'prepare', prep: 2 })!;
      const before = assess(c, 0);
      const call = before.current!;
      const side = call.attacking;
      const result = (idx: number) => officiate(c, { type: 'call', option: idx })!;
      for (const [idx, option] of call.options.entries()) {
        const recorded = result(idx);
        const after = assess(recorded, 0);
        if (option.effect === 'goal') {
          expect(after.score[side]).toBe(before.score[side] + 1);
          effects.add('goal');
        } else if (option.effect === 'penalty') {
          effects.add(after.score[side] > before.score[side] ? 'scored' : 'missed');
          expect(assess(readOfficial(JSON.stringify(recorded))!, 0).score).toEqual(after.score);
        } else if (option.effect === 'dismissal') {
          expect(after.reds[1 - side]).toBe(1);
          const next = (i: number) => assess(officiate(result(i), { type: 'continue' })!, 0);
          const restart = call.options.findIndex(o => o.effect === 'restart');
          if (next(restart).score[1 - side] > next(idx).score[1 - side]) changed = true;
          effects.add('red');
        }
      }
    }
    expect([...effects].sort()).toEqual(['goal', 'missed', 'red', 'scored']);
    expect(changed).toBe(true);
  });

  it('accounts for every score change and control swing in a reopened notebook', () => {
    const complete = season(newOfficial(5002), true);
    const { reports } = seasonAssessment(readOfficial(JSON.stringify(complete))!);
    let passages = 0;
    for (const report of reports) {
      let control = 75;
      const score = [0, 0];
      for (const row of report.rulings) {
        expect(row.controlChange).toBe(Math.min(6, 100 - control));
        control += row.controlChange;
        if (row.passage) passages++;
        for (const side of [0, 1]) {
          if (row.passage.startsWith(report.teams[side]) || row.passage.startsWith('Both')) score[side]++;
        }
        if (row.change.endsWith(' score.') || row.change.endsWith(' convert the penalty.')) score[row.call.attacking]++;
        expect(row.score).toEqual(score);
      }
      expect(report.score).toEqual(score);
      expect(report.control).toBe(control);
    }
    expect(passages).toBeGreaterThan(0);
  });

  it('promotes, demotes, trains once, retains eight reports and supports further careers without save growth', () => {
    let c = newOfficial(888);
    const fixtures = Array.from({ length: GAMES }, (_, n) => appointment(c, n));
    expect(new Set(fixtures.flatMap(m => m.teams)).size).toBe(12);
    expect(officiate(c, { type: 'roll', training: 0 })).toBeNull();
    for (let n = 0; n < 40; n++) {
      const good = n !== 3;
      const complete = season(c, good);
      const { review } = seasonAssessment(complete);
      expect(officialPhase(complete)).toBe('season');
      expect(review.correct).toBe(good ? 30 : 0);
      expect(review.next).toBe(good ? Math.min(3, c.level + 1) : 2);
      const training = n < 6 ? (n % 3) as Track : null;
      if (training !== null) expect(officiate(complete, { type: 'roll', training: null })).toBeNull();
      expect(JSON.stringify(complete).length).toBeLessThan(5500);
      const rolled = officiate(complete, { type: 'roll', training })!;
      c = readOfficial(JSON.stringify(rolled))!;
      expect(c).toEqual(rolled);
      expect(c.history.length).toBe(Math.min(n + 1, 8));
      expect(appointment(c, 0).teams).not.toEqual(appointment(complete, 0).teams);
    }
    expect(c.skills).toEqual([2, 2, 2]);
    expect(c.careerCorrect).toBe(39 * 30);
  });

  it('rejects broken saves, impossible decisions and unknown editions', () => {
    const c = newOfficial(1234);
    expect(readOfficial('{')).toBeNull();
    for (const delta of [{ version: 99 }, { skills: [2, 2, 2] }, { history: 'bad' }, { games: [null] },
      { games: [{ prep: 0, answers: [{ option: -1 }] }] }, { level: 4 }, { season: -1 }]) {
      expect(readOfficial(JSON.stringify({ ...c, ...delta }))).toBeNull();
    }
  });
});
