import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BudgetEnduranceCup } from '@/components/budget-builder/BudgetEnduranceCup';
import { CUP_KEY, readBudgetCup, startBudgetCup, type BudgetCup } from '@/lib/budgetEnduranceCup';
import { safeLocalStorage, safeSessionStorage, safeSetItem } from '@/lib/safeStorage';
import { Check, ChevronDown, Copy, RotateCcw, Swords, X } from 'lucide-react';
import { FlagImg } from '@/components/FlagImg';
import { GameNav } from '@/components/game/GameNav';
import { FORMATIONS, TOPICS, playerRating } from '@/lib/squadDeal';
import { minimumCompletionCost } from '@/lib/budgetCompletion';
import { BB_ERAS, budgetScore, useBudgetBuilder } from '@/hooks/useBudgetBuilder';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import type { Player } from '@/types/game';
import styles from './BudgetBuilderBoard.module.css';

const MARKET_PAGE_SIZE = 60;

export function BudgetBuilderBoard() {
  const {
    loading, pool, formation, setFormation, topic, setTopic,
    era, setEra, budget,
    squad, activeSlot, setActiveSlot, candidates, cheapestEligible, search, setSearch,
    spent, remaining, filled, complete, teamRating,
    criterion, criterionMet, moneyXi, moneyRating, series, playFinal, finalScore, score,
    sign, release, reset, shareText,
    marketUnavailable, retryMarket,
  } = useBudgetBuilder();
  // Round 66: the owner's no scroll rule. Filling the last slot completes the
  // squad, and the verdict card appears at the bottom, so it pulls itself into
  // view the moment the team is done.
  const revealRef = useRevealScroll<HTMLDivElement>(complete);
  const [cupRaw, setCupRaw] = useState(() => safeLocalStorage.getItem(CUP_KEY));
  const cup = useMemo(() => readBudgetCup(cupRaw), [cupRaw]);
  const [showCup, setShowCup] = useState(() => safeSessionStorage.getItem(CUP_KEY) === 'open');
  const [cupMessage, setCupMessage] = useState('');
  const cupLauncher = useRef<HTMLButtonElement>(null);
  const returningFromCup = useRef(false);
  useLayoutEffect(() => {
    if (!showCup && returningFromCup.current) {
      returningFromCup.current = false;
      cupLauncher.current?.focus({ preventScroll: true });
    }
  }, [showCup]);
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key === CUP_KEY || e.key === null) setCupRaw(safeLocalStorage.getItem(CUP_KEY)); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function openCup(open: boolean) {
    returningFromCup.current = !open;
    setShowCup(open);
    if (open) safeSessionStorage.setItem(CUP_KEY, 'open'); else safeSessionStorage.removeItem(CUP_KEY);
  }
  function saveCup(next: BudgetCup) {
    const prior = safeLocalStorage.getItem(CUP_KEY);
    if (prior !== cupRaw) { setCupRaw(prior); setCupMessage('The cup changed in another tab. Check the latest plans.'); return false; }
    const raw = JSON.stringify(next);
    if (!safeSetItem(CUP_KEY, raw)) { setCupMessage('Could not save this cup. Free some browser storage and try again.'); return false; }
    setCupRaw(raw); setCupMessage(''); return true;
  }
  const [copied, setCopied] = useState(false);
  const [choice, setChoice] = useState<Player | null>(null);
  const [marketPage, setMarketPage] = useState(0);
  const [lowestPriceFirst, setLowestPriceFirst] = useState(false);
  const [request, setRequest] = useState<{
    slot: number; before: Player | undefined; after: Player | undefined;
    remaining: number; filled: number; formation: string; era: string; text: string;
  } | null>(null);
  const [cue, setCue] = useState<{ slot: number; text: string; id: number } | null>(null);
  const slots = useRef<(HTMLButtonElement | null)[]>([]);
  const opener = useRef<HTMLButtonElement | null>(null);
  const previewOpener = useRef<HTMLButtonElement | null>(null);
  const searchInput = useRef<HTMLInputElement | null>(null);
  // Reveal actual offers below the pitch, including on short laptop screens.
  const results = useRevealScroll<HTMLDivElement>(activeSlot + ':' + topic + ':' + marketPage, {
    enabled: activeSlot !== null, skipFirst: false, context: '#budget-signing-picker',
  });
  const confirmRef = useRevealScroll<HTMLButtonElement>(choice, { context: '[data-budget-preview]' });
  const pitchRef = useRevealScroll<HTMLDivElement>(activeSlot, {
    enabled: activeSlot === null && !complete, revealWholeIfFits: true,
  });
  const choiceNumber = useRef(0);

  useLayoutEffect(() => {
    setChoice(null);
    setMarketPage(0);
    if (activeSlot === null) return;
    // Keep the phone keyboard closed until the player taps Search.
    const input = searchInput.current;
    const target = window.matchMedia?.('(pointer: coarse)').matches
      ? input?.closest<HTMLElement>('#budget-signing-picker') : input;
    target?.focus({ preventScroll: true });
  }, [activeSlot, formation.name, era.id, topic]);

  const pageCount = Math.ceil(candidates.length / MARKET_PAGE_SIZE);
  const page = Math.min(marketPage, Math.max(0, pageCount - 1));
  const firstResult = page * MARKET_PAGE_SIZE;
  const lastResult = Math.min(firstResult + MARKET_PAGE_SIZE, candidates.length);
  const orderedCandidates = useMemo(
    () => lowestPriceFirst ? [...candidates].sort((a, b) => a.marketValue - b.marketValue) : candidates,
    [candidates, lowestPriceFirst],
  );

  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [page, search, lowestPriceFirst, activeSlot, topic, results]);

  useLayoutEffect(() => { setCue(null); }, [formation.name, era.id, topic]);

  useLayoutEffect(() => {
    if (!request) return;
    const committed = squad[request.slot] === request.after && squad[request.slot] !== request.before &&
      remaining === request.remaining && filled === request.filled &&
      formation.name === request.formation && era.id === request.era;
    if (committed) {
      setActiveSlot(null);
      setChoice(null);
      setCue({ slot: request.slot, text: request.text, id: ++choiceNumber.current });
      slots.current[request.slot]?.focus({ preventScroll: true });
    }
    setRequest(null);
  }, [request, squad, remaining, filled, formation.name, era.id, setActiveSlot]);

  useEffect(() => {
    if (!cue) return;
    const timer = window.setTimeout(() => setCue(null), 600);
    return () => window.clearTimeout(timer);
  }, [cue]);

  const closePicker = () => {
    setChoice(null);
    setActiveSlot(null);
    (opener.current?.isConnected ? opener.current : activeSlot === null ? null : slots.current[activeSlot])?.focus({ preventScroll: true });
  };

  const cancelPreview = () => {
    setChoice(null);
    (previewOpener.current?.isConnected ? previewOpener.current : searchInput.current)?.focus({ preventScroll: true });
  };

  const confirmSigning = () => {
    if (activeSlot === null || !choice || !candidates.includes(choice) || squad[activeSlot] === choice) return;
    const before = squad[activeSlot];
    setRequest({ slot: activeSlot, before, after: choice,
      remaining: remaining + (before?.marketValue ?? 0) - choice.marketValue,
      filled: filled + (before ? 0 : 1), formation: formation.name, era: era.id,
      text: `${choice.name} signed for $${choice.marketValue}M.` });
    sign(choice);
  };

  const releasePlayer = () => {
    if (activeSlot === null || !squad[activeSlot]) return;
    const before = squad[activeSlot]!;
    setRequest({ slot: activeSlot, before, after: undefined,
      remaining: remaining + before.marketValue, filled: filled - 1,
      formation: formation.name, era: era.id, text: `${before.name} released. $${before.marketValue}M returned.` });
    release(activeSlot);
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  if (showCup && cup) return <>
    {cupMessage && <p role="status" className="text-center text-sm">{cupMessage}</p>}
    <BudgetEnduranceCup cup={cup} save={saveCup} leave={() => openCup(false)} />
  </>;
  const resumeCup = cup && <button ref={cupLauncher} type="button" className="mb-3 min-h-11 rounded-xl border border-border px-4 text-sm font-semibold" onClick={() => openCup(true)}>
    {cup.played.length === 3 ? 'View Endurance Cup receipts' : 'Resume Endurance Cup'}
  </button>;
  const marketPicker = (
    <div className="mb-3 grid grid-cols-3 gap-2">
      {BB_ERAS.map(e => (
        <button
          key={e.id}
          onClick={() => setEra(e.id)}
          className={`rounded-xl border px-2 py-2 text-center transition-colors ${
            era.id === e.id ? 'border-primary bg-primary/10' : 'border-border bg-card hover:border-primary/40'
          }`}
        >
          <div className="text-lg">{e.emoji}</div>
          <div className="text-xs font-bold text-foreground">{e.label}</div>
          <div className="text-[9px] text-muted-foreground">{e.blurb}</div>
        </button>
      ))}
    </div>
  );

  if (loading || marketUnavailable) {
    return (
      <div className={`${styles.board} mx-auto max-w-3xl px-4 py-6`}>
        {resumeCup}
        {marketPicker}
        <div data-no-prerender className="py-10 text-center">
          {loading ? (
            <>
              <div className="mx-auto h-6 w-40 animate-pulse rounded bg-muted" />
              <p className="mt-4 text-sm text-muted-foreground" role="status">Loading the market…</p>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground" role="status">{`Couldn't load the ${era.label} market.`}</p>
              <button onClick={retryMarket} className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  const pct = Math.max(0, Math.min(100, (spent / Math.max(1, budget)) * 100));
  const current = activeSlot === null ? undefined : squad[activeSlot];
  const afterRemaining = remaining + (current?.marketValue ?? 0) - (choice?.marketValue ?? 0);
  const proposedSquad = activeSlot === null || !choice ? null : { ...squad, [activeSlot]: choice };
  const afterSquad = proposedSquad ? Object.values(proposedSquad).filter(Boolean) as Player[] : [];
  const afterRating = afterSquad.length ? Math.round(afterSquad.reduce((sum, player) => sum + playerRating(player), 0) / afterSquad.length) : 0;
  const afterCondition = choice ? criterion.check(afterSquad, budget, afterRemaining) : false;
  const scoringPreview = afterSquad.length === formation.slots.length ? budgetScore(afterRating, afterRemaining, afterCondition) : null;
  const openSlots = proposedSquad ? formation.slots.filter((_, index) => !proposedSquad[index]) : [];
  const minimum = openSlots.length ? minimumCompletionCost(openSlots, pool, new Set(afterSquad.map(player => player.name))) : null;

  return (
    <div className={`${styles.board} mx-auto max-w-3xl px-4 py-6`} data-budget-builder>
      {(!complete || cup?.played.length === 3) && resumeCup}
      {/* Era picker (owner task 49: eras) */}
      {marketPicker}

      {/* Budget bar */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Remaining
            </p>
            <p
              className={`font-display text-3xl font-black ${
                remaining < 0 ? 'text-destructive' : 'text-gold'
              }`}
            >
              ${remaining}M
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">
              {filled}/{formation.slots.length} signed
            </p>
            {filled > 0 && (
              <p className="font-display text-2xl font-black text-primary">{teamRating}</p>
            )}
            {filled > 0 && <p className="text-[10px] text-muted-foreground">team rating</p>}
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={`h-full transition-all ${remaining < 0 ? 'bg-destructive' : 'bg-primary'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Spent ${spent}M of ${budget}M ({era.id === 'today'
            ? 'the Today market is a flat billion'
            : `${era.label} market cap: 62% of the priciest possible XI, to the nearest 10M`})
        </p>
        <div className="min-h-10 pt-2 text-xs text-primary" role="status" aria-live="polite">
          {cue && <p key={cue.id} className={styles.feedback} data-budget-feedback="committed">{cue.text}</p>}
        </div>
      </div>

      {/* Board demand (owner task 49: criteria) */}
      <div className={`mt-3 rounded-xl border p-3 ${complete ? (criterionMet ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-destructive/50 bg-destructive/5') : 'border-gold/40 bg-gold/5'}`}>
        <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">📋 Today's board demand (+10 score)</p>
        <p className={`mt-1 text-sm font-semibold ${complete ? (criterionMet ? 'text-emerald-500' : 'text-destructive') : 'text-foreground'}`}>
          {complete ? (criterionMet ? '✅ ' : '❌ ') : ''}{criterion.emoji} {criterion.label}
        </p>
      </div>

      {/* Controls */}
      <details data-no-prerender="" className="mt-3 rounded-xl border border-border bg-card px-3 text-sm">
        <summary className="cursor-pointer py-3 font-semibold">Scout the Money XI</summary>
        <p className="text-xs text-muted-foreground">Your opponent fills each shirt in formation order with the most expensive eligible player still available in this market. Its budget is unlimited.</p>
        <ul className="my-3 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
          {formation.slots.map((slot, i) => {
            const player = moneyXi[i];
            return <li key={i} className="flex justify-between gap-2 border-b border-border pb-1">
              <span><strong>{slot.label}</strong> {player?.name ?? 'No eligible player'}</span>
              {player && <span className="shrink-0 text-muted-foreground">{playerRating(player)} OVR · ${player.marketValue}M</span>}
            </li>;
          })}
        </ul>
      </details>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <select
          value={formation.name}
          onChange={e => setFormation(e.target.value)}
          aria-label="Choose formation"
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground"
        >
          {FORMATIONS.map(f => (
            <option key={f.name} value={f.name}>{f.name}</option>
          ))}
        </select>
        {era.id === 'today' && (
          <select
            value={topic}
            onChange={e => setTopic(e.target.value as typeof topic)}
            aria-label="Choose player pool"
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground"
          >
            {TOPICS.map(t => (
              <option key={t.id} value={t.id}>{t.emoji} {t.label}</option>
            ))}
          </select>
        )}
        <button
          onClick={() => { setCue(null); setChoice(null); reset(); }}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      {/* Pitch */}
      <div ref={pitchRef} className="relative mt-4 aspect-[3/4] w-full overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-emerald-900/40 to-emerald-950/60 sm:aspect-[4/3]">
        <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
        <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/15" />

        {formation.slots.map((slot, i) => {
          const p = squad[i];
          const isActive = activeSlot === i;
          return (
            <button
              key={i}
              ref={node => { slots.current[i] = node; }}
              aria-label={`${slot.label} slot ${i + 1}: ${p ? p.name : 'empty'}`}
              aria-expanded={isActive}
              aria-controls={isActive ? 'budget-signing-picker' : undefined}
              data-budget-slot={i}
              data-budget-slot-feedback={cue?.slot === i ? 'committed' : undefined}
              onClick={event => { opener.current = event.currentTarget; setChoice(null); setCue(null); setActiveSlot(isActive ? null : i); }}
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              className={`absolute w-[19%] -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 px-1 py-1.5 text-center transition-all ${
                isActive
                  ? 'border-gold bg-gold/20 scale-105'
                  : p
                    ? 'border-primary/60 bg-background/90'
                    : 'border-white/25 bg-background/50 hover:border-white/50'
              }`}
            >
              {p ? (
                <>
                  <div className="flex items-center justify-center gap-1">
                    <FlagImg name={p.nationality} size={12} />
                    <span className="truncate text-[10px] font-bold text-foreground">
                      {p.name.split(' (')[0].split(' ').at(-1)}
                    </span>
                  </div>
                  <div className="text-[9px] text-muted-foreground">
                    {playerRating(p)} · ${p.marketValue}M
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[10px] font-bold text-white/70">{slot.label}</div>
                  {/* Round 251: the contrast sweep finally ran on this
                      board and the 40% wash measured 3.80 on the pitch
                      tint. Size keeps the hierarchy; the ink reads. */}
                  <div className="text-[9px] text-white/70">tap</div>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Picker */}
      {activeSlot !== null && (
        <div id="budget-signing-picker" tabIndex={-1} className="mt-4 rounded-2xl border border-border bg-card p-4"
          aria-label="Signing shortlist" role="region"
          onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closePicker(); } }}>
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-bold text-foreground">
              {formation.slots[activeSlot].label} shortlist
            </p>
            <button aria-label="Close signing shortlist" className="flex min-w-11 items-center justify-center" onClick={closePicker}>
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
          <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              ref={searchInput}
              aria-label="Search eligible players by name or club" aria-description="You can also type a position like RW."
              value={search}
              onChange={e => { setSearch(e.target.value); setMarketPage(0); }}
              placeholder="Search…"
              className="min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground"
            />
            <div className="relative">
              <select aria-label="Sort eligible players by price" value={lowestPriceFirst ? 'lowest' : 'highest'}
                onChange={e => { setLowestPriceFirst(e.target.value === 'lowest'); setMarketPage(0); }}
                className="h-full max-w-full appearance-none rounded-lg border border-border !bg-background pl-2 pr-6 text-sm !text-foreground">
                <option value="highest">Highest price</option>
                <option value="lowest">Lowest price</option>
              </select>
              <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2" />
            </div>
          </div>
          {candidates.length > 0 && (
            <p className="mb-3 text-xs text-muted-foreground" role="status">Showing {firstResult + 1} to {lastResult} of {candidates.length} eligible players, {lowestPriceFirst ? 'lowest price first' : 'highest value first'}.</p>
          )}
          {choice && <div className={`${styles.wrap} mb-3 rounded-xl border border-primary/40 bg-primary/5 p-3`} data-budget-preview>
            <p className="text-sm font-bold text-foreground">{choice.name}</p>
            <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">{choice.club} · {choice.position} · <FlagImg name={choice.nationality} size={12} /> {choice.nationality}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div><dt className="text-muted-foreground">Signing cost</dt><dd>${choice.marketValue}M</dd></div>
              <div><dt className="text-muted-foreground">Replacement refund</dt><dd>${current?.marketValue ?? 0}M</dd></div>
              <div><dt className="text-muted-foreground">Remaining after signing</dt><dd>${afterRemaining}M</dd></div>
              <div><dt className="text-muted-foreground">XI rating after signing</dt><dd>{afterRating}</dd></div>
              <div><dt className="text-muted-foreground">Signed after this choice</dt><dd>{afterSquad.length}/{formation.slots.length}</dd></div>
              <div><dt className="text-muted-foreground">Demand condition after signing</dt><dd>{afterCondition ? 'Met so far' : 'Not met yet'}</dd></div>
              {openSlots.length > 0 && minimum !== null && <div>
                <dt className="text-muted-foreground">Minimum to fill {openSlots.length} open {openSlots.length === 1 ? 'slot' : 'slots'}</dt>
                <dd>${minimum}M</dd>
              </div>}
            </dl>
            {scoringPreview && <p className="mt-2 text-sm font-semibold">
              {scoringPreview.total} points before the final. {scoringPreview.rating} for the XI, {scoringPreview.savings} for savings and {scoringPreview.demand} for the board demand.
              {complete && current !== choice && <> Your current XI has {score.total - score.series} before the final.</>}
            </p>}
            {openSlots.length > 0 && <p className="mt-2 text-xs text-muted-foreground">
              {minimum === null ? `This market cannot fill the ${openSlots.length} open ${openSlots.length === 1 ? 'slot' : 'slots'} with different players.`
                : afterRemaining < minimum ? `$${minimum - afterRemaining}M short of the cheapest completion.`
                : `$${afterRemaining - minimum}M left after the cheapest completion.`}
            </p>}
            <p className="mt-2 text-xs text-muted-foreground">The board demand bonus is checked on your completed XI. This preview does not sign anyone.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button ref={confirmRef} onClick={confirmSigning} disabled={!candidates.includes(choice) || current === choice}
                onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault(); }}
                className="min-w-0 flex-1 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">Confirm signing</button>
              <button onClick={cancelPreview} className="rounded-lg border border-border px-3 text-sm">Cancel preview</button>
            </div>
          </div>}
          {squad[activeSlot] && (
            <button
              onClick={releasePlayer}
              className="mb-3 w-full rounded-lg border border-destructive/40 py-2 text-xs font-semibold text-destructive"
            >
              Release {squad[activeSlot]!.name} (+${squad[activeSlot]!.marketValue}M)
            </button>
          )}
          <div ref={results} className="max-h-64 space-y-1.5 overflow-y-auto">
            {candidates.length === 0 && (
              <div className="py-4 text-center text-sm text-muted-foreground" role="status">
                {cheapestEligible === null ? <>
                  <p>No unused players fit this spot in this pool.</p>
                  {era.id === 'today' && topic !== 'all' && <button className="min-h-11 font-bold text-primary"
                    onClick={() => setTopic('all')}>Show all leagues</button>}
                </> : cheapestEligible > remaining + (current?.marketValue ?? 0) ? (
                  <p>The cheapest fit costs ${cheapestEligible}M. Release a player or swap for a cheaper one to free up cash.</p>
                ) : <>
                  <p>No matches for this search.</p>
                  <button className="min-h-11 font-bold text-primary" onClick={() => { setSearch(''); setMarketPage(0); }}>Clear search</button>
                </>}
              </div>
            )}
            {orderedCandidates.slice(firstResult, lastResult).map(p => (
              <button
                key={p.name}
                onClick={event => { previewOpener.current = event.currentTarget; setChoice(p); }}
                aria-label={`Preview signing ${p.name} for $${p.marketValue}M`}
                aria-pressed={choice === p}
                aria-description={p.position + ' · ' + p.club}
                title={`${p.name}, ${p.club}`}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left hover:border-primary/50"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FlagImg name={p.nationality} size={14} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground"><strong className="text-primary">{p.position}</strong> · {p.club}</span>
                  </span>
                </span>
                <span className="ml-3 shrink-0 text-right">
                  <span className="block text-sm font-bold text-primary">{playerRating(p)}</span>
                  <span className="block text-[10px] text-gold">${p.marketValue}M</span>
                </span>
              </button>
            ))}
          </div>
          {pageCount > 1 && <nav aria-label="Signing shortlist pages" className="mt-3 flex items-center justify-between gap-2 text-xs">
            <button type="button" onClick={() => setMarketPage(page - 1)} disabled={page === 0}
              className="min-h-11 rounded-lg border border-border px-3 disabled:opacity-50">Previous</button>
            <span className="text-muted-foreground">{page + 1} / {pageCount}</span>
            <button type="button" onClick={() => setMarketPage(page + 1)} disabled={page + 1 >= pageCount}
              className="min-h-11 rounded-lg border border-border px-3 disabled:opacity-50">Next</button>
          </nav>}
        </div>
      )}

      {/* Done: the goal (owner task 49) */}
      {complete && (
        <div ref={revealRef} className="mt-4 rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Squad complete
          </p>
          <p className="mt-2 font-display text-5xl font-black text-primary">{teamRating}</p>
          <p className="text-sm text-muted-foreground">
            team rating · ${spent}M spent · ${remaining}M left over
          </p>

          {!series && (
            <p className="mt-3 text-sm font-semibold">Before the final you have {score.total} points.</p>
          )}
          <dl aria-label="Score breakdown" className="mx-auto mt-3 grid max-w-md grid-cols-2 gap-2 text-left text-xs sm:grid-cols-4">
            <div><dt>XI rating</dt><dd className="font-bold">{score.rating}</dd></div>
            <div><dt>Savings</dt><dd className="font-bold">{score.savings}</dd></div>
            <div><dt>Board demand</dt><dd className="font-bold">{score.demand}</dd></div>
            <div><dt>Series</dt><dd className="font-bold">{series ? score.series : 'Still to play'}</dd></div>
          </dl>
          {!series && (
            <button
              onClick={playFinal}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-sm font-bold text-background hover:opacity-90"
            >
              <Swords className="h-4 w-4" /> Play the Final vs the Money XI ({moneyRating})
            </button>
          )}

          {series && (
            <div className="mt-4 rounded-xl border border-border bg-background p-4 text-left">
              <p className="text-center text-sm font-bold text-foreground">{series.headline}</p>
              <div className="mt-2 flex items-center justify-center gap-3 text-xs text-muted-foreground">
                <span>Legs: {series.legs.map(l => `${l.userGoals}-${l.aiGoals}`).join(' · ')}</span>
              </div>
              <div className="mt-2 max-h-32 space-y-1 overflow-y-auto">
                {series.legs.flatMap((l, li) =>
                  l.events.slice(0, 3).map((ev, ei) => (
                    <p key={`${li}-${ei}`} className="text-[11px] text-muted-foreground">
                      Leg {li + 1}, {ev.minute}' {ev.text}
                    </p>
                  )),
                )}
              </div>
              <p className="mt-3 text-center font-display text-2xl font-black text-gold">Score: {finalScore}</p>
              <p className="text-center text-[11px] text-muted-foreground">
                team rating + 1 per 200M unspent + 10 for the board demand + 15 for a series win or 5 for a draw
              </p>
            </div>
          )}

          <div className="mt-4 border-t border-border pt-3">
            <h3 className="font-bold">Endurance Cup</h3>
            <p className="text-sm text-muted-foreground">Use your XI and its remaining ${remaining}M across three fixtures. Two reserves can cover tired starters.</p>
            {(!cup || cup.played.length === 3) ? <button type="button" disabled={moneyXi.some(p => !p)}
              className="mt-2 min-h-11 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-50"
              onClick={() => {
                const next = startBudgetCup(formation, era.label, budget, formation.slots.map((_, i) => squad[i]!), moneyXi, pool, {
                  score: finalScore, legs: series ? series.legs.map(leg => [leg.userGoals, leg.aiGoals]) : null,
                });
                if (next && saveCup(next)) openCup(true);
              }}>{cup ? 'Start new cup with this XI' : 'Enter Endurance Cup'}</button> : resumeCup}
            {moneyXi.some(p => !p) && <p className="text-sm">Choose a market with a complete Money XI to enter.</p>}
            {cupMessage && <p role="status" className="text-sm">{cupMessage}</p>}
          </div>
          <button
            onClick={copyShare}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Share my XI'}
          </button>
        </div>
      )}

      <GameNav currentPath="/budget-builder" />
    </div>
  );
}
