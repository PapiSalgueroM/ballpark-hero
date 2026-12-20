import { mastered, study, type FilmAction, type FilmRead } from './film';
import { decisions, radioLog, validOrder, type RaceAction, type RaceOrder } from './raceOrders';
import { timingTower } from './racing';
import type { Appointment } from './appointments';
import { specialties, type Specialty, type SpecialtyAction } from './specialties';
import { legacyRanks, playStory, type Episode, type StoryAction } from './stories';
import type { Interval, MatchAction, Restart } from './halftime';
import { careerTraits, traitEffect, type Trait, type TraitAction } from './traits';
import { bookingEffect, offerBooking, type BookingAction } from './bookings';
import { challengeOffer, challengeResult, fieldName, type Challenge, type ChallengeAction, type Duel } from './rivals';
import { candidate, focusEffect, focusName, mentoring, type Focus, type FocusAction } from './development';
import { eventDeal, funding, journal, packageNames, propose, settle, type Agreement, type Negotiation, type Settlement, type Transaction } from './agreements';
import { lifePlan, pending, type Memory, type Person } from './life';
import { isTour, type TourAction, type TourStage } from './tourRounds';
import { isRace, calls, finishProject, garageAction, nextGarage, projects, type Garage, type GarageAction } from './garage';
import { afterGame, changeSquad, createDepth, hasSquad, lineup, renewDepth, rotate, selection, type Depth, type SquadAction } from './depth';
import { move } from './market';
import { keyedRng } from '../keyedRng';
import type { Discipline, Entrant, EventResult, Job, SportFormat, Triple } from './format';

type Award = Omit<EventResult, 'results'> & {
  duel?: Duel;
  mentored?: true;
  settlement?: Settlement;
  memory?: Memory;
  partnerBonus?: number;
  selection?: string;
  assignment?: 'Starter' | 'Rotation' | 'Reserve';
  marks: string[];
  rank: number;
  points: number;
  choice: string;
  prep: string;
  plan: string;
  cash: number;
  earned: number;
  setback: boolean;
  automatic: boolean;
  peak: string | null;
  report: string;
  role: string;
  rating: number;
  income: number;
  readiness: number;
  trustChange: number;
  moraleChange: number;
};
interface Archive {
  challenge?: Challenge;
  agreement?: Agreement;
  season: number;
  finish: number;
  winner: string;
  entries: { name: string; team: string }[];
  points: number;
  wins: number;
  contract: string;
  review: string;
  standings: { name: string; team: string; points: number; wins: number }[];
  events: Award[];
}
export interface World {
  importedFromFile?: true;
  film?: FilmRead[];
  appointment?: Appointment;
  stories?: Episode[];
  trait?: Trait;
  specialty?: Specialty;
  version: 1;
  challenge?: Challenge;
  agreement?: Agreement;
  transactions?: Transaction[];
  accountsFrom?: number;
  depth?: Depth;
  garage?: Garage;
  live?: { plan: Plan; stages: TourStage[]; race?: RaceOrder[]; halftime?: Interval };
  sport: Discipline;
  job: Job;
  name: string;
  role: string;
  seed: string;
  season: number;
  field: Entrant[];
  events: Award[];
  history: Archive[];
  levels: Triple<number>;
  resources: number;
  xp: number;
  trust: number;
  energy: number;
  morale: number;
  recovery: number;
  retired: boolean;
  contract: number;
  staff: number | null;
  hiredAt?: number;
  focus?: Focus;
  ledger: string[];
}
type Option = { title: string; reason: string; energy?: number; morale?: number; trust?: number; cash?: number; xp?: number; boost?: number };
export type Plan = { tactic: number; prep: number; choice: number; unit?: string; peak?: number; promise?: Person; reply?: number };
export type Action = FilmAction | RaceAction | SpecialtyAction | StoryAction | MatchAction | TraitAction | BookingAction | ChallengeAction | FocusAction | Negotiation | TourAction | GarageAction | SquadAction | { type: 'compete'; plan: Plan } | { type: 'simulate'; plan: Plan; until: 'three' | 'season' } | { type: 'improve' | 'staff'; index: number } | { type: 'renew'; index: number; destination?: number; position?: string } | { type: 'retire' };
const meter = (n: number) => Math.min(100, Math.max(0, n));
const rating = (n: number) => Math.min(99, Math.max(40, Math.round(n)));
const indexOfThree = (i: number) => Number.isInteger(i) && i >= 0 && i <= 2;
const strength = (skills: number[]) => rating(skills.reduce((a, b) => a + b, 0) / 3);
const nextSeason = (p: Entrant): Entrant => ({ ...p, starts: 0, points: 0, wins: 0, log: [] });
const copy3 = <T>(fn: (i: number) => T): Triple<T> => [fn(0), fn(1), fn(2)];
const key = (w: World, purpose: string) => [w.version, w.seed, w.sport, w.season, w.events.length, purpose].join('|');
export function seasonLimit(w: World) {
  return w.job === 'athlete' && (w.sport === 'cfb' || w.sport === 'cbb') ? 4 : 12;
}
export function startingField(f: SportFormat, role: string, start: number) {
  const size = f.id === 'f1' || f.id === 'nascar' ? 2 : 1;
  if (!Number.isInteger(start) || start < 0 || start % size || start + size > f.field.length) throw new Error('Invalid entry');
  // Keep teammates together and give the selected entry a stable id in the schedule.
  const entries = [...(f.fieldForRole?.(role) ?? f.field)];
  for (let n = 0; n < size; n++) [entries[n], entries[start + n]] = [entries[start + n], entries[n]];
  return entries;
}

