import { keyedRng } from '@/lib/keyedRng';
import { gradeFit } from '@/lib/positionFit';
import type { FilledSlot, Formation, PositionRole } from '@/types/lineupBuilder';

export const CUP_KEY = 'dukb-xi-tactical-cup-v1';
export const routes = {
  wide: { label: 'Use the wings', roles: ['LM', 'RM', 'LW', 'RW', 'LWB', 'RWB'], minimum: 2 },
  central: { label: 'Work through midfield', roles: ['CM', 'CDM', 'CAM'], minimum: 3 },
  direct: { label: 'Go direct', roles: ['ST', 'CF'], minimum: 2 },
} satisfies Record<string, { label: string; roles: PositionRole[]; minimum: number }>;
export type CupRoute = keyof typeof routes;
export const adjustments = {
  runner: 'Send another runner',
  steady: 'Keep the shape',
  cover: 'Protect the middle',
};
export type Adjustment = keyof typeof adjustments;

type Threat = 'through' | 'cutback';
export const preparations = { flank: 'Double up on the flank', screen: 'Screen the through ball' };
export type Preparation = keyof typeof preparations;

const opponents = [
  { name: 'High Press', loose: 'direct', guarded: 'central', scout: 'They crowd the midfield. Hit the forwards early to get behind the press.', attacks: ['through', 'through', 'cutback'], threat: 'After a regain they look for the through ball first.' },
  { name: 'Narrow Block', loose: 'wide', guarded: 'direct', scout: 'They sit close together in the box. Stretch them wide before delivering the ball.', attacks: ['cutback', 'through'], threat: 'On the break they alternate a cutback with a through ball.' },
  { name: 'Overlapping Backs', loose: 'central', guarded: 'wide', scout: 'Their fullbacks hunt in pairs. Work through the middle to leave them outside the play.', attacks: ['cutback', 'cutback', 'through'], threat: 'Their overlap usually ends with a cutback from the byline.' },
] as const;

export function cupSquadId(formation: Formation, slots: FilledSlot[]) {
  return JSON.stringify([formation, slots.map(s => [s.role, s.playerName, s.assignedTeam, s.isNation,
    s.pick?.recordId, s.pick?.year, s.pick?.club, s.pick?.position, [...s.pick?.played ?? []].sort()])]);
}

export function routeSupport(slots: FilledSlot[], route: CupRoute) {
  const plan = routes[route];
  const roles: readonly PositionRole[] = plan.roles;
  const assigned = slots.filter(slot => roles.includes(slot.role));
  const natural = assigned.filter(slot => slot.pick?.position
    && gradeFit([slot.pick.position, ...slot.pick.played ?? []], [slot.role]) === 'natural');
  return { assigned, natural, shapeBonus: Number(assigned.length >= plan.minimum), fitBonus: Number(natural.length >= 2) };
}

export function wideDuty(slots: FilledSlot[], tuckIn: boolean) {
  const left = slots.find(slot => ['LM', 'LW', 'LWB'].includes(slot.role));
  return { left, slots: left && tuckIn ? slots.map(slot => slot === left ? { ...slot, role: 'CM' as const } : slot) : slots };
}

export function defensivePair(slots: FilledSlot[], preparation: Preparation) {
  const roles: readonly PositionRole[] = preparation === 'flank' ? ['LB', 'LWB', 'LM'] : ['CDM', 'CM'];
  const natural = (s: FilledSlot) => !!s.pick?.position
    && gradeFit([s.pick.position, ...s.pick.played ?? []], [s.role]) === 'natural';
  const partners = slots.filter(s => roles.includes(s.role));
  const partner = partners.find(natural) ?? partners[0];
  const backs = slots.filter(s => s.role === 'CB');
  const back = preparation === 'flank' ? backs[0] : backs[Math.floor(backs.length / 2)];
  if (!back || !partner) return null;
  return { back, partner, limit: natural(partner) && natural(back) ? 2 : 1 };
}

export interface CupMatch { route: CupRoute; tuckIn?: true; preparation?: Preparation; adjustment?: Adjustment }
export interface TacticalCup { version: 1; squad: string; seed: number; matches: CupMatch[]; tuckIn?: true; preparation?: Preparation }

export function startCup(squad: string, seed: number): TacticalCup {
  return { version: 1, squad, seed, matches: [] };
}

