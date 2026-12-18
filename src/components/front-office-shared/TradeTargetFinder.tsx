import TradePartners from './TradePartners';
import { otherCore, type Fit } from '@/lib/tradePartners';
import { commitment, onBooks, projectSwap } from '@/lib/tradeProjection';
import { TradeOutlook } from './TradeOutlook';
import SuccessionPlanner from './SuccessionPlanner';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Bookmark, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { lineupImpact, type FinderOffer, type FinderPlayer, type FinderTarget } from '@/lib/tradeFinder';
import { rankedDeals, searchTargets, targetDeals, type TargetDeal, type TargetRank, type TargetQuotes, type TargetRow } from '@/lib/tradeTargets';
import { activePlan, planKey, readPlan, targetLimit, togglePlan, type TradePlan } from '@/lib/tradeShortlist';
import { CostChange, Shortlist, TradeComparison } from './TradeShortlist';
import { TradeFinderOfferDetails } from './TradeFinderFilters';

interface Props<T> {
  league: { teams: Record<string, T>; season: number };
  depthSlots?: import('@/lib/tradeFinder').FinderDepthSlots;
  desk: unknown;
  saveKey: string;
  myTeam: string;
  label: (team: string) => string;
  roster: (team: T) => readonly FinderPlayer[];
  ratingMark?: (team: string, id: string) => ReactNode;
  budgetLabel?: string;
  blocked: () => boolean;
  quote: (id: string, target: FinderTarget) => FinderOffer[];
  accept: (offer: FinderOffer, id: string) => boolean;
}
const control = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-sm text-foreground';
const small = 'min-h-11 rounded-lg px-2 font-semibold text-primary hover:bg-primary/10 disabled:opacity-40';
const money = (m: number) => (m < 0 ? '−' : '') + '$' + Math.abs(Math.round(m * 100) / 100) + 'M';
const size = 5;

function Pages({ page, total, change }: { page: number; total: number; change: (page: number) => void }) {
  if (total <= size) return null;
  return <div className="flex items-center justify-between gap-1 text-xs">
    <button type="button" className={small} disabled={!page} onClick={() => change(page - 1)}>Previous</button>
    <span className="tabular-nums">{page * size + 1}–{Math.min(total, (page + 1) * size)} of {total}</span>
    <button type="button" className={small} disabled={(page + 1) * size >= total} onClick={() => change(page + 1)}>Next</button>
  </div>;
}

function readSlot(key: string) {
  try { return localStorage.getItem(key); } catch { return undefined; }
}

export default function TradeTargetFinder<T>(props: Props<T>) {
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const outside = (event: StorageEvent) => {
      if (event.key === props.saveKey || event.key === planKey(props.saveKey, props.myTeam) || event.key === null) setMoved(true);
    };
    window.addEventListener('storage', outside);
    return () => window.removeEventListener('storage', outside);
  }, [props.saveKey, props.myTeam]);
  return <section aria-label="Target a player" className="rounded-xl border border-primary/30 bg-primary/5 text-left text-xs text-foreground">
    <button type="button" aria-expanded={open} className="flex min-h-12 w-full items-center gap-2 p-3 text-left"
      onClick={() => setOpen(!open)}>
      <Search aria-hidden className="size-4 shrink-0 text-primary" />
      <span className="grow text-sm font-bold">Target a player</span>
      <ChevronDown aria-hidden className={cn('size-4', open && 'rotate-180')} />
    </button>
    {open && (moved ? <p role="alert" className="px-3 pb-3">Your save changed in another tab or your trade lists were updated. Reload to check current offers.</p>
      : <TargetSearch key={planKey(props.saveKey, props.myTeam)} {...props} />)}
  </section>;
}

