import { keyedRng } from '../keyedRng';
import type { Plan, World } from './engine';
import type { Discipline } from './format';

export type Person = 0 | 1 | 2;
export type PromiseState = 'agreed' | 'kept' | 'changed' | 'missed';
export interface Memory {
  person: Person;
  contact: string;
  name: string;
  role: string;
  title: string;
  state: PromiseState;
  activity: string;
  reaction: string;
  before: number;
  after: number;
}
export interface Activity {
  title: string;
  reason: string;
  cash?: number;
  energy?: number;
  morale?: number;
  xp?: number;
  trust?: number;
}

const people: Person[] = [0, 1, 2];

export function replyChange(before: number, reply: number) {
  return Math.max(0, Math.min(100, before + [15, 3, -18][reply])) - before;
}
const first = ['Avery', 'Elliot', 'Nadia', 'Morgan', 'Alex', 'Jules', 'Jordan', 'Riley', 'Amari', 'Kit'];
const last = ['Bell', 'Russo', 'Roy', 'Ortiz', 'Lowe', 'Bennett', 'Mori', 'Basu', 'Cole', 'Tran'];
const staff: Record<Discipline, [string, string, string]> = {
  cfb: ['Position coach', 'Assistant coach', 'a film session on the next opponent'],
  cbb: ['Skills coach', 'Assistant coach', 'a walkthrough of late-game possessions'],
  afl: ['Line coach', 'Assistant coach', 'a review of contested entries'],
  nrl: ['Skills coach', 'Assistant coach', 'a review of last-tackle decisions'],
  f1: ['Race engineer', 'Chief engineer', 'a simulator session on tyre wear'],
  nascar: ['Crew chief', 'Competition director', 'a review of pit timing and fuel use'],
  tennis: ['Coach', 'Hitting coach', 'a study of return patterns'],
  golf: ['Caddie', 'Tour golfer', 'a walk through the next course'],
  athletics: ['Coach', 'Performance coach', 'a review of the warm-up routine'],
  mma: ['Head coach', 'Assistant coach', 'a review of round-by-round pacing'],
};

export function memories(w: World) {
  const history = w.history.filter(h => h.season < w.season).map(h => ({ season: h.season, events: h.events }));
  const timeline = [...history, { season: w.season, events: w.events }];
  return timeline.flatMap(s => s.events.flatMap((event, i) => event.memory
    ? [{ ...event.memory, season: s.season, round: i }] : [])).reverse();
}

function identity(w: World, person: Person) {
  const working = person === 1;
  const teammate = working && w.job === 'athlete' && (w.sport === 'f1' || w.sport === 'nascar');
  const client = working && w.job === 'manager' && w.sport === 'golf';
  const colleague = teammate ? w.field[1].name : client ? w.field[0].name : '';
  const contact = working ? 'team|' + w.field[0].team + '|' + colleague : person === 0 ? 'home' : 'partner';
  const rng = keyedRng([w.seed, w.sport, 'circle', contact].join('|'));
  const generated = first[person * 3 + Math.floor(rng() * (person === 2 ? 4 : 3))] + ' ' + last[Math.floor(rng() * last.length)];
  const role = teammate ? 'Teammate' : working ? staff[w.sport][w.job === 'manager' ? 1 : 0]
    : person === 0 ? 'Childhood friend' : 'Sponsor representative';
  return { contact, role, name: colleague || (generated === w.name ? generated + ' Jr.' : generated) };
}

export function connections(w: World) {
  const records = memories(w);
  return people.map(person => {
    const profile = identity(w, person);
    const latest = records.find(m => m.contact === profile.contact);
    const score = latest?.after ?? 50;
    const metric = ['Closeness', 'Respect', 'Reliability'][person];
    const benefit = ['+4 morale on recovery days', '+6 XP for a technical session', '+$200 on each performance bonus'][person];
    return { person, ...profile, latest, score, metric, benefit: w.job === 'manager'
      ? benefit.replace('recovery days', 'squad rest days').replace('a technical session', 'a footage review') : benefit,
      available: latest?.season !== w.season };
  });
}

export function pending(w: World) {
  const last = w.events[w.events.length - 1]?.memory;
  return last?.state === 'agreed' ? last : undefined;
}

export function invitation(w: World, person: Person, latest = connections(w)[person].latest): Activity {
  const last = latest?.state;
  if (last === 'missed') {
    if (person === 0) return {
      title: 'Making up for lost time',
      reason: 'I had to cover for you last time. Can we plan a smaller get-together and invite everyone once you know you can make the trip?',
      energy: -4, morale: 1,
    };
    if (person === 1) return {
      title: 'A fresh start',
      reason: 'Last time I finished the review alone. Let’s do the preparation together this time, then meet again to finish it.',
      energy: -8, xp: 12,
    };
    return {
      title: 'A trial booking',
      reason: 'We had to replace you last time. We can offer a smaller rehearsal fee and pay the full appearance fee if you come back.',
      cash: 150, energy: -7, trust: -2,
    };
  }
  if (person === 2 && last === 'kept' && latest.after >= 65) return {
    title: 'Returning partner',
    reason: 'You delivered on both dates. We can pay a higher first fee if you commit to rehearsal and the launch.',
    cash: 800, energy: -7, trust: -2,
  };
  const odd = w.season % 2 === 1;
  if (person === 0) return {
    title: odd ? 'A weekend back home' : 'The reunion',
    reason: odd ? 'Help me plan a youth sports day. Can I count on you to come back and host it?' :
      'Our old group is getting together. Will you help organise it and join us after the next trip?',
    energy: -4, morale: 3,
  };
  if (person === 1) return {
    title: odd ? 'A second opinion' : 'Passing it on',
    reason: 'Can we set up ' + staff[w.sport][2] + (odd ? '? I need you at the follow-up too.' : ' and share our notes with the new arrivals?'),
    energy: -6, xp: 12,
  };
  return {
    title: odd ? 'The local launch' : 'A day behind the scenes',
    reason: odd ? 'Our launch has two dates. Take an appearance fee now and come back for the main event.' :
      'We need a rehearsal today and a shoot next time. The first fee is yours after rehearsal.',
    cash: 500, energy: -7, trust: -2,
  };
}

