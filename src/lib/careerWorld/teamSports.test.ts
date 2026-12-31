import { describe, expect, it } from 'vitest';
import { keyedRng } from '../keyedRng';
import { act, createWorld, seasonLimit, standings } from './engine';
import type { Entrant, EventContext, SportFormat } from './format';
import { readWorld } from './storage';
import { teamManagerRole, teamSports } from './teamSports';

const fields = (format: SportFormat): Entrant[] => format.field.map((entry, id) => ({
  ...entry, id, skills: [entry.rating, entry.rating, entry.rating], points: 0, wins: 0, starts: 0, log: [],
}));
const parts = (mark: string) => {
  const read = /^([WLD]) (\d+)-(\d+)$/.exec(mark);
  if (!read) throw new Error(`Invalid full-time score ${mark}`);
  return { result: read[1], scored: Number(read[2]), conceded: Number(read[3]) };
};

const scoringBands = { cfb: [13, 38], cbb: [57, 92], afl: [59, 121], nrl: [13, 35] } as const;

function context(format: SportFormat, sample: number, tactic = 0): EventContext {
  return {
    field: fields(format), round: sample % format.calendar.length, season: 1, job: 'athlete',
    role: format.roles[sample % format.roles.length], tactic, rng: keyedRng(`team-fixture|${format.id}|${sample}`),
  };
}