function TargetSearch<T>({ league, depthSlots, desk, saveKey, myTeam, label, roster, ratingMark, budgetLabel = 'Cap room', blocked, quote, accept }: Props<T>) {
  const [query, setQuery] = useState('');
  const [horizon, setHorizon] = useState(0);
  const [club, setClub] = useState('');
  const [position, setPosition] = useState('');
  const [order, setOrder] = useState<'rating' | 'salary' | 'age'>('rating');
  const [page, setPage] = useState(0);
  const [preview, setPreview] = useState<{
    results: TargetQuotes[]; comparison: boolean; group?: number; league: typeof league; desk: unknown; bytes: string | null;
  }>();
  const [selection, setSelection] = useState<TargetQuotes>();
  const key = planKey(saveKey, myTeam);
  const [lists, setLists] = useState(() => readSlot(key));
  const [warning, setWarning] = useState('');
  const mine = roster(league.teams[myTeam]);
  const clubs = Object.keys(league.teams).filter(id => id !== myTeam).sort((a, b) => label(a).localeCompare(label(b)));
  const rows = clubs.flatMap(teamId => roster(league.teams[teamId]).map(player => ({ teamId, player })));
  const board = activePlan(readPlan(lists), rows, mine);
  const toggle = (list: keyof TradePlan, id: string) => {
    if (readSlot(key) !== lists) {
      setLocked(true);
      setWarning('Your trade lists changed. Reload before editing them.');
      return;
    }
    const next = JSON.stringify(togglePlan(board.plan, list, id));
    try {
      localStorage.setItem(key, next);
      setLists(next);
      setWarning('');
    } catch {
      setWarning('Unable to save this change. Check your browser storage.');
    }
  };
  const [message, setMessage] = useState('');
  const [partnerNotice, setPartnerNotice] = useState('');
  const [review, setReview] = useState<TargetDeal>();
  const [rank, setRank] = useState<TargetRank>('value');
  const [keep, setKeep] = useState(false);
  const [future, setFuture] = useState(false);
  const [cover, setCover] = useState(false);
  const [offset, setOffset] = useState(0);
  const clicked = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const back = useRef<HTMLInputElement>(null);
  const shortlist = useRef<HTMLDivElement>(null);
  const [locked, setLocked] = useState(false);
  const stale = preview && (preview.league !== league || preview.desk !== desk);
  const view = !preview || stale ? 'list' : !selection ? 'compare' : review ? 'review' : 'packages';
  const previous = useRef(view);
  useEffect(() => {
    if (previous.current === view) return;
    const returning = previous.current === 'compare' || message;
    previous.current = view;
    const next = view === 'list' ? (returning ? shortlist.current : back.current) : title.current;
    next?.focus({ preventScroll: true });
    next?.scrollIntoView?.({ block: 'nearest' });
  }, [view, message]);

  const choose = (targets: TargetRow[], comparison: boolean, fits?: Fit[], noPick = false) => {
    setPartnerNotice('');
    if (locked || !targets.length) return;
    if (blocked()) { setMessage('Trading is closed. Check the deadline on your team hub.'); return; }
    const bytes = readSlot(saveKey);
    if (bytes === undefined) { setMessage('Browser storage is unavailable. Enable it to check deals.'); return; }
    if (readSlot(key) !== lists) { setLocked(true); setMessage('Trade lists changed. Reload to check deals.'); return; }
    if (!board.eligible.length) { setMessage('No players available. Uncheck a protected player to look for deals.'); return; }
    const results = targets.map(row => {
      const candidates = fits ? board.eligible.filter(p => fits.some(fit => fit.row === row && fit.send.id === p.id)) : board.eligible;
      const deals = targetDeals(candidates, { teamId: row.teamId, playerId: row.player.id }, quote).map(deal => ({
        ...deal, projection: depthSlots ? projectSwap(mine, deal.outgoing, row.player, depthSlots, league.season) : undefined,
        partner: depthSlots ? otherCore(roster(league.teams[row.teamId]), depthSlots, row.player, deal.outgoing) : undefined,
      })).filter(d => !fits || (lineupImpact(d.offer) > 0 && !d.partner?.gap && (d.partner?.delta ?? -1) >= 0));
      return { row, deals };
    }).filter(result => !fits || result.deals.length);
    if (fits && !results.some(r => r.deals.some(d => !noPick || !d.offer.sweeten))) {
      setPartnerNotice('No accepted swaps in this group' + (noPick ? ' without a pick' : '') + '. Try another group or priority.');
      return;
    }
    setPreview({ results, comparison, league, desk, bytes, group: fits?.length });
    if (fits) setRank('balance');
    setSelection(comparison ? undefined : results[0]);
    setReview(undefined);
    setMessage('');
    setOffset(0);
    setKeep(noPick);
    setCover(false);
    setFuture(false);
    clicked.current = false;
  };
  const finish = () => {
    if (!preview || !review || stale || clicked.current) return;
    clicked.current = true;
    if (readSlot(saveKey) !== preview.bytes || readSlot(key) !== lists) {
      setLocked(true);
      setMessage('This save changed or is unavailable. Reload before making a trade.');
    } else if (accept(review.offer, review.outgoing.id)) {
      const written = readSlot(saveKey);
      const saved = written != null && written !== preview.bytes;
      setLocked(!saved);
      if (saved && board.plan.targets.includes(review.offer.playerId)) toggle('targets', review.offer.playerId);
      setMessage('Acquired ' + review.offer.playerName + ' from ' + label(review.offer.teamId) + ' for ' + review.outgoing.name
        + (review.offer.sweeten ? ' and a draft pick.' : '.')
        + (saved ? '' : ' Save unconfirmed. Keep this page open and check your browser storage.'));
      setPage(0);
    } else setMessage('This deal is no longer available. Check the current roster and deadline.');
    setReview(undefined);
    setSelection(undefined);
    setPreview(undefined);
  };
  if (preview && !stale) {
    const filters = <>
      {preview.group && <p className="rounded-lg bg-background p-2 font-semibold">Partner search · Showing accepted proposals from the {preview.group} swaps checked. Return to All targets to search unrestricted packages.</p>}
      <label className="block">Rank packages by
        <select className={control} value={rank} onChange={e => { setRank(e.target.value as TargetRank); setOffset(0); }}>
          <option value="value">Best trade value</option><option value="lineup">Best core lineup</option>
          {depthSlots && <option value="balance">Best gain for the weaker side of the swap</option>}
          {depthSlots && <option value="next">Best core in {league.season + 1}</option>}
          {depthSlots && <option value="later">Best core in {league.season + 2}</option>}
          <option value="room">Most {budgetLabel.toLowerCase()}</option>
          <option value="cost">Lowest contract change</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-x-4">
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={keep}
          onChange={e => { setKeep(e.target.checked); setOffset(0); }} />Keep all picks</label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={cover}
          onChange={e => { setCover(e.target.checked); setOffset(0); }} />No new lineup gaps</label>
        {depthSlots && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={future}
          onChange={e => { setFuture(e.target.checked); setOffset(0); }} />No new gaps in either future season</label>}
      </div>
      {depthSlots && <p className="text-muted-foreground">Projections compare keeping and trading at today’s ratings. Healthy starters only, with no renewals or replacements. Pay is the annual salary change. Missing contracts are excluded by the future gap filter.</p>}
      {board.plan.protected.length > 0 && <p className="font-semibold">{board.plan.protected.length} protected · Edit in All targets</p>}
    </>;
    if (!selection) return <div className="space-y-2 px-3 pb-3">
      <div className="flex items-center justify-between gap-1 border-t">
        <h4 tabIndex={-1} ref={title} className="scroll-mt-24 text-sm font-bold">Compare targets</h4>
        <button type="button" className={small} onClick={() => setPreview(undefined)}>All targets</button>
      </div>
      {filters}
      <TradeComparison results={preview.results} rank={rank} cover={cover} keep={keep} future={future} budgetLabel={budgetLabel}
        select={(row, deal) => {
          setSelection(preview.results.find(result => result.row === row));
          setOffset(0);
          setReview(deal);
        }} />
    </div>;
    const { row: { player, teamId }, deals } = selection;
    const ranked = rankedDeals(deals, rank, keep, cover, future);
    return <div className="space-y-2 px-3 pb-3">
      <div className="flex items-center justify-between gap-1 border-t pt-2">
        <div className="min-w-0 break-words"><h4 tabIndex={-1} ref={title} className="scroll-mt-24 text-sm font-bold">{player.name}</h4>
          <p>{teamId} · {player.pos} · {player.ovr} OVR{ratingMark?.(teamId, player.id)}</p>
          <p className="text-muted-foreground">Age {player.age} · {money(player.salary)}/yr</p></div>
        <button type="button" className={small} onClick={() => {
          if (review) setReview(undefined);
          else if (preview.comparison) setSelection(undefined);
          else setPreview(undefined);
        }}>
          {review ? 'All deals' : preview.comparison ? 'Compare targets' : 'All targets'}
        </button>
      </div>
      {review ? <>
        {depthSlots && <section className="space-y-2">
          <h5 className="text-sm font-bold">Two-year outlook · Send {review.outgoing.name}</h5>
          {review.partner && <p className="rounded-lg border bg-card p-3">
            <b>{label(teamId)} · Core {review.partner.delta > 0 ? '+' : ''}{review.partner.delta}</b><br />
            Adding {review.outgoing.name} gains {review.partner.gain} starter rating points. Losing {player.name} costs {review.partner.loss} after promoting available cover.
            {review.partner.gap && ' A starter slot opens up.'}
          </p>}
          <TradeOutlook projection={review.projection} detail />
        </section>}
        <TradeFinderOfferDetails key={review.outgoing.id} outgoing={review.outgoing} offer={review.offer}
        teamLabel={label(myTeam)} partnerLabel={label(teamId)} season={league.season} budgetLabel={budgetLabel}
        incomingRatingMark={ratingMark?.(teamId, player.id)} onAccept={finish} confirmAtEnd /></>
        : !deals.length ? <p role="status">No one-for-one swap works under current trade and salary rules, even with an eligible pick.{board.plan.protected.length > 0 && ' Protected players were excluded.'}</p>
        : <>
          {filters}
          {rank === 'cost' && <p>Contract change compares all remaining salaries before tax, dead money or replacements.</p>}
          <p role="status" className="font-semibold">{ranked.length} of {deals.length} packages · {label(teamId)}</p>
          <p className="leading-relaxed text-muted-foreground">Choose who to send to review the deal. Core change sums the ratings of available starters at both positions. An empty slot counts as zero.</p>
          {ranked.slice(offset * size, (offset + 1) * size).map(deal => {
            const { outgoing: p, offer } = deal;
            const change = lineupImpact(offer);
            return <button type="button" className="block w-full space-y-1 rounded-lg border bg-card p-2.5 text-left hover:border-primary"
              key={p.id} aria-label={'Review trade for ' + player.name + ' sending ' + p.name} onClick={() => setReview(deal)}>
              <span className="flex flex-wrap justify-between gap-1"><b className="min-w-0 break-words">{p.name}</b>
                <span className="text-primary">{p.pos} · {p.ovr} OVR</span></span>
              <span className="block text-muted-foreground">Age {p.age} · {money(p.salary)}/yr · {offer.sweeten
                ? (offer.pickRound ? 'Round ' + offer.pickRound + ' pick' : 'Plus a pick') : 'No pick'}</span>
              {rank === 'cost' && <CostChange deal={deal} />}
              <span className="flex flex-wrap justify-between gap-1 tabular-nums">
                {deal.partner && <span>Their core {deal.partner.delta > 0 ? '+' : ''}{deal.partner.delta}</span>}
                <span>Core {change > 0 ? '+' : ''}{change}</span>
                {offer.finances && <span>{budgetLabel} {money(offer.finances.mine.after.room)}</span>}
              </span>
              {depthSlots && <TradeOutlook projection={deal.projection} />}
            </button>;
          })}
          {!ranked.length && <p>Clear a filter to see more packages.</p>}
          <Pages page={offset} total={ranked.length} change={setOffset} />
        </>}
    </div>;
  }

  const targets = searchTargets(horizon ? rows.filter(r => onBooks(r.player, horizon)) : rows, label, query, club, position, order);
  const current = Math.min(page, Math.max(0, Math.ceil(targets.length / size) - 1));
  return <div ref={shortlist} tabIndex={-1} className="scroll-mt-24 space-y-2 px-3 pb-3 focus:outline-none">
    {(message || stale) && <p role="status" className="rounded-lg border bg-card p-2">{message || 'The league changed. Choose a target for updated offers.'}</p>}
    <p className="leading-relaxed text-muted-foreground">Pick a player from another club to see which swaps their GM would accept. You can review salaries and picks before agreeing.</p>
    {depthSlots && <TradePartners mine={mine} eligible={board.eligible} rows={rows} slots={depthSlots} locked={locked}
      notice={partnerNotice} check={(fits, keepPicks) => choose([...new Set(fits.map(fit => fit.row))], true, fits, keepPicks)} />}
    {depthSlots && <SuccessionPlanner mine={mine} rows={rows} slots={depthSlots} season={league.season} scout={projection => {
      setQuery(''); setClub(''); setOrder('rating'); setPage(0); setPosition(projection.position); setHorizon(projection.years);
      back.current?.focus({ preventScroll: true }); back.current?.scrollIntoView?.({ block: 'center' });
    }} />}
    <Shortlist mine={mine} targets={board.targets} plan={board.plan} toggle={toggle} locked={locked}
      compare={() => choose(board.targets, true)} />
    {warning && <p role="alert">{warning}</p>}
    {horizon > 0 && <button type="button" className={small} onClick={() => { setHorizon(0); setPage(0); }}>
      Under contract in {league.season + horizon} · Clear ×</button>}
    <input type="search" ref={back} aria-label="Find a trade target" placeholder="Player or team" className={control} value={query}
      onChange={e => { setQuery(e.target.value); setPage(0); }} />
    <label className="block">Target team<select className={control} value={club} onChange={e => { setClub(e.target.value); setPage(0); }}>
      <option value="">All opponents</option>{clubs.map(id => <option key={id} value={id}>{label(id)}</option>)}
    </select></label>
    <div className="grid grid-cols-2 gap-2">
      <label className="min-w-0">Position<select className={control} value={position} onChange={e => { setPosition(e.target.value); setPage(0); }}>
        <option value="">Any</option>{[...new Set(rows.map(row => row.player.pos))].sort().map(pos => <option key={pos}>{pos}</option>)}
      </select></label>
      <label className="min-w-0">Sort targets<select className={control} value={order} onChange={e => { setOrder(e.target.value as typeof order); setPage(0); }}>
        <option value="rating">Top OVR</option><option value="salary">Lowest pay</option><option value="age">Youngest</option>
      </select></label>
    </div>
    <p role="status" className="font-semibold">{targets.length ? targets.length + (targets.length === 1 ? ' active roster player' : ' active roster players') : 'No matches. Try a different name, team or position.'}</p>
    {targets.slice(current * size, (current + 1) * size).map(row => {
      const { player: p, teamId } = row;
      const saved = board.plan.targets.includes(p.id);
      return <div key={teamId + '-' + p.id} className="flex items-stretch divide-x rounded-lg border bg-card">
        <button type="button" aria-label={'Shortlist ' + p.name + ' from ' + teamId} aria-pressed={saved}
          disabled={locked || (!saved && board.targets.length >= targetLimit)} onClick={() => toggle('targets', p.id)}
          className={cn(small, 'grid min-w-11 place-items-center')}>
          <Bookmark aria-hidden className={cn('size-4', saved && 'fill-current')} />
        </button>
        <button type="button" disabled={locked} aria-label={'Check deals for ' + p.name + ' from ' + teamId}
          className="flex min-h-12 min-w-0 grow flex-wrap items-center justify-between gap-1 rounded-r-lg p-2.5 text-left hover:bg-primary/5"
          onClick={() => choose([row], false)}>
          <span className="min-w-0 break-words"><b>{p.name}</b>
            <span className="block text-muted-foreground">{teamId} · {p.pos} · Age {p.age} · {money(p.salary)}/yr{p.out ? ' · Injured' : ''}</span>
            {horizon > 0 && <span className="block text-primary">{league.season + horizon} · Age {p.age + horizon} · {money(commitment(p)!.amounts[horizon])}</span>}
          </span>
          <b className="shrink-0 text-primary">{p.ovr} OVR{ratingMark?.(teamId, p.id)}</b>
        </button>
      </div>;
    })}
    <Pages page={current} total={targets.length} change={setPage} />
  </div>;
}
