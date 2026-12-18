import { canSupport, nextWindow, proposal, supportPrice, validPortfolio } from './soccerAgencyPortfolio';
import { agencyClients, type AgencyState, type Request } from './soccerAgencyMarket';
import { applyRetirementMoneySeason, type CareerState } from './soccerCareerEngine';
import { keyedRng } from './keyedRng';

type AgentAction = { type: 'represent'; client: number } | { type: 'sign'; offer: number } | { type: 'counter'; offer: number; request?: Request }
  | { type: 'support'; signed: number; season: number } | { type: 'end' };
const pairIndex = (n: number) => n === 0 || n === 1;
const integer = (n: number, low: number, high = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= low && n <= high;
const priorityKey = { Starts: 'starts', Salary: 'wage', Security: 'years' } as const;
const validPriority = (v: unknown) => v === 'Starts' || v === 'Salary' || v === 'Security';

function readableOffer(o: AgencyState['clients'][number]['offers'][number]) {
  return o && typeof o.club === 'string' && o.club.length > 0 && integer(o.wage, 1, 1_000_000)
    && integer(o.years, 1, 5) && integer(o.starts, 0, 38)
    && (o.request === undefined || (o.counter && ['term','role'].includes(o.request)))
    && (o.counter === undefined || o.counter === 'accepted' || o.counter === 'declined');
}

export function agentWindow(career: CareerState): AgencyState | null {
  const state = career.agentState;
  if (!career.retired || career.phase !== 'agent_season' || career.postRetirementChoice !== 'agent' || !state
    || !integer(state.season, 1) || !integer(state.reputation, 0, 100) || !integer(state.fees, 0)
    || !validPortfolio(state) || state.completed !== state.season - 1 || (state.selected !== undefined && !pairIndex(state.selected))
    || !Array.isArray(state.clients) || state.clients.length !== 2
    || !state.clients.every((c, i) => c && typeof c.name === 'string' && typeof c.position === 'string'
      && (c.returningFrom === undefined || typeof c.returningFrom === 'string')
      && validPriority(c.priority) && integer(c.age, 18, 40) && integer(c.overall, 1, 99)
      && Array.isArray(c.offers) && c.offers.length === 2 && c.offers.every(readableOffer)
      && c.offers[0].club !== c.offers[1].club
      && c.offers.filter(o => o.counter).length <= (i === state.selected ? 1 : 0))) return null;
  const last = state.last;
  if (last !== undefined && (!readableOffer(last) || typeof last.name !== 'string' || !validPriority(last.priority)
    || typeof last.metPriority !== 'boolean' || !integer(last.fee, 0, state.fees))) return null;
  return state;
}

export function actAsAgent(career: CareerState, action: AgentAction): CareerState {
  if (!career.retired || career.phase !== 'agent_season') return career;
  const state = agentWindow(career);
  // A damaged optional agency record must still let the player finish.
  if (action.type === 'end') return { ...career, phase: 'retired', agentState: state ?? undefined };
  if (!state) return career;
  if (action.type === 'support') {
    const row = state.portfolio?.find(r => r.signed === action.signed);
    if (!row || state.season !== action.season || !canSupport(state, row)) return career;
    return { ...career, agentState: { ...state, invested: (state.invested ?? 0) + supportPrice,
      portfolio: state.portfolio!.map(r => r === row ? { ...r, support: state.season } : r) } };
  }
  if (action.type === 'represent') {
    if (state.selected !== undefined || !pairIndex(action.client)) return career;
    return { ...career, agentState: { ...state, selected: action.client } };
  }
  if (state.selected === undefined || !pairIndex(action.offer)) return career;
  const client = state.clients[state.selected];
  const offer = client.offers[action.offer];
  if (action.type === 'counter') {
    if (client.offers.some(o => o.counter)) return career;
    const rng = keyedRng(`agency-counter-v1|${state.season}|${client.name}|${offer.club}`);
    const request = action.request ?? 'wage';
    if (!['wage','term','role'].includes(request)) return career;
    const { chance, terms, available } = proposal(offer, request, state.reputation);
    if (!available) return career;
    const accepted = rng() < chance;
    const clients = state.clients.slice();
    const offers = client.offers.slice();
    offers[action.offer] = { ...offer, ...(request !== 'wage' && { request }),
      ...(accepted && terms), counter: accepted ? 'accepted' : 'declined' };
    clients[state.selected] = { ...client, offers };
    return { ...career, agentState: { ...state, clients } };
  }
  if (action.type !== 'sign') return career;
  const key = priorityKey[client.priority];
  const metPriority = client.offers.every(o => o[key] <= offer[key]);
  const reputation = Math.max(0, Math.min(100, state.reputation + (metPriority ? 6 : -8)));
  const { club, wage, years, starts } = offer;
  const fee = Math.round(wage * 52 * 0.03);
  const season = state.season + 1;
  const next: CareerState = {
    ...career,
    agentState: {
      season, reputation, completed: state.completed + 1, fees: state.fees + fee,
      ...nextWindow(state, client, offer, fee, metPriority, agencyClients(career, season, reputation)),
      last: { name: client.name, priority: client.priority, club, wage, years, starts, fee, metPriority },
    },
    events: [...career.events, `Represented ${client.name} in a ${years}-year deal with ${club}.`],
  };
  // Commission belongs to the agency. Only ordinary personal savings and markets advance.
  applyRetirementMoneySeason(next, state.season);
  return next;
}
