/* ─── Round 82: the Trade Finder ───
   A "shop this player" trade finder for all four Front Office GM sims. One
   generic engine: probe every other franchise with the sport's REAL trade
   function on deep clones, collect the deals the AI would actually accept,
   rank them by how much value you gain, prefer deals that keep your picks.
   Because the probe runs the exact same acceptance code as the manual trade
   screen, a listed offer can never be rejected when you accept it on the
   same league state. */

export interface FinderTarget { teamId: string; playerId: string }

export interface FinderFilters {
  position?: string;
  noSalaryIncrease?: boolean;
  keepPicks?: boolean;
  maxSalary?: number;
  maxAge?: number;
  minRating?: number;
  contract?: 'expiring' | 'multi' | 'long';
  maxRemaining?: number;
  sort?: 'value' | 'role' | 'fit' | 'upside' | 'commitment';
}

export interface FinderFinance {
  payroll: number;
  room: number;
  deadMoney?: number;
  tax?: number;
  apron?: string;
}

interface FinanceChange { before: FinderFinance; after: FinderFinance }
interface DepthChange { position: string; before: number[]; after: number[]; slots: number }

export interface FinderOffer {
  teamId: string;      // who is offering
  playerId: string;    // the player you would receive
  playerName: string;
  playerPos: string;
  playerOvr: number;
  playerAge: number;
  playerSalary: number;
  playerYears?: number;
  optionSalary?: number;
  sweeten: boolean;    // true = you must attach one of your picks
  pickRound?: number;
  gain: number;        // their player's trade value minus yours (pick cost discounted)
  role?: 'Core' | 'Depth' | 'Unavailable';
  depth?: DepthChange[];
  finances?: { mine: FinanceChange; partner: FinanceChange };
}

export interface FinderPlayer {
  id: string;
  name: string;
  pos: string;
  age: number;
  ovr: number;
  salary: number;
  years?: number;
  fifthYearOption?: { season: number; salary: number | null };
  out?: number;
}
interface FinderTeam { players: FinderPlayer[]; picks: unknown[] }
export type FinderDepthSlots = Readonly<Record<string, number>>;

export function hasFinderFilters(filters: FinderFilters): boolean {
  return Boolean(filters.contract || filters.maxRemaining !== undefined || filters.position || filters.noSalaryIncrease || filters.keepPicks
    || filters.maxSalary !== undefined || filters.maxAge !== undefined || filters.minRating !== undefined);
}

// Compare the salaries on file. Actual cap room, tax and dead money are
// computed separately by the sport. An exercised NFL option has its own rate.
export function salarySchedule(salary: number, years?: number, optionSalary?: number | null) {
  if (!Number.isSafeInteger(years) || !years || years < 1 || years > 50 || !Number.isFinite(salary) || salary < 0) return null;
  const amounts = Array<number>(years).fill(salary);
  if (optionSalary != null) {
    if (!Number.isFinite(optionSalary) || optionSalary < 0) return null;
    amounts.push(optionSalary);
  }
  return { amounts, total: Math.round(amounts.reduce((total, amount) => total + amount, 0) * 100) / 100 };
}

function remaining(offer: FinderOffer) {
  return salarySchedule(offer.playerSalary, offer.playerYears, offer.optionSalary)?.total ?? Infinity;
}

function positionDepth(players: readonly FinderPlayer[], position: string, slots: number) {
  return players.filter(p => p.pos === position && !p.out).sort((a, b) => b.ovr - a.ovr).slice(0, slots);
}

export function finderRosterNeeds(players: readonly FinderPlayer[], positions: readonly string[], depthSlots: FinderDepthSlots) {
  return positions.map(position => {
    const slots = depthSlots[position] ?? 1;
    const core = positionDepth(players, position, slots);
    return { position, openSlots: slots - core.length, rating: core[core.length - 1]?.ovr ?? 0 };
  }).sort((a, b) => b.openSlots - a.openSlots || a.rating - b.rating || a.position.localeCompare(b.position)).slice(0, 3);
}