export function createWorld(f: SportFormat, job: Job, name: string, role: string, focus: number, seed: string, start = 0): World {
  if (!f.roles.includes(role) || !name.trim() || name.trim().length > 28 || !indexOfThree(focus)
    || !['athlete', 'manager'].includes(job) || !seed) throw new Error('Invalid career setup');
  const rng = keyedRng(seed + '|' + f.id);
  const entries = startingField(f, role, start);
  const field = entries.map((base, id): Entrant => {
    const skills = copy3(i => id === 0
      ? (focus === i ? 80 : 70) : rating(base.rating + Math.floor(rng() * 13) - 6));
    return { ...base, name: id === 0 && job === 'athlete' && base.name !== base.team ? name.trim() : base.name,
      id, rating: id === 0 ? strength(skills) : base.rating, skills, starts: 0, points: 0, wins: 0, log: [] };
  });
  const w: World = { version: 1, sport: f.id, job, name: name.trim(), role, seed, season: 1, field,
    events: [], history: [], accountsFrom: 1, levels: [0, 0, 0], resources: 8000, xp: 0,
    trust: 50, energy: 94, morale: 70, recovery: 0, retired: false, contract: 0, staff: null, ledger: [] };
  if (job === 'manager' && hasSquad(w)) w.depth = createDepth(f, w);
  return w;
}

export function standings(f: SportFormat, w: World) {
  return [...w.field].sort((a, b) => f.compare(a, b) || a.id - b.id);
}
export const endOfSeason = (f: SportFormat, w: World) => w.events.length === f.calendar.length;

export function training(w: World): Option[] {
  const manager = w.job === 'manager';
  return [
    { title: manager ? 'Review footage' : 'Technical session', reason: 'Build a skill without overloading the schedule.', xp: 18, energy: -3, boost: 1 },
    { title: manager ? 'Intensive camp' : 'Double session', reason: 'Fast progress at the cost of readiness.', xp: 36, energy: -16, boost: 3 },
    { title: manager ? 'Rest the squad' : 'Recovery day', reason: 'Protect the next performance and lift spirits.', morale: 4, energy: 25 },
    { title: manager ? 'Hire an analyst' : 'Private coaching', reason: 'A specialist joins for this event only.', cash: -1800, energy: -4, boost: 6, xp: 15 },
  ];
}

