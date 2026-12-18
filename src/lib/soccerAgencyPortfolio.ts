import { keyedRng } from './keyedRng';
import type { AgencyState, Client, Offer, Representation, Request } from './soccerAgencyMarket';

export const supportPrice = 10000;

export function proposal(offer: Offer, kind: Request, reputation: number) {
  const wage = kind === 'wage';
  const role = kind === 'role';
  const available = wage ? offer.wage <= 909090 : role ? offer.starts <= 33 : offer.years < 5;
  const terms = {
    wage: Math.max(1, Math.round(offer.wage * (wage ? 1.10 : role ? 0.95 : 0.96))),
    starts: offer.starts + (role ? 5 : 0),
    years: offer.years + (kind === 'term' ? 1 : 0),
  };
  const chance = (wage ? 0.25 : role ? 0.4 : 0.35) + reputation / 200;
  return { available, terms, chance };
}

const between = (n: number, min: number, max: number) => Number.isSafeInteger(n) && n >= min && n <= max;
export function validPortfolio(state: AgencyState) {
  const rows = state.portfolio ?? [];
  const spent = state.invested ?? 0;
  return between(spent, 0, state.fees) && spent % supportPrice === 0 && Array.isArray(rows)
    && rows.length <= Math.min(40, state.completed)
    && rows.every((r, i) => r && r.signed === state.season - rows.length + i
      && [r.name, r.club, r.position].every(s => typeof s === 'string' && s.length > 0)
      && between(r.rating, 1, 99) && between(r.years, 1, 5) && between(r.age, 18, 40)
      && between(r.projection, 0, 38) && between(r.wage, 1, 1000000)
      && r.fee === Math.round(r.wage * 52 * 0.03) && typeof r.retained === 'boolean'
      && (r.support === undefined || between(r.support, r.signed + 1, Math.min(state.season, r.signed + r.years - 1)))
      && Array.isArray(r.reviews) && r.reviews.length === Math.min(state.season - r.signed, r.years)
      && r.reviews.every(x => x && between(x.starts, 0, 38) && between(x.rating, 1, 99)))
    && rows.filter(r => r.support !== undefined).length * supportPrice <= spent;
}

export function canSupport(state: AgencyState, row: Representation) {
  return !row.support && row.reviews.length < row.years && state.fees - (state.invested ?? 0) >= supportPrice;
}

function review(row: Representation, season: number): Representation {
  if (row.reviews.length >= row.years) return row;
  const roll = keyedRng(['agency-season', row.signed, row.name, row.club, season].join('|'));
  const age = row.age + row.reviews.length;
  const rating = row.reviews.at(-1)?.rating ?? row.rating;
  const helped = row.support === season;
  const starts = Math.max(0, Math.min(38, row.projection + Math.floor(roll() * 13) - 6
    + Math.round((rating - row.rating) / 2) + (helped ? 3 : 0)));
  const growth = (age < 24 ? 1 : age >= 32 ? -2 : 0) + (starts >= 20 ? 1 : starts < 10 ? -1 : 0)
    + (helped ? 1 : 0) + Math.floor(roll() * 3) - 1;
  return { ...row, reviews: [...row.reviews, { starts, rating: Math.max(1, Math.min(99, rating + growth)) }] };
}

export function nextWindow(state: AgencyState, client: Client, offer: Offer, fee: number, retained: boolean, market: Client[]) {
  const signed: Representation = {
    signed: state.season, name: client.name, club: offer.club, position: client.position, age: client.age,
    rating: client.overall, years: offer.years, wage: offer.wage, projection: offer.starts, fee, retained, reviews: [],
  };
  const portfolio = [...(state.portfolio ?? []), signed].slice(-40).map(r => review(r, state.season));
  const returning = portfolio.filter(r => r.signed + r.years === state.season + 1 && r.retained && r.age + r.years <= 36)
    .sort((a,b) => b.reviews.at(-1)!.rating - a.reviews.at(-1)!.rating);
  const clients = market.map((fresh, i) => {
    const prev = returning[i];
    if (!prev) return fresh;
    const overall = prev.reviews.at(-1)!.rating;
    const age = prev.age + prev.years;
    const average = prev.reviews.reduce((n,x) => n + x.starts, 0) / prev.years;
    const priority: Client['priority'] = age >= 30 ? 'Security' : average < prev.projection ? 'Starts' : 'Salary';
    const offers = fresh.offers.map((o,j) => ({
      ...o, wage: Math.round(Math.max(1000, Math.min(900000, prev.wage * (1 + (overall - prev.rating) * 0.05) * (j ? 1.18 : 1)))),
      years: age > 32 ? Math.max(1, o.years - 1) : o.years,
    }));
    if (offers[1].club !== prev.club) offers[0].club = prev.club;
    return { name: prev.name, position: prev.position, returningFrom: prev.club, overall, age, priority, offers };
  });
  // Keep a newly generated name distinct from every represented client.
  const taken = new Set(portfolio.map(r => r.name));
  for (const person of clients) {
    if (!person.returningFrom && taken.has(person.name)) person.name += ' ' + (state.season + 1);
  }
  return { clients, portfolio, invested: state.invested ?? 0 };
}
