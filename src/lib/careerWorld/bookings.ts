import type { World } from './engine';
import type { SportFormat } from './format';

export const services = ['rest', 'practice', 'community'] as const;
export type Service = typeof services[number];
export interface BookingAction { type: 'book'; service: Service; season: number; round: number }
export interface Booking { service: Service; duration: number }

const practiceSpace = {
  cfb: ['Film study pass', 'All-22 film room'],
  cbb: ['After-hours court', 'Shot tracking lab'],
  afl: ['Kicking oval', 'Clearance analysis suite'],
  nrl: ['Skills pitch', 'Set review suite'],
  tennis: ['Practice court', 'Court and hitting partners'],
  golf: ['Short-game green', 'Launch monitor studio'],
  athletics: ['Training track', 'Timing gate rental'],
  mma: ['Private mat time', 'Camp training space'],
  f1: ['Simulator seat', 'Driver simulator centre'],
  nascar: ['Oval simulator', 'Pit stop practice facility'],
};

export function serviceDetails(w: World, service: Service) {
  const manager = w.job === 'manager';
  switch (service) {
    case 'rest': return {
      name: manager ? 'Travel recovery room' : 'Stay near training', rate: 550,
      description: manager ? 'Arrange quiet rooms between travel and training.' : 'Rent a room within walking distance of practice.',
      benefit: 'Up to +8 energy per event. Energy stops at 100.',
    };
    case 'practice': return {
      name: practiceSpace[w.sport][manager ? 1 : 0], rate: 400,
      description: manager ? 'Reserve extra time for your staff to run sessions.' : 'Secure a regular practice slot away from your normal sessions.',
      benefit: '+14 XP per training event. Rest days use a booking without earning extra XP.',
    };
    case 'community': return {
      name: manager ? 'Youth outreach programme' : 'Local mentoring', rate: 300,
      description: manager ? 'Run a local youth clinic with staff before each event.' : 'Make time for a young athlete from your community.',
      benefit: '+3 trust and +5 morale per event, up to 100. Costs 4 energy.',
    };
  }
}

// The paid receipt is the booking. Stages within an event never advance its clock.
export function activeBooking(w: World) {
  const row = w.transactions?.find(t => t.season === w.season && t.booking &&
    t.round <= w.events.length && w.events.length < t.round + t.booking.duration);
  if (!row?.booking) return null;
  return { ...row.booking, ...serviceDetails(w, row.booking.service), left: row.round + row.booking.duration - w.events.length };
}

export const bookingLength = (length: number, round: number) => Math.min(3, length - round);

export function offerBooking(f: SportFormat, w: World, service: Service) {
  const duration = bookingLength(f.calendar.length, w.events.length);
  if (w.retired || w.live || duration <= 0 || !services.includes(service) || activeBooking(w)) return null;
  const details = serviceDetails(w, service);
  return { ...details, duration, cost: duration * details.rate };
}

export function bookingEffect(w: World, prep: number, energy: number, morale: number, trust: number) {
  const booking = activeBooking(w);
  if (!booking) return null;
  const community = booking.service === 'community';
  const practice = booking.service === 'practice';
  const xp = practice && prep !== 2 ? 14 : 0;
  const change = (base: number, delta: number) => Math.min(100 - base, Math.max(-base, delta));
  const energyGain = change(energy, community ? -4 : practice ? 0 : 8);
  const moraleGain = change(morale, community ? 5 : 0);
  const trustGain = change(trust, community ? 3 : 0);
  const summary = practice ? xp ? '+14 XP' : 'Rest day · no extra XP'
    : community ? '+' + trustGain + ' trust · +' + moraleGain + ' morale · ' + energyGain + ' energy'
    : energyGain ? '+' + energyGain + ' energy' : 'Energy already full';
  return { ...booking, xp, energyGain, moraleGain, trustGain, summary };
}

export function validBookings(w: World, length: number) {
  const used = new Set<number>();
  for (const t of w.transactions ?? []) {
    if (t.kind !== 'Booking') {
      if (t.booking !== undefined) return false;
      continue;
    }
    const b = t.booking;
    if (!b || !services.includes(b.service) || b.duration !== bookingLength(length, t.round)
      || t.amount !== -b.duration * serviceDetails(w, b.service).rate) return false;
    for (let i = 0; i < b.duration; i++) {
      const key = t.season * length + t.round + i;
      if (used.has(key)) return false;
      used.add(key);
    }
  }
  return true;
}