type Dilemma = { prompt: string; options: [Option, Option] };
const athleteLife: Dilemma[] = [
  { prompt: 'A local sponsor wants an evening appearance before the next event.', options: [
    { title: 'Meet the fans', reason: 'Fund a future training session.', cash: 1500, energy: -10, trust: 2 },
    { title: 'Keep the evening free', reason: 'Catch up with family and sleep early.', morale: 6, energy: 5 },
  ] },
  { prompt: 'Your coach wants a longer review. A friend is waiting for you.', options: [
    { title: 'Stay for film', reason: 'Earn trust and learn from the tape.', trust: 5, xp: 12, morale: -5 },
    { title: 'Keep your promise', reason: 'Stay connected outside the sport.', morale: 12, trust: -2 },
  ] },
  { prompt: 'The travel schedule leaves you one night to yourself.', options: [
    { title: 'Book a quiet room', reason: 'Get back some energy.', cash: -650, energy: 14 },
    { title: 'Join a group dinner', reason: 'Build relationships on the road.', trust: 4, morale: 4, energy: -4 },
  ] },
  { prompt: 'A youth programme needs a guest for its open day.', options: [
    { title: 'Run a clinic', reason: 'Give back to your community.', trust: 5, morale: 5, energy: -8 },
    { title: 'Work on your craft', reason: 'Do an extra development session.', xp: 14, energy: -3 },
  ] },
  { prompt: 'An equipment partner offers a one-event trial.', options: [
    { title: 'Take the trial', reason: 'Earn a fee while adjusting to unfamiliar gear.', cash: 2400, boost: -3 },
    { title: 'Stick with your setup', reason: 'Use the gear you know.', boost: 1, morale: 3 },
  ] },
  { prompt: 'A former teammate offers to help with your preparation.', options: [
    { title: 'Bring them along', reason: 'Split the cost of travel.', cash: -850, morale: 7, xp: 12 },
    { title: 'Train alone', reason: 'Save time and focus on the next event.', energy: 5, boost: 1 },
  ] },
];
const managerLife: Dilemma[] = [
  { prompt: 'A sponsor asks for access during preparation.', options: [
    { title: 'Host the sponsor', reason: 'Raise funds but disrupt the session.', cash: 2400, boost: -2, morale: -3 },
    { title: 'Protect practice', reason: 'Keep the room focused.', trust: 3, boost: 1 },
  ] },
  { prompt: 'Your support staff want to add a technical briefing.', options: [
    { title: 'Back the staff', reason: 'Turn their review into a stronger plan.', xp: 13, boost: 2, energy: -7 },
    { title: 'Give everyone a break', reason: 'Build a more sustainable schedule.', energy: 9, morale: 5 },
  ] },
  { prompt: 'The operations budget is up for review.', options: [
    { title: 'Cut travel costs', reason: 'Take an early flight and bank the savings.', cash: 1700, energy: -8 },
    { title: 'Pay for better travel', reason: 'Arrive fresher and build trust.', cash: -600, energy: 13, trust: 3 },
  ] },
  { prompt: 'Your lead athlete asks for more input on tactics.', options: [
    { title: 'Share the decisions', reason: 'Trade some rehearsal time for buy-in.', morale: 9, trust: 5, boost: -1 },
    { title: 'Run your own plan', reason: 'Keep a clear chain of command.', boost: 3, trust: -4 },
  ] },
  { prompt: 'An assistant has been offered another job.', options: [
    { title: 'Pay a retention bonus', reason: 'Keep expertise in the group.', cash: -1200, xp: 18, trust: 6 },
    { title: 'Promote from within', reason: 'Give the next person a chance.', morale: 6, boost: -1 },
  ] },
  { prompt: 'Media day overlaps with a private rehearsal.', options: [
    { title: 'Take interviews', reason: 'Deliver sponsor exposure.', cash: 1300, energy: -4 },
    { title: 'Close the doors', reason: 'Fine-tune your strategy.', xp: 10, boost: 2 },
  ] },
];
export function dilemma(w: World): Dilemma {
  const list = w.job === 'manager' ? managerLife : athleteLife;
  const previous = w.events[w.events.length - 1];
  const review = w.history[w.history.length - 1];
  if (previous && w.recovery === 2 && previous.setback) return {
    prompt: 'A setback interrupted preparation. The medical team has an opening for an extra appointment.',
    options: [
      { title: 'Book the appointment', reason: 'Schedule extra recovery time. The current penalty still applies.', cash: -900, energy: 20, morale: 3 },
      { title: 'Take a quiet evening', reason: 'Get some rest without spending money.', energy: 7 },
    ],
  };
  if (previous && previous.rank === 1 && w.events.length % 3 === 1) return {
    prompt: 'First in the standings. A broadcaster wants to follow your preparation.',
    options: [
      { title: 'Invite the cameras', reason: 'Cash in on the lead with a public rehearsal.', cash: 2900, trust: -4, energy: -8 },
      { title: 'Keep it private', reason: 'Leave the title talk outside.', boost: 2, morale: 4 },
    ],
  };
  if (previous && previous.performance < 40 && w.events.length % 2 === 0) return {
    prompt: `A performance score of ${previous.performance} has put ${w.field[0].team} under scrutiny.`,
    options: [
      { title: 'Take responsibility', reason: 'Answer questions and protect the group.', trust: 8, morale: -4 },
      { title: 'Study the result', reason: 'Use the time to learn what went wrong.', xp: 24, energy: -5 },
    ],
  };
  if (!previous && review) return {
    prompt: `Last season ended in position ${review.finish}. How should ${w.field[0].team} approach the new year?`,
    options: [
      { title: 'Hold an open session', reason: 'Build relationships with the community.', trust: 6, cash: 1100, energy: -6 },
      { title: 'Set a private target', reason: 'Focus on improving the opening performance.', boost: 3, xp: 12 },
    ],
  };
  const offset = Math.floor(keyedRng(w.seed + '|life|' + w.season)() * list.length);
  return list[(offset + w.events.length) % list.length];
}

export function contracts(w: World) {
  return funding(w.job);
}