export function followUp(person: Person): Activity[] {
  if (person === 0) return [
    { title: 'Make the trip', reason: 'Show up in person, even with a packed calendar.', energy: -9, morale: 12 },
    { title: 'Join by video', reason: 'Spend less time travelling. Your friend still needs help on site.', energy: -3, morale: 4 },
    { title: 'Cancel at short notice', reason: 'Keep the day free and leave your friend to cover.', energy: 5, morale: -7 },
  ];
  if (person === 1) return [
    { title: 'Run the full session', reason: 'Work through the details together.', energy: -10, xp: 28, trust: 5 },
    { title: 'Send written feedback', reason: 'Share the main observations without meeting.', energy: -2, xp: 8 },
    { title: 'Skip the review', reason: 'Rest while the others finish without you.', energy: 6, trust: -6 },
  ];
  return [
    { title: 'Attend in person', reason: 'Complete the booking and collect the full fee.', cash: 2200, energy: -12, morale: -2 },
    { title: 'Record a short message', reason: 'Deliver a smaller campaign for a reduced fee.', cash: 550, energy: -4 },
    { title: 'Pull out', reason: 'Keep the rehearsal fee but disappoint the partner.', morale: -4, trust: -6 },
  ];
}

export function lifePlan(w: World, p: Plan) {
  const circle = connections(w);
  const due = pending(w);
  const index = due?.person ?? p.promise;
  if (due ? p.promise !== undefined || ![0, 1, 2].includes(p.reply!) : p.reply !== undefined) return null;
  let memory: Memory | undefined;
  let action: Activity | undefined;
  if (index !== undefined) {
    if (!people.includes(index)) return null;
    const { contact, role, name, available, score } = circle[index];
    if (due ? contact !== due.contact : !available) return null;
    const offer = invitation(w, index, circle[index].latest);
    action = due ? followUp(index)[p.reply!] : offer;
    const state: PromiseState = due ? (['kept', 'changed', 'missed'] as const)[p.reply!] : 'agreed';
    const after = due ? score + replyChange(score, p.reply!) : score;
    const reaction = state === 'agreed' ? 'I’ll count on you next time.' : state === 'kept'
      ? ['It meant a lot to have you here.', 'I can rely on you when the schedule gets tight.', 'You delivered. I’ll put you forward for more work.'][index]
      : state === 'changed' ? 'Thanks for finding a compromise. I had to change the arrangements.'
        : ['I had to explain why you weren’t here.', 'I planned the session around you.', 'We had to find someone else at the last minute.'][index];
    memory = { person: index, contact, role, name, title: due?.title ?? offer.title, activity: action.title,
      state, reaction, before: score, after };
  }
  const home = circle[0].score >= 65 && p.prep === 2 ? 4 : 0;
  const coach = circle[1].score >= 65 && p.prep === 0 ? 6 : 0;
  const sponsor = circle[2].score >= 65 ? 200 : 0;
  return { action, memory, home, coach, sponsor };
}

export function validMemories(w: World, length: number) {
  const complete = w.events.length === length;
  const seasons = complete ? w.history : [...w.history, { season: w.season, events: w.events }];
  if (complete && w.events.some((e, i) => JSON.stringify(e.memory) !== JSON.stringify(w.history[w.season - 1].events[i].memory))) return false;
  const scores = new Map<string, number>();
  for (const season of seasons) {
    const seen = new Set<number>();
    let due: Memory | undefined;
    for (const [i, event] of season.events.entries()) {
      const m = event.memory;
      if (!m) {
        if (m !== undefined || due) return false;
        continue;
      }
      if (!people.includes(m.person) || ![m.contact, m.name, m.role, m.title, m.activity, m.reaction].every(x => typeof x === 'string' && x.length && x.length < 160)
        || !Number.isInteger(m.before) || m.before < 0 || m.before > 100 || !Number.isInteger(m.after) || m.after < 0 || m.after > 100) return false;
      if ((scores.get(m.contact) ?? 50) !== m.before) return false;
      if (!due) {
        if (seen.has(m.person) || m.state !== 'agreed' || i + 1 >= length || m.before !== m.after) return false;
        seen.add(m.person);
        due = m;
      } else {
        if (m.contact !== due.contact || m.person !== due.person || m.name !== due.name || m.title !== due.title || m.before !== due.after
          || !['kept', 'changed', 'missed'].includes(m.state)) return false;
        const reply = ['kept', 'changed', 'missed'].indexOf(m.state);
        if (m.after !== m.before + replyChange(m.before, reply)) return false;
        due = undefined;
      }
      scores.set(m.contact, m.after);
    }
  }
  const open = pending(w);
  return !open || identity(w, open.person).contact === open.contact;
}
