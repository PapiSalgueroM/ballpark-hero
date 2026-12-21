import { bookingLength, serviceDetails, validBookings, type Booking } from './bookings';
import type { Action, World } from './engine';
import type { SportFormat } from './format';
import { connections } from './life';

export const packages = ['guarantee', 'form', 'finish'] as const;
export type Package = typeof packages[number];
export type Negotiation = { type: 'negotiate'; season: number; option: Package; ask: number };
export const packageNames = { guarantee: 'Steady income', form: 'Consistent form', finish: 'Final standings' };
export interface Agreement {
  option: Package;
  ask: number;
  leverage: number;
  target: number;
}
export interface Settlement { paid: number; met: boolean; trust: number }
type Event = World['events'][number];

export function funding(job: World['job']) {
  const mgr = job === 'manager';
  return [
    { name: mgr ? 'Operating grant' : 'Local partner', trust: 0, upfront: 2400, base: 600, bonus: 200, target: 65 },
    { name: mgr ? 'Win incentive' : 'Performance partner', trust: 40, upfront: 1200, base: 250, bonus: 1400, target: 63 },
    { name: mgr ? 'Title programme' : 'Premier partner', trust: 70, upfront: 4500, base: 700, bonus: 1700, target: 78 },
  ];
}

// Evaluate the actual destination, including a move into a struggling team.
// In two-car series the objective follows the lead driver's championship.
export function bargaining(w: World) {
  const previous = w.history[w.season - 2];
  const team = w.field[0].team;
  const lead = previous?.entries.find(p => p.team === team);
  const place = previous?.standings.findIndex(p => p.team === team && p.name === lead?.name) ?? -1;
  const rank = place < 0 ? undefined : place + 1;
  const reputation = previous ? Math.round(20 * (1 - (previous.finish - 1) / (w.field.length - 1))) : 10;
  const sponsor = connections(w)[2];
  const leverage = Math.round(w.trust * 0.5 + sponsor.score * 0.3) + reputation;
  const half = Math.ceil(w.field.length / 2);
  const finish = rank ? Math.max(1, Math.round((rank + half) / 2) - 1) : half;
  return { rank, finish, leverage, sponsor, reputation };
}

export function propose(f: SportFormat, w: World, option: Package, ask: number): Agreement | null {
  if (w.live || w.retired || w.events.length || w.agreement || !packages.includes(option)
    || !Number.isInteger(ask) || ask < 0 || ask > 2) return null;
  const { leverage, finish } = bargaining(w);
  const target = option === 'finish' ? finish : option === 'form' ? Math.ceil(f.calendar.length * 0.55) : 0;
  return { option, ask, leverage, target };
}

export function terms(a: Agreement) {
  const limit = a.leverage >= 75 ? 2 : a.leverage >= 45 ? 1 : 0;
  const level = Math.min(a.ask, limit);
  const guaranteed = a.option === 'guarantee';
  return {
    counter: level < a.ask, level,
    baseChange: guaranteed ? 75 + level * 15 : -100,
    bonusChange: guaranteed ? -120 - level * 35 : 0,
    thresholdChange: guaranteed ? 0 : level * 3,
    award: guaranteed ? 0 : (a.option === 'form' ? 280 : 360) + 40 * level,
    trust: guaranteed ? 0 : a.option === 'form' ? 5 : 8,
  };
}

export function eventDeal(job: World['job'], index: number, a?: Agreement) {
  const deal = funding(job)[index];
  if (!a) return deal;
  const t = terms(a);
  return { ...deal, target: deal.target + t.thresholdChange, base: deal.base + t.baseChange, bonus: deal.bonus + t.bonusChange };
}

export function progress(a: Agreement, events: Pick<Event, 'performance' | 'rank'>[], threshold: number) {
  if (a.option === 'finish') return events.length ? events[events.length - 1].rank : 0;
  return events.filter(e => e.performance >= threshold).length;
}

export function settle(a: Agreement, events: Pick<Event, 'performance' | 'rank'>[], threshold: number, trust: number): Settlement {
  const current = progress(a, events, threshold);
  const met = a.option === 'form' ? current >= a.target : current > 0 && current <= a.target;
  const t = terms(a);
  return { met, paid: met ? t.award * events.length : 0,
    trust: Math.max(0, Math.min(100, trust + (met ? t.trust : -t.trust))) - trust };
}