export function previewPlan(w: World, p: Plan) {
  if (!p || !indexOfThree(p.tactic) || !Number.isInteger(p.prep) || ![0, 1].includes(p.choice)) return null;
  const a = training(w)[p.prep], b = dilemma(w).options[p.choice];
  const life = lifePlan(w, p);
  if (!a || !life) return null;
  const extra = life.action;
  const cost = (a.cash ?? 0) + (b.cash ?? 0) + (extra?.cash ?? 0);
  const baseEnergy = meter(w.energy + (a.energy ?? 0) + (b.energy ?? 0) + (extra?.energy ?? 0));
  const baseMorale = meter(w.morale + (a.morale ?? 0) + (b.morale ?? 0) + (extra?.morale ?? 0) + life.home);
  const baseTrust = meter(w.trust + (a.trust ?? 0) + (b.trust ?? 0) + (extra?.trust ?? 0));
  const booking = bookingEffect(w, p.prep, baseEnergy, baseMorale, baseTrust);
  const bookedEnergy = baseEnergy + (booking?.energyGain ?? 0);
  const bookedTrust = baseTrust + (booking?.trustGain ?? 0);
  const trait = traitEffect(w, p.prep, bookedEnergy, bookedTrust);
  const specialty = w.specialty ? specialties(w).find(s => s.id === w.specialty && s.rank > 0) : undefined;
  const ready = bookedEnergy + (trait?.energyGain ?? 0);
  const energy = meter(ready - (specialty?.energyCost ?? 0));
  const morale = baseMorale + (booking?.moraleGain ?? 0);
  const trust = bookedTrust + (trait?.trustGain ?? 0);
  const mentor = mentoring(w, p.prep);
  const focus = focusEffect(w, p.tactic, energy);
  const normalRisk = Math.max(0, Math.ceil((60 - energy) / 2));
  const risk = focus?.active && focus.path === 'resilience' ? Math.ceil(normalRisk / 2) : normalRisk;
  const availability = (energy < 70 ? Math.ceil((70 - energy) / 5) : 0) + (w.recovery ? 6 : 0);
  const boost = (a.boost ?? 0) + (b.boost ?? 0) + Math.round((morale - 65) / 12) + (trust >= 75 ? 1 : 0) - availability;
  const base = w.field[0];
  const skills = copy3(i => rating(base.skills[i] + boost + (w.staff === i ? 4 : 0)
    + (w.levels[i] === 3 ? 4 : 0)));
  const staffGain = w.staff === null ? 0 : Math.min(99 - skills[w.staff], mentor?.bonus ?? 0);
  if (w.staff !== null) skills[w.staff] += staffGain;
  const focusGain = focus?.active ? Math.min(99 - skills[focus.index], focus.bonus) : 0;
  if (focus) skills[focus.index] += focusGain;
  const legacy = Math.min(99 - skills[p.tactic], legacyRanks(w)[p.tactic] * 2);
  skills[p.tactic] += legacy;
  const specialtyGain = specialty ? Math.min(99 - skills[specialty.skill], specialty.bonus) : 0;
  if (specialty) skills[specialty.skill] += specialtyGain;
  const filmGain = mastered(w, p.tactic) ? Math.min(3, 99 - skills[p.tactic]) : 0;
  skills[p.tactic] += filmGain;
  const gains = skills.map((n, i) => w.levels[i] === 3 && w.xp >= PEAK_COST ? Math.min(6, 99 - n) : 0);
  // Charge only if a skill actually improves. Changing the plan or spending
  // development points in another tab of the desk can remove the benefit.
  if (p.peak !== undefined && !indexOfThree(p.peak)) return null;
  const peak = p.peak !== undefined && gains[p.peak] > 0 ? p.peak : null;
  if (peak !== null) skills[peak] += gains[peak];
  const squad = w.depth ? lineup(w.depth, p.unit ?? w.role, strength(skills)) : null;
  const battle = w.job === 'athlete' && hasSquad(w) ? selection(w, strength(skills), trust) : null;
  const effective = { ...base, skills, drawRating: base.rating, rating: rating(strength(skills) + (squad?.boost ?? 0)) };
  return { filmGain, specialty, specialtyGain, specialtyCost: ready - energy, legacy, trait, booking, focus, focusGain, staffGain, mentor, squad, battle, life, energy, morale, trust, risk, cost, effective, gains, peak, xp: (trait?.xp ?? 0) + (booking?.xp ?? 0) + (a.xp ?? 0) + (b.xp ?? 0) + (extra?.xp ?? 0) + life.coach + (mentor?.xp ?? 0), a, b };
}

export function eventContext(w: World) {
  return { job: w.job, field: w.field, garage: w.garage, role: w.role, round: w.events.length, season: w.season };
}

export function skillCost(level: number) { return [70, 130, 215][level] ?? Infinity; }
export const PEAK_COST = 110;
export const STAFF_FEE = 4300;
export const RETRAIN_COST = 90;
const addNote = (w: World, message: string) => [`S${w.season} · ${message}`, ...w.ledger].slice(0, 60);

// Both the practice room and the real contest use this exact lineup and
// validation. Only compete can settle a result or use the live contest seed.
export function prepareEvent(f: SportFormat, w: World, p: Plan) {
  if (w.retired || f.id !== w.sport || endOfSeason(f, w)) return null;
  if (p?.promise !== undefined && w.events.length + 1 >= f.calendar.length) return null;
  if (p?.unit !== undefined) {
    if (w.job !== 'manager' || f.field[0].name !== f.field[0].team || !f.roles.includes(p.unit)) return null;
  }
  const quote = previewPlan(w, p);
  if (!quote || w.resources + quote.cost < 0) return null;
  const role = p.unit ?? w.role;
  const context = { ...eventContext(w), opportunity: quote.battle?.usage, role, field: [quote.effective, ...w.field.slice(1)], tactic: p.tactic };
  return { quote, role, context, play: (rng: () => number, stageTactics?: number[], restart?: Restart, raceOrders?: RaceOrder[]) =>
    f.play({ ...context, stageTactics, restart, rng, raceOrders }) };
}

