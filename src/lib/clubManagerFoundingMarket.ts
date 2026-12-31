import {
  FORMATIONS, CUSTOM_TIERS, clubDefFor, buildBoardObjectives, buildMarket, buyPlayer, doorRefusal,
  engineRegistrations, ensureContracts, ensureRoles, ensureSetPieces, fitStartingSlots,
  foreignRosterSlots, registrationNation, listedTransferAsk, openFoundingTransfers, signingPositions, realCapForBudget, registerCustomClub, restoreEngineRegistrations,
  squadXIAvg, startCareer, validateCustomClubName, wageBill, wageFor,
} from './clubManager';
import type { CareerState, CustomClubSpec, ManagerSpec, MarketPlayer, StartCareerOptions } from './clubManager';
import { outsideCoppaField } from './clubManagerItalianCup';
import { buildBoardAsks } from './clubManagerBoardAsks';
import { eraById, eraRostersLoaded } from './clubManagerEras';

export const MIN_FOUNDERS = 15;
// Retirement starts at 32 after ageing. At 42 it is mandatory.
export const foundingVeteran = (age: number) => age >= 31 && age < 41;
export const DEFAULT_STARTING_FUNDS = 150;
export const MAX_STARTING_FUNDS = 1000;

export function validFoundingFunds(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount >= 1 && amount <= MAX_STARTING_FUNDS;
}

export type FounderOffer = Readonly<Pick<MarketPlayer, 'name' | 'club' | 'age' | 'position' | 'rating'>
  & { foreign?: boolean; fee: number; wage: number; positions: readonly MarketPlayer['position'][] }>;

export interface FoundingMarket {
  readonly name: string;
  readonly year: number;
  readonly replaced: string;
  readonly funds: number;
  readonly budget: number;
  readonly wageCap: number;
  readonly wages: number;
  readonly foreignSlots: ReturnType<typeof foreignRosterSlots>;
  readonly formation: typeof FORMATIONS[number];
  readonly starters: readonly (string | null)[];
  readonly players: readonly FounderOffer[];
  readonly offers: readonly FounderOffer[];
  readonly ready: boolean;
  /** Repriced with the squad once every position has cover. Never saved with the draft. */
  readonly leagueTarget: Readonly<{ target: number; label: string }> | null;
  canQuote: (offer: FounderOffer) => boolean;
  refusal: (offer: FounderOffer) => string | null;
  sign: (offer: FounderOffer) => FoundingMarket | null;
  remove: (offer: FounderOffer) => FoundingMarket | null;
  finish: () => CareerState | null;
}

/** Use the live career's own rules, with its registration active only while
 * reading the market. A cancelled draft must leave the previous slot alone. */
