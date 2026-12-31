import { createWorld, endOfSeason, startingField, type World } from './engine';
import type { SportFormat } from './format';

export type Appointment = {
  source: string;
  role: string;
  team: string;
  seasons: number;
  titles: number;
  best: number;
  wins: number;
  focus: number;
  route: 'home' | 'rebuild' | 'contender';
  xp: number;
  trust: number;
};

export function appointments(f: SportFormat, athlete: World) {
  if (athlete.job !== 'athlete' || athlete.sport !== f.id || !endOfSeason(f, athlete) || !athlete.history.length) return [];
  const seasons = athlete.history.length;
  const wins = athlete.history.reduce((sum, h) => sum + h.wins, 0);
  const titles = athlete.history.filter(h => h.finish === 1).length;
  const best = Math.min(...athlete.history.map(h => h.finish));
  const current = athlete.field[0];
  const focus = [0,1,2].sort((a,b) => current.skills[b] - current.skills[a] || athlete.levels[b] - athlete.levels[a])[0];
  const pool = startingField(f, athlete.role, 0);
  const paired = f.id === 'f1' || f.id === 'nascar';
  const teams = pool.map((p, index) => ({ ...p, index })).filter(p => !paired || !(p.index % 2));
  const others = teams.filter(t => t.team !== current.team).sort((a,b) => a.rating - b.rating);
  const experience = Math.min(75, seasons * 10 + titles * 15 + athlete.levels[focus] * 5);
  const profile = { source: current.team, role: athlete.role, seasons, wins, best, titles, focus };
  function offer(target: typeof teams[number] | undefined, route: Appointment['route'], xp: number, trust: number) {
    if (!target) return [];
    const appointment: Appointment = { ...profile, team: target.team, route, xp: xp + experience, trust };
    return [{ appointment, start: target.index, lead: target.name, mate: paired ? pool[target.index + 1].name : undefined }];
  }
  return [
    ...offer(teams.find(t => t.team === current.team), 'home', 0, 65),
    ...offer(others[0], 'rebuild', 55, 47),
    ...offer(best <= Math.ceil(teams.length * (paired ? 2 : 1) / 3) && others.length > 1 ? others.at(-1) : undefined,
      'contender', 25, 55),
  ];
}

export function takeAppointment(f: SportFormat, athlete: World, route: Appointment['route'], seed: string): World | null {
  const job = appointments(f, athlete).find(v => v.appointment.route === route);
  if (!job) return null;
  const a = job.appointment;
  const world = createWorld(f, 'manager', athlete.name, athlete.role, a.focus, seed, job.start);
  return { ...world, appointment: a, xp: a.xp, trust: a.trust,
    ledger: ['S1 · Joined ' + a.team + ' as ' + f.manager + ' after ' + a.seasons + ' seasons at athlete level.'] };
}

export function validAppointment(w: World, f: SportFormat) {
  const a = w.appointment;
  if (a === undefined) return true;
  if (!a || w.job !== 'manager' || !f.roles.includes(a.role)) return false;
  const field = startingField(f, a.role, 0);
  const integer = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;
  return field.some(row => row.team === a.source) && field.some(row => row.team === a.team)
    && ['home','rebuild','contender'].includes(a.route) && integer(a.focus, 0, 2)
    && integer(a.seasons, 1, ['cfb','cbb'].includes(w.sport) ? 4 : 12)
    && integer(a.wins, 0, a.seasons * f.calendar.length) && integer(a.titles, 0, a.seasons)
    && integer(a.best, 1, f.field.length) && integer(a.trust, 47, 65) && integer(a.xp, 0, 130);
}