// Cash from contests is already recorded once in the event history. Journal
// only the other movements, including both legs of a transfer and renewal.
const kinds = ['Booking', 'Specialist', 'Scouting', 'Recruitment', 'Car development', 'Signing bonus', 'Relocation', 'Funding advance'] as const;
export interface Transaction {
  season: number;
  round: number;
  kind: typeof kinds[number];
  booking?: Booking;
  amount: number;
  detail: string;
}
export function journal(f: SportFormat, w: World, next: World, action: Action): World {
  if (w === next) return w;
  const changes: Transaction[] = [];
  function add(kind: Transaction['kind'], amount: number, detail: string) {
    if (amount) changes.push({ season: next.season, round: next.events.length, kind, amount, detail });
  }
  const delta = next.resources - w.resources;
  if (action.type === 'book') {
    const duration = bookingLength(f.calendar.length, w.events.length);
    const service = action.service;
    changes.push({ season: w.season, round: w.events.length, kind: 'Booking', amount: delta,
      booking: { service, duration }, detail: serviceDetails(w, service).name + ' · ' + duration + (duration === 1 ? ' event' : ' events') });
  } else if (action.type === 'renew') {
    const deal = funding(w.job)[next.contract];
    const fee = delta - deal.upfront;
    add(fee < 0 ? 'Relocation' : 'Signing bonus', fee, next.field[0].team);
    add('Funding advance', deal.upfront, deal.name);
  } else if (action.type === 'staff') add('Specialist', delta, f.skills[action.index]);
  else if (action.type === 'project') add('Car development', delta, f.skills[action.index]);
  else if (action.type === 'squad') add(action.task === 'sign' ? 'Recruitment' : 'Scouting', delta, action.role);
  return changes.length ? { ...next, transactions: [...w.transactions ?? [], ...changes] } : next;
}

export function statement(w: World, season: number) {
  const entries = w.transactions ?? [];
  const seasons = [...w.history.filter(h => h.season < w.season), w];
  const events = seasons[season - 1].events;
  const items = entries.filter(t => t.season === season);
  const other = items.reduce((n, t) => n + t.amount, 0);
  const pay = events.reduce((n, e) => n + e.income, 0);
  const extras = events.reduce((n, e) => n + e.cash - e.income, 0);
  const net = other + pay + extras;
  const closing = w.resources - entries.filter(t => t.season > season).reduce((n, t) => n + t.amount, 0)
    - seasons.slice(season).reduce((n, h) => n + h.events.reduce((sum, e) => sum + e.cash, 0), 0);
  return { opening: closing - net, closing, pay, extras, items, events, other, net };
}

export function validAccounts(w: World, length: number) {
  if (w.accountsFrom !== undefined && (!Number.isInteger(w.accountsFrom) || w.accountsFrom < 1 || w.accountsFrom > w.season)) return false;
  if (w.transactions !== undefined && (!Array.isArray(w.transactions) || w.transactions.length > 500 ||
    !w.transactions.every(t => Number.isInteger(t.season) && t.season >= 1 && t.season <= w.season
      && Number.isInteger(t.round) && t.round >= 0 && t.round < length && (t.season < w.season || t.round <= w.events.length)
      && kinds.includes(t.kind) && Number.isInteger(t.amount) && Math.abs(t.amount) <= 1e7 && typeof t.detail === 'string' && t.detail.length <= 120))) return false;
  if (!validBookings(w, length)) return false;
  for (const h of [...w.history, w]) {
    const a = h.agreement;
    if (a !== undefined && (!a || !packages.includes(a.option) || !Number.isInteger(a.ask) || a.ask < 0 || a.ask > 2
      || !Number.isInteger(a.leverage) || a.leverage < 0 || a.leverage > 100 || !Number.isInteger(a.target)
      || (a.option === 'finish' ? a.target < 1 || a.target > w.field.length : a.target !== (a.option === 'form' ? Math.ceil(length * 0.55) : 0)))) return false;
    const index = typeof h.contract === 'number' ? h.contract : funding(w.job).findIndex(d => d.name === h.contract);
    if (index < 0 && a) return false;
    const deal = index < 0 ? null : eventDeal(w.job, index, a);
    for (const [i, e] of h.events.entries()) {
      if (a && a.option !== 'guarantee' && i === length - 1) {
        if (!e.settlement || !deal) return false;
        const expected = settle(a, h.events, deal.target, 50);
        const s = e.settlement;
        if (expected.met !== s.met || expected.paid !== s.paid || !Number.isInteger(s.trust)
          || Math.abs(s.trust) > Math.abs(expected.trust) || s.trust * expected.trust < 0) return false;
      } else if (e.settlement !== undefined) return false;
      if (a && deal) {
        const extra = e.performance >= deal.target ? deal.bonus + (e.partnerBonus ?? 0) : 0;
        if (e.income !== deal.base + extra + (e.settlement?.paid ?? 0)) return false;
      }
    }
  }
  return true;
}