export function openFoundingMarket(spec: CustomClubSpec, eraId: string, funds: number,
  manager?: ManagerSpec, rules?: StartCareerOptions): FoundingMarket | null {
  if (!validFoundingFunds(funds) || validateCustomClubName(spec.name)
    || eraById(eraId).id !== eraId || !eraRostersLoaded(eraId)) return null;
  const before = engineRegistrations();
  try {
    const club = { ...spec };
    delete club.founders;
    delete club.foundingRoster;
    if (rules?.foundingAcademyIds === 1) club.foundingAcademyIds = 1;
    else delete club.foundingAcademyIds;
    delete club.quality;
    club.budgetTier = funds >= CUSTOM_TIERS.big.budget ? 'big' : funds >= CUSTOM_TIERS.mid.budget ? 'mid' : 'small';
    const opening = startCareer(club.name, eraId, club, manager, undefined, undefined,
      { ...rules, latestRosters: true, exactTransferCosts: 1, marketFit: true, playerDestinations: 1, emptyCustomSquad: true });
    const registered = engineRegistrations();
    const replaced = opening.customClub?.replacedClub;
    if (!replaced || !registered.custom || !opening.leagueClubs.includes(opening.clubName)
      || opening.leagueClubs.includes(replaced) || replaced !== spec.replacedClub) return null;
    opening.budget = funds;
    opening.wageCap = Math.max(60, realCapForBudget(funds));
    const wageCap = opening.wageCap;
    const formation = FORMATIONS[opening.formationIndex];

    function inWorld<T>(run: () => T): T {
      const previous = engineRegistrations();
      try {
        restoreEngineRegistrations(registered);
        return run();
      } finally {
        restoreEngineRegistrations(previous);
      }
    }

    // Fixed opening window. Only the club's own deals can change this list.
    // Keep the actual market cards private, so a price, name or owner passed
    // back from another window cannot be substituted for a real offer.
    const slots = foreignRosterSlots(opening);
    const listings = new Map<FounderOffer, MarketPlayer>();
    for (const p of buildMarket(opening)) {
      if (p.generated || p.club === replaced || p.club === opening.clubName || p.joinedThisSeason) continue;
      const { name, club, age, position, rating } = p;
      const wage = wageFor({ ...p, isYouth: false });
      const positions = Object.freeze(signingPositions(opening, p));
      const registration = slots ? { foreign: registrationNation(eraId, p) !== slots.home } : {};
      listings.set(Object.freeze({ ...registration, name, club, age, position, positions, rating, fee: listedTransferAsk(p), wage }), p);
    }

    function reason(state: CareerState, offer: FounderOffer) {
      const player = listings.get(offer);
      if (!player) return 'This offer is no longer available.';
      return doorRefusal(state, player, 'buy')
        ?? (wageBill(state) + offer.wage > wageCap ? 'You need more room in the wage budget.' : null);
    }

    function purchase(state: CareerState, offer: FounderOffer) {
      if (reason(state, offer)) return null;
      const next = buyPlayer(state, listings.get(offer)!);
      if (!next || next.budget < 0 || next.squad.at(-1)?.wage !== offer.wage
        || next.seasonSignings.at(-1)?.fee !== offer.fee || wageBill(next) > wageCap) return null;
      return next;
    }

    // Use the same registered squad for the quote and the saved objectives.
    // Previewing must leave the previous career active and never roll transfer asks.
    function registerBoard(state: CareerState, strength: number) {
      registerCustomClub(state.customClub!, state.eraId, strength);
      const objectives = buildBoardObjectives(state.clubName, false, state.leagueClubs.length, state.eraId, state.leagueClubs);
      return outsideCoppaField(state) ? objectives.filter(o => o.id !== 'cup') : objectives;
    }

    // The opening cost check can show what a larger budget would cover.
    // The real refusal, purchase and refund paths always use the actual balance.
    const quote = { ...opening, budget: MAX_STARTING_FUNDS };
    function view(state: CareerState, players: FounderOffer[]): FoundingMarket {
      const xi = fitStartingSlots(state.squad, formation);
      const fullXI = !xi.includes(null);
      const ready = players.length >= MIN_FOUNDERS && fullXI;
      const leagueTarget = fullXI ? inWorld(() => {
        const goal = registerBoard(state, squadXIAvg(state.squad)).find(o => o.id === 'league');
        return goal ? Object.freeze({ target: goal.target, label: goal.label }) : null;
      }) : null;
      const names = new Set(players.map(p => p.name));
      return {
        name: state.clubName, year: state.startYear!, replaced: replaced!, funds, budget: state.budget,
        wageCap, wages: wageBill(state), formation, foreignSlots: foreignRosterSlots(state),
        starters: xi.map(id => state.squad.find(p => p.id === id)?.name ?? null),
        players: Object.freeze(players), offers: [...listings.keys()].filter(p => !names.has(p.name)), ready, leagueTarget,
        canQuote: offer => inWorld(() => !reason(players.length ? state : quote, offer)),
        refusal: offer => inWorld(() => reason(state, offer)),
        sign: offer => inWorld(() => {
          const next = purchase(state, offer);
          return next ? view(next, [...players, offer]) : null;
        }),
        remove: offer => inWorld(() => {
          if (!players.includes(offer)) return null;
          // Replay retained deals from the same world. This also reverses the
          // seller's registration, record fee, news and contract, exactly.
          const kept = players.filter(p => p !== offer);
          let next = opening;
          for (const p of kept) {
            const bought = purchase(next, p);
            if (!bought) return null;
            next = bought;
          }
          return view(next, kept);
        }),
        finish: () => {
          if (!ready) return null;
          const saved: CareerState = JSON.parse(JSON.stringify(state));
          saved.xiIds = [...xi];
          const strength = squadXIAvg(saved.squad);
          saved.clubStrengths[saved.clubName] = Math.round(strength);
          for (const player of saved.squad) {
            delete player.role;
            // Only these first signings make the two-season commitment.
            // A later arrival or an older save keeps its existing terms.
            if (foundingVeteran(player.age) && (player.contractYears ?? 0) >= 2) player.foundingDeal = true;
          }
          ensureContracts(saved);
          ensureRoles(saved);
          ensureSetPieces(saved);
          // Commit registers the actual eleven just as a reload does. The
          // board sees the finished squad, not the funds tier or first signing.
          restoreEngineRegistrations(registered);
          if (saved.customClub?.foundingAcademyIds === 1) saved.customClub.boardOpeningXI = strength;
          saved.boardObjectives = registerBoard(saved, strength);
          if (rules?.foundingWindowTier === 1 && saved.customClub?.boardOpeningXI !== undefined) {
            saved.customClub.marketTier = clubDefFor(saved.clubName).tier;
          }
          saved.boardObjectives.push(...buildBoardAsks(saved));
          return openFoundingTransfers(saved);
        },
      };
    }
    return view(opening, []);
  } finally {
    restoreEngineRegistrations(before);
  }
}