// The first half is replayed from the same contest seed on resume. The
// checkpoint contains no future scores or decisions. Settlement only runs
// after the final whistle, including for the last fixture of a season.
export function openingHalf(f: SportFormat, w: World, plan: Plan) {
  if (!hasSquad(w)) return null;
  const prepared = prepareEvent(f, w, plan);
  if (!prepared) return null;
  const restart = { tactic: plan.tactic, role: prepared.role, rating: prepared.quote.effective.rating };
  return prepared.play(keyedRng(key(w, 'contest')), undefined, restart).halves?.interval ?? null;
}

export function restartPlan(f: SportFormat, w: World, tactic: number, unit?: string): Restart | null {
  if (!w.live?.halftime || !hasSquad(w) || !indexOfThree(tactic)) return null;
  const plan = w.live.plan;
  // Preparation, player assignments, skill bonuses and spending are locked.
  // Managers can emphasise a different starter for the rest of this game.
  const prepared = prepareEvent(f, w, unit === undefined ? plan : { ...plan, unit });
  return prepared && { tactic, role: prepared.role, rating: prepared.quote.effective.rating };
}

export function currentRace(f: SportFormat, w: World) {
  if (!w.live?.race || (f.id !== 'nascar' && f.id !== 'f1')) return null;
  const prep = prepareEvent(f, w, w.live.plan);
  return prep ? timingTower(f.id, { ...prep.context, raceOrders: w.live.race, rng: keyedRng(key(w, 'contest')) }) : null;
}

