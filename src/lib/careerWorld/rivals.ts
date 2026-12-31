import type { World } from './engine';
import type { ResultLine, SportFormat } from './format';

export const SERIES_LENGTH = 3;
export type Challenge = { start: number; id: number; public: boolean; reward: number };
export type ChallengeAction = Omit<Challenge, 'reward'> & { type: 'challenge'; season: number };
export type Duel = { own: number; rival: number; total: number; against: number; xp: number; trust: number };
type Entries = { name: string; team: string }[];
type Context = Pick<World, 'sport' | 'job'>;

export const bothCars = (w: Context) => w.job === 'manager' && (w.sport === 'f1' || w.sport === 'nascar');
export const fieldName = (w: Context, entries: Entries, id: number) => bothCars(w) ? entries[id].team : entries[id].name;
export const stake = (win: boolean) => win ? 6 : -6;
export function rivalProfile(w: World, id: number) {
  const pair = bothCars(w);
  const members = pair ? w.field.slice(id, id + 2) : [w.field[id]];
  const average = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return { name: fieldName(w, w.field, id), rating: average(members.map(p => p.rating)),
    points: members.reduce((n, p) => n + p.points, 0),
    skills: [0, 1, 2].map(i => average(members.map(p => p.skills[i]))),
    results: w.events.slice(-3).map(e => members.map(p => e.marks[p.id]).join(' / ')),
    team: pair ? members.map(p => p.name).join(' & ') : members[0].team };
}

const eligible = (w: Context, entries: Entries, id: number) => Number.isInteger(id) && id > 0 && id < entries.length
  && (!bothCars(w) || (id % 2 === 0 && entries[id].team !== entries[0].team && entries[id + 1]?.team === entries[id].team));

export function challengeOffer(f: SportFormat, w: World, a: ChallengeAction): Challenge | null {
  if (w.retired || w.live || w.challenge || w.sport !== f.id || a.season !== w.season || a.start !== w.events.length
    || a.start + SERIES_LENGTH > f.calendar.length || typeof a.public !== 'boolean' || !eligible(w, w.field, a.id)) return null;
  const gap = rivalProfile(w, a.id).rating - rivalProfile(w, 0).rating;
  const base = gap >= 5 ? 45 : gap <= -5 ? 15 : 30;
  return { start: a.start, id: a.id, public: a.public, reward: a.public ? 2 * base : base };
}

export function challengeResult(w: World, results: Map<number, ResultLine>, trust: number): Duel | undefined {
  const c = w.challenge;
  if (!c || w.events.length >= c.start + SERIES_LENGTH) return;
  const points = (id: number) => {
    const row = results.get(id)!;
    return row.eventPoints ?? row.points;
  };
  const tally = (id: number) => points(id) + (bothCars(w) ? points(id + 1) : 0);
  const own = tally(0), rival = tally(c.id);
  const last = w.events.at(-1)?.duel;
  const total = (last?.total ?? 0) + own, against = (last?.against ?? 0) + rival;
  const final = w.events.length + 1 === c.start + SERIES_LENGTH;
  const change = final && c.public && total !== against ? stake(total > against) : 0;
  return { own, rival, total, against, xp: final && total > against ? c.reward : 0,
    trust: Math.max(0, Math.min(100, trust + change)) - trust };
}

// Record each differential against that season's starting field. A transfer
// can move a former opponent into the user's slot in the following season.
export function validChallenges(w: World, length: number) {
  const valid = (events: World['events'], entries: Entries, c?: Challenge) => {
    if (c === undefined) return events.every(e => e.duel === undefined);
    if (!c || !eligible(w, entries, c.id) || typeof c.public !== 'boolean'
      || !Number.isInteger(c.start) || c.start < 0 || c.start > events.length || c.start + SERIES_LENGTH > length
      || ![15, 30, 45].includes(c.reward / (c.public ? 2 : 1)) || typeof c.reward !== 'number') return false;
    let own = 0, rival = 0;
    return events.every(({ duel: d }, i) => {
      if (i < c.start || i >= c.start + SERIES_LENGTH) return d === undefined;
      if (!d || ![d.own, d.rival].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 10000)) return false;
      own += d.own;
      rival += d.rival;
      const end = i + 1 === c.start + SERIES_LENGTH;
      const limit = end && c.public && own !== rival ? stake(own > rival) : 0;
      return d.total === own && d.against === rival && d.xp === (end && own > rival ? c.reward : 0)
        && Number.isInteger(d.trust) && d.trust >= Math.min(0, limit) && d.trust <= Math.max(0, limit);
    });
  };
  if (!valid(w.events, w.field, w.challenge) || !w.history.every(h => valid(h.events, h.entries, h.challenge))) return false;
  const closed = w.history[w.season - 1];
  return !closed || (JSON.stringify(closed.challenge) === JSON.stringify(w.challenge)
    && w.events.every((e, i) => JSON.stringify(e.duel) === JSON.stringify(closed.events[i].duel)));
}
