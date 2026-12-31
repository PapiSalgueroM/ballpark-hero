import type { FounderOffer } from './clubManagerFoundingMarket';

type Age = Pick<FounderOffer, 'age'>;
type Candidate = Pick<FounderOffer, 'position' | 'age' | 'rating' | 'fee'>;

// This only orders the list. Fees, ratings, role eligibility, willingness
// and the minimum-cost budget plan are independent of the recommendation.
export function foundingOrder(players: readonly Age[], sort: string, preferred: string) {
  // Ease off veteran recommendations above one in four and give younger
  // signings a lift below one in three. These are soft preferences. A
  // standout player can still lead the list, and no age is filtered out.
  const veterans = players.filter(p => p.age >= 31).length;
  const younger = players.filter(p => p.age < 26).length;
  const cover = Math.min(3, Math.max(0, veterans - Math.floor(players.length / 4)));
  const youth = Math.min(2, Math.max(0, Math.floor((players.length + 1) / 3) - younger));
  function balance(p: Candidate) {
    const decline = Math.max(0, p.age - (p.position === 'GK' ? 33 : 29));
    const senior = Math.min(3, Math.max(0, p.age - 28));
    const upside = Math.min(4, Math.max(0, 28 - p.age));
    return p.rating - decline * 0.8 - senior * cover * 1.2 + upside * youth * 1.3;
  }
  return (a: Candidate, b: Candidate) => {
    if (sort === 'fee') return a.fee - b.fee || b.rating - a.rating;
    if (sort === 'age') return a.age - b.age || b.rating - a.rating;
    // Keep the specialist ahead of a player covering the slot.
    const fit = Number(b.position === preferred) - Number(a.position === preferred);
    return fit || (sort === 'mix' ? balance(b) - balance(a) : 0) || b.rating - a.rating || a.fee - b.fee;
  };
}