function compete(f: SportFormat, w: World, p: Plan, automatic = false, stageTactics?: number[], finish = false, restart?: Restart, raceOrders?: RaceOrder[]): World {
  const prepared = prepareEvent(f, w, p);
  if (!prepared) return w;
  const { quote, role } = prepared;
  const { a, b, trust, energy, morale, effective, risk } = quote;
  const result = prepared.play(keyedRng(key(w, 'contest')), stageTactics, restart, raceOrders);
  if (restart && (!result.halves || JSON.stringify(result.halves.interval) !== JSON.stringify(w.live?.halftime))) return w;
  // A step replays the same seeded contest with the committed choices. Only
  // completed rounds leave the adapter until the player exits or wins.
  if (stageTactics && result.stages) {
    const played = stageTactics.length;
    if (!finish && result.stages.length > played) {
      return { ...w, live: { plan: { ...p }, stages: result.stages.slice(0, played) } };
    }
  }
  const { results, ...receipt } = result;
  const byId = new Map(results.map(r => [r.id, r]));
  if (results.length !== w.field.length || byId.size !== results.length || !Number.isFinite(result.performance)
    || w.field.some(row => !byId.has(row.id))) throw new Error('Incomplete result');
  const field = w.field.map(row => {
    const line = byId.get(row.id)!;
    if (!Number.isFinite(line.points) || !line.mark || (line.log !== undefined && !line.log.every(Number.isFinite))) throw new Error('Invalid classification');
    return { ...row, points: row.points + line.points, starts: row.starts + (line.bye ? 0 : 1),
      wins: row.wins + (line.win ? 1 : 0), log: line.log ?? row.log };
  });
  const table = standings(f, { ...w, field });
  const rank = table.findIndex(row => row.id === 0) + 1;
  const contract = eventDeal(w.job, w.contract, w.agreement);
  const score = meter(Math.round(result.performance));
  const partnerBonus = score >= contract.target ? quote.life.sponsor : 0;
  const performanceTrust = meter(trust + Math.round((score - 50) / 12));
  const duel = challengeResult(w, byId, performanceTrust);
  const trustAfter = performanceTrust + (duel?.trust ?? 0);
  const last = w.events.length + 1 === f.calendar.length;
  const standardTrust = !last ? trustAfter : meter(trustAfter + (rank === 1 ? 12 : rank <= field.length / 2 ? 5 : -8));
  const settlement = last && w.agreement && w.agreement.option !== 'guarantee'
    ? settle(w.agreement, [...w.events, { rank, performance: score }], contract.target, standardTrust) : undefined;
  const trustFinal = standardTrust + (settlement?.trust ?? 0);
  const income = (settlement?.paid ?? 0) + contract.base + (score >= contract.target ? contract.bonus : 0) + partnerBonus;
  const earned = (duel?.xp ?? 0) + quote.xp + 12 + Math.round(score / 5) - (quote.peak === null ? 0 : PEAK_COST);
  const setback = keyedRng(key(w, 'recovery'))() * 100 < risk;
  const cash = quote.cost + income;
  const oldLeader = w.events.length ? standings(f, w)[0] : null;
  const leader = table[0];
  const closest = table[1];
  const gap = leader.points - closest.points;
  const report = (oldLeader && oldLeader.id !== leader.id
    ? `${leader.name} takes first place from ${oldLeader.name}. `
    : `${leader.name} leads the standings. `)
    + (gap === 0 ? `${closest.name} is level on ${leader.points}. The tiebreak separates them.`
      : `${closest.name} trails by ${gap} ${f.pointsLabel === 'Wins' ? (gap === 1 ? 'win' : 'wins') : (gap === 1 ? 'point' : 'points')}.`);
  const moraleFinal = meter(morale + Math.round((score - 50) / 11) - 1);
  const played = !byId.get(0)!.bye;
  if (quote.specialty) {
    const s = quote.specialty;
    receipt.highlights = [...receipt.highlights, s.name + ' · Rank ' + s.rank + ' · +' + quote.specialtyGain + ' ' + f.skills[s.skill] + ' · −' + quote.specialtyCost + ' energy'];
  }
  if (quote.filmGain) receipt.highlights = [...receipt.highlights, 'Film room · +' + quote.filmGain + ' ' + f.skills[p.tactic]];
  if (quote.legacy) receipt.highlights = [...receipt.highlights, 'Career legacy · +' + quote.legacy + ' ' + f.skills[p.tactic]];
  if (quote.trait?.benefit) {
    receipt.highlights = [...receipt.highlights, quote.trait.name + ' · ' + quote.trait.benefit];
  }
  if (quote.booking) {
    const { name, summary, left } = quote.booking;
    receipt.highlights = [...receipt.highlights, name + ' · ' + summary + (left === 1 ? ' · Booking ended' : ' · ' + (left - 1) + ' left')];
  }
  if (played && quote.squad) receipt.highlights = [...receipt.highlights, quote.squad.starters];
  const garage = w.garage && finishProject(w.garage, w.events.length + 1);
  if (w.garage?.project && !garage?.project) {
    const i = w.garage.project.index;
    receipt.highlights = [...receipt.highlights, projects(w.sport)[i] + ' ready. Both cars gain 3 in ' + f.skills[i] + ' from the next race.'];
  }
  if (quote.mentor?.active) {
    const gain = quote.staffGain ? ' and +' + quote.staffGain + ' ' + f.skills[w.staff!] : '';
    receipt.highlights = [...receipt.highlights, quote.mentor.name + ' · Session ' + (quote.mentor.sessions + 1) + ' · +' + quote.mentor.xp + ' XP' + gain];
  }
  if (quote.focus?.active) {
    receipt.highlights = [...receipt.highlights, focusName(f, w, quote.focus) + ' · +' + quote.focusGain + ' ' + f.skills[quote.focus.index]
      + (quote.focus.path === 'resilience' ? ' · Setback risk ' + risk + '%' : '')];
  }
  if (duel && w.challenge) {
    receipt.highlights = [...receipt.highlights, 'Challenge vs ' + fieldName(w, w.field, w.challenge.id)
      + ' · ' + duel.own + '–' + duel.rival + ' this event · ' + duel.total + '–' + duel.against + ' overall'
      + (duel.xp ? ' · +' + duel.xp + ' XP' : '') + (duel.trust ? ' · ' + (duel.trust > 0 ? '+' : '') + duel.trust + ' trust' : '')];
  }
  const event: Award = { ...receipt, duel, mentored: quote.mentor?.active || undefined, report, role, income, settlement, automatic, memory: quote.life.memory,
    partnerBonus: partnerBonus || undefined,
    assignment: played ? quote.battle?.status : undefined,
    selection: played ? quote.squad?.note ?? quote.battle?.note : undefined,
    peak: quote.peak === null ? null : f.traits[quote.peak] + ' +' + quote.gains[quote.peak], rating: effective.rating, readiness: energy,
    trustChange: trustFinal - w.trust, moraleChange: moraleFinal - w.morale, performance: score, marks: field.map(row => byId.get(row.id)!.mark),
    rank, points: field[0].points, prep: a.title, choice: b.title, plan: raceOrders ? radioLog(f.id, raceOrders) : w.garage?.secondCall != null
      ? 'Lead car · ' + calls(f.id)[p.tactic] + ' / Second car · ' + calls(f.id)[w.garage.secondCall]
      : f.plans[w.job][p.tactic].name, cash, earned, setback };
  const events = [...w.events, event];
  const next = { ...w, live: undefined, role, field, events, garage, depth: played && w.depth ? afterGame(w.depth) : w.depth, xp: w.xp + earned, resources: w.resources + cash, energy: meter(energy - 6),
    morale: moraleFinal, trust: trustFinal,
    recovery: setback ? 2 : Math.max(0, w.recovery - 1) };
  if (!endOfSeason(f, next)) return next;
  const review = rank === 1 ? 'Champion' : rank <= Math.ceil(field.length / 3) ? 'Top third' : rank > field.length / 2 ? 'Outside the top half' : 'Top half';
  const archive = { challenge: w.challenge, agreement: w.agreement, season: w.season, finish: rank, winner: table[0].name, points: field[0].points,
    wins: field[0].wins, contract: contract.name, review, events,
    entries: field.map(({ name, team }) => ({ name, team })),
    standings: table.map(({ name, team, points, wins }) => ({ name, team, points, wins })) };
  return { ...next, history: [...w.history, archive] };
}

