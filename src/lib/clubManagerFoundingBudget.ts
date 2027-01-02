import { MIN_FOUNDERS, type FounderOffer, type FoundingMarket } from './clubManagerFoundingMarket';

// A new signing costs at least £500k. Existing drafts still use the original
// validation, so a manager can revisit a smaller budget and correct it.
export const MIN_FOUNDING_BUDGET = Math.ceil(MIN_FOUNDERS * 0.5);

/**
 * Keep the manager's own signings. Fill the remaining spots in fee order,
 * moving an earlier pick to another valid role if it frees a place. Reserve
 * spots accept any position. A bench player can move into the XI as well.
 * This is a shopping list. Only the ordinary Sign button can spend money.
 */
export function foundingBudgetPlan(market: FoundingMarket) {
  if (market.ready) return null;
  // Reuse each live quote across the two lists, never across signings.
  const quoted = new Map<FounderOffer, boolean>();
  function eligible(offer: FounderOffer) {
    if (!quoted.has(offer)) quoted.set(offer, market.canQuote(offer));
    return quoted.get(offer)!;
  }
  const cheapest = fill(market, eligible, false);
  const balanced = fill(market, eligible, true);
  // A rating upgrade must not raise the fee or break the wage limit.
  if (!balanced || balanced.wages > market.wageCap || (cheapest && balanced.fee > cheapest.fee)) return cheapest;
  // Reserve a place in goal only when the manager is still shopping for
  // substitutes. The starting positions and every manual pick come first.
  const { players, starters } = market;
  if (players.length + starters.filter(name => !name).length < MIN_FOUNDERS
    && players.concat(balanced.picks).filter(p => p.positions.includes('GK')).length === 1) {
    const covered = fill(market, eligible, true, true);
    if (covered && covered.fee <= balanced.fee && covered.wages <= market.wageCap) return covered;
  }
  return balanced;
}

function fill(market: FoundingMarket, eligible: (p: FounderOffer) => boolean, balanced: boolean, reserveKeeper = false) {
  const { players, starters, formation: { slots } } = market;
  const missing = starters.filter(name => !name).length;
  const size = Math.max(MIN_FOUNDERS, players.length + missing);
  if (size > 30) return null;

  const picked = new Map<number, FounderOffer>();
  let bench = slots.length;
  const names = new Set<string>();
  for (const player of players) {
    const i = starters.indexOf(player.name);
    picked.set(i < 0 ? bench++ : i, player);
    names.add(player.name);
  }
  function place(player: FounderOffer, seen: Set<number>): boolean {
    for (let i = 0; i < size; i++) {
      if (seen.has(i)) continue;
      if (reserveKeeper && i === size - 1 && !player.positions.includes('GK')) continue;
      if (i < slots.length && !player.positions.some(p => slots[i].allowed.includes(p))) continue;
      seen.add(i);
      const previous = picked.get(i);
      if (!previous || place(previous, seen)) {
        picked.set(i, player);
        return true;
      }
    }
    return false;
  }

  const offers = [...market.offers].sort((a, b) => a.fee - b.fee || (balanced
    ? b.rating - a.rating || a.wage - b.wage
    : a.wage - b.wage || b.rating - a.rating));
  // Leave room for outfield substitutes. Always keep the manager's own picks.
  let keepers = players.filter(p => p.positions.includes('GK')).length;
  // Reserve room for local players before spending the remaining foreign
  // places. Refusals by themselves only see deals already completed.
  const places = market.foreignSlots;
  let remaining = places ? Math.max(0, places.limit - places.used) : size;
  function add(offer: FounderOffer) {
    const keeper = offer.positions.includes('GK');
    if (balanced && keeper && keepers >= 2) return;
    if ((offer.foreign && !remaining) || names.has(offer.name)
      || !eligible(offer) || !place(offer, new Set())) return;
    names.add(offer.name);
    if (keeper) keepers++;
    if (offer.foreign) remaining--;
  }
  if (places) {
    for (const offer of offers) {
      if (picked.size >= size - remaining) break;
      if (!offer.foreign) add(offer);
    }
    if (picked.size < size - remaining) return null;
  }
  for (const offer of offers) {
    if (picked.size === size) break;
    add(offer);
  }
  if (picked.size !== size) return null;
  const picks = Array.from(picked.values()).filter(p => !players.includes(p));
  const fee = Math.round(picks.reduce((total, p) => total + p.fee, 0) * 100) / 100;
  const wages = picks.reduce((total, p) => total + p.wage, market.wages);
  return { picks, fee, wages, fits: fee <= market.budget && wages <= market.wageCap };
}
