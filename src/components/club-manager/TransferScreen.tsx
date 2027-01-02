import { italianWindows } from '@/lib/clubManagerItalianSchedule';
import { ClubSelect } from './ClubSelect';
import { marketTerms, termLabel, type MarketTerm } from '@/lib/clubManagerContractWatch';
import { LoanPermit, WorkPermit } from './WorkPermit';
import { activeExtension } from '@/lib/clubManagerLoanExtension';
import { loanBudgetAdvice } from './loanBudgetAdvice';
import { LoanWageLine } from './LoanWageLine';
import { loanLabel } from './openingLoanLabel';
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loanPlanRecordOf } from '@/lib/clubManagerLoanPlan';
import { majorInjuryLabel, matchInjuryLabel } from '@/lib/clubManagerInjuries';
import { uclDepartureOutlook, uclTransferOutlook } from '@/lib/clubManagerUclRegistration';
import type { RecruitmentCommit, RecruitmentPick } from '@/lib/clubManagerRecruitment';
import { historicGermanData } from '@/lib/clubManagerEras';
import { clubPlayerSearch, type ClubSearchTarget } from '@/lib/clubPlayerSearch';
import { PlayerSearchRecords } from './PlayerSearchRecords';
import { SaleBuyerFinder, type OpenBuyerFinder, type SaleCommit } from './SaleBuyerFinder';
import { lastClosedWindow } from '@/lib/clubManagerDeadline';
import { readSaleApproach } from '@/lib/clubManagerBuyerFinder';
import { recruitmentLabels, recruitmentScheduled, scheduleRecruitment, usesMarketFit } from '@/lib/clubManagerMarketFit';
import { transferInstalmentPlan } from '@/lib/clubManagerTransferInstalments';
import { saleProceeds, type BuybackChoice } from '@/lib/clubManagerBuybacks';
import { playerRecords } from '@/lib/clubManagerPlayerRecords';
import { usePlayerSearchReport } from './usePlayerSearchReport';
import { cn } from '@/lib/utils';
import { bannerClearance } from '@/components/club-manager/deskCue';
import { revealChoice } from '@/hooks/useRevealScroll';
/* Round 194: the nationality filter, CM-7's last open line. Per-world maps
   so a 2010 name never wears a 2026 flag. Round 1520: a made up man reads his
   own country (shownNation), so the filter finds him under it. */
import { FlagImg } from '@/components/FlagImg';
import { groupByConfederation } from '@/lib/confederationGroups';
import { Input } from '@/components/ui/input';
import { currencySymbol } from '@/lib/clubManagerStart';
import { FreeAgentPool } from '@/components/club-manager/FreeAgentPool';
import { AppearanceFeeOffer, type AddOnTiming } from './AppearanceFeeCard';
import { SummerBudgetForecast } from './SummerBudgetForecast';
import { sellBackQuote, offerTermsWithSellBack } from '@/lib/clubManager';
import { SellBackDesk } from './SellBackDesk';
import { BuybackOptionsCard, BuybackSalePreview } from './TransferBuybackCard';
import { ChevronDown, Newspaper, ArrowDownToLine, ArrowUpFromLine, Handshake, Zap, TrendingUp } from 'lucide-react';
import { ForeignPlaces } from './ForeignPlaces';
import { worldYear, money, moneyIn, sellValue, buyoutPackage, loanEligible, loanFeeOf, loanWageQuotes, loanPurchaseChoices, activeLoans, premierLoanQuota, loanOutFee, exchangeQuote, exchangeRefusal, squadDepartureRefusal, dealPackageValue, careerLeagueOf, contractLengthOptions, loanOutRefusal, shownNation, foreignRosterSlots, buyerSquadFull, incomingBidRegistrationRefusal, buybackOptionsOf, buybackSaleTerms } from '@/lib/clubManager';
import type { CareerState, CMPlayer, MarketPlayer, TransferStatus, DealExtras } from '@/lib/clubManager';
import { LoanExtensionCard } from './LoanExtensionCard';
import { hasCesenaOption, hasHerthaOption, doorRefusal, joinedThisSeasonRefusal, squadPlacesUsed, januarySpotNotice, upcomingLoanReturns, afterTransferCost, signingShortfallPence, listedTransferAsk, transferApproach, transferOfferCloseness, transferOfferVerdict } from '@/lib/clubManager';
/* Round 506: the deal desk. The screen reads the SAME verdict and the SAME
   meter the engine judges with, so what the bar says while you are typing and
   what happens when you press send can never disagree. */