export function act(f: SportFormat, w: World, action: Action): World {
  const next = resolveAction(f, w, action);
  if (next === w || next.resources > 1e9) return w;
  return journal(f, w, next, action);
}

function resolveAction(f: SportFormat, w: World, action: Action): World {
  if (!action || w.retired || f.id !== w.sport) return w;
  if (action.type === 'qualify' || action.type === 'radio') {
    if (!isRace(f.id) || action.round !== w.events.length || action.season !== w.season || endOfSeason(f,w)) return w;
    if (action.type === 'qualify') {
      if (w.live || !action.plan || !prepareEvent(f,w,action.plan)) return w;
      return { ...w, live: { plan: { ...action.plan }, stages: [], race: [] } };
    }
    if (!w.live?.race || w.live.race.length !== action.step || !validOrder(w.job, action.order)) return w;
    const race = [...w.live.race, { ...action.order }];
    if (race.length < decisions(w)) return { ...w, live: { ...w.live, race } };
    return compete(f, w, w.live.plan, false, undefined, true, undefined, race);
  }
  if (action.type === 'playHalf' || action.type === 'finishMatch') {
    if (action.season !== w.season || action.round !== w.events.length || !hasSquad(w)) return w;
    if (action.type === 'playHalf') {
      if (w.live) return w;
      const halftime = openingHalf(f, w, action.plan);
      return halftime ? { ...w, live: { plan: { ...action.plan }, stages: [], halftime } } : w;
    }
    const call = restartPlan(f, w, action.tactic, action.unit);
    return call && w.live ? compete(f, w, w.live.plan, false, undefined, true, call) : w;
  }
  if (action.type === 'beginTour' || action.type === 'continueTour') {
    if (!isTour(w.sport) || endOfSeason(f, w) || action.season !== w.season || action.round !== w.events.length) return w;
    if (action.type === 'beginTour') {
      if (w.live || !action.plan) return w;
      return compete(f, w, action.plan, false, [action.plan.tactic]);
    }
    if (!w.live || action.played !== w.live.stages.length || !indexOfThree(action.tactic)) return w;
    const choices = [...w.live.stages.map(s => s.tactic), action.tactic];
    if (action.finish) while (choices.length < 4) choices.push(action.tactic);
    return compete(f, w, w.live.plan, false, choices, action.finish);
  }
  if (w.live) return w;
  if (action.type === 'study') return endOfSeason(f, w) ? w : study(w, action);
  if (action.type === 'story') return playStory(f, w, action);
  if (action.type === 'specialty') {
    if (action.season !== w.season || action.round !== w.events.length || endOfSeason(f, w)
      || action.id === (w.specialty ?? null)) return w;
    const selected = specialties(w).find(s => s.id === action.id && s.rank > 0);
    if (action.id !== null && !selected) return w;
    return { ...w, specialty: selected?.id, ledger: addNote(w, selected ? 'Specialty · ' + selected.name : 'Removed specialty') };
  }
  if (action.type === 'trait') {
    if (action.season !== w.season || action.round !== w.events.length || endOfSeason(f, w)
      || action.id === (w.trait ?? null)) return w;
    const selected = careerTraits(w).find(t => t.id === action.id && t.unlocked);
    if (action.id !== null && !selected) return w;
    return { ...w, trait: selected?.id, ledger: addNote(w, selected ? 'Active trait · ' + selected.name : 'Removed active trait') };
  }
  if (action.type === 'book') {
    if (action.season !== w.season || action.round !== w.events.length) return w;
    const offer = offerBooking(f, w, action.service);
    if (!offer || w.resources < offer.cost) return w;
    return { ...w, resources: w.resources - offer.cost, ledger: addNote(w, 'Booked ' + offer.name + ' · -$' + offer.cost.toLocaleString('en-US')) };
  }
  if (action.type === 'challenge') {
    const challenge = challengeOffer(f, w, action);
    if (!challenge) return w;
    const name = fieldName(w, w.field, challenge.id);
    return { ...w, challenge, ledger: addNote(w, (challenge.public ? 'Public' : 'Private') + ' challenge against ' + name + ' · ' + challenge.reward + ' XP for a win') };
  }
  if (action.type === 'negotiate') {
    if (action.season !== w.season) return w;
    const agreement = propose(f, w, action.option, action.ask);
    return agreement ? { ...w, agreement, ledger: addNote(w, 'Signed amendment · ' + packageNames[agreement.option]) } : w;
  }
  if (action.type === 'compete') return endOfSeason(f, w) ? w : compete(f, w, action.plan);
  if (action.type === 'simulate') {
    if (endOfSeason(f, w) || !['three', 'season'].includes(action.until)) return w;
    // Honour the exact current choices. For the remaining schedule, rest before
    // low readiness, prefer free options and never spend funds or XP.
    let next = compete(f, w, action.plan);
    if (next === w) return w;
    const stop = action.until === 'three' ? w.events.length + 3 : f.calendar.length;
    while (!endOfSeason(f, next) && !pending(next) && next.events.length < stop && !next.events[next.events.length - 1].setback) {
      const options = dilemma(next).options;
      const value = (option: Option) => (option.cash ?? 0) < 0 ? -Infinity :
        (option.energy ?? 0) + (option.morale ?? 0) + (option.trust ?? 0) + 2 * (option.boost ?? 0);
      const choice = value(options[0]) >= value(options[1]) ? 0 : 1;
      const plan = { tactic: action.plan.tactic, prep: next.energy < 80 ? 2 : 0, choice };
      const ready = next.depth ? { ...next, depth: rotate(next.depth) } : next;
      const played = compete(f, ready, plan, true);
      if (played === ready) break;
      next = played;
    }
    return next;
  }
  if (action.type === 'retire') return endOfSeason(f, w) ? { ...w, retired: true } : w;
  if (action.type === 'setup' || action.type === 'pit' || action.type === 'project') {
    return endOfSeason(f, w) ? w : garageAction(w, f, action);
  }
  if (action.type === 'squad') return endOfSeason(f, w) ? w : changeSquad(w, action);
  const i = action.index;
  if (!indexOfThree(i)) return w;
  if (action.type === 'renew') {
    if (!endOfSeason(f, w) || w.season >= seasonLimit(w)) return w;
    const closing = w;
    if (action.position !== undefined && (w.job !== 'athlete' || !hasSquad(w) || !f.roles.includes(action.position))) return closing;
    const change = action.position !== undefined && action.position !== w.role;
    if (change && w.xp < RETRAIN_COST) return closing;
    if (action.destination !== undefined) {
      w = move(closing, action.destination);
      if (w === closing) return closing;
    }
    const deal = contracts(w)[i];
    if (w.trust < deal.trust) return closing;
    const roll = keyedRng(key(w, 'offseason'));
    const field = w.field.map(row => {
      const change = row.id === 0 ? (w.season >= 7 ? -2 : 0) : Math.floor(roll() * 7) - 3 + (row.wins === 0 ? 1 : 0);
      const skills = copy3(j => rating(row.skills[j] + change));
      return nextSeason({ ...row, rating: rating(row.rating + change), skills });
    });
    const next: World = { ...w, field, season: w.season + 1, events: [], accountsFrom: w.accountsFrom ?? w.season + 1, contract: i, staff: null, resources: w.resources + deal.upfront,
      energy: 95, morale: meter(55 + Math.round(w.morale / 3)), recovery: 0,
      ledger: addNote(w, `Signed ${deal.name} for season ${w.season + 1}. +$${deal.upfront.toLocaleString('en-US')}`) };
    // JSON omits undefined properties. Remove expired choices so a later
    // signature has the same insertion order with or without a midseason reload.
    delete next.challenge;
    delete next.focus;
    delete next.agreement;
    delete next.hiredAt;
    if (change) {
      next.role = action.position!;
      next.xp -= RETRAIN_COST;
      next.ledger = addNote(next, 'Retrained from ' + w.role + ' to ' + next.role + ' · -' + RETRAIN_COST + ' XP');
    }
    if (w.garage) next.garage = w === closing ? nextGarage(w.garage) : undefined;
    if (w.depth) next.depth = w === closing ? renewDepth(next, w.depth) : createDepth(f, next);
    return next;
  }
  if (endOfSeason(f, w)) return w;
  if (action.type === 'specialize') {
    if (action.season !== w.season || w.focus || w.levels[i] < 2 || !['strategy', 'resilience'].includes(action.path)) return w;
    const focus = { index: i, path: action.path };
    return { ...w, focus, ledger: addNote(w, f.skills[i] + ' · ' + focusName(f, w, focus) + ' selected for this season.') };
  }
  if (action.type === 'staff') {
    if (w.staff !== null || w.resources < STAFF_FEE) return w;
    return { ...w, staff: i, hiredAt: w.events.length, resources: w.resources - STAFF_FEE,
      ledger: addNote(w, `${candidate(w, i).name} hired for ${f.skills[i]} this season.`) };
  }
  if (action.type !== 'improve') return w;
  const cost = skillCost(w.levels[i]);
  if (w.xp < cost) return w;
  const levels = copy3(j => w.levels[j] + Number(i === j));
  const skills = copy3(j => rating(w.field[0].skills[j] + (j === i ? 3 : 0)));
  return { ...w, levels, xp: w.xp - cost, field: [{ ...w.field[0], skills, rating: strength(skills) }, ...w.field.slice(1)],
    ledger: addNote(w, `${f.skills[i]} rank ${levels[i]} earned.${levels[i] === 3 ? ' Unlocked ' + f.traits[i] + '.' : ''}`) };
}
