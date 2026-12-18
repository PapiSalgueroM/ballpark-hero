import { expect, it } from 'vitest';
import { act, createWorld } from './engine';
import { teamSports } from './teamSports';
import { fixtureList, formGuide, previousMeetings } from './scouting';
import { offers } from './market';
import { readWorld } from './storage';

const plan = { prep: 2, choice: 1, tactic: 0 };
for (const f of teamSports) {
  it(f.id + ' lists real scheduled pairings and shows only played games', () => {
    let w = createWorld(f, 'athlete', 'Avery', f.roles[0], 0, 'fixtures', 2);
    for (let round = 0; round < f.calendar.length; round++) {
      const future = fixtureList(f, w, round);
      expect(future.every(game => !game.score)).toBe(true);
      expect(future.filter(game => game.mine)).toHaveLength(1);
      expect(new Set(future.flatMap(({ home, away }) => [home.id, away.id])).size).toBe(w.field.length);
      const middle = act(f, w, { type: 'playHalf', round, season: 1, plan });
      expect(fixtureList(f, middle, round)).toEqual(future);
      w = act(f, middle, { type: 'finishMatch', round, season: 1, tactic: 0 });
      for (const { home, away, mine, score } of fixtureList(f, w, round)) {
        const marks = w.events[round].marks;
        expect(marks[home.id].slice(2)).toBe(score!.join('-'));
        expect(marks[away.id].slice(2)).toBe([...score!].reverse().join('-'));
        if (mine) expect(middle.live!.halftime!.home).toBe(home.id === 0);
        const latest = previousMeetings(f, w, away.team, home.team)[0];
        expect(latest).toEqual({ season: 1, round, home: false, mark: marks[away.id] });
      }
    }
    for (const team of w.field) {
      const form = formGuide(w, team.id);
      expect(form.recent).toEqual(w.events.slice(-5).map(e => e.marks[team.id]));
      expect(form.wins).toBe(team.wins);
      expect(form.draws).toBe(team.log[2]);
      expect(form.scored).toBe((team.log[0] / team.starts).toFixed(1));
      expect(form.conceded).toBe((team.log[1] / team.starts).toFixed(1));
    }
  });

  it(f.id + ' keeps club history in the correct direction after a manager changes teams', () => {
    const initial = createWorld(f, 'manager', 'Avery', f.roles[0], 1, 'change');
    const w = act(f, initial, { type: 'simulate', plan, until: 'season' });
    const offer = offers(w).at(-1)!;
    const original = w.field[0].team;
    const matches = previousMeetings(f, w, offer.team, original);
    expect(matches.length).toBe(f.calendar.length / (w.field.length - 1));
    const move = act(f, w, { type: 'renew', index: 0, destination: offer.index });
    const next = readWorld(JSON.stringify(move), f, w.job)!;
    expect(next.field[0].team).toBe(offer.team);
    expect(formGuide(next, 0).scored).toBeNull();
    expect(previousMeetings(f, next, offer.team, original)).toEqual(matches);
    expect(previousMeetings(f, next, original, offer.team)[0].home).not.toBe(matches[0].home);
    expect(matches[0].mark).toBe(w.events[matches[0].round].marks[offer.index]);
  });
}