export function readCup(raw: string | null, squad: string): TacticalCup | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    if (value?.version !== 1 || value.squad !== squad || !Number.isSafeInteger(value.seed)
      || value.seed < 0 || value.seed > 0xffffffff || !Array.isArray(value.matches) || value.matches.length > 3) return null;
    const matches: CupMatch[] = [];
    for (const [i, match] of value.matches.entries()) {
      if (!match || (match.tuckIn !== undefined && match.tuckIn !== true) || !Object.keys(routes).includes(match.route)
        || (match.preparation !== undefined && !Object.keys(preparations).includes(match.preparation))
        || (match.adjustment === undefined ? i !== value.matches.length - 1 : !Object.keys(adjustments).includes(match.adjustment))) return null;
      matches.push({ route: match.route, ...(match.tuckIn && { tuckIn: true }), ...(match.preparation && { preparation: match.preparation }), adjustment: match.adjustment });
    }
    if (value.tuckIn !== undefined && value.tuckIn !== true) return null;
    if (value.preparation !== undefined && !Object.keys(preparations).includes(value.preparation)) return null;
    if ((value.tuckIn || value.preparation) && (matches.length === 3 || matches.some(match => !match.adjustment))) return null;
    return { ...startCup(squad, value.seed), matches, ...(value.tuckIn && { tuckIn: true }), ...(value.preparation && { preparation: value.preparation }) };
  } catch {
    return null;
  }
}

export function cupOpponents(seed: number) {
  const order = [...opponents];
  const rng = keyedRng('xi-cup-order/' + seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function callRoute(cup: TacticalCup, route: CupRoute): TacticalCup {
  if (cup.matches.length === 3 || cup.matches.some(match => !match.adjustment)) return cup;
  return { ...startCup(cup.squad, cup.seed), matches: [...cup.matches, { route, ...(cup.tuckIn && { tuckIn: true }), ...(cup.preparation && { preparation: cup.preparation }) }] };
}

export function coachHalf(cup: TacticalCup, adjustment: Adjustment): TacticalCup {
  const last = cup.matches[cup.matches.length - 1];
  if (!last || last.adjustment) return cup;
  return { ...cup, matches: [...cup.matches.slice(0, -1), { ...last, adjustment }] };
}

export function cupMatchReport(cup: TacticalCup, index: number, slots: FilledSlot[]) {
  const { route, adjustment, tuckIn, preparation } = cup.matches[index];
  const opponent = cupOpponents(cup.seed)[index];
  const duty = wideDuty(slots, !!tuckIn);
  const support = routeSupport(duty.slots, route);
  const matchup = route === opponent.loose ? 2 : route === opponent.guarded ? -1 : 0;
  const created = 2 + support.shapeBonus + support.fitBonus + matchup;
  const openFlank = !!tuckIn && opponent.name === 'Overlapping Backs';
  const conceded = 3 + Number(route === opponent.guarded) + Number(openFlank);
  const pair = preparation && defensivePair(duty.slots, preparation);
  function half(period: number, own: number, against: number) {
    const rolls = (side: string) => keyedRng('xi-cup/' + [cup.seed, index, period, side].join('/'));
    const attack = rolls('for');
    const defence = rolls('against');
    const gf = Array.from({ length: own }, () => attack()).filter(roll => roll < 0.28).length;
    const shots = { cutback: 0, through: 0 };
    const covered: Threat = preparation === 'flank' ? 'cutback' : 'through';
    const exposed: Threat = covered === 'cutback' ? 'through' : 'cutback';
    let stopped = 0;
    let ga = 0;
    for (let i = 0; i < against; i++) {
      // Draw every original roll so cutting out one pass never rerolls the next shot.
      const goalRoll = defence() < 0.28;
      const threat = openFlank && i === conceded - 1 ? 'cutback' : opponent.attacks[i % opponent.attacks.length];
      if (pair && threat === covered && stopped < pair.limit) stopped++;
      else { shots[threat]++; ga += Number(goalRoll); }
    }
    let exposedGoal = false;
    if (pair) {
      shots[exposed]++;
      exposedGoal = rolls('unmarked/' + exposed)() < 0.28;
      ga += Number(exposedGoal);
    }
    return { own, against: shots.cutback + shots.through, gf, ga, shots, stopped, exposedGoal };
  }
  const first = half(1, created, conceded);
  const oppositionPush = Math.sign(first.gf - first.ga);
  const risk = adjustment === 'runner' ? 2 : adjustment === 'cover' ? -2 : 0;
  const second = adjustment ? half(2, Math.max(1, created + risk + oppositionPush), Math.max(1, conceded + risk + oppositionPush)) : null;
  const gf = first.gf + (second?.gf ?? 0);
  const ga = first.ga + (second?.ga ?? 0);
  return { opponent, support, matchup, pair, preparation: pair ? preparation : undefined, tucked: tuckIn ? duty.left?.playerName : undefined, first, second, gf, ga, points: second ? (gf > ga ? 3 : gf === ga ? 1 : 0) : 0 };
}