export function lineupImpact(offer: FinderOffer) {
  const total = (ratings: number[]) => ratings.reduce((sum, value) => sum + value, 0);
  return (offer.depth ?? []).reduce((sum, line) => sum + total(line.after) - total(line.before), 0);
}

function compareOffers(a: FinderOffer, b: FinderOffer, sort: FinderFilters['sort']): number {
  const role = { Core: 2, Depth: 1, Unavailable: 0 };
  if (sort === 'commitment') return remaining(a) - remaining(b) || b.gain - a.gain;
  if (sort === 'role') return role[b.role ?? 'Depth'] - role[a.role ?? 'Depth'] || b.playerOvr - a.playerOvr || b.gain - a.gain;
  if (sort === 'fit') return lineupImpact(b) - lineupImpact(a) || b.gain - a.gain;
  if (sort === 'upside') return a.playerAge - b.playerAge || b.playerOvr - a.playerOvr || b.gain - a.gain;
  return b.gain - a.gain;
}

type TradeResult = 'accepted' | 'rejected' | 'invalid';
type TradeFn<T> = (my: T, their: T, myId: string, theirId: string, sweeten: boolean, cap: number) => TradeResult;

/**
 * Shop one of your players around the league.
 * teams: the league's team map keyed by id/abbr (NOT mutated).
 * tradeFn/valueFn: that sport's real trade + value functions.
 * Returns up to maxOffers accepted deals, best gain first.
 */