describe.each(teamSports)('$name fictional career', format => {
  it('has a balanced calendar with unique opponents and reversed venues across seasons', () => {
    const field = fields(format);
    const calendar = (season: number) => format.calendar.map((_, round) => format.preview({ field, round, season, role: format.roles[0], job: 'athlete' }));
    const first = calendar(1), second = calendar(2);
    const away = (line: string) => line.startsWith('Away at');
    const opponent = (line: string) => line.replace(/^Home against |^Away at /, '').split(' (')[0];
    const homeCount = first.filter(line => !away(line)).length;
    expect(new Set(first.map(opponent))).toEqual(new Set(format.field.slice(1).map(entry => entry.team)));
    expect(Math.abs(homeCount - (first.length - homeCount))).toBeLessThanOrEqual(1);
    expect(first.map(opponent)).toEqual(second.map(opponent));
    expect(second.map(away)).toEqual(first.map(line => !away(line)));
    if (first.length === 2 * (field.length - 1)) {
      const leg = field.length - 1;
      expect(first.slice(0, leg).map(opponent)).toEqual(first.slice(leg).map(opponent));
      expect(first.slice(0, leg).map(away)).toEqual(first.slice(leg).map(line => !away(line)));
    }
  });

  it('settles each fixture exactly once, with plausible scoring and reversible seeded choices', () => {
    const base = context(format, 0);
    const untouched = structuredClone(base.field);
    expect(format.play(base)).toEqual(format.play(context(format, 0)));
    expect(base.field).toEqual(untouched);
    let points = 0;
    let results = 0;
    let changed = 0;
    const attacking = { for: 0, against: 0 };
    const protecting = { for: 0, against: 0 };
    for (let sample = 0; sample < 64; sample++) {
      const selected = context(format, sample);
      const event = format.play(selected);
      const moreRisk = format.play(context(format, sample, 1));
      const lessRisk = format.play(context(format, sample, 2));
      attacking.for += moreRisk.results[0].log![0];
      attacking.against += moreRisk.results[0].log![1];
      protecting.for += lessRisk.results[0].log![0];
      protecting.against += lessRisk.results[0].log![1];
      if (event.headline !== moreRisk.headline) changed++;
      const opponent = selected.field.find(row => row.id !== 0 && format.preview(selected).includes(`${row.team} (`));
      expect(opponent).toBeDefined();
      expect(moreRisk.results.filter(row => row.id !== 0 && row.id !== opponent?.id)).toEqual(
        event.results.filter(row => row.id !== 0 && row.id !== opponent?.id),
      );
      expect(event.results.map(row => row.id)).toEqual(selected.field.map(row => row.id));
      expect(event.stats.length).toBeGreaterThanOrEqual(3);
      expect(event.stats.length).toBeLessThanOrEqual(6);
      expect(event.performance).toBeGreaterThanOrEqual(0);
      expect(event.performance).toBeLessThanOrEqual(100);
      const scores = event.results.map(row => {
        const score = parts(row.mark);
        expect(row.win).toBe(score.scored > score.conceded);
        expect(score.result).toBe(score.scored > score.conceded ? 'W' : score.scored < score.conceded ? 'L' : 'D');
        expect(row.log).toEqual([score.scored, score.conceded, Number(score.result === 'D')]);
        expect(row.bye).toBeUndefined();
        return score;
      });
      expect(scores.map(score => score.scored).sort((a, b) => a - b)).toEqual(scores.map(score => score.conceded).sort((a, b) => a - b));
      const standingPoints = event.results.reduce((total, row) => total + row.points, 0);
      expect(standingPoints).toBe(selected.field.length / 2 * (format.id === 'afl' ? 4 : format.id === 'nrl' ? 2 : 1));
      points += scores.reduce((sum, score) => sum + score.scored, 0);
      results += scores.length;
    }
    const [low, high] = scoringBands[format.id as keyof typeof scoringBands];
    expect(points / results).toBeGreaterThanOrEqual(low);
    expect(points / results).toBeLessThanOrEqual(high);
    expect(changed).toBeGreaterThan(30);
    expect(attacking.for).toBeGreaterThan(protecting.for);
    expect(protecting.against).toBeLessThan(attacking.against);
  });

  it('rewards the relevant role and credits player production within the game score', () => {
    const lines = new Set<string>();
    for (const role of format.roles) {
      for (let sample = 0; sample < 8; sample++) {
        const event = format.play({ ...context(format, sample), role });
        const stats = Object.fromEntries(event.stats.map(row => [row.label, row.value]));
        const points = parts(event.results[0].mark).scored;
        lines.add(event.stats.map(row => row.label).join(' '));
        if (format.id === 'cfb') {
          const tds = Number(stats['Passing TDs'] ?? stats['Rushing TDs'] ?? stats['Receiving TDs'] ?? 0);
          expect(tds * 6).toBeLessThanOrEqual(points);
          if (stats['Completions / attempts']) {
            const [completions, attempts] = stats['Completions / attempts'].split('/').map(Number);
            expect(completions).toBeLessThanOrEqual(attempts);
            expect(tds).toBeLessThanOrEqual(completions);
          }
        }
        if (format.id === 'cbb') {
          const [made, attempts] = stats['Field goals'].split('/').map(Number);
          expect(made).toBeLessThanOrEqual(attempts);
          expect(Number(stats.Points)).toBeLessThanOrEqual(points);
          expect(made * 2).toBeLessThanOrEqual(Number(stats.Points));
        }
        if (format.id === 'afl') expect(Number(stats.Goals ?? 0) * 6 + Number(stats.Behinds ?? 0)).toBeLessThanOrEqual(points);
        if (format.id === 'nrl') expect(Number(stats.Tries ?? 0) * 4).toBeLessThanOrEqual(points);
      }
    }
    expect(lines.size).toBeGreaterThanOrEqual(format.id === 'cbb' ? 2 : 3);
  });

  it('plays two full seasons through the career progression engine and preserves the saved archive', () => {
    const playSeason = (world: ReturnType<typeof createWorld>) => {
      for (let round = 0; round < format.calendar.length; round++) {
        const next = act(format, world, { type: 'compete', plan: { tactic: round % 3, prep: round % 2, choice: 1 } });
        expect(next.events).toHaveLength(round + 1);
        world = next;
        if (world.xp >= 70 && world.levels[0] === 0) world = act(format, world, { type: 'improve', index: 0 });
      }
      return world;
    };
    const start = createWorld(format, 'athlete', 'Casey Vale', format.roles[0], 0, 'team-career');
    const first = playSeason(start);
    expect(first.levels[0]).toBe(1);
    expect(first.field[0].skills[0]).toBeGreaterThan(start.field[0].skills[0]);
    expect(first.field.every(row => row.starts === format.calendar.length)).toBe(true);
    expect(first.history[0].winner).toBe(standings(format, first)[0].name);
    expect(first.history[0].events).toEqual(first.events);
    const restored = readWorld(JSON.stringify(first), format, 'athlete');
    expect(restored).toEqual(first);
    const renewed = act(format, restored!, { type: 'renew', index: 0 });
    expect(renewed).toMatchObject({ season: 2, events: [] });
    expect(renewed.field.every(row => row.starts === 0 && row.points === 0 && row.log.length === 0)).toBe(true);
    const second = playSeason(renewed);
    expect(second.history).toHaveLength(2);
    expect(second.history[0]).toEqual(first.history[0]);
    expect(second.history[1].standings).toHaveLength(format.field.length);
    expect(readWorld(JSON.stringify(second), format, 'athlete')).toEqual(second);
    expect(seasonLimit(second)).toBe(format.id === 'cfb' || format.id === 'cbb' ? 4 : 12);
  });

  it('carries the chosen starting unit through preview, game statistics and a manager save', () => {
    const signatures = new Set<string>();
    const focalStats = new Set<string>();
    for (const role of format.roles) {
      const unit = teamManagerRole(format.id, role)!;
      expect(unit.name).toBeTruthy();
      expect(unit.description).toBeTruthy();
      const setup = createWorld(format, 'manager', 'Casey Vale', role, 0, 'starting-unit');
      const plan = { tactic: 0, prep: 0, choice: 1 };
      const { field, job, season } = setup;
      expect(format.preview({ field, round: 0, season, job, role })).toContain(unit.name.toLowerCase());
      const played = act(format, setup, { type: 'compete', plan });
      expect(played.events[0].detail).toContain(unit.name.toLowerCase());
      expect(readWorld(JSON.stringify(played), format, 'manager')).toEqual(played);
      focalStats.add(played.events[0].stats.map(row => row.label).join(' '));
      const scores = Array.from({ length: 20 }, (_, sample) => format.play({ ...context(format, sample), job, role }).results[0].mark);
      signatures.add(scores.join(' '));
    }
    expect(teamManagerRole(format.id, '__proto__')).toBeUndefined();
    expect(signatures.size).toBe(format.roles.length);
    expect(focalStats.size).toBe(format.roles.length);
  });

  it('produces the promised unit tradeoff from paired seeded matches', () => {
    let attacking = 0;
    let protecting = 0;
    let attackingCost = 0;
    let protectingCost = 0;
    const rolePairs = {
      cfb: ['Quarterback', 'Running back'],
      cbb: ['Shooting guard', 'Center'],
      afl: ['Key forward', 'Key defender'],
      nrl: ['Outside back', 'Middle forward'],
    } as const;
    const [attackRole, protectRole] = rolePairs[format.id as keyof typeof rolePairs];
    for (let i = 0; i < 96; i++) {
      const press = format.play({ ...context(format, i), job: 'manager', role: attackRole });
      const hold = format.play({ ...context(format, i), job: 'manager', role: protectRole });
      const get = (event: typeof press, label: string) => Number(event.stats.find(row => row.label === label)?.value.split('/')[0]);
      if (format.id === 'cfb') {
        attacking += get(press, 'Passing attempts');
        protecting += get(hold, 'Passing attempts');
        attackingCost += get(press, 'Rushing yards');
        protectingCost += get(hold, 'Rushing yards');
      } else if (format.id === 'cbb') {
        attacking += get(press, 'Three-pointers made');
        protecting += get(hold, 'Three-pointers made');
        attackingCost += parts(hold.results[0].mark).conceded;
        protectingCost += parts(press.results[0].mark).conceded;
      } else if (format.id === 'afl') {
        attacking += get(press, 'Goals') + get(press, 'Behinds');
        protecting += get(hold, 'Goals') + get(hold, 'Behinds');
        attackingCost += parts(hold.results[0].mark).conceded;
        protectingCost += parts(press.results[0].mark).conceded;
      } else {
        attacking += get(press, 'Tries');
        protecting += get(hold, 'Tries');
        attackingCost += get(press, 'Completed sets');
        protectingCost += get(hold, 'Completed sets');
      }
    }
    expect(attacking).toBeGreaterThan(protecting);
    expect(attackingCost).toBeLessThan(protectingCost);
  });
});
