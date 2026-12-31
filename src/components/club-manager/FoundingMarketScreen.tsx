import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Plus, X } from 'lucide-react';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { groupOf, money } from '@/lib/clubManager';
import { foundingVeteran, MIN_FOUNDERS, type FounderOffer, type FoundingMarket } from '@/lib/clubManagerFoundingMarket';
import { foundingOrder } from '@/lib/clubManagerFoundingOrder';
import { foundingBudgetPlan } from '@/lib/clubManagerFoundingBudget';
import { ALL_POSITIONS } from '@/lib/positionFit';

const PAGE = 8;
const BENCH = ['GK', 'DEF', 'MID', 'ATT'] as const;
const field = 'rounded-xl bg-background border border-border px-2 min-h-11 text-base min-w-0';
const folded = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export default function FoundingMarketScreen({ initial, onBack, onStart }: {
  initial: FoundingMarket;
  onBack: () => void;
  onStart: (market: FoundingMarket) => boolean;
}) {
  const [market, setMarket] = useState(initial);
  const [squad, setSquad] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('next');
  const [sort, setSort] = useState('mix');
  const [split, setSplit] = useState(true);
  const [count, setCount] = useState(PAGE);
  const [message, setMessage] = useState('');
  const top = useRevealScroll<HTMLDivElement>('founding-market', { skipFirst: false });
  const { players, starters, formation, ready, funds, budget, wages, wageCap } = market;
  const xi = players.filter(p => starters.includes(p.name));
  const bench = players.filter(p => !starters.includes(p.name));
  const spareKeepers = bench.filter(p => p.positions.includes('GK')).length;
  const outfield = bench.length - spareKeepers;
  const empty = starters.indexOf(null);
  const next = formation.slots[empty];
  const picked = role.startsWith('fit-') ? Number(role.slice(4)) : -1;
  const target = role === 'next' ? next : formation.slots[picked];
  const firstOffer = useRevealScroll<HTMLElement>(role, {
    enabled: picked >= 0 && !squad, skipFirst: false, context: '[data-cm-founding]',
  });
  const pickRole = (value: string) => {
    setRole(value);
    setSquad(false);
    setQuery('');
    setCount(PAGE);
  };
  const cover = next ? undefined : BENCH.find(group =>
    !players.some(p => !starters.includes(p.name) && groupOf(p.position) === group));
  const needs = Math.max(1, MIN_FOUNDERS - players.length, starters.filter(s => !s).length);
  const share = Math.floor(budget * 100 / needs + 1e-6) / 100;
  // When there’s less than £2m per vacancy, a flat split can hide the only
  // affordable XI. Keep the list available while the manager is using it.
  const plan = useMemo(() => !ready && (market.foreignSlots || role === 'budget' || share < 2)
    ? foundingBudgetPlan(market) : undefined, [market, ready, role, share]);
  const budgetPicks = role === 'budget' && plan?.fits;
  const queryKey = folded(query.trim());
  const { matches, hiddenByPrice, otherPositions } = useMemo(() => {
    if (squad) return { matches: players, hiddenByPrice: false, otherPositions: false };
    if (budgetPicks && plan) return { matches: plan.picks, hiddenByPrice: false, otherPositions: false };
    let hiddenByPrice = false;
    let otherPositions = false;
    const fits = (p: FounderOffer) => {
      if (target) {
        if (!p.positions.some(pos => target.allowed.includes(pos))) return false;
      } else if (role === 'next') {
        if (cover && groupOf(p.position) !== cover) return false;
      } else if (role && !p.positions.some(pos => pos === role)) return false;
      return true;
    };
    const filtered = market.offers.filter(p => {
      if (queryKey && !folded(p.name + ' ' + p.club).includes(queryKey)) return false;
      if (!fits(p)) {
        otherPositions = true;
        return false;
      }
      if (split && (p.fee > share || p.wage > wageCap - wages)) {
        hiddenByPrice = true;
        return false;
      }
      return true;
    });
    filtered.sort(foundingOrder(players, sort, target?.label ?? role));
    // A whole page of big-club refusals can hide every viable signing.
    // Rank willing players first, keeping refusals and their reasons searchable.
    const available: FounderOffer[] = [];
    const blocked: FounderOffer[] = [];
    for (const p of filtered) {
      (market.refusal(p) ? blocked : available).push(p);
      if (available.length === count) break;
    }
    const matches = available.length === count
      ? [...available, ...blocked, ...filtered.slice(available.length + blocked.length)]
      : [...available, ...blocked];
    return { matches, hiddenByPrice, otherPositions };
  }, [squad, players, market, plan, budgetPicks, role, target, cover, split, share, wageCap, wages, queryKey, sort, count]);

  const choose = (p: FounderOffer) => {
    const changed = squad ? market.remove(p) : market.sign(p);
    if (!changed) {
      setMessage(squad ? 'Couldn’t undo that deal. Your squad is unchanged.'
        : market.refusal(p) ?? 'That offer fell through. Your budget is unchanged.');
      return;
    }
    setMarket(changed);
    if (!squad) setQuery('');
    if (picked >= 0 || (role === 'budget' && (changed.ready || squad))) setRole('next');
    setCount(PAGE);
    setMessage(squad ? `Removed ${p.name}. You got ${money(p.fee)} back.` : `Signed ${p.name} for ${money(p.fee)}.`);
    if (squad && changed.players.length === 0) setSquad(false);
  };

  if (!players.length && plan !== undefined && !plan?.fits) {
    return <div ref={top} data-cm-founding="" className="mx-auto max-w-lg space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold">Budget check · {formation.name}</h2>
      {market.foreignSlots && <p className="text-sm">You can sign up to {market.foreignSlots.limit} foreign players. Start with at least {MIN_FOUNDERS - market.foreignSlots.limit} from {market.foreignSlots.home}.</p>}
      <p role="alert" className="text-sm">{plan && plan.fee > funds
        ? 'Filling all 11 spots and the bench costs ' + money(plan.fee) + '. Try a budget of ' + money(Math.ceil(plan.fee)) + ' or more.'
        : 'We couldn’t fit a full squad. Try a higher budget or a different formation.'}</p>
      <button type="button" className="min-h-11 rounded-lg bg-primary px-4 font-bold text-primary-foreground" onClick={onBack}>Edit budget</button>
    </div>;
  }

  return <div ref={top} className="mx-auto max-w-3xl space-y-3 pb-32 text-foreground" data-cm-founding="">
    <div className="flex items-center justify-between gap-2 pr-7">
      <button type="button" className="min-h-11 inline-flex items-center gap-1 text-sm text-muted-foreground"
        onClick={() => players.length ? setLeaving(true) : onBack()}>
        <ArrowLeft size={16} /> Club setup
      </button>
      <span className="text-xs text-muted-foreground">{market.year} · Sandbox</span>
    </div>
    {leaving && <div role="alert" className="rounded-xl border border-border bg-card p-3 text-sm">
      Leave setup and discard these signings?
      <div className="mt-1 flex gap-4">
        <button className="min-h-11 font-bold text-primary" onClick={() => setLeaving(false)}>Keep building</button>
        <button className="min-h-11" onClick={onBack}>Discard draft</button>
      </div>
    </div>}
    <section className="rounded-2xl border border-border bg-card p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate font-display text-lg font-bold">{market.name}</h2>
        <span className="shrink-0 text-xs font-semibold text-primary">{formation.name}</span>
      </div>
      <div className="my-2 grid grid-cols-2 gap-1 tabular-nums">
        <div><div className="text-xs text-muted-foreground">Left of {money(funds)}</div>
          <strong className="font-display text-xl text-gold">{money(budget)}</strong>
        </div>
        <div><div className="text-xs text-muted-foreground">Wages per week</div>
          <span className="text-sm font-bold">£{wages}k / £{wageCap}k</span>
        </div>
      </div>
      <div className="grid grid-cols-6 gap-1 sm:grid-cols-[repeat(11,minmax(0,1fr))]" role="group" aria-label="Starting positions">
        {formation.slots.map((slot, i) => <button type="button" key={i} disabled={!!starters[i]}
          title={starters[i] ?? slot.allowed.join(' / ')}
          aria-label={slot.label + ' ' + (starters[i] ?? 'open') + ', slot ' + (i + 1)}
          aria-pressed={!squad && target === slot} onClick={() => pickRole('fit-' + i)}
          className="grid min-h-11 place-items-center rounded-lg bg-secondary text-xs font-bold disabled:bg-primary/15 disabled:text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
          {slot.label}{starters[i] && <Check aria-hidden size={13} />}
        </button>)}
      </div>
      {market.foreignSlots && <p className="mt-2 text-xs">
        Foreign players {market.foreignSlots.used}/{market.foreignSlots.limit} · Players from {market.foreignSlots.home} don’t use a spot.
      </p>}
      {ready ? <div className="mt-2 text-xs" data-founding-cover="" aria-live="polite">
        <p className="font-semibold tabular-nums">Starting XI {Math.round(xi.reduce((sum, p) => sum + p.rating, 0) / xi.length * 10) / 10} OVR · £{wageCap - wages}k left per week</p>
        <p className="mt-1 text-muted-foreground">
          Bench · {outfield} outfield · {spareKeepers === 0 ? 'No backup keeper' : spareKeepers === 1 ? '1 keeper' : spareKeepers + ' keepers'}
        </p>
        <p className="mt-1 text-muted-foreground">Your save starts when you confirm the team.</p>
        {!outfield && <p className="mt-1">You have no outfield subs. Try adding a defender or midfielder.</p>}
      </div> : <p className="mt-2 text-xs text-muted-foreground">Tap an open spot to see who fits. Fill all 11 spots and sign at least {MIN_FOUNDERS} players. Your save starts when you confirm the team.</p>}
    </section>
    <div className="grid grid-cols-2 gap-2">
      <button aria-pressed={!squad} onClick={() => setSquad(false)}
        className="min-h-11 rounded-xl text-sm font-bold bg-secondary aria-pressed:bg-primary/15 aria-pressed:text-primary">Market</button>
      <button aria-pressed={squad} onClick={() => setSquad(true)}
        className="min-h-11 rounded-xl text-sm font-bold bg-secondary aria-pressed:bg-primary/15 aria-pressed:text-primary">Squad ({players.length})</button>
    </div>
    {!squad && plan !== undefined && <div className="rounded-xl border border-border bg-card px-3 py-2 text-sm">
      {plan?.fits ? <>
        <p>{plan.picks.length === 1 ? 'One more signing' : plan.picks.length + ' more signings'} for {money(plan.fee)}. {budgetPicks ? 'Pick who to sign first.' : 'These picks cover the open spots.'}</p>
        <button type="button" className="min-h-11 font-bold text-primary" onClick={() => pickRole(budgetPicks ? 'next' : 'budget')}>
          {budgetPicks ? 'Back to market' : 'Show budget picks'}
        </button>
      </> : <>
        <p role="alert">We couldn’t fit the remaining signings. Remove a player to get their fee back.</p>
        <button type="button" className="min-h-11 font-bold text-primary" onClick={() => setSquad(true)}>Review squad</button>
      </>}
    </div>}
    {!squad && !budgetPicks && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <input type="search" className={field + ' col-span-2'} aria-label="Search players or clubs"
        value={query} onChange={e => { setQuery(e.target.value); setCount(PAGE); }} placeholder="Player or club" />
      <div className="relative">
        <select aria-label="Position" className={field + ' w-full appearance-none !bg-card !text-foreground pr-6'} value={role} onChange={e => pickRole(e.target.value)}>
        <option value="next">{next ? 'Next · ' + next.label : cover ? 'Sub · ' + cover : 'Bench'}</option>
        {picked >= 0 && <option value={role}>Fits {target.label}</option>}
        <option value="">All positions</option>
        {ALL_POSITIONS.map(pos => <option key={pos}>{pos}</option>)}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-3.5" size={16} />
      </div>
      <div className="relative">
        <select aria-label="Sort market" className={field + ' w-full appearance-none !bg-card !text-foreground pr-6'} value={sort} onChange={e => { setSort(e.target.value); setCount(PAGE); }}>
        <option value="mix">Squad mix</option>
        <option value="rating">{target ? 'Best fit' : 'Top rated'}</option><option value="fee">Cheapest</option><option value="age">Youngest</option>
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-3.5" size={16} />
      </div>
      <label className="col-span-full flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-primary" checked={split} onChange={e => { setSplit(e.target.checked); setCount(PAGE); }} />
        Spread my budget · up to {money(share)}
      </label>
    </div>}
    {!squad && !budgetPicks && <p className="text-xs text-muted-foreground">
      {target && <strong className="text-foreground">{target.allowed.join(' / ')} · </strong>}
      Players you can sign come first.
      {sort === 'mix' && <span className="mt-1 block">Squad mix weighs position, OVR and your team’s age mix.</span>}
    </p>}
    <p className="text-sm text-primary" role="status">{message}</p>
    {!matches.length && <div className="text-sm text-muted-foreground" role="status">
      {squad ? 'Your squad is empty. Head to the market to sign your first player.'
        : hiddenByPrice ? <><p>Matching players are outside your budget split or wage limit.</p>
          <button type="button" className="min-h-11 font-bold text-primary" onClick={() => { setSplit(false); setCount(PAGE); }}>Show all prices</button></>
        : queryKey && otherPositions ? <><p>There are matches at other positions.</p>
          <button type="button" className="min-h-11 font-bold text-primary" onClick={() => { setRole(''); setCount(PAGE); }}>Search all positions</button></>
        : queryKey ? <><p>No matches for this search.</p>
          <button type="button" className="min-h-11 font-bold text-primary" onClick={() => { setQuery(''); setCount(PAGE); }}>Clear search</button></>
        : 'No matches. Try another position.'}
    </div>}
    <div className="grid gap-2 sm:grid-cols-2">
      {matches.slice(0, squad ? players.length : count).map((p, index) => {
        const reason = squad ? null : market.refusal(p);
        const start = starters.indexOf(p.name);
        return <article ref={index === 0 ? firstOffer : undefined} key={p.name + '|' + p.club + '|' + p.position + '|' + p.age}
          className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center gap-2">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 font-display text-lg font-bold text-primary">{p.rating}</span>
            <div className="min-w-0">
              <h3 className="break-words text-sm font-bold">{p.name}</h3>
              <p className="break-words text-xs text-muted-foreground">{p.position} · {p.age} · {p.club}{market.foreignSlots && (p.foreign ? ' · Foreign' : ' · Local')}</p>
              {!reason && foundingVeteran(p.age) && <p className="mt-1 text-xs text-primary">Won't retire after year one</p>}
              {!reason && p.age >= 41 && <p className="mt-1 text-xs text-gold">Retires at 42</p>}
              {p.positions.length > 1 && <p className="mt-1 text-xs text-primary">Also plays {p.positions.slice(1).join(', ')}</p>}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
            <div className="text-xs tabular-nums">
              {squad && <p className="font-bold text-primary">{start < 0 ? 'Bench' : 'Starting ' + formation.slots[start].label}</p>}
              <strong>{money(p.fee)}</strong> · £{p.wage}k/wk
            </div>
            {!reason && <button type="button" aria-label={(squad ? 'Remove ' : 'Sign ') + p.name}
              className={'inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-3 text-sm font-bold ' +
                (squad ? 'bg-secondary' : 'bg-primary text-primary-foreground')} onClick={() => choose(p)}>
              {squad ? <><X aria-hidden size={14} /> Remove</> : <><Plus aria-hidden size={14} /> Sign</>}
            </button>}
          </div>
          {reason && <p className="mt-1 text-xs text-muted-foreground">{reason}</p>}
        </article>;
      })}
    </div>
    {!squad && matches.length > count && <button type="button" className="min-h-11 w-full rounded-xl bg-secondary text-sm font-bold"
      onClick={() => setCount(n => n + PAGE)}>Show more ({matches.length - count} left)</button>}
    <div data-game-rail-dock="full" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur [body[data-consent-pending]_&]:bottom-[var(--dukb-consent-height,230px)]">
      {market.leagueTarget && <p data-founding-target="" role="status" aria-atomic="true"
        className="mx-auto max-w-3xl px-3 pt-2 text-xs">
        <span className="font-semibold text-primary">Board target</span> · {market.leagueTarget.label}
      </p>}
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-3 py-2">
        <div className="min-w-0 text-xs">
          <div className="font-bold tabular-nums">{players.length} / 30 · {money(budget)} left</div>
          <div className="text-muted-foreground">{ready ? 'Ready to play' : next ? 'Need ' + next.label : 'Sign ' + needs + ' more'}</div>
        </div>
        <button type="button" disabled={!ready} onClick={() => {
          if (!onStart(market)) setMessage('Couldn’t start. Check your save slot in case it changed in another tab.');
        }} className="min-h-11 shrink-0 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground disabled:bg-secondary disabled:text-muted-foreground">
          Start career
        </button>
      </div>
    </div>
  </div>;
}