export function findTrades<T extends FinderTeam>(
  teams: Record<string, T>,
  myTeamId: string,
  myPlayerId: string,
  cap: number,
  tradeFn: TradeFn<T>,
  valueFn: (p: FinderPlayer) => number,
  opts?: {
    maxOffers?: number;
    pickPenalty?: number;
    cloneTeam?: (t: T) => T;
    filters?: FinderFilters;
    target?: FinderTarget;
    isEligible?: (teamId: string, playerId: string, sweeten: boolean) => boolean;
    depthSlots?: FinderDepthSlots;
    roster?: (team: T) => readonly FinderPlayer[];
    finances?: (team: T, trade?: { partner: T; outgoing: FinderPlayer }) => FinderFinance;
  },
): FinderOffer[] {
  const maxOffers = opts?.maxOffers ?? 4;
  const pickPenalty = opts?.pickPenalty ?? 8; // gain discount when a deal costs you a pick
  /* Round 828: a sport whose trade function only reassigns its clubs' players
     and picks arrays can hand in a cheaper copy. An NFL club now carries fifty
     men, and a full JSON copy of both clubs for every man probed took the
     finder from about 40 ms to about 700 ms on a desktop. Without it, the
     deep copy, exactly as before. */
  const cheap = opts?.cloneTeam;
  const filters = opts?.filters;
  const myTeam = teams[myTeamId];
  const mine = myTeam?.players.find(p => p.id === myPlayerId);
  if (!myTeam || !mine) return [];
  const myValue = valueFn(mine);
  const offers: Array<{ offer: FinderOffer; myClone: T; theirClone: T; target: FinderPlayer }> = [];
  const roster = opts?.roster ?? ((team: T) => team.players);
  const depthSlots = opts?.depthSlots;
  const active = roster(myTeam);
  /* Round 829: each probe still gets a fresh deep copy, but each team is
     written out once rather than once per probe. Nothing here touches the
     originals, so the copy is the same; MLB's 26 man rosters doubled both
     the probes and the size of every copy, and the shop got four times
     slower. */
  const myJson = cheap ? null : JSON.stringify(myTeam);

  for (const [teamId, theirTeam] of Object.entries(teams)) {
    if (teamId === myTeamId || (opts?.target && teamId !== opts.target.teamId)) continue;
    // Probe their roster, best players first, and keep only this team's
    // single best accepted deal so the list spans several franchises.
    let best: typeof offers[number] | null = null;
    const wanted = opts?.target;
    const sorted = wanted
      ? theirTeam.players.filter(p => p.id === wanted.playerId)
      : [...theirTeam.players].sort((a, b) => b.ovr - a.ovr);
    if (!sorted.length) continue;
    const theirJson = cheap ? null : JSON.stringify(theirTeam);
    for (const target of sorted) {
      if (filters?.position && target.pos !== filters.position) continue;
      if (filters?.noSalaryIncrease && target.salary > mine.salary) continue;
      if (filters?.maxSalary !== undefined && target.salary > filters.maxSalary) continue;
      if (filters?.maxAge !== undefined && target.age > filters.maxAge) continue;
      if (filters?.minRating !== undefined && target.ovr < filters.minRating) continue;
      const optionSalary = target.fifthYearOption?.salary;
      if (filters?.contract || filters?.maxRemaining !== undefined) {
        const schedule = salarySchedule(target.salary, target.years, optionSalary);
        if (!schedule || (filters.maxRemaining !== undefined && schedule.total > filters.maxRemaining)) continue;
        if (filters.contract === 'expiring' && schedule.amounts.length !== 1) continue;
        if (filters.contract === 'multi' && schedule.amounts.length < 2) continue;
        if (filters.contract === 'long' && schedule.amounts.length < 3) continue;
      }
      // try the pickless deal first; only spend a pick when we must
      for (const sweeten of [false, true]) {
        if (sweeten && (filters?.keepPicks || myTeam.picks.length === 0)) continue;
        /* Round 828 and 829 together: a sport's own cheap copy when it hands
           one in (the NFL), otherwise a fresh deep copy of each club written
           out once per shop. */
        const myClone = cheap ? cheap(myTeam) : JSON.parse(myJson!) as T;
        const theirClone = cheap ? cheap(theirTeam) : JSON.parse(theirJson!) as T;
        if (tradeFn(myClone, theirClone, myPlayerId, target.id, sweeten, cap) === 'accepted') {
          // A club-specific cap check applies to the players even if a pick is included.
          if (opts?.isEligible && !opts.isEligible(teamId, target.id, sweeten)) break;
          const gain = valueFn(target) - myValue - (sweeten ? pickPenalty : 0);
          const pick = sweeten ? myTeam.picks[myTeam.picks.length - 1] : null;
          const offer: FinderOffer = {
            teamId, playerId: target.id, playerName: target.name, playerPos: target.pos,
            playerOvr: target.ovr, playerAge: target.age, playerSalary: target.salary, playerYears: target.years,
            ...(optionSalary != null && { optionSalary }),
            sweeten, pickRound: typeof pick === 'number' ? pick : undefined, gain,
          };
          if (depthSlots) {
            const next = roster(myClone);
            const incoming = positionDepth(next, target.pos, depthSlots[target.pos] ?? 1);
            offer.role = target.out || !next.some(p => p.id === target.id) ? 'Unavailable'
              : incoming.some(p => p.id === target.id) ? 'Core' : 'Depth';
            offer.depth = [...new Set([target.pos, mine.pos])].map(position => {
              const slots = depthSlots[position] ?? 1;
              return {
                position, slots,
                before: positionDepth(active, position, slots).map(p => p.ovr),
                after: positionDepth(next, position, slots).map(p => p.ovr),
              };
            });
          }
          if (!best || compareOffers(offer, best.offer, filters?.sort) < 0) best = { offer, myClone, theirClone, target };
          break; // pickless accepted: no need to probe the sweetened version
        }
      }
    }
    if (best) offers.push(best);
  }

  return offers.sort((a, b) => compareOffers(a.offer, b.offer, filters?.sort)).slice(0, maxOffers).map(entry => {
    const { offer, myClone, theirClone, target } = entry;
    if (opts?.finances) {
      offer.finances = {
        mine: { before: opts.finances(myTeam), after: opts.finances(myClone, { partner: theirClone, outgoing: mine }) },
        partner: { before: opts.finances(teams[offer.teamId]), after: opts.finances(theirClone, { partner: myClone, outgoing: target }) },
      };
    }
    return { ...offer, gain: Math.round(offer.gain * 10) / 10 };
  });
}