import {
  eligibleAskingTerms, longDealBonusFloor, longDealWageFloor, signingReleasePrice, signingWageTarget, termsCloseness,
  termsVerdict, valuationLine, wageRoom, wageRoomLine, loanTermsFor, loanOutTermsFor,
} from '@/lib/clubManagerDeals';
import type { PersonalTerms } from '@/lib/clubManagerDeals';
import { ROLE_INFO, ROLE_LADDER, negotiableLengths, wageBill, wageCapOf, wageFor } from '@/lib/clubManager';
import { CommitmentEstimate } from '@/components/club-manager/ContractLengthPicker';
import type { SquadRole } from '@/lib/clubManager';
import type { Position } from '@/types/game';
import { ratingTint, MadeUpTag } from '@/components/club-manager/SquadScreen';
/* Round 927: the deal moment borrows the shared celebration kit. */
import { CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';

const LoanPlanCard = lazy(() => import('@/components/club-manager/LoanPlanCard').then(m => ({ default: m.LoanPlanCard })));
const RecruitmentBoard = lazy(() => import('@/components/club-manager/RecruitmentBoard').then(m => ({ default: m.RecruitmentBoard })));

type PosFilter = 'ALL' | 'GK' | 'DEF' | 'MID' | 'ATT';

const POS_GROUPS: Record<Exclude<PosFilter, 'ALL'>, Position[]> = {
  GK: ['GK'],
  DEF: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  MID: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  ATT: ['LW', 'RW', 'ST', 'CF'],
};

/* Round 161: his ask, filters that go all the way down: "age range... what
   league... what price... search by name or position not just attack but
   left and right wing and such". Exact positions, age bands, price bands,
   the selling club's league, and a sort. */
const EXACT_POSITIONS: Position[] = ['GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
const AGE_BANDS = [
  { id: 'any', label: 'Any age', lo: 0, hi: 99 },
  { id: 'u21', label: 'U21', lo: 0, hi: 21 },
  { id: 'u24', label: 'U24', lo: 0, hi: 24 },
  { id: 'u28', label: 'U28', lo: 0, hi: 28 },
  { id: 'vets', label: '29 plus', lo: 29, hi: 99 },
] as const;
const PRICE_BANDS = [
  { id: 'any', label: 'Any price', max: Infinity },
  { id: 'p10', label: 'Under 10m', max: 10 },
  { id: 'p25', label: 'Under 25m', max: 25 },
  { id: 'p60', label: 'Under 60m', max: 60 },
] as const;
type SortKey = 'rating' | 'value' | 'young' | 'cheap';

const MARKET_PAGE_SIZE = 50;

interface TransferScreenProps {
  initialSearch?: ClubSearchTarget | null;
  initialSell?: boolean;
  onReviewArrivals?: () => void;
  career: CareerState;
  market: MarketPlayer[];
  /* Round 71: the market grew a brain. */
  onNegotiate: (mp: MarketPlayer, swapOnly?: boolean) => void;
  onOffer: (amount: number, extras?: DealExtras) => void;
  onWalk: () => void;
  onDismissNegotiation: () => void;
  onClause: (mp: MarketPlayer) => void;
  onLoan: (mp: MarketPlayer, wageQuote?: string, purchaseQuote?: string) => void;
  onAcceptBid: (playerId: string, structure?: BuybackChoice) => void;
  onRejectBid: (playerId: string) => void;
  onStartBuybackNegotiation?: (id: string) => void;
  /* Round 94: the transfer-status controls. */
  onSetStatus: (playerId: string, status: TransferStatus | null) => void;
  onCommitSale?: SaleCommit;
  onLoanOut: (playerId: string) => void;
  onCommitLoanPlan?: (make: (c: CareerState) => CareerState | null) => boolean;
  onCommitRecruitment?: RecruitmentCommit;
  /* Round 506: the personal terms table, and the two loan figures. */
  onProposeTerms: (terms: PersonalTerms) => void;
  onExtendLoan?: (playerId: string, quote: string) => void;
  onBuyLoanee: (playerId: string) => void;
  onEndLoanEarly: (playerId: string) => void;
  /* Round 508: bring one of MY loans back early. */
  onRecallLoanee: (playerId: string) => void;
  onSignFreeAgent?: (name: string, years?: number) => void;
  /* Round 634 review: why the last press did nothing, and a way to clear it. */
  deskNote?: string | null;
  onClearNote?: () => void;
}

/** Round 94: the three things you can tell the world about a player. */
const STATUS_META: Record<TransferStatus, { short: string; tint: string; blurb: string }> = {
  listed: {
    short: 'Listed',
    tint: 'bg-gold text-background border-gold',
    blurb: 'Invite offers from other clubs during the transfer window.',
  },
  loanListed: {
    short: 'Loan',
    tint: 'bg-sky-500 text-black border-sky-500',
    blurb: 'Available on loan. He plays elsewhere all season and comes back better.',
  },
  blocked: {
    short: 'Blocked',
    tint: 'bg-red-600 text-white border-red-600',
    blurb: 'Turn down bids. Clubs can still meet a release clause.',
  },
};

/** Buy/sell/news hub, shown inside the transfers tab. */
export function TransferScreen({
  career, market,
  onNegotiate, onOffer, onWalk, onDismissNegotiation, onClause, onLoan,
  onAcceptBid, onRejectBid, onStartBuybackNegotiation, onSetStatus, onCommitSale, onLoanOut,
  onProposeTerms, onBuyLoanee, onExtendLoan, onEndLoanEarly, onRecallLoanee, onSignFreeAgent,
  deskNote, onClearNote, onCommitLoanPlan, onCommitRecruitment, initialSearch, initialSell, onReviewArrivals,
}: TransferScreenProps) {
  /* Round 514: the money symbol follows the start option. Shadowing the
     import here is one line instead of a career argument on every call. */
  const money = moneyIn(career);
  const foreignSlots = foreignRosterSlots(career);
  const [filter, setFilter] = useState<PosFilter>('ALL');
  const [query, setQuery] = useState(initialSearch?.query ?? '');
  const [freeSearch, setFreeSearch] = useState(initialSearch?.mode === 'free' ? initialSearch.query : '');
  const [loansOnly, setLoansOnly] = useState(false);
  const [purchaseQuotes, setPurchaseQuotes] = useState<Record<string, string>>({});
  const [wageQuotes, setWageQuotes] = useState<Record<string, string>>({});
  const [contractFilter, setContractFilter] = useState('all');
  const [marketPage, setMarketPage] = useState(0);
  const queryField = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'buy' | 'sell' | 'news' | 'free'>(initialSell ? 'sell' : initialSearch?.mode ?? 'buy');
  const [shortlist, setShortlist] = useState<RecruitmentPick | null | false>(false);
  const shortlistOpener = useRef<HTMLButtonElement | null>(null);
  /* Release BS fix: a row's Save opens the board in place of the market list, so Back puts the
     list back where it was and focus on that row's Save. */
  const marketList = useRef<HTMLDivElement | null>(null);
  const marketPlace = useRef<{ top: number; name: string } | null>(null);
  const [newsSort, setNewsSort] = useState<'recent' | 'fee'>('recent');
  const [newsClub, setNewsClub] = useState<'all' | 'mine'>('all');
  const [newsPage, setNewsPage] = useState(0);
  const newsPane = useRef<HTMLDivElement>(null);
  /* Round 161: the deep filters. */
  const [posExact, setPosExact] = useState<'any' | Position>('any');
  const [ageBand, setAgeBand] = useState<(typeof AGE_BANDS)[number]['id']>('any');
  const [priceBand, setPriceBand] = useState<(typeof PRICE_BANDS)[number]['id']>('any');
  const [maxAskText, setMaxAskText] = useState('');
  const [leaguePick, setLeaguePick] = useState('any');
  const [natPick, setNatPick] = useState('any');
  const [sortKey, setSortKey] = useState<SortKey>('rating');
  /* Round 161: the deal structure being offered right now. */
  const [addOn, setAddOn] = useState(0);
  const [addOnTiming, setAddOnTiming] = useState<AddOnTiming>('summer');
  const [sellOnPct, setSellOnPct] = useState(0);
  const [swapId, setSwapId] = useState<string | null>(null);
  /* Round 506: his "YOU type the bid". The presets below still fire straight
     off, because the browser walk clicks them and they are a good shortcut,
     but the number in this box is the one the meter is reading. */
  const [bid, setBid] = useState('');
  /* Round 506: the personal terms you are putting to him. Null until the fee
     is agreed, then seeded from what his agent opened with. */
  const [terms, setTerms] = useState<PersonalTerms | null>(null);
  /* Round 507 fix: the wage box holds TEXT while you are typing in it. It held
     a number clamped with Math.max(1, ...), so backspacing to empty snapped the
     controlled value to 1 with the cursor after it, and the next keystroke
     produced 180 out of an intended 80. The bid box above never had this
     because it keeps its own string, which is the shape copied here. */
  const [wageText, setWageText] = useState('');
  const noteAnchor = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (noteAnchor.current) noteAnchor.current.style.bottom = deskNote ? bannerClearance() : '';
  }, [deskNote]);

  const windowOpen = career.transferWindow !== null;
  const marketDate = italianWindows(career) && windowOpen
    ? career.transferWindow === 'summer' ? '31 Aug' : '31 Jan' : null;
  const noBidMessage = windowOpen && (career.windowWeeksLeft ?? 1) > 1
    ? 'No bid yet. Check again after your next match week.'
    : 'No bid yet. Clubs can bid again when the next window opens.';
  const neg = career.negotiation ?? null;
  const europeanPlaces = uclTransferOutlook(career);
  const bids = useMemo(() => career.incomingBids ?? [], [career.incomingBids]);
  const expiredBids = useMemo(() => new Set(bids.filter(bid =>
    !bid.clauseMet && buyerSquadFull(career, bid))), [career, bids]);
  const log = useMemo(() => career.transferLog ?? [], [career.transferLog]);
  const [sellBackKey, setSellBackKey] = useState<string>();
  const [sellBackError, setSellBackError] = useState<string>();
  const sellBack = useMemo(() => onCommitSale ? sellBackQuote(career) : null, [career, onCommitSale]);
  useEffect(() => {
    if (!sellBack) { setSellBackKey(undefined); setSellBackError(undefined); }
  }, [sellBack]);
  const protectedFee = sellBack && sellBackKey === sellBack.key ? sellBack : null;
  const buybacks = useMemo(() => buybackOptionsOf(career), [career]);
  const openingBuyback = useRef<string | null>(null);
  const sellingWithBuyback = useRef<string | null>(null);
  const sellTab = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!initialSell) return;
    sellTab.current?.focus({ preventScroll: true });
    sellTab.current?.scrollIntoView?.({ block: 'center' });
  }, [initialSell]);
  const openBuyerFinder = useRef<OpenBuyerFinder>(null);
  const saleContact = readSaleApproach(career);
  const closed = lastClosedWindow(career);
  const [rulesSaveFailed, setRulesSaveFailed] = useState(false);
  const scheduled = recruitmentScheduled(career);
  const termsHeading = useRef<HTMLSpanElement>(null);
  const buybackTermsId = neg?.status === 'open' && neg.phase === 'terms' ? neg.buybackId : undefined;
  const revealBuyback = buybackTermsId !== undefined && openingBuyback.current === buybackTermsId;
  useLayoutEffect(() => {
    if (!sellingWithBuyback.current || bids.some(b => b.playerId === sellingWithBuyback.current)) return;
    sellingWithBuyback.current = null;
    sellTab.current?.focus({ preventScroll: true });
  }, [bids]);

  const openBuyback = onStartBuybackNegotiation && ((id: string) => {
    openingBuyback.current = id;
    onStartBuybackNegotiation(id);
  });

  /* Restore submitted exchanges, appearance fees and instalments on reload. */
  const table = neg ? JSON.stringify([neg.player.club, neg.player.name]) : null;
  const [lastTable, setLastTable] = useState<string | null>(null);
  if (table !== lastTable) {
    setLastTable(table);
    const previous = neg?.lastExtras;
    const saved = previous?.appearanceTrigger || previous?.guaranteedNextSummer || previous?.swapId ? previous : undefined;
    setAddOn(saved?.addOn ?? 0);
    const schedule = saved?.guaranteedNextSummer && transferInstalmentPlan(saved.addOn, saved.secondSummer);
    setAddOnTiming(schedule?.second ? {secondSummer: schedule.second}
      : saved?.guaranteedNextSummer ? 'instalment' : saved?.appearanceTrigger ?? 'summer');
    setSellOnPct(saved?.sellOnPct ?? 0);
    setSwapId(saved?.swapId ?? null);
    setBid('');
    setTerms(null);
  }

  /* Round 927: the deal moment. A negotiation leaving 'open' used to change a
     border colour and three words. Now the card lands (or stings) ONCE, at the
     flip. The key and the row count are seeded from the first render, so
     reopening the tab or reloading onto a deal that already closed plays
     nothing. State is adjusted during render rather than in an effect so the
     flipped card never paints one frame without its class. A market player
     has no id, so the key is his name and club plus the status. */
  const negKey = neg ? `${neg.player.name}|${neg.player.club}|${neg.status}` : '';
  const signingRows = (career.seasonSignings ?? []).length;
  const [seenDeal, setSeenDeal] = useState({ key: negKey, rows: signingRows });
  const [dealMoment, setDealMoment] = useState<{ status: 'agreed' | 'collapsed' | 'hijacked'; freshFrom: number } | null>(null);
  if (negKey !== seenDeal.key || signingRows !== seenDeal.rows) {
    setSeenDeal({ key: negKey, rows: signingRows });
    if (negKey !== seenDeal.key) {
      setDealMoment(neg && neg.status !== 'open' ? { status: neg.status, freshFrom: seenDeal.rows } : null);
    }
  }
  // The negotiation sits above the results. Follow a new table or outcome,
  // never a keystroke, an edited offer or a previously settled receipt.
  const stageKey = negKey + '|' + (neg?.phase ?? 'fee');
  const initialStage = useRef(initialSell || initialSearch ? stageKey : null);
  const revealTable = revealBuyback || (initialStage.current !== stageKey && (neg?.status === 'open' || !!dealMoment));
  useLayoutEffect(() => { if (initialStage.current !== stageKey) initialStage.current = null; }, [stageKey]);
  const dealCard = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!revealTable || !dealCard.current) return;
    termsHeading.current?.focus({ preventScroll: true });
    // Smooth scrolling can be cancelled by WebKit restoring the market
    // list after the button changes. Place the new sheet before paint.
    revealChoice(dealCard.current, '[data-testid="cm-deal-card"]', 'instant');
  }, [stageKey, revealTable]);
  const landed = dealMoment?.status === 'agreed';
  const stung = dealMoment !== null && dealMoment.status !== 'agreed';

  /* Round 927: what the agreed fee came with, as the save holds it. The man
     who went the other way has left the squad by now, so his id finds nobody;
     the settlement writes his OUT row straight after the arrival's IN row, and
     that row is where his name is read from. */
  const agreedPlan = neg?.agreedExtras?.guaranteedNextSummer
    ? transferInstalmentPlan(neg.agreedExtras.addOn, neg.agreedExtras.secondSummer) : null;
  const slipExtras: string[] = [];
  if (neg && neg.status === 'agreed' && neg.agreedExtras) {
    const x = neg.agreedExtras;
    if (x.addOn) {
      if (agreedPlan?.second) slipExtras.push(`plus ${money(agreedPlan.first)} in season ${career.season + 1} and ${money(agreedPlan.second)} in season ${career.season + 2}`);
      else if (x.guaranteedNextSummer) slipExtras.push(`plus ${money(x.addOn)} guaranteed next summer`);
      else if (x.appearanceTrigger) slipExtras.push(`plus ${money(x.addOn)} after ${x.appearanceTrigger} league appearances for ${career.clubName}`);
      else slipExtras.push(`plus ${money(x.addOn)} in add-ons`);
    }
    if (x.sellOnPct) slipExtras.push(`a ${x.sellOnPct} percent sell-on`);
    if (x.swapId) {
      const rows = career.seasonSignings ?? [];
      let at = -1;
      rows.forEach((r, i) => { if (r.dir === 'in' && !r.loan && r.name === neg.player.name) at = i; });
      const next = at >= 0 ? rows[at + 1] : undefined;
      slipExtras.push(next && next.dir === 'out' && !next.loan
        ? `${next.name} going the other way`
        : 'one of yours going the other way');
      if (next?.exchange?.cut) slipExtras.push(`${money(next.exchange.cut)} paid to ${next.exchange.club}`);
    }
  }

  /* Round 506: when the clubs shake hands his agent puts an opening sheet on
     the table, and that sheet is what the panel starts from. Keyed on the
     phase and on what he is currently asking for, so his counter moves the
     sliders under you the way a counter should. */
  const termLengths = neg?.phase === 'terms' ? negotiableLengths(neg.player.age) : [];
  const standardLengths = neg?.phase === 'terms' ? contractLengthOptions(career, neg.player.age) : [];
  const want = neg?.phase === 'terms' && neg.terms
    ? eligibleAskingTerms(neg.terms.want, termLengths[termLengths.length - 1])
    : null;
  const wantKey = want ? `${neg?.player.name}:${want.years}:${want.wage}:${want.bonus}:${want.role}` : '';
  useEffect(() => {
    if (want) { setTerms({ ...want }); setWageText(String(want.wage)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantKey]);

  /* Round 971 closing check: a past season files a man under the league his
     club played in THAT season (Hertha in the 2020-21 Bundesliga, not
     today's second tier), the same lookup the engine's suitors use. */
  const browsing = mode === 'buy' && windowOpen;
  const returns = mode === 'buy' && (career.westHamReturns05 !== undefined || career.cesenaReturns10 !== undefined || career.februaryReturns15 !== undefined) ? upcomingLoanReturns(career) : [];
  const sellingLeagues = useMemo(() => {
    const names = new Map<string, string>();
    if (browsing) for (const clubName of new Set(market.map(m => m.club))) {
      names.set(clubName, careerLeagueOf({ clubName, eraId: career.eraId, leagueOverrides: career.leagueOverrides }).name);
    }
    return names;
  }, [browsing, market, career.eraId, career.leagueOverrides]);
  const contractRows = useMemo(() => browsing ? marketTerms(career, market) : new Map<MarketPlayer, MarketTerm>(),
    [browsing, career, market]);
  const summer = worldYear(career) + 1;
  const marketLeagues = useMemo(() => [...new Set(sellingLeagues.values())].sort(), [sellingLeagues]);

  /* Round 194: every nationality actually present in THIS world's market,
     busiest first, so the dropdown never offers a nation with no players.
     Era markets automatically offer era nations only. */
  const marketNations = useMemo(() => {
    if (!browsing) return [];
    const counts = new Map<string, number>();
    for (const m of market) {
      const nat = shownNation(career.eraId, m);
      if (nat) counts.set(nat, (counts.get(nat) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [browsing, market, career.eraId]);

  const maxAskTrimmed = maxAskText.trim();
  const maxAskInvalid = maxAskTrimmed !== ''
    && (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(maxAskTrimmed) || !Number.isFinite(Number(maxAskTrimmed)));
  const maxAsk = maxAskTrimmed !== '' && !maxAskInvalid ? Number(maxAskTrimmed) : Infinity;

  const lookup = useMemo(() => clubPlayerSearch(query), [query]);
  const named = useMemo(() => lookup.active ? market.filter(p => lookup.matches(p.name, p.club)) : market,
    [market, lookup]);
  const loansUsed = activeLoans(career);
  const domesticLoans = premierLoanQuota(career);
  const loanLimit = !domesticLoans && loansUsed >= 2;
  const canEndLoan = career.squad.some(p => p.onLoan && (p.loanOptionFee != null || p.loanBreakFee != null));
  // The rating sort can put hundreds of permanent-only players first.
  // Check the same door as the signing action, before slicing any pages.
  // Keep this separate from the search so typing doesn't repeat every check.
  const loanPool = useMemo(() => {
    if (!browsing || !loansOnly) return null;
    if (loanLimit || squadPlacesUsed(career) >= 30) return new Set<MarketPlayer>();
    return new Set(market.filter(m => !doorRefusal(career, m, 'loan')));
  }, [browsing, loansOnly, loanLimit, career, market]);
  const loanHint = useMemo(() => {
    if (!loanPool || loanPool.size || loanLimit || squadPlacesUsed(career) >= 30) return null;
    // A zero balance and a full squad have different remedies. Quote the
    // cheapest otherwise legal loan, without changing the actual budget.
    const funded = { ...career, budget: Infinity };
    let lowest = Infinity;
    for (const player of market) {
      const fee = loanFeeOf(player);
      if (fee < lowest && !doorRefusal(funded, player, 'loan')) lowest = fee;
    }
    return Number.isFinite(lowest) ? lowest : null;
  }, [career, loanPool, loanLimit, market]);
  const filtered = useMemo(() => {
    if (!browsing) return [];
    const age = AGE_BANDS.find(b => b.id === ageBand) ?? AGE_BANDS[0];
    const price = PRICE_BANDS.find(b => b.id === priceBand) ?? PRICE_BANDS[0];
    const list = named
      .filter(m => !loanPool || loanPool.has(m))
      .filter(m => contractFilter === 'all' || (contractFilter === 'known'
        ? contractRows.has(m) : (contractRows.get(m)?.endYear ?? Infinity) <= summer + Number(contractFilter === 'two')))
      .filter(m => filter === 'ALL' || POS_GROUPS[filter].includes(m.position))
      .filter(m => posExact === 'any' || m.position === posExact)
      .filter(m => m.age >= age.lo && m.age <= age.hi)
      .filter(m => leaguePick === 'any' || sellingLeagues.get(m.club) === leaguePick)
      .filter(m => natPick === 'any' || shownNation(career.eraId, m) === natPick)
      .map(player => ({ player, askingFee: loanPool ? loanFeeOf(player) : listedTransferAsk(player) }))
      .filter(({ askingFee }) => askingFee <= price.max && askingFee <= maxAsk);
    const sorted = [...list];
    if (sortKey === 'rating') sorted.sort((a, b) => b.player.rating - a.player.rating);
    else if (sortKey === 'value') sorted.sort((a, b) => loanPool ? b.askingFee - a.askingFee
      : (b.player.value ?? b.player.price) - (a.player.value ?? a.player.price));
    else if (sortKey === 'young') sorted.sort((a, b) => a.player.age - b.player.age || b.player.rating - a.player.rating);
    else sorted.sort((a, b) => a.askingFee - b.askingFee || b.player.rating - a.player.rating);
    return sorted;
  }, [browsing, named, contractRows, contractFilter, summer, loanPool, filter, posExact, ageBand, priceBand, maxAsk, leaguePick, natPick, sortKey, career.eraId, sellingLeagues]);

  const maxPage = Math.max(0, Math.ceil(filtered.length / MARKET_PAGE_SIZE) - 1);
  const page = Math.min(marketPage, maxPage);
  const start = page * MARKET_PAGE_SIZE;
  const visible = filtered.slice(start, start + MARKET_PAGE_SIZE);
  const hidden = named.length - filtered.length;
  const missing = lookup.active && !named.length;
  const ours = missing ? career.squad.filter(p => lookup.matches(p.name)) : [];
  const away = missing ? (career.loanedOut ?? []).filter(loan => lookup.matches(loan.player.name)) : [];
  const records = useMemo(() => mode === 'buy' && missing && !ours.length && !away.length
    ? playerRecords(career, lookup) : null, [mode, missing, ours.length, away.length, career, lookup]);
  const resetFilters = () => {
    setContractFilter('all'); setLoansOnly(false); setFilter('ALL'); setPosExact('any'); setAgeBand('any'); setPriceBand('any');
    setWageQuotes({}); setMaxAskText(''); setLeaguePick('any'); setNatPick('any');
    setMarketPage(0);
  };
  useLayoutEffect(() => {
    setMarketPage(0);
    if (marketList.current) marketList.current.scrollTop = 0;
  }, [query, loansOnly, filter, posExact, ageBand, priceBand, maxAsk, leaguePick, natPick, sortKey]);
  useLayoutEffect(() => {
    if (marketList.current) marketList.current.scrollTop = 0;
  }, [page]);
  useLayoutEffect(() => {
    if (initialSearch?.mode !== 'buy') return;
    queryField.current?.focus({ preventScroll: true });
    queryField.current?.scrollIntoView?.({ block: 'center' });
  }, [initialSearch]);
  usePlayerSearchReport({
    eraId: career.eraId, phase: 'buy', active: mode === 'buy' && windowOpen && shortlist === false && lookup.active,
    matches: filtered.length, hidden, closed: !windowOpen, onLoan: away.length, page: page + 1,
  });

  const sellable = useMemo(
    () => [...career.squad].sort((a, b) => b.rating - a.rating),
    [career.squad],
  );

  const news = useMemo(() => {
    const items = log.filter(n => newsClub === 'all' || n.from === career.clubName || n.to === career.clubName).reverse();
    if (newsSort === 'fee') items.sort((a, b) => b.fee - a.fee);
    return items;
  }, [log, newsSort, newsClub, career.clubName]);
  const newsLastPage = Math.max(0, Math.ceil(news.length / 50) - 1);
  const newsCurrentPage = Math.min(newsPage, newsLastPage);
  if (newsPage !== newsCurrentPage) setNewsPage(newsCurrentPage);
  const newsRows = news.slice(newsCurrentPage * 50, (newsCurrentPage + 1) * 50);
  useLayoutEffect(() => {
    if (newsPane.current) newsPane.current.scrollTop = 0;
  }, [newsCurrentPage, newsClub, newsSort, career.clubName]);

  const out = career.loanedOut ?? [];

  /* Round 161: the structure travels with every offer button. */
  const schedule = typeof addOnTiming === 'object' || addOnTiming === 'instalment'
    ? transferInstalmentPlan(addOn, typeof addOnTiming === 'object' ? addOnTiming.secondSummer : undefined) : null;
  const dealExtras: DealExtras | undefined =
    addOn > 0 || sellOnPct > 0 || swapId
      ? { addOn: addOn || undefined, sellOnPct: sellOnPct || undefined, swapId: swapId ?? undefined,
          ...(addOn && typeof addOnTiming === 'number' ? { appearanceTrigger: addOnTiming } : {}),
          ...(schedule ? { guaranteedNextSummer: true as const, ...(schedule.second && { secondSummer: schedule.second }) } : {}) }
      : undefined;
  const structureBonus = neg && neg.status === 'open'
    ? dealPackageValue(career, neg.theirAsk, 0, dealExtras)
    : 0;
  const rivalPrice = neg?.rivalBidder ? neg.rivalOffer : null;
  const feeFloor = neg?.sellerMinimum ?? 0;
  const wageReason = neg?.wageStance === undefined ? null : transferApproach(career, neg.player).wageReason;
  const closingLabel = rivalPrice != null ? 'Beat rival' : 'Meet ask';
  const closingBid = !neg ? 0 : rivalPrice != null
    ? Math.max(rivalPrice * 1.06 - structureBonus, neg.theirAsk * 0.97 - structureBonus, feeFloor - structureBonus)
    : Math.max(0.1, neg.theirAsk - structureBonus);

  /* Round 506: the closeness meter, read off the same two functions the
     engine judges with. It reads the whole PACKAGE rather than the cash, so
     adding a sell-on visibly moves the bar. */
  const typedBid = Math.max(0, Math.round((parseFloat(bid) || 0) * 10) / 10);
  const typedPackage = neg && neg.status === 'open' && neg.phase !== 'terms'
    ? dealPackageValue(career, neg.theirAsk, typedBid, dealExtras)
    : 0;
  const typedCloseness = neg && neg.status === 'open' && neg.phase !== 'terms'
    ? transferOfferCloseness(neg, typedPackage)
    : 0;
  const typedVerdict = neg && neg.status === 'open' && neg.phase !== 'terms'
    ? transferOfferVerdict(neg, typedPackage)
    : 'counter';
  /* Round 507 fix: makeOffer runs the beat the rival check BEFORE it asks
     offerVerdict, and returns early when the package does not beat the rival's
     cash. The meter only read offerVerdict, so with a rival ahead it could sit
     on emerald saying "They will take this" about an offer the engine was
     about to refuse, with a 30 percent chance of losing the player outright for
     dithering. The screen has to know about the rival too. */
  const behindRival = !!neg && neg.status === 'open' && neg.phase !== 'terms'
    && !!neg.rivalBidder && neg.rivalOffer !== null && typedBid > 0
    && typedPackage <= neg.rivalOffer;
  const full = squadPlacesUsed(career) >= 30;
  const chosenId = neg?.phase === 'terms' ? neg.agreedExtras?.swapId : swapId;
  const outgoing = chosenId ? career.squad.find(player => player.id === chosenId) : null;
  const quote = outgoing && exchangeQuote(outgoing);
  const cut = quote?.cut ?? 0;
  const needsSwap = (full || !!chosenId) && !quote;
  const swapLine = quote && outgoing && <p className="text-xs text-foreground break-words" role="status">
    {outgoing.name} counts for <strong>{money(quote.value)}</strong> towards the deal. You get no cash back.
    {cut > 0 && <> Set aside <strong>{money(cut)}</strong> for {quote.club}’s {quote.pct}% sell-on.</>}
  </p>;
  const bidTooBig = signingShortfallPence(career, typedBid, cut) > 0;
  const previewCash = typedBid || Math.round(closingBid * 10) / 10;

  /* Round 506: what his side would say to the sheet on the table right now. */
  const minimumLongBonus = want && terms ? longDealBonusFloor(want, terms.years) : 0;
  const minimumLongWage = want && terms ? longDealWageFloor(want, terms) : 0;
  const missingPence = (protectedFee || career.exactTransferCosts === 1 || cut > 0) && neg?.phase === 'terms' && terms
    ? signingShortfallPence(career, (protectedFee?.fee ?? neg.agreedFee ?? 0) + cut, terms.bonus) : 0;
  const shortfall = missingPence > 0 ? 'Over budget' : terms && terms.bonus < minimumLongBonus ? 'Raise the signing bonus'
    : terms && terms.wage < minimumLongWage ? 'Raise the weekly wage' : null;
  const termsClose = want && terms && !shortfall ? termsCloseness(want, terms) : 0;
  /* Round 506: the two tables must speak one language. The first draft of this
     panel only ever said "He will sign this" or a number, so a player who had
     learned the fee meter's five words got two on the second table and was
     never warned he was about to insult the agent, even though termsVerdict
     computes exactly that. The browser walk found it. */
  const termsSay = want && terms && !shortfall ? termsVerdict(want, terms) : 'counter';
  const signOnRoom = neg?.phase === 'terms'
    ? Math.round((career.budget - (protectedFee?.fee ?? neg.agreedFee ?? 0) - cut) * 10) / 10
    : 0;
  /* Round 507 fix: falling back to a cap of 0 was this file inventing a breach.
     wageCap is optional and is only filled by ensureContracts, which loadCareer
     does NOT call, so a save opened straight onto the transfer tab had no cap
     and every wage read as over the ceiling. Every other reader in the repo
     falls back to wageCapFrom(bill), and so does this one now. */
  const bill = Math.round(wageBill(career));
  const cap = wageCapOf(career, bill);
  const room = terms ? wageRoom(bill, cap, terms.wage) : null;
  const roomLine = room ? wageRoomLine(room) : '';

  const offerBtn = (label: string, amount: number, tone: 'safe' | 'risky' | 'close' = 'safe') => (
    <button
      key={label}
      disabled={needsSwap || (cut > 0 && signingShortfallPence(career, Math.round(amount * 10) / 10, cut) > 0)}
      onClick={() => onOffer(Math.round(amount * 10) / 10, dealExtras)}
      className={cn(
        'min-h-11 px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all disabled:opacity-50',
        tone === 'close' && 'bg-primary text-primary-foreground border-primary hover:opacity-90',
        tone === 'safe' && 'bg-card border-border text-foreground hover:border-primary',
        tone === 'risky' && 'bg-card border-yellow-500/40 text-yellow-400 hover:border-yellow-400',
      )}
    >
      {label} · {money(Math.round(amount * 10) / 10)}
    </button>
  );

  const swapPool = useMemo(
    () => neg?.status === 'open' && neg.phase !== 'terms' ? career.squad
      .filter(p => !exchangeRefusal(career, neg.player, p))
      .sort((a, b) => sellValue(b) - sellValue(a)) : [],
    [career, neg],
  );

  if (shortlist !== false && onCommitRecruitment) {
    const close = () => {
      setShortlist(false);
      requestAnimationFrame(() => {
        const place = marketPlace.current, list = marketList.current;
        marketPlace.current = null;
        if (place && list) list.scrollTop = place.top;
        const rowSave = place && list ? [...list.querySelectorAll<HTMLButtonElement>('button[aria-label]')].find(b => b.getAttribute('aria-label') === `Save ${place.name}`) : undefined;
        (rowSave ?? (shortlistOpener.current?.isConnected ? shortlistOpener.current : document.querySelector<HTMLButtonElement>('[data-cm-shortlist-open]')))?.focus({ preventScroll: true });
      });
    };
    return <Suspense fallback={<div className="space-y-2"><p role="status">Opening shortlist...</p><button className="min-h-11 min-w-11 px-3 rounded-lg border" onClick={close}>Back</button></div>}>
      <RecruitmentBoard career={career} market={market} initial={shortlist || undefined} onCommit={onCommitRecruitment} onBack={close}
        onFree={onSignFreeAgent && (name => {
          setMode('free'); setFreeSearch(name); marketPlace.current = null; setShortlist(false);
        })} onFind={player => {
        setMode('buy'); resetFilters(); setQuery(player.name);
        marketPlace.current = null;
        close();
      }} />
    </Suspense>;
  }

  return (
    <div className="space-y-4">
      {/* Window status + budget */}
      <div className={cn(
        'rounded-xl border p-3 items-center',
        domesticLoans ? 'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2' : 'flex justify-between',
        windowOpen ? 'border-primary/40 bg-primary/10' : 'border-border bg-card',
      )}>
        <div>
          <div className="text-xs font-bold text-foreground">
            {windowOpen
              ? career.transferWindow === 'summer' ? '☀️ Summer window OPEN' : '❄️ January window OPEN'
              : '🔒 Transfer window closed'}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {windowOpen
              ? `${marketDate ? career.calendar[career.week]?.marketClose ? `Deadline day · ${marketDate} · Finish deals before closing` : `Open through ${marketDate}` : (career.windowWeeksLeft ?? 1) <= 1 ? 'DEADLINE: shuts after your next match' : `${career.windowWeeksLeft} match weeks until the deadline`} · offers can arrive any week${domesticLoans ? '' : loansUsed > 2 ? ` · ${loansUsed} existing loans` : ` · loans used ${loansUsed}/2`}`
              : 'Reopens in January / next summer · open Free agents here to sign without a window'}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider">Budget</div>
          <div className="text-lg font-bold font-display text-gold">{money(career.budget)}</div>
        </div>
        {domesticLoans && (
          <p data-domestic-loans aria-live="polite" className="col-span-2 border-t border-border pt-2 text-xs font-medium leading-5 text-foreground tabular-nums">
            {`Domestic loans ${domesticLoans.active.length}/2 now, ${domesticLoans.total}/4 this season`}
          </p>
        )}
      </div>

      {foreignSlots && <ForeignPlaces career={career} slots={foreignSlots} />}
      {/* Round 71: live negotiation table */}
      {europeanPlaces && (mode === 'buy' || mode === 'free' || neg?.status === 'open') && <p className="rounded-lg border border-border p-2 text-xs">{europeanPlaces} Manage places in Cups, Champions League.</p>}
      {neg && (
        <div ref={dealCard} className={cn(
          'rounded-xl border p-3',
          neg.status === 'agreed' ? 'border-emerald-500/50 bg-emerald-500/10'
            : neg.status === 'open' ? 'border-gold/50 bg-gold/5'
            : 'border-red-500/40 bg-red-500/5',
          /* Round 927: one pulse for a deal that lands, one shake for one that
             is lost. The card is a plain wrapper, so no control inherits a
             filled animation, and both touch only shadow or transform, so the
             box is the same size with the class as without it. */
          landed && 'cm-win-pulse',
          stung && 'cm-loss-shake',
        )} data-testid="cm-deal-card" data-deal-moment={dealMoment ? dealMoment.status : undefined} data-cm-buyback-terms={buybackTermsId}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Handshake className="w-3.5 h-3.5" />
              {/* The slam sits on the two status words alone and grows from its
                  left edge, so at 1.6 scale it stays inside the card on a 320
                  phone whatever the length of the name beside it. */}
              <span>
                <span ref={termsHeading} tabIndex={-1}
                  data-testid="cm-deal-status" className={cn('inline-block origin-left', landed && 'cm-slam')}>
                  {neg.status === 'open'
                    ? (neg.phase === 'terms' ? 'Personal terms' : 'Negotiating')
                    : neg.status === 'agreed' ? 'DEAL DONE' : neg.status === 'hijacked' ? 'HIJACKED' : 'DEAL COLLAPSED'}
                </span>: {neg.player.name}
              </span>
            </div>
            <span className={cn('text-sm font-bold font-display', ratingTint(neg.player.rating))}>{neg.player.rating}</span>
          </div>
          <div className="text-[10px] text-muted-foreground mb-1.5">
            {neg.player.club} · {neg.player.position} · {neg.player.age}y · {valuationLine(career, neg.player)}
          </div>
          {neg.status === 'open' && ((neg.phase !== 'terms' && feeFloor > 0) || wageReason) && (
            <div className="space-y-1 text-xs text-muted-foreground mb-2">
              {neg.phase !== 'terms' && feeFloor > 0 && <p>Minimum package {money(feeFloor)}. {transferApproach(career, neg.player).sellerReason}</p>}
              {wageReason && <p>{wageReason}</p>}
            </div>
          )}

          {/* Round 927: the slip. Who, from where, for how much and with what
              on top, every figure read straight off the negotiation the save
              holds. It is always here on an agreed deal; only the rise is the
              moment's, so the card has one shape either way. */}
          {neg.status === 'agreed' && typeof neg.agreedFee === 'number' && (
            <div
              data-testid="cm-deal-slip"
              className={cn('text-[11px] text-foreground mb-1.5', landed && 'cm-rise')}
              style={landed ? { animationDelay: revealDelay(0, 0.3) } : undefined}
            >
              {neg.player.name} signs from {neg.player.club} for{' '}
              <span data-testid="cm-deal-fee" className="font-bold text-gold">{money(neg.agreedFee)}</span>
              {slipExtras.map(x => `, ${x}`).join('')}.
              {neg.agreedExtras?.guaranteedNextSummer && typeof neg.agreedExtras.addOn === 'number' && <p>Guaranteed transfer fee totals {money(neg.agreedFee + neg.agreedExtras.addOn)}. Wages and the signing bonus are separate.</p>}
            </div>
          )}

          {neg.status === 'open' && neg.phase !== 'terms' && (
            <>
              <div className="flex items-center gap-3 text-[11px] mb-1">
                <span className="text-foreground">Their ask: <span className="font-bold text-gold">{money(neg.theirAsk)}</span></span>
                {neg.myOffer !== null && <span className="text-muted-foreground">Your last: {money(neg.myOffer)}</span>}
                <span className="text-muted-foreground ml-auto" title="Rounds they will keep talking. Every offer costs one, an insult costs two.">
                  {'●'.repeat(Math.max(0, neg.patience))}{'○'.repeat(Math.max(0, 5 - neg.patience))}
                </span>
              </div>
              {neg.rivalBidder && neg.rivalOffer !== null && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-[10px] text-red-400 font-bold mb-1.5">
                  ⚔️ Bidding war: {neg.rivalBidder} at {money(neg.rivalOffer)}
                </div>
              )}
              <p className="text-[11px] italic text-muted-foreground mb-2">"{neg.note}"</p>

              {/* Round 161: structure the deal. His words: "true negations not
                  just 3 buttons that say haggle... add ons and u can swap
                  players plus money". Everything below rides on top of
                  whichever cash button you press. */}
              <div className="rounded-lg border border-border/60 bg-background/40 p-2 mb-2 space-y-1.5">
                <div role="group" aria-label="Transfer add-ons" className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider w-14 shrink-0">Add-ons</span>
                  {[0, 2, 5, 10].map(a => (
                    <button
                      key={a}
                      aria-pressed={addOn === a}
                      onClick={() => {
                        setAddOn(a);
                        if (!a) setAddOnTiming('summer');
                        else if (typeof addOnTiming === 'object' && a !== addOn) setAddOnTiming({secondSummer: a / 2});
                      }}
                      className={cn('min-h-11 min-w-11 px-2 py-0.5 rounded text-xs font-bold border transition-all',
                        addOn === a ? 'bg-primary/15 border-primary text-primary' : 'border-border text-muted-foreground hover:border-primary/50')}
                    >
                      {a === 0 ? 'None' : money(a)}
                    </button>
                  ))}
                </div>
                {addOn > 0 && <AppearanceFeeOffer career={career} amount={addOn} timing={addOnTiming}
                  cash={previewCash} offerLabel={typedBid ? 'Your bid' : closingLabel}
                  onChange={setAddOnTiming} />}
                {schedule && (!bid.trim() || typedBid > 0) && previewCash > 0 && previewCash + cut <= career.budget && (
                  <SummerBudgetForecast career={cut ? { ...career, budget: afterTransferCost(career, cut) } : career}
                    offer={{ cashNow: previewCash, guaranteedNextSummer: schedule.first,
                    ...(schedule.second && { secondSummer: schedule.second }) }} />
                )}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider w-14 shrink-0">Sell-on</span>
                  {[0, 10, 20, 30].map(s => (
                    <button
                      key={s}
                      onClick={() => setSellOnPct(s)}
                      className={cn('px-2 py-0.5 rounded text-[9px] font-bold border transition-all',
                        sellOnPct === s ? 'bg-primary/15 border-primary text-primary' : 'border-border text-muted-foreground hover:border-primary/50')}
                    >
                      {s === 0 ? 'None' : `${s}%`}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider w-14 shrink-0">Swap</span>
                  <ClubSelect
                    value={swapId ?? ''}
                    onChange={e => setSwapId(e.target.value || null)}
                    inline
                    aria-label="Part exchange player"
                  >
                    <option value="">{full ? 'Choose a player' : 'No part exchange'}</option>
                    {swapPool.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.rating}, {money(exchangeQuote(p)!.value)})</option>
                    ))}
                  </ClubSelect>
                </div>
                {needsSwap && <p role="status" className="text-xs text-yellow-400">
                  {swapPool.length ? 'Pick a player to swap before you bid.' : 'No eligible swap. Make room in your squad first.'}
                </p>}
                {swapLine}
                {structureBonus > 0 && (
                  <div className="text-[9px] text-muted-foreground">
                    The seller values these extras at <span className="text-gold font-bold">{money(structureBonus)}</span> on top of your cash offer.
                    {addOn > 0 && addOnTiming === 'summer' && ' The performance bonus is reviewed in summer.'}
                    {sellOnPct > 0 && ' The selling club takes its cut when you resell him.'}
                  </div>
                )}
              </div>

              {/* Round 506: his "YOU type the bid", with the closeness meter
                  above it. The bar reads the whole package, so pressing a
                  sell-on chip moves it without a penny changing hands, and it
                  is the engine's own dealCloseness rather than a second
                  opinion written for the screen. */}
              <div className="rounded-lg border border-border/60 bg-background/40 p-2 mb-2 space-y-1.5" data-deal-desk>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider">How close you are</span>
                  <span className={cn('text-[10px] font-bold',
                    behindRival ? 'text-red-400'
                      : typedVerdict === 'agreed' ? 'text-emerald-400'
                      : typedVerdict === 'walkout' ? 'text-red-400'
                      : typedVerdict === 'insulted' ? 'text-yellow-400' : 'text-foreground',
                  )}>
                    {needsSwap ? 'Pick a player' : bidTooBig ? 'Over budget' : typedBid <= 0 ? 'Name your price'
                      : behindRival ? `${neg.rivalBidder} are still ahead`
                      : typedVerdict === 'agreed' ? 'They will take this'
                      : typedVerdict === 'walkout' ? 'They will end the talks'
                      : typedVerdict === 'insulted' ? 'They will be insulted'
                      : `${typedCloseness} of 100`}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-secondary overflow-hidden" role="presentation">
                  <div
                    className={cn('h-full rounded-full transition-all',
                      behindRival ? 'bg-red-500'
                        : typedVerdict === 'agreed' ? 'bg-emerald-500'
                        : typedVerdict === 'walkout' ? 'bg-red-500'
                        : typedVerdict === 'insulted' ? 'bg-yellow-500' : 'bg-primary',
                    )}
                    style={{ width: `${typedBid <= 0 ? 0 : Math.max(3, typedCloseness)}%` }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider w-14 shrink-0">Your bid</span>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.5}
                    value={bid}
                    onChange={e => setBid(e.target.value)}
                    placeholder={`${Math.round(neg.theirAsk * 10) / 10}`}
                    aria-label="Your bid in millions"
                    className="h-7 flex-1 text-[11px]"
                  />
                  <span className="text-[9px] text-muted-foreground">m</span>
                  <button
                    onClick={() => { onOffer(typedBid, dealExtras); setBid(''); }}
                    disabled={typedBid <= 0 || bidTooBig || needsSwap}
                    className={cn('px-2.5 py-1.5 rounded-lg text-[10px] font-bold border transition-all',
                      typedBid > 0 && !bidTooBig && !needsSwap
                        ? 'bg-primary text-primary-foreground border-primary hover:opacity-90'
                        : 'bg-card border-border text-muted-foreground opacity-50 cursor-not-allowed')}
                  >
                    Offer it
                  </button>
                </div>
                {bidTooBig && (
                  <div className="text-[9px] text-red-400">
                    {cut ? `You have ${money(Math.max(0, career.budget - cut))} left to bid after the sell-on.` : `That is more than the ${money(career.budget)} you have.`}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {offerBtn('Lowball', neg.theirAsk * 0.72, 'risky')}
                {offerBtn('Haggle', neg.theirAsk * 0.88)}
                {neg.myOffer !== null && offerBtn('Split it', (neg.theirAsk + neg.myOffer) / 2)}
                {offerBtn(closingLabel, closingBid, 'close')}
                <button
                  onClick={onWalk}
                  className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-border bg-card text-muted-foreground hover:text-foreground transition-all"
                >
                  Walk away
                </button>
              </div>
            </>
          )}

          {/* Round 506: the second table. His "then personal terms: length,
              wages, add ons, role promises, everything". A fee being agreed
              used to sign the player on a hard coded four year deal at a wage
              the manager was never shown. The rung you pick here goes into
              Round 127's ladder, so if you then leave him out he knows. */}
          {neg.status === 'open' && neg.phase === 'terms' && want && terms && (
            <>
              <p className="text-[11px] italic text-muted-foreground mb-2">"{neg.terms?.note}"</p>
              {buybackTermsId && <p className="mb-2 rounded-md border border-border p-2 text-xs">
                The buyback fee is fixed. Your club pays the fee and signing bonus if he signs.
              </p>}
              {neg.agreedExtras?.appearanceTrigger && <p className="mb-2 rounded-md border border-border p-2 text-xs">
                {money(neg.agreedFee ?? 0)} transfer fee at signing. {money(neg.agreedExtras.addOn ?? 0)} more if {neg.player.name} makes {neg.agreedExtras.appearanceTrigger} league appearances for {career.clubName}.
                {' '}Maximum transfer fee {money((neg.agreedFee ?? 0) + (neg.agreedExtras.addOn ?? 0))}. His signing bonus and wages are separate.
              </p>}
              {swapLine}
              {agreedPlan && typeof neg.agreedFee === 'number' && <p className="mb-2 rounded-md border border-border p-2 text-xs">
                {money(neg.agreedFee)} at signing and {money(agreedPlan.first)} due to {neg.player.club} at the start of season {career.season + 1}.
                {!!agreedPlan.second && <> Another {money(agreedPlan.second)} is due at the start of season {career.season + 2}.</>}
                {' '}Guaranteed transfer fee totals {money(neg.agreedFee + agreedPlan.amount)}. Wages and the signing bonus are separate.
              </p>}
              <div className="flex items-center gap-3 text-[11px] mb-1.5">
                <span className="text-foreground">Fee agreed: <span className="font-bold text-gold">{money(protectedFee?.fee ?? neg.agreedFee ?? 0)}</span></span>
                <span className="text-muted-foreground ml-auto" title="Rounds his agent will keep talking.">
                  {'●'.repeat(Math.max(0, neg.terms?.patience ?? 0))}{'○'.repeat(Math.max(0, 3 - (neg.terms?.patience ?? 0)))}
                </span>
              </div>

              {sellBack && <div className="mb-3 rounded-lg border border-border bg-card p-2 text-xs [overflow-wrap:anywhere]" data-cm-sell-back-quote>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
                  <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={!!protectedFee}
                    onChange={e => { setSellBackKey(e.target.checked ? sellBack.key : undefined); setSellBackError(undefined); }} />
                  Add a sell-back for {money(sellBack.premium)}
                </label>
                <p>Sell him back to {sellBack.seller} for {money(sellBack.price)} in the summer of season {sellBack.season}. You decide.</p>
                <p className="mt-1 text-muted-foreground">The extra fee is non-refundable. He has to agree, and {sellBack.seller} need room and funds.</p>
                {!sellBack.willing && <p className="mt-1 font-semibold text-gold">He wouldn’t go back right now.</p>}
                {protectedFee && <p className="mt-2 font-bold" aria-live="polite">Due if he signs, including bonus · {money(protectedFee.fee + terms.bonus)}</p>}
                {sellBackError === sellBack.key && <p className="mt-1 text-red-400" role="alert">We couldn’t save this offer. Check the latest terms and your budget.</p>}
              </div>}

              <div className="rounded-lg border border-border/60 bg-background/40 p-2 mb-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider">He is asking</span>
                  <span className="text-[10px] text-foreground font-bold">
                    {want.years}y · {want.wage}k/w · {money(want.bonus)} on · {ROLE_INFO[want.role].label}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground w-14 shrink-0">Length</span>
                  {termLengths.map(y => (
                    <button
                      key={y}
                      aria-pressed={terms.years === y}
                      onClick={() => {
                        const bonus = minimumLongBonus > 0 && terms.bonus === minimumLongBonus ? want.bonus : terms.bonus;
                        setTerms({ ...terms, years: y, bonus: Math.max(bonus, longDealBonusFloor(want, y)) });
                      }}
                      className={cn('min-h-11 min-w-11 px-2 py-0.5 rounded text-xs font-bold border transition-all',
                        terms.years === y ? 'bg-primary/15 border-primary text-primary' : 'border-border text-muted-foreground hover:border-primary/50')}
                    >
                      {y}y
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground w-14 shrink-0">Wage</span>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={5}
                    value={wageText}
                    onChange={e => {
                      const raw = e.target.value;
                      setWageText(raw);
                      const n = Math.round(parseFloat(raw));
                      if (Number.isFinite(n) && n >= 1) setTerms({ ...terms, wage: n });
                    }}
                    onBlur={() => setWageText(String(terms.wage))}
                    aria-label="Weekly wage in thousands"
                    className="h-11 min-w-0 flex-1 text-base md:text-sm"
                  />
                  <span className="text-[9px] text-muted-foreground">k/w</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground w-14 shrink-0">Signing on</span>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    value={terms.bonus}
                    onChange={e => setTerms({ ...terms, bonus: Math.max(0, Math.round((parseFloat(e.target.value) || 0) * 10) / 10) })}
                    aria-label="Signing bonus in millions"
                    className="h-11 min-w-0 flex-1 text-base md:text-sm"
                  />
                  <span className="text-[9px] text-muted-foreground">m</span>
                </div>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border p-2 text-xs">
                  <input type="checkbox" checked={terms.grantReleaseClause === true}
                    onChange={event => {
                      const enabled = event.target.checked;
                      const wage = signingWageTarget(want, enabled);
                      setTerms({ ...terms, grantReleaseClause: enabled ? true : undefined, wage });
                      setWageText(String(wage));
                    }} />
                  <span>Grant a {money(signingReleasePrice(neg.player))} release clause
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      The agent accepts {signingWageTarget(want, true)}k a week with this clause. You must accept a bid that meets it.
                    </span>
                  </span>
                </label>
                {minimumLongBonus > 0 && <div className="rounded-md bg-secondary/50 p-2 text-xs">
                  <p>{!standardLengths.includes(terms.years) && 'Extended offer. '}The agent wants at least {money(minimumLongBonus)} up front
                    {' '}and {minimumLongWage}k a week for {terms.years} years.</p>
                  <CommitmentEstimate career={career} age={neg.player.age} years={terms.years} wage={terms.wage} bonus={terms.bonus} />
                </div>}

                <div className="flex items-start gap-1.5 flex-wrap">
                  <span className="text-[11px] text-muted-foreground w-14 shrink-0 pt-0.5">Role</span>
                  <div className="flex flex-wrap gap-1 flex-1">
                    {(ROLE_LADDER as SquadRole[]).map(r => (
                      <button
                        key={r}
                        onClick={() => setTerms({ ...terms, role: r })}
                        title={ROLE_INFO[r].promise}
                        className={cn('min-h-11 min-w-11 px-2 py-1 rounded text-xs font-bold border transition-all',
                          terms.role === r ? 'bg-primary/15 border-primary text-primary' : 'border-border text-muted-foreground hover:border-primary/50')}
                      >
                        {ROLE_INFO[r].emoji} {ROLE_INFO[r].label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="text-[9px] text-muted-foreground">
                  {ROLE_INFO[terms.role].promise} Going back on it later costs you six weeks of his wage a rung.
                </div>

                {missingPence > 0 && (
                  <p role="status" className="text-xs text-red-400">
                    You&apos;re {currencySymbol(career)}{(missingPence / 100).toLocaleString('en-GB', { maximumFractionDigits: 2 })} short for the fee{cut > 0 && ', sell-on'} and bonus.
                  </p>
                )}
                {!protectedFee && career.exactTransferCosts !== 1 && !cut && terms.bonus > signOnRoom && (
                  <div className="text-[9px] text-red-400">
                    The fee and this bonus come to more than the budget. You have {money(Math.max(0, signOnRoom))} left after the fee.
                  </div>
                )}
                {roomLine !== '' && <div className="text-[9px] text-yellow-400">{roomLine}</div>}
              </div>

              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[9px] text-muted-foreground uppercase tracking-wider">How he reads it</span>
                <span className={cn('text-[10px] font-bold',
                  shortfall ? 'text-yellow-400' : termsSay === 'agreed' ? 'text-emerald-400'
                    : termsSay === 'walkout' ? 'text-red-400'
                    : termsSay === 'insulted' ? 'text-yellow-400' : 'text-foreground',
                )}>
                  {shortfall ?? (termsSay === 'agreed' ? 'He will sign this'
                    : termsSay === 'walkout' ? 'His agent will end the meeting'
                    : termsSay === 'insulted' ? 'He will be insulted'
                    : `${termsClose} of 100`)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-secondary overflow-hidden mb-2" role="presentation">
                <div
                  className={cn('h-full rounded-full transition-all',
                    termsSay === 'agreed' ? 'bg-emerald-500'
                      : termsSay === 'walkout' ? 'bg-red-500'
                      : termsSay === 'insulted' ? 'bg-yellow-500' : 'bg-primary',
                  )}
                  style={{ width: `${Math.max(3, termsClose)}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => {
                    if (!protectedFee) return onProposeTerms(terms);
                    const ok = onCommitSale?.(now => now === career ? offerTermsWithSellBack(now, terms, protectedFee.key) : null);
                    setSellBackError(ok ? undefined : protectedFee.key);
                    if (ok && termsSay === 'agreed') setSellBackKey(undefined);
                  }}
                  disabled={!!shortfall || !termLengths.includes(terms.years)}
                  className="min-h-11 px-2.5 py-2 rounded-lg text-xs font-bold bg-primary text-primary-foreground border border-primary hover:opacity-90 transition-all disabled:opacity-40"
                >
                  Put it to him
                </button>
                <button
                  /* Round 507: the wage box has its own text state, so every
                     path that changes terms from outside the input has to sync
                     it. This one did not, so pressing the button after typing a
                     number left the box showing what you typed while the deal
                     was proposed and signed at his figure: the screen said 80k
                     and the contract said 120k. */
                  onClick={() => { setTerms({ ...want }); setWageText(String(want.wage)); }}
                  className="min-h-11 px-2.5 py-2 rounded-lg text-xs font-bold border border-border bg-card text-foreground hover:border-primary transition-all"
                >
                  Give him what he wants
                </button>
                <button
                  onClick={onWalk}
                  className="min-h-11 px-2.5 py-2 rounded-lg text-xs font-bold border border-border bg-card text-muted-foreground hover:text-foreground transition-all"
                >
                  Walk away
                </button>
              </div>
            </>
          )}

          {neg.status !== 'open' && (
            <>
              <p className="text-[11px] italic text-muted-foreground mb-2">"{neg.note}"</p>
              <button
                onClick={onDismissNegotiation}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-secondary text-foreground hover:bg-secondary/70 transition-all"
              >
                {neg.status === 'agreed' ? 'Back to the market' : 'Close'}
              </button>
            </>
          )}
        </div>
      )}

      {/* Round 927: the ledger under a done deal. This list only ever showed
          with the window shut, which is the one time no row can arrive, so a
          new row had nowhere to be seen landing. Under the card it is the
          receipt: the latest few rows, the ones this deal wrote ticking in. */}
      {neg && neg.status === 'agreed' && windowOpen && (
        <ClosedWindowBusiness career={career} tail={4} freshFrom={landed && dealMoment ? dealMoment.freshFrom : null} />
      )}

      {/* AI headlines */}
      {career.aiHeadlines.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <Newspaper className="w-3 h-3" /> Around the league
          </div>
          {career.aiHeadlines.map((h, i) => (
            <p key={i} className="text-xs text-foreground py-0.5">📰 {h}</p>
          ))}
        </div>
      )}

      <BuybackOptionsCard options={buybacks} money={money} onTalk={openBuyback} />
      {onCommitSale && <SellBackDesk career={career} commit={onCommitSale} />}

      {onCommitRecruitment && <button data-cm-shortlist-open className="min-h-11 min-w-11 w-full rounded-lg border border-border px-3 text-sm font-bold" onClick={e => { shortlistOpener.current = e.currentTarget; marketPlace.current = null; setShortlist(null); }}>Shortlist</button>}

      {/* Mode toggle */}
      <div role="group" aria-label="Transfer sections" className={cn('grid gap-1.5', onSignFreeAgent ? 'grid-cols-2 sm:grid-cols-4 [&>button]:min-h-11' : 'grid-cols-3')}>
        <button
          onClick={() => setMode('buy')}
          className={cn('rounded-lg border py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
            mode === 'buy' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary')}
        >
          <ArrowDownToLine className="w-3.5 h-3.5" /> Buy
        </button>
        {onSignFreeAgent && (
          <button
            type="button"
            onClick={() => { setFreeSearch(''); setMode('free'); }}
            aria-pressed={mode === 'free'}
            className={cn('rounded-lg border py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
              mode === 'free' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary')}
          >
            <Handshake className="w-3.5 h-3.5" /> Free agents ({(career.freeAgents ?? []).length})
          </button>
        )}
        <button
          ref={sellTab}
          onClick={() => setMode('sell')}
          className={cn('rounded-lg border py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
            mode === 'sell' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary')}
        >
          <ArrowUpFromLine className="w-3.5 h-3.5" /> Sell
          {bids.length > 0 && <span className="ml-0.5 text-[9px] bg-gold text-background rounded-full px-1.5 py-0.5 font-bold">{bids.length}</span>}
        </button>
        <button
          onClick={() => setMode('news')}
          className={cn('rounded-lg border py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all',
            mode === 'news' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:border-primary')}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Latest
        </button>
      </div>

      {onExtendLoan && (mode === 'buy' || mode === 'sell') && (
        <LoanExtensionCard key={mode} career={career} onRequest={onExtendLoan} />
      )}

      {mode === 'buy' && <LoanPermit career={career} />}
      {returns.length > 0 && (
        <section aria-label="Loan returns" className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
          <h3 className="font-semibold">Loan returns</h3>
          <ul className="divide-y divide-border">
            {returns.map(loan => {
              const home = loan.parent === career.clubName;
              const pending = !home && !career.squad.some(p => p.name === loan.name && p.openingLoan);
              return (
                <li key={loan.name} className="flex items-baseline gap-3 py-2">
                  <time dateTime={loan.endDate} className="w-12 shrink-0 font-medium tabular-nums">
                    {new Date(loan.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}
                  </time>
                  <div className="min-w-0">
                    <span className="font-medium">{loan.name}</span>
                    <p className="text-muted-foreground">{home ? 'Back from ' + loan.club : 'Returns to ' + loan.parent}</p>
                    {pending && <p className="mt-1 text-gold">{januarySpotNotice(career)}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          {career.squad.length >= 30 && (
            <p className="leading-relaxed text-muted-foreground">
              {returns.some(l => l.parent === career.clubName)
                ? 'Players can come back to a full squad. Get below 30 before you sign someone.'
                : 'You have ' + career.squad.length + ' players. You can sign someone once you’re below 30.'}
            </p>
          )}
        </section>
      )}

      {mode === 'buy' && (windowOpen ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed={loansOnly} onClick={() => { setWageQuotes({}); setLoansOnly(value => !value); }}
              className={cn('min-h-11 rounded-lg border px-3 text-xs font-bold', loansOnly
                ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card text-foreground')}>
              Loans only
            </button>
            <p role="status" className="min-w-[9rem] flex-1 text-xs leading-relaxed text-muted-foreground">
              {loanLimit
                ? canEndLoan ? 'No loan spots left. Open Sell to check buy options and early returns.'
                  : 'No loan spots left. Wait until fewer than two players are on loan here.'
                : squadPlacesUsed(career) >= 30 ? januarySpotNotice(career) ?? 'Your squad is full. Make room before borrowing a player.'
                : loanHint !== null ? `You have ${money(career.budget)}. The cheapest available loan costs ${money(loanHint)}.`
                : domesticLoans && domesticLoans.total >= 4 ? 'All four domestic loans used. Try clubs outside the English leagues.'
                : domesticLoans && domesticLoans.active.length >= 2 ? 'Both domestic spots are taken. You can still look abroad.'
                : domesticLoans && domesticLoans.active.length === 1 ? 'One domestic spot left. Try a different club for your next loan.'
                : career.managerLoanSquads === 1 && loansOnly ? 'Pick your share of the weekly wage. Pay less each week for a higher fee up front.'
                : career.managerLoanSquads === 1 ? 'Turn on Loans only to see who’s available and split wages.'
                : loansOnly ? 'Select a loan fee to borrow a player for the rest of the season.'
                : 'See who you can borrow, including players further down the list.'}
            </p>
          </div>
          <div className="flex gap-1.5 flex-wrap items-center">
            {(['ALL', 'GK', 'DEF', 'MID', 'ATT'] as PosFilter[]).map(f => (
              <button
                key={f}
                onClick={() => { setFilter(f); setPosExact('any'); }}
                className={cn('min-h-11 min-w-11 px-2.5 py-1 rounded-full border text-xs font-bold transition-all',
                  filter === f && posExact === 'any' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary')}
              >
                {f}
              </button>
            ))}
            {/* Round 161: exact positions, "not just attack but left and
                right wing and such". Picking one overrides the group chip. */}
            <ClubSelect
              value={posExact}
              onChange={e => { setPosExact(e.target.value as 'any' | Position); if (e.target.value !== 'any') setFilter('ALL'); }}
              pill
              aria-label="Exact position"
            >
              <option value="any">Exact position…</option>
              {EXACT_POSITIONS.map(p => <option key={p} value={p}>{p}</option>)}
            </ClubSelect>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            <ClubSelect
              value={ageBand}
              onChange={e => setAgeBand(e.target.value as (typeof AGE_BANDS)[number]['id'])}
              aria-label="Age range"
            >
              {AGE_BANDS.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
            </ClubSelect>
            <ClubSelect
              value={priceBand}
              onChange={e => { setPriceBand(e.target.value as (typeof PRICE_BANDS)[number]['id']); setMaxAskText(''); }}
              aria-label="Price range"
            >
              {PRICE_BANDS.map(b => <option key={b.id} value={b.id}>{b.label}</option>)}
            </ClubSelect>
            <ClubSelect
              value={leaguePick}
              onChange={e => setLeaguePick(e.target.value)}
              aria-label="Selling league"
            >
              <option value="any">Any league</option>
              {marketLeagues.map(l => <option key={l} value={l}>{l}</option>)}
            </ClubSelect>
            <ClubSelect
              value={natPick}
              onChange={e => setNatPick(e.target.value)}
              aria-label="Nationality"
              data-nat-filter
            >
              <option value="any">Any nation</option>
              {/* Round 453: up to 132 nations in one dropdown, so each sits
                  under its confederation, busiest first inside the group. */}
              {groupByConfederation(marketNations, ([nat]) => nat).map(g => (
                <optgroup key={g.conf} label={g.label}>
                  {g.items.map(([nat, n]) => <option key={nat} value={nat}>{nat} ({n})</option>)}
                </optgroup>
              ))}
            </ClubSelect>
            {(contractRows.size > 0 || contractFilter !== 'all') && <ClubSelect
              aria-label="Contract ending" value={contractFilter}
              onChange={e => { setContractFilter(e.target.value); setMarketPage(0); }}>
              <option value="all">All contracts</option>
              <option value="last">Final year</option>
              <option value="two">Last 2 years</option>
              <option value="known">Known terms</option>
            </ClubSelect>}
            <ClubSelect
              value={sortKey}
              onChange={e => setSortKey(e.target.value as SortKey)}
              aria-label="Sort players"
            >
              <option value="rating">Best first</option>
              <option value="value">Priciest first</option>
              <option value="young">Youngest first</option>
              <option value="cheap">Cheapest first</option>
            </ClubSelect>
          </div>
          <div>
            <label htmlFor="cm-market-max-ask" className="block text-xs font-bold text-foreground mb-1">
              {loansOnly ? 'Maximum loan fee' : 'Maximum asking price'} ({currencySymbol(career)}m)
            </label>
            <Input
              id="cm-market-max-ask"
              type="text"
              inputMode="decimal"
              value={maxAskText}
              onChange={e => { setMaxAskText(e.target.value); setPriceBand('any'); }}
              aria-invalid={maxAskInvalid || undefined}
              aria-describedby="cm-market-max-ask-note"
              placeholder={loansOnly ? 'Any loan fee' : 'Any asking price'}
              className="min-h-11 bg-card border-border text-base"
            />
            <p id="cm-market-max-ask-note" className="min-h-4 text-xs text-muted-foreground">
              {maxAskInvalid ? 'Enter a valid amount. No custom ceiling applied.' : 'Blank means no custom ceiling.'}
            </p>
          </div>
          <Input
            ref={queryField}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search player or club…"
            aria-label="Search player or club"
            className="min-h-11 bg-card border-border text-base"
          />
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <p aria-live="polite" aria-atomic="true" className="mr-auto text-muted-foreground">
              {!visible.length ? '0 results' : visible.length === 1 ? `${start + 1} of ${filtered.length}`
                : `${start + 1} to ${start + visible.length} of ${filtered.length}`}
              {!!hidden && ` · ${hidden} hidden by filters`}
            </p>
            {hidden > 0 && <button type="button" className="min-h-11 px-2 font-semibold text-primary"
              onClick={() => { resetFilters(); queryField.current?.focus(); }}>Clear filters</button>}
            {query && <button type="button" className="min-h-11 px-2 font-semibold text-primary"
              onClick={() => { setQuery(''); queryField.current?.focus(); }}>Clear search</button>}
            {maxPage > 0 && <nav aria-label="Market results" className="flex items-center gap-2">
              <button type="button" aria-label="Previous players" disabled={!page}
                className="min-h-11 rounded-lg border border-border px-3 font-semibold disabled:opacity-50"
                onClick={() => setMarketPage(page - 1)}>Previous</button>
              <button type="button" aria-label="Next players" disabled={page === maxPage}
                className="min-h-11 rounded-lg border border-border px-3 font-semibold disabled:opacity-50"
                onClick={() => setMarketPage(page + 1)}>Next</button>
            </nav>}
          </div>
          {contractFilter !== 'all' && <p className="text-xs text-muted-foreground">
            Only deals with a known end season. Clubs can still renew. Save a player to follow his deal.
          </p>}
          <WorkPermit career={career} players={visible.map(o => o.player)} />
          <div ref={marketList} className="bg-card border border-border rounded-xl p-2 max-h-96 overflow-y-auto">
            {visible.map(({ player: m }) => {
              const approach = transferApproach(career, m);
              const term = contractRows.get(m);
              const positionNote = career.historicalGermanPyramid === 1 && career.startYear
                ? historicGermanData?.germanPositionNote(career.startYear, m.worldRosterKey) : undefined;
              const packageQuote = buyoutPackage(m, career.season);
              const clause = packageQuote?.total ?? null;
              const recent = m.joinedThisSeason ? joinedThisSeasonRefusal(career, m) : null;
              const saleIssue = approach.refusal ?? recent;
              const canPayClause = clause !== null && clause <= career.budget && !approach.declined && !recent;
              const canLoan = !loanLimit && loanEligible(career, m);
              const shares = loansOnly ? loanWageQuotes(career, m) : [];
              const rowKey = m.worldRosterKey ?? m.name + '|' + m.club;
              const split = shares.find(q => q.quote === wageQuotes[rowKey]);
              const loanFee = split?.fee ?? loanFeeOf(m);
              const choices = shares.length ? loanPurchaseChoices(career, m) : null;
              const selected = purchaseQuotes[rowKey];
              const mandatory = choices?.january?.quote === selected ? choices?.january : undefined;
              const purchaseQuote = mandatory?.quote ?? (choices && choices.plain === selected ? selected : undefined);
              const remaining = mandatory ? afterTransferCost({ ...career, budget: afterTransferCost(career, loanFee) }, mandatory.fee) : 0;
              const loanLimitFee = Math.min(maxAsk, PRICE_BANDS.find(b => b.id === priceBand)!.max);
              const loanWage = canLoan ? (shares[0]?.wage ?? wageFor({ ...m, isYouth: false })) - (split?.parentWage ?? 0) : 0;
              const headroom = cap - bill - loanWage;
              const loanIssue = !loansOnly && (canLoan || lookup.active) ? doorRefusal(career, m, 'loan')
                : mandatory && remaining < 0 ? `You need another ${money(-remaining)} for the fee and the January purchase.`
                : split && loanFee > career.budget ? 'That split costs more than your budget.'
                : split && loanFee > loanLimitFee
                  ? 'That split is above your fee filter.' : null;
              const advice = loansOnly && canLoan && !loanIssue
                ? loanBudgetAdvice(career, cap - bill, loanWage, loanFee, shares, loanLimitFee, mandatory?.fee) : null;
              const loanTerms = loansOnly ? loanTermsFor(m, loanFee) : null;
              const negBusy = !!(neg && neg.status === 'open');
              const cold = (career.coldNames ?? []).includes(m.name);
              const unavailable = negBusy || cold || !!saleIssue;
              return (
                <div key={rowKey} data-market-result
                  className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2 py-2.5 sm:flex border-b border-border/30 last:border-0">
                  <span className="w-11 shrink-0 text-xs font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{m.position}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Round 194: his real nationality's flag, from this
                          world's own map. Round 1520: a made up man shows his
                          own, and the MADE UP tag beside his name says so. */}
                      {(() => { const nat = shownNation(career.eraId, m); return nat ? <FlagImg name={nat} size={14} /> : null; })()}
                      <span data-market-name className="min-w-0 break-words text-sm font-semibold text-foreground">{m.name}</span>
                      {/* Round 132: you are about to spend real money on him, so
                          you get told whether he is a real person. */}
                      {m.generated && <MadeUpTag />}
                    </div>
                    <div className="break-words text-xs text-muted-foreground">
                      {/* Round 506: your recruitment desk's read, not the
                          number off the table. A weak lead scout gives you a
                          wide band and a good one gives you a figure. */}
                      {m.club} · {m.age}y{m.value !== undefined ? <> · {valuationLine(career, m)}</> : null}
                    </div>
                    {term && <p className="text-xs font-semibold text-primary" data-market-contract>
                      {termLabel(term)}{term.endYear === summer && ' · Final year'}
                    </p>}
                    {positionNote && <p className="break-words text-xs text-muted-foreground">{positionNote}</p>}
                    {loanTerms ? <p className="break-words text-xs text-muted-foreground">
                      {mandatory ? 'January purchase ' + money(mandatory.fee) : approach.declined || purchaseQuote ? 'No buy option' : 'Buy option ' + money(loanTerms.optionFee)} · Early return {money(loanTerms.breakFee)}
                    </p> : <p className="break-words text-xs text-muted-foreground">{saleIssue ?? `${approach.attitude}${approach.sellerReason ? ` · ${approach.sellerReason}` : ''}`}</p>}
                    {loanIssue && !mandatory && !loanLimit && !recent && <p className="break-words text-xs text-muted-foreground">Loan unavailable. {loanIssue}</p>}
                    {!loansOnly && packageQuote && packageQuote.bonus > 0 && <p className="text-xs text-gold">
                      {money(packageQuote.fee)} clause + {money(packageQuote.bonus)} signing bonus
                    </p>}
                  </div>
                  {/* Keep the actions on a second line in narrow windows so names and fees can wrap. */}
                  {onCommitRecruitment && <button className="col-start-1 row-start-2 shrink-0 min-h-11 min-w-11 rounded-lg border border-border px-1.5 text-xs font-bold" aria-label={`Save ${m.name}`} onClick={e => { shortlistOpener.current = e.currentTarget; marketPlace.current = { top: marketList.current?.scrollTop ?? 0, name: m.name }; setShortlist({ career, player: m }); }}>Save</button>}
                  <span className={cn('col-start-3 row-start-1 text-base font-bold font-display', ratingTint(m.rating))}>{m.rating}</span>
                  <div className="col-span-2 col-start-2 row-start-2 flex min-w-0 flex-wrap items-stretch gap-1 sm:w-40 sm:flex-col">
                    {!loansOnly && <button
                      onClick={() => full ? onNegotiate(m, true) : onNegotiate(m)}
                      disabled={unavailable}
                      title={saleIssue ?? (cold ? 'They walked away from you this window' : 'Open talks')}
                      className={cn('min-h-11 flex-1 px-2 py-1 rounded-lg text-xs font-bold transition-all min-w-[72px]',
                        !unavailable ? 'bg-primary text-primary-foreground hover:opacity-90' : 'bg-secondary text-muted-foreground cursor-not-allowed')}
                    >
                      {approach.declined ? 'Won’t join' : approach.refusal ? 'Will not sell' : cold ? 'Cold' : <>{full ? 'Swap' : 'Talk'} · {money(approach.askingFee)}</>}
                    </button>}
                    {shares.length > 0 && (
                      <label className="flex w-full min-w-0 flex-col gap-1 text-xs">
                        Your weekly share
                        <span className="relative block min-w-0">
                          <select aria-label={`Your weekly share for ${m.name}`} value={split?.quote ?? ''}
                            onChange={e => setWageQuotes({ ...wageQuotes, [rowKey]: e.target.value })}
                            className="min-h-11 w-full min-w-0 appearance-none rounded-lg border border-border bg-card pl-2 pr-6 font-bold text-foreground focus-visible:ring-2 focus-visible:ring-primary">
                            <option value="">{money(shares[0].wage / 1000)} · Full wage</option>
                            {shares.map(q => <option key={q.quote} value={q.quote}>
                              {money((q.wage - q.parentWage) / 1000)} · {money(q.fee)} fee
                            </option>)}
                          </select>
                          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
                        </span>
                        <span aria-live="polite" data-loan-cap
                          className={cn('break-words leading-relaxed', headroom < 0 ? 'font-semibold text-gold' : 'text-muted-foreground')}>
                          {headroom < 0 ? `${money(-headroom / 1000)} a week over the cap. That costs board confidence.`
                            : headroom === 0 ? 'Right at the wage cap.' : `${money(headroom / 1000)} a week left under the cap.`}
                        </span>
                        {split && <span aria-live="polite" className="break-words leading-relaxed text-muted-foreground">
                          {m.club} pays {money(split.parentWage / 1000)} a week. The fee goes up by {money(loanFee - loanFeeOf(m))}.
                        </span>}
                      </label>
                    )}
                    {canLoan && !loanIssue && !shares.length && (loansOnly || headroom < 0) && (
                      <p data-loan-wage className={cn('w-full break-words text-xs leading-relaxed', headroom < 0 ? 'text-gold' : 'text-muted-foreground')}>
                        Loan wage {money(loanWage / 1000)} a week.
                        {headroom < 0 && <> {money(-headroom / 1000)} over the weekly cap.</>}
                      </p>
                    )}
                    {advice && <p data-loan-advice aria-live="polite" className="w-full break-words text-xs leading-relaxed text-primary">
                      {advice}
                    </p>}
                    {choices && (
                      <div className="w-full min-w-0 space-y-1 text-xs">
                        <label className="flex min-w-0 flex-col gap-1">
                          Purchase terms
                          <span className="relative block min-w-0">
                            <select aria-label={`Purchase terms for ${m.name}`} value={purchaseQuote ?? ''}
                              onChange={e => setPurchaseQuotes({ ...purchaseQuotes, [rowKey]: e.target.value })}
                              className="min-h-11 w-full min-w-0 appearance-none rounded-lg border border-border bg-card pl-2 pr-6 font-bold text-foreground focus-visible:ring-2 focus-visible:ring-primary">
                              <option value="">Buy option</option>
                              <option value={choices.plain}>Loan only</option>
                              {choices.january && <option value={choices.january.quote}>Buy in January</option>}
                            </select>
                            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground" />
                          </span>
                        </label>
                        {mandatory && <p data-purchase-terms aria-live="polite" className="break-words leading-relaxed">
                          Pay {money(loanFee)} now. Set aside {money(mandatory.fee)} to buy him in January.
                          {' '}Keep him past the summer deadline and you have to buy him.
                          {' '}If either club ends the loan first, you get the reserve back.
                          {' '}You’ll cover his full {money(shares[0].wage / 1000)} a week from January.
                          {loanIssue
                            ? <strong data-loan-shortfall className="block text-gold">{loanIssue}</strong>
                            : <strong className="block text-primary">{money(remaining)} left to spend</strong>}
                        </p>}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-1 empty:hidden">
                      {!loansOnly && clause !== null && (
                        <button
                          onClick={() => onClause(m)}
                          disabled={!canPayClause}
                          title={approach.declined ?? recent ?? `Release clause: pay ${money(clause)} and the deal is instant`}
                          className={cn('min-h-11 min-w-11 flex-1 px-1.5 py-1 rounded-lg text-xs font-bold border transition-all inline-flex items-center justify-center gap-0.5',
                            canPayClause ? 'border-gold/50 text-gold hover:bg-gold/10' : 'border-border text-muted-foreground cursor-not-allowed')}
                        >
                          <Zap aria-hidden="true" className="w-3 h-3" /><span>Clause {money(clause)}</span>
                        </button>
                      )}
                      {canLoan && (
                        <button
                          onClick={() => purchaseQuote ? onLoan(m, split?.quote, purchaseQuote) : split ? onLoan(m, split.quote) : onLoan(m)}
                          disabled={!!loanIssue}
                          title={loanIssue ?? (mandatory ? `Loan now and commit to buying for ${money(mandatory.fee)} after the summer deadline` : approach.declined || purchaseQuote ? `Season loan for ${money(loanFee)} without a buy option`
                            : `Season loan for ${money(loanFee)}, with an option to buy and a release figure agreed up front`)}
                          className={cn('min-h-11 min-w-11 flex-1 px-1.5 py-1 rounded-lg text-xs font-bold border transition-all',
                            loanIssue ? 'border-border text-muted-foreground/50 cursor-not-allowed' : loansOnly
                              ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground hover:border-primary')}
                        >
                          {mandatory ? 'Agree January deal' : <>Loan {money(loanFee)}{(approach.declined || purchaseQuote) && ' · No buy option'}</>}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="space-y-2 break-words py-3 text-center text-xs text-muted-foreground">
                <p>{records?.rows.length ? 'No transfer listing. Found in this career’s records.'
                  : contractFilter !== 'all' && named.length ? 'No matches with these contract filters. Clear filters to see other players.'
                  : loansOnly && named.length ? loanPool?.size ? 'No loans match. Try a different search or clear your filters.'
                    : 'No loans available on your current terms.' : 'No players match your search.'}</p>
                {ours.map(p => <p key={p.id}>{p.name} · Already in your squad</p>)}
                {away.map(({ player, club }) => <p key={player.id}>{player.name} · Out on loan at {club}</p>)}
                {records && <PlayerSearchRecords key={query} records={records} onArrivals={onReviewArrivals}
                  onFree={onSignFreeAgent && (() => { setFreeSearch(query); setMode('free'); })} />}
                {records && !records.rows.length &&
                  <p>This market reflects your starting era and transfers. Try a surname or club.</p>}
              </div>
            )}
          </div>
          {squadPlacesUsed(career) >= 30 && (
            <p className="text-[10px] text-yellow-400">{januarySpotNotice(career) ?? 'Your squad is full. Swap a player or sell someone first.'}</p>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Loans open again {career.calendar.slice(career.week).some(e => e.type === 'window') ? 'in January' : 'next summer'}.
            Look for Loans only under Buy when the window opens.
          </p>
          <ClosedWindowBusiness career={career} />
        </>
      ))}

      {mode === 'free' && <FreeAgentPool career={career} onCommit={onCommitRecruitment} initialQuery={freeSearch} onSignFreeAgent={onSignFreeAgent} />}

      {mode === 'sell' && (
        <div className="space-y-2">
          {onCommitSale && <SaleBuyerFinder career={career} commit={onCommitSale} openRef={openBuyerFinder} />}
          {onCommitLoanPlan && (
            <div role="group" aria-label="Loan planner">
              <Suspense fallback={<p className="text-xs text-muted-foreground">Opening loan plans...</p>}>
                <LoanPlanCard career={career} onCommit={onCommitLoanPlan} />
              </Suspense>
            </div>
          )}
          {closed && <details className="rounded-xl border border-border bg-card px-3 text-xs">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              {closed.window === 'summer' ? 'Summer' : 'January'} deadline · {closed.bids.length} expired {closed.bids.length === 1 ? 'offer' : 'offers'}
            </summary>
            <p className="mb-2 text-muted-foreground">These offers ran out when the window closed. No money changed hands.</p>
            <ul className="divide-y divide-border">
              {closed.bids.map((bid, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-1 py-2">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="font-semibold">{bid.playerName}</p>
                  <p className="text-muted-foreground">{bid.club} · {bid.loan ? 'Loan' : 'Transfer'}</p>
                </div>
                <span className="font-semibold tabular-nums">{money(bid.offer)}</span>
              </li>)}
            </ul>
          </details>}
          {/* Round 71: incoming bids for my players */}
          {windowOpen && bids.length > 0 && (
            <div className="bg-card border border-gold/40 rounded-xl p-3 space-y-2">
              <div className="text-[10px] text-gold uppercase tracking-wider font-bold">📥 Bids on the table</div>
              {bids.map(b => {
                const p = career.squad.find(x => x.id === b.playerId);
                const refusal = p ? squadDepartureRefusal(career, p, b.relegationExit) ?? incomingBidRegistrationRefusal(career, b, p)
                  : 'He has already left your squad.';
                const buyback = refusal ? null : buybackSaleTerms(career, b.playerId);
                const payout = p?.sellOnOwed && !b.loan ? saleProceeds(b.offer, p.sellOnOwed.pct) : null;
                return (
                  <div key={b.playerId} className={buyback ? 'space-y-1' : undefined}>
                    <div className={cn('flex flex-wrap items-center gap-2', b.clauseMet && 'rounded-lg border border-red-500/40 bg-red-500/5 px-2 py-1.5')}>
                      <div className="min-w-0 basis-full text-xs leading-relaxed text-foreground [overflow-wrap:anywhere] sm:flex-1">
                        <div data-sale-bid={b.playerId}>
                          <span className="font-bold">{b.club}</span>
                          {b.clauseMet ? ' trigger the ' : b.loan ? ' offer ' : ' bid '}
                          <span className="font-bold text-gold">{money(b.offer)}</span>
                          {b.relegationExit ? ' relegation exit in ' : b.clauseMet ? ' release clause in ' : b.loan ? ' to borrow ' : ' for '}{b.playerName}
                          {b.clauseMet ? "'s contract" : ''}
                          {b.loan && <span className="text-[9px] text-sky-400 ml-1">(season loan)</span>}
                          {b.status === 'improved' && <span className="text-[9px] text-emerald-400 ml-1">(improved, final)</span>}
                        </div>
                        {payout && payout.cut > 0 && <p className="font-bold">
                          Keep {money(payout.netFee)} · {money(payout.cut)} to {p?.sellOnOwed?.club}
                        </p>}
                        {/* Round 193: a met clause is not a negotiation. */}
                        {p && b.loan && !refusal && <div className="text-[10px] text-muted-foreground">The host can buy him for {money(loanOutTermsFor(sellValue(p), b.offer).optionFee)}.</div>}
                        {p && europeanPlaces && <div className="text-xs text-muted-foreground">{uclDepartureOutlook(career, p.id)}</div>}
                        {refusal && <div id={`cm-bid-refusal-${b.playerId}`} className="text-xs text-muted-foreground">{refusal}</div>}
                        {b.relegationExit ? <p data-cm-rider-bid={b.playerId} className="text-xs text-muted-foreground">
                          Relegation opened this fixed fee for the summer. {refusal ? 'Squad and registration rules still apply.' : 'Agree the sale now or it goes through on deadline day.'}
                        </p> : b.clauseMet && !refusal && (
                          <div className="text-xs text-red-400">The release clause prevents rejection. The transfer goes through on deadline day.</div>
                        )}
                        {b.rival && (
                          <div className="text-xs text-emerald-400">
                            {b.rival} are in the race too, which is why the number is that high.
                          </div>
                        )}
                        {b.fromListing && !b.rival && !b.clauseMet && (
                          <div className="text-xs text-muted-foreground">{saleContact?.result === 'bid' && saleContact.playerId === b.playerId
                            ? b.status === 'improved' ? 'Final counteroffer' : 'Your asking price was met.'
                            : 'They know he is listed, so this is a market price.'}</div>
                        )}
                      </div>
                      <button
                        onClick={() => onAcceptBid(b.playerId)}
                        disabled={!!refusal}
                        aria-describedby={refusal ? `cm-bid-refusal-${b.playerId}` : undefined}
                        title={refusal ?? (b.clauseMet ? 'Shake his hand now instead of on deadline day' : 'Accept the bid')}
                        className={cn('min-h-11 min-w-11 flex-1 rounded-lg px-3 py-1 text-xs font-bold transition-all sm:flex-none',
                          !refusal ? 'bg-emerald-600 text-black hover:opacity-90' : 'bg-secondary text-muted-foreground cursor-not-allowed')}
                      >
                        {b.clauseMet ? 'Let him go' : 'Accept'}
                      </button>
                      {!b.clauseMet && (
                        <button
                          onClick={() => onRejectBid(b.playerId)}
                          className="min-h-11 min-w-11 flex-1 rounded-lg bg-secondary px-3 py-1 text-xs font-bold text-foreground transition-all hover:bg-secondary/70 sm:flex-none"
                        >
                          {expiredBids.has(b) ? 'Dismiss' : 'Reject'}
                        </button>
                      )}
                    </div>
                    {buyback && <BuybackSalePreview key={JSON.stringify([career.season, b.club, b.offer, b.status])}
                      playerId={b.playerId} buyer={b.club} offer={b.offer} terms={buyback} money={money}
                      onQuote={counter => buybackSaleTerms(career, b.playerId, counter)}
                      onAccept={choice => { sellingWithBuyback.current = b.playerId; onAcceptBid(b.playerId, choice); }} />}
                  </div>
                );
              })}
              {expiredBids.size > 0 && (
                <p className="text-xs text-muted-foreground">Dismissing an offer from a full squad won’t hurt morale.</p>
              )}
              {bids.some(b => !b.clauseMet && !expiredBids.has(b)) && (
                <p className="text-[9px] text-muted-foreground">Reject and they might come back higher, once. Players sometimes sulk when you block a move.</p>
              )}
            </div>
          )}

          {/* Round 94: who is currently out on loan */}
          {out.length > 0 && (
            <div className="bg-card border border-sky-500/30 rounded-xl p-3 space-y-1">
              <div className="text-[10px] text-sky-400 uppercase tracking-wider font-bold">🔄 Out on loan</div>
              {out.map(l => (
                <div key={l.player.id} className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="flex-1 min-w-0 truncate text-foreground">
                      <span className="font-bold">{l.player.name}</span>
                      <span className="text-muted-foreground"> at {l.club}</span>
                    </span>
                    <span className={cn('font-bold font-display', ratingTint(l.player.rating))}>{l.player.rating}</span>
                  </div>
                  <LoanWageLine career={career} player={l.player} />
                  {Number.isFinite(l.player.fitness) && <p className="text-[10px] text-muted-foreground">{l.player.fitness}% fitness{l.player.injuryWeeks > 0 &&
                    ` · ${matchInjuryLabel(l.player.matchInjury, l.player.majorInjury) ?? `Injured for ${l.player.injuryWeeks} more ${l.player.injuryWeeks === 1 ? 'week' : 'weeks'}`}`}</p>}
                  {/* Round 508: the two figures agreed when he left, the mirror
                      of what a loan IN has carried since Round 506. */}
                  {(l.optionFee !== undefined || l.recallFee !== undefined) && (
                    <div className="flex items-center gap-1.5 flex-wrap pl-1">
                      {l.optionFee !== undefined && (
                        <span className="text-[9px] text-muted-foreground">
                          {l.club} can buy him for {money(l.optionFee)}
                        </span>
                      )}
                      {l.recallFee !== undefined && !activeExtension(career, l.player.worldRosterKey)?.januaryPurchase?.locked && !(loanPlanRecordOf(career, l) && onCommitLoanPlan) && (
                        <button
                          onClick={() => onRecallLoanee(l.player.id)}
                          disabled={!windowOpen || l.recallFee > career.budget || squadPlacesUsed(career) >= 30}
                          title={windowOpen
                            ? `Bring him back now for ${money(l.recallFee)}`
                            : 'A recall needs an open window'}
                          className={cn('min-h-11 px-3 py-1 rounded-lg text-xs font-bold border transition-all',
                            windowOpen && l.recallFee <= career.budget && squadPlacesUsed(career) < 30
                              ? 'bg-card border-sky-500/50 text-sky-400 hover:border-sky-400'
                              : 'bg-secondary border-border text-muted-foreground cursor-not-allowed')}
                        >
                          Recall · {money(l.recallFee)}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <p className="text-[9px] text-muted-foreground">
                Back in the summer. Under 25s come home with a rating bump from playing every week, and a club that liked what it saw can take up its option instead of sending him back.
              </p>
            </div>
          )}

          {/* Round 99: found by playing it. This whole list used to be hidden
              whenever the window was shut, and the window shuts the moment you
              play a match, so a player who taps Play Match straight away never
              saw the transfer list, loan list or block controls at all. Telling
              your club a player is available is an instruction, not a deal, so
              it works any time. Only the money moves need an open window. */}
          <div className="bg-card border border-border rounded-xl p-2 max-h-[28rem] overflow-y-auto">
              <p className="text-[9px] text-muted-foreground px-1 pb-1.5 border-b border-border/40">
                {windowOpen
                  ? 'Transfer list a player to invite offers. When a club bids, choose Accept under Bids on the table to complete the sale.'
                  : 'The window is shut, so no transfers today. Free agents are the exception: open Free agents here or use the contracts desk on the Squad tab. You can still tell the club who is available, who is off limits and who you want out on loan, and it will be waiting when it reopens.'}
              </p>
              {sellable.map(p => {
                const cesena = hasCesenaOption(career, p);
                const agreed = cesena || hasHerthaOption(career, p);
                const canPurchase = windowOpen || agreed;
                const obligation = activeExtension(career, p.worldRosterKey)?.januaryPurchase;
                const returnBudget = career.budget + (obligation?.fee ?? 0);
                const st = p.transferStatus;
                const pending = saleContact?.playerId === p.id && saleContact.result === 'pending';
                const refusal = st === 'listed' && squadDepartureRefusal(career, p);
                const hasBid = windowOpen && bids.some(b => b.playerId === p.id);
                const listedUpdate = st === 'listed' && (refusal || (hasBid ? 'See Bids on the table above.'
                  : pending ? `Waiting for ${saleContact.buyer} to reply next transfer week.` : noBidMessage));
                const canContact = onCommitSale && st === 'listed' && !refusal && !hasBid && windowOpen
                  && (career.windowWeeksLeft ?? 0) > 1 && saleContact?.left !== career.windowWeeksLeft;
                const injury = p.injuryWeeks > 0 && (matchInjuryLabel(p.matchInjury, p.majorInjury)
                  ?? majorInjuryLabel(p.majorInjury)
                  ?? `Injured for ${p.injuryWeeks} more ${p.injuryWeeks === 1 ? 'week' : 'weeks'}`);
                const pill = (key: TransferStatus, label: string, undo: string) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSetStatus(p.id, st === key ? null : key)}
                    disabled={!!p.onLoan}
                    aria-pressed={st === key}
                    title={st === key ? undo : STATUS_META[key].blurb}
                    className={cn(
                      'min-h-11 min-w-11 px-2 py-1 rounded-md text-xs font-semibold border transition-colors',
                      p.onLoan ? 'bg-secondary border-border text-muted-foreground cursor-not-allowed'
                        : st === key ? STATUS_META[key].tint
                        : 'bg-card border-border text-muted-foreground hover:border-primary',
                    )}
                  >
                    {st === key ? undo : label}
                  </button>
                );
                return (
                  <div key={p.id} role="group" aria-label={`Transfer options for ${p.name}`}
                    className="py-2 border-b border-border/30 last:border-0">
                    <div className="flex items-center gap-2">
                      <span className="w-9 shrink-0 text-[10px] font-bold text-muted-foreground bg-secondary rounded px-1 py-0.5 text-center">{p.position}</span>
                      <div className="flex-1 min-w-0">
                        <div className={cn('text-xs truncate', p.isYouth ? 'text-muted-foreground italic' : 'text-foreground')}>
                          {p.name}
                          {p.generated && <MadeUpTag className="ml-1" />}
                          {p.onLoan && <span className="text-[9px] text-muted-foreground ml-1">(borrowed)</span>}
                          {st && <span className={cn('text-[8px] font-bold rounded px-1 ml-1 border', STATUS_META[st].tint)}>{STATUS_META[st].short}</span>}
                        </div>
                        <div className="text-[9px] text-muted-foreground">
                          {p.age}y · {p.seasonGoals}g {p.seasonAssists}a{!p.onLoan && <> · worth {money(sellValue(p))}</>}
                          {/* Round 161: the clause his old club took travels with him. */}
                          {p.sellOnOwed && (
                            <span className="text-gold"> · {p.sellOnOwed.pct}% sell-on owed to {p.sellOnOwed.club}</span>
                          )}
                        </div>
                      </div>
                      <span className={cn('text-sm font-bold font-display', ratingTint(p.rating))}>{p.rating}</span>
                    </div>
                    {injury && <p className="mt-1 text-xs font-semibold text-foreground">{injury}</p>}
                    {listedUpdate && <p className="mt-1 text-xs text-muted-foreground">{listedUpdate}</p>}
                    {st === 'listed' && (pending || hasBid) && <p className="mt-1 text-xs text-muted-foreground">
                      {pending ? 'Unlisting cancels your request to ' + saleContact.buyer + '.' : 'Unlisting keeps the current offer open.'}
                    </p>}
                    {canContact && <button type="button" aria-label={`Find buyers for ${p.name}`}
                      onClick={() => openBuyerFinder.current?.(p.id)}
                      className="mt-1 min-h-11 rounded-md border border-primary/40 bg-primary/10 px-3 text-xs font-bold text-primary">
                      Find buyers
                    </button>}
                    {europeanPlaces && career.uclRegistration?.ids.includes(p.id) && <p className="mt-1 text-xs text-muted-foreground">{uclDepartureOutlook(career, p.id)}</p>}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1 sm:pl-11">
                      {/* Round 506: a borrowed man is not for sale and cannot be
                          listed, so his line carries the two figures agreed when
                          he arrived instead of three pills that all refuse. */}
                      {p.onLoan ? (
                        <>
                          <span className="text-xs text-muted-foreground">
                            {p.loanFrom ? loanLabel(p) : 'On loan from his club'}
                          </span>
                          <LoanWageLine career={career} player={p} />
                          {agreed && <span className="text-xs text-muted-foreground">Buy before {cesena ? '27 Jan' : '1 Jun'}, even outside the window.</span>}
                          {p.loanOptionFee !== undefined && (
                            <button
                              onClick={() => onBuyLoanee(p.id)}
                              disabled={!canPurchase || p.loanOptionFee > career.budget}
                              title={canPurchase
                                ? `Buy him outright at the figure agreed when he arrived, ${money(p.loanOptionFee)}`
                                : 'The option can only be taken up while a window is open'}
                              className={cn('min-h-11 px-3 py-1 rounded-lg text-xs font-bold border transition-all',
                                canPurchase && p.loanOptionFee <= career.budget
                                  ? 'bg-card border-emerald-500/50 text-emerald-400 hover:border-emerald-400'
                                  : 'bg-secondary border-border text-muted-foreground cursor-not-allowed')}
                            >
                              Buy him · {money(p.loanOptionFee)}
                            </button>
                          )}
                          {p.loanBreakFee !== undefined && !obligation?.locked && (
                            <button
                              onClick={() => onEndLoanEarly(p.id)}
                              disabled={!windowOpen || p.loanBreakFee > returnBudget}
                              title={windowOpen
                                ? `Send him back early. The release figure agreed when he arrived is ${money(p.loanBreakFee)}`
                                : 'The loan can only be ended while a window is open'}
                              className={cn('min-h-11 px-3 py-1 rounded-lg text-xs font-bold border transition-all',
                                windowOpen && p.loanBreakFee <= returnBudget
                                  ? 'bg-card border-border text-muted-foreground hover:text-foreground'
                                  : 'bg-secondary border-border text-muted-foreground cursor-not-allowed')}
                            >
                              Send him back · {money(p.loanBreakFee)}
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                      {pill('listed', 'Transfer list', 'Unlist')}
                      {pill('loanListed', 'Loan list', 'Unlist loan')}
                      {pill('blocked', 'Not for sale', 'Allow bids')}
                      {/* Round 634 review: the engine's own reason on the
                          button, and the one-a-season rule on its face, since
                          a tooltip never shows on a phone. */}
                      {(() => {
                        const outWhy = loanOutRefusal(career, p.id);
                        const usedUp = p.loanOutSeason === career.season;
                        return (
                          <button
                            onClick={() => onLoanOut(p.id)}
                            disabled={!!outWhy}
                            title={outWhy ?? 'Send him out on loan for the rest of the season'}
                            data-cm-loan-out={usedUp ? 'used' : outWhy ? 'blocked' : 'open'}
                            className={cn('min-h-11 min-w-11 px-2 py-1 rounded-md text-xs font-semibold border transition-colors',
                              !outWhy ? 'bg-card border-sky-500/50 text-sky-400 hover:border-sky-400'
                                : 'bg-secondary border-border text-muted-foreground cursor-not-allowed')}
                          >
                            {usedUp ? 'Loaned out once this season' : <>Loan out now +{money(loanOutFee(p))} · Buy option {money(loanOutTermsFor(sellValue(p), loanOutFee(p)).optionFee)}</>}
                          </button>
                        );
                      })()}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {career.squad.length <= 14 && (
                <p className="text-[10px] text-yellow-400 px-1 py-2">Squad at minimum size (14). Nobody else can leave.</p>
              )}
          </div>
          {!windowOpen && <ClosedWindowBusiness career={career} />}
        </div>
      )}

      {mode === 'news' && (
        <div className="space-y-2">
          {(usesMarketFit(career) || onCommitSale) && <details className="rounded-lg border border-border bg-card px-3 text-xs">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{usesMarketFit(career) ? 'How clubs choose signings'
              : scheduled ? 'Recruitment rules · Next summer' : 'Recruitment rules · Keep or update'}</summary>
            <p className="pb-3 leading-relaxed text-muted-foreground">Other clubs look for a role in the squad and check what they can still spend.
              They avoid buying from their main rival or moving a recent permanent signing again in his first two seasons.
              Established players under 32 resist a step down in club stature. Loans, contract clauses and your own negotiations have separate rules.</p>
            {!usesMarketFit(career) && onCommitSale && <div className="space-y-2 pb-3">
              <p role="status" className="leading-relaxed">{scheduled
                ? `These rules will take effect in summer of season ${career.season + 1}. You can cancel until then.`
                : 'Your save still uses the earlier rules. You can adopt these changes permanently next summer. Current deals stay as agreed.'}</p>
              <button type="button" className="min-h-11 rounded-lg border border-primary/40 bg-primary/10 px-3 font-bold text-primary"
                onClick={() => setRulesSaveFailed(!onCommitSale(now => now === career ? scheduleRecruitment(now, !scheduled) : null))}>
                {scheduled ? 'Cancel recruitment update' : 'Use new rules next summer'}
              </button>
              {rulesSaveFailed && <p role="alert">Could not save your choice. Check the active career and try again.</p>}
            </div>}
          </details>}
          <div className="flex gap-1.5">
            <button
              onClick={() => { setNewsClub('all'); setNewsPage(0); }}
              aria-pressed={newsClub === 'all'}
              className={cn('min-h-[32px] px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
                newsClub === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary')}
            >
              All clubs
            </button>
            <button
              onClick={() => { setNewsClub('mine'); setNewsPage(0); }}
              aria-pressed={newsClub === 'mine'}
              className={cn('min-h-[32px] px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
                newsClub === 'mine' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary')}
            >
              Your club
            </button>
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => { setNewsSort('recent'); setNewsPage(0); }}
              className={cn('px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
                newsSort === 'recent' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary')}
            >
              Most recent
            </button>
            <button
              onClick={() => { setNewsSort('fee'); setNewsPage(0); }}
              className={cn('px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
                newsSort === 'fee' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary')}
            >
              Biggest fees
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground">Recent recorded deals only. Older moves may no longer be in this save.</p>
          <div ref={newsPane} data-testid="cm-transfer-news" className={cn('bg-card border border-border rounded-xl p-2 max-h-96 overflow-y-auto', news.length > 50 && 'h-96')}>
            {newsRows.map((n, i) => (
              <div key={i} className="flex items-center gap-2 py-1.5 border-b border-border/30 last:border-0 text-xs">
                <span className="shrink-0 text-[9px] text-muted-foreground w-8">S{n.season}</span>
                <div className="flex-1 min-w-0 text-foreground [overflow-wrap:anywhere]">
                  <span className="font-bold">{n.name}</span>
                  <span className="text-muted-foreground"> · {n.from} to {n.to}</span>
                  {n.loan && <span className="text-[9px] text-muted-foreground ml-1">(loan)</span>}
                  {n.recruitment && Object.prototype.hasOwnProperty.call(recruitmentLabels, n.recruitment)
                    && <span className="mt-0.5 block text-[11px] text-primary">{recruitmentLabels[n.recruitment]}</span>}
                </div>
                <span className="shrink-0 font-bold text-gold">{n.exchangeValue !== undefined ? `Swap · ${money(n.exchangeValue)}` : money(n.fee)}</span>
              </div>
            ))}
            {news.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-4">{newsClub === 'mine' ? 'No recent recorded deals for your club.' : 'No transfers yet. Open a window and make some noise.'}</p>
            )}
          </div>
          {news.length > 50 && (
            <div className="flex items-center justify-between gap-2">
              <button aria-label="Previous deals" disabled={newsCurrentPage === 0}
                onClick={() => setNewsPage(newsCurrentPage - 1)}
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border text-xs font-bold disabled:opacity-40">
                Previous
              </button>
              <p aria-live="polite" className="text-[10px] text-center text-muted-foreground">
                {newsCurrentPage * 50 + 1} to {Math.min((newsCurrentPage + 1) * 50, news.length)} of {news.length}
              </p>
              <button aria-label="Next deals" disabled={newsCurrentPage === newsLastPage}
                onClick={() => setNewsPage(newsCurrentPage + 1)}
                className="min-h-[44px] min-w-[44px] px-3 rounded-lg border border-border text-xs font-bold disabled:opacity-40">
                Next
              </button>
            </div>
          )}
        </div>
      )}
      {/* Round 634 review: why the last press did nothing, in the engine's own
          words. A refused door used to be a dead button. */}
      <div ref={noteAnchor} className="sticky bottom-3 z-20 h-0 !mt-0 pointer-events-none" data-cm-desk-note-anchor>
        {deskNote && (
          <div role="status" data-testid="cm-desk-note" className="absolute inset-x-0 bottom-0 pointer-events-auto rounded-xl border border-yellow-500/50 bg-card px-3 py-2 text-xs text-foreground flex items-start justify-between gap-2 shadow-lg">
            <span>{deskNote}</span>
            {onClearNote && (
              <button onClick={onClearNote} className="min-h-[44px] min-w-[44px] shrink-0 text-muted-foreground hover:text-foreground font-bold" aria-label="Dismiss">x</button>
            )}
          </div>
        )}
      </div>
      {/* Round 927: last on purpose. The stack spaces every child after the
          first, so a style tag at the top would push the whole screen down. */}
      <CelebrationStyles />
    </div>
  );
}

/** This season's in/out list, shown when the window is shut. */
function ClosedWindowBusiness({ career, tail, freshFrom = null }: {
  career: CareerState;
  /** Round 927: show only the latest rows, and say how many came before. */
  tail?: number;
  /** Round 927: rows from this index on arrived with the deal that just
      landed, and tick in. Null means nothing is new, which is every reopen. */
  freshFrom?: number | null;
}) {
  const all = career.seasonSignings ?? [];
  const skip = tail === undefined ? 0 : Math.max(0, all.length - tail);
  return (
    <div className="bg-card border border-border rounded-xl p-4" data-testid="cm-season-business">
      <div className="text-xs font-bold text-foreground mb-2">This season's business</div>
      {all.length === 0 && (
        <p className="text-xs text-muted-foreground">No transfers yet this season.</p>
      )}
      {skip > 0 && (
        <p className="text-[10px] text-muted-foreground pb-0.5">{skip} earlier {skip === 1 ? 'deal' : 'deals'} this season.</p>
      )}
      {all.slice(skip).map((t, j) => {
        const i = skip + j;
        const fresh = freshFrom !== null && i >= freshFrom;
        return (
          <p
            key={i}
            data-fresh-row={fresh ? 'yes' : undefined}
            className={cn('text-xs py-0.5', fresh && 'cm-tick-in')}
            style={fresh ? { animationDelay: revealDelay(i - (freshFrom ?? 0), 0.6) } : undefined}
          >
            {t.dir === 'in'
              ? <span className="text-emerald-400">IN&nbsp;&nbsp;</span>
              : <span className="text-red-400">OUT</span>}
            <span className="text-foreground ml-2">{t.name}</span>
            {/* Round 927: the career's own symbol. This line read the bare
                formatter, so a save started in another currency printed pounds
                here and its own symbol on the slip one card above. */}
            <span className="text-muted-foreground ml-1">({t.exchange ? `Swap worth ${money(t.exchange.value, career)}` : money(t.fee, career)}{t.loan ? ', loan' : ''})</span>
            {!!t.exchange?.cut && <span className="text-muted-foreground"> · {money(t.exchange.cut, career)} paid to {t.exchange.club}</span>}
          </p>
        );
      })}
    </div>
  );
}

export default TransferScreen;
