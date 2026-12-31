import { SummerBudgetForecast } from './SummerBudgetForecast';
import { WorkPermit } from './WorkPermit';
import { ChevronDown } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { canModelReleases, changeRivalReleases, MAX_RIVAL_RELEASES, MAX_WAITING_RELEASES } from '@/lib/clubManagerRivalReleases';
import { eligibleForSummer, offerIdentity, offerLimits, withdrawSummerOffer, type SummerOffer } from '@/lib/clubManagerSummerOffer';
import { clubPlayerSearch } from '@/lib/clubPlayerSearch';
import { usePlayerSearchReport } from './usePlayerSearchReport';
import { cn } from '@/lib/utils';
import {
  januarySpotNotice, offerSummerStart, worldYear, defendingLeagueChampion, freeAgentBlock, freeAgentRefusal, freeAgentTerms,
  freeAgentsAtCurrentRatings, freeAgentPositions, moneyIn, negotiableLengths, wageBill, wageCapOf, wageRoomQuote, WAGE_ROOM_STEP,
} from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';
import { CommitmentEstimate, ContractLengthPicker } from '@/components/club-manager/ContractLengthPicker';
import type { CareerState, FreeAgent, FreeAgentBlock } from '@/lib/clubManager';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';

// Quote the same whole steps as Finances. Leave room for the signing
// bonus too. A quote never adjusts the budget or selects a contract.
function wageAdvice(career: CareerState, agent: FreeAgent, terms: ReturnType<typeof freeAgentTerms>, lengths: number[]) {
  const { wage, fee, years } = terms;
  const bill = wageBill(career);
  const short = bill + wage - wageCapOf(career, bill);
  const steps = Math.ceil(short / WAGE_ROOM_STEP.weekly);
  const quote = wageRoomQuote(career, steps);
  const currency = currencySymbol(career);
  const need = `You need ${currency}${formatNumber(short)}k more a week.`;
  if (!quote || quote.budget < fee) {
    const gap = Math.round((fee - career.budget) * 1_000_000);
    const current = gap > 0
      ? ` You’re also short ${currency}${formatNumber(gap)} on the bonus.`
      : ' Free up wages to keep these terms.';
    // Compare bonuses after pricing the extra wage room. A different
    // length alone can't lift the cap or put this player in Can sign now.
    const alternative = quote && lengths.filter(n => n < years).reverse()
      .find(n => freeAgentTerms(agent, career, n).fee <= quote.budget);
    return need + current + (alternative
      ? ` At ${alternative} years, you could pay for both the extra wage room and the bonus.`
      : '');
  }
  const amount = currency + formatNumber(Math.round(quote.cost * 1_000_000));
  return need + ` In Home, open Finances and choose Adjust wage budget. ${steps} ${steps === 1 ? 'step costs' : 'steps cost'} ${amount} and you’ll have enough left for the bonus.`;
}

const FREE_AGENT_BLOCK_COPY: Record<Exclude<FreeAgentBlock, 'notInterested'>, { face: string; title: string }> = {
  notInPool: { face: 'Gone', title: 'He is not on the free agent list any more.' },
  inSquad: { face: 'In your squad', title: 'He is already in your squad.' },
  releasedByYou: { face: 'You let him go', title: 'You released him, so he will not sign for you again.' },
  justLeft: { face: 'No old deal', title: 'This older free-agent record has no verified past contract, so the same-season return is unavailable.' },
  squadFull: { face: 'Squad full', title: 'Make room below 30 players before signing.' },
  foreignLimit: { face: 'Foreign slots full', title: 'Make room in your foreign player slots before signing.' },
  overCap: { face: 'Over the cap', title: 'His wage would take you over the wage cap.' },
  cantAfford: { face: 'Too dear', title: 'You cannot cover his signing on fee.' },
  invalidTerm: { face: 'Invalid length', title: 'Choose one of the available contract lengths.' },
};

const FREE_AGENT_REASON: Record<FreeAgent['reason'], string> = {
  released: 'you let him go',
  expired: 'deal ran out',
  unattached: 'no club',
};

interface FreeAgentPoolProps {
  initialQuery?: string;
  onCommit?: (make: (current: CareerState) => CareerState | null) => boolean;
  career: CareerState;
  onSignFreeAgent?: (name: string, years?: number) => void;
}

/** The existing pool and engine quote, shared by the contracts and transfer desks. */
export function FreeAgentPool({ career, onCommit, onSignFreeAgent, initialQuery = '' }: FreeAgentPoolProps) {
  const [query, setQuery] = useState(initialQuery);
  const lookup = clubPlayerSearch(query);
  const pool = onSignFreeAgent ? freeAgentsAtCurrentRatings(career) : [];
  const found = pool.map((agent, index) => ({ agent, index })).filter(({ agent }) => lookup.matches(agent.name));
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (!initialQuery) return;
    field.current?.focus({ preventScroll: true });
    field.current?.scrollIntoView?.({ block: 'center' });
  }, [initialQuery]);
  usePlayerSearchReport({
    eraId: career.eraId, phase: 'free', active: !!onSignFreeAgent && lookup.active,
    matches: found.length, closed: career.transferWindow === null,
  });
  const [lengths, setLengths] = useState<Record<string, number>>({});
  const [extra, setExtra] = useState<number>();
  const [preview, setPreview] = useState<string>();
  const [summerError, setSummerError] = useState<string>();
  const pending = career.summerOffer;
  const offerFeedback = useRef<HTMLDivElement>(null);
  const revealOffer = useRef(false);
  useLayoutEffect(() => {
    if (!revealOffer.current || !offerFeedback.current) return;
    revealOffer.current = false;
    offerFeedback.current.focus({ preventScroll: true });
    offerFeedback.current.scrollIntoView?.({ block: 'nearest' });
  }, [pending, summerError]);
  const [releaseError, setReleaseError] = useState(false);
  const [filter, setFilter] = useState<'all' | 'ready' | 'wages'>('all');
  const readyOnly = filter === 'ready';
  const active = career.rivalReleases === true;
  const departures = pool.filter(player => player.rivalExit);
  if (!onSignFreeAgent) return null;
  const money = moneyIn(career);
  const limitsText = (quote: Pick<SummerOffer, 'wage' | 'fee' | 'extra'>) => {
    const limits = offerLimits(quote);
    return `Up to ${limits.wage}k a week and ${currencySymbol(career)}${formatNumber(Math.round(limits.fee * 1_000_000))} to join.`;
  };
  // Keep the original index for search, contracts and signing. Recheck the
  // selected deal after every change to wages, terms or roster space.
  const offers = found.map(({ agent: f, index: i }) => {
    const options = negotiableLengths(f.age);
    const years = options.includes(lengths[f.name]) ? lengths[f.name] : undefined;
    const block = freeAgentBlock(career, f, years);
    const terms = freeAgentTerms(f, career, years);
    const back = block === 'squadFull' && januarySpotNotice(career);
    const refusal = back ? { face: back, title: back + ' Sell first to make room.' }
      : block === 'notInterested' ? freeAgentRefusal(career, f)
      : block === 'overCap' ? { face: FREE_AGENT_BLOCK_COPY.overCap.face, title: wageAdvice(career, f, terms, options) }
      : block ? FREE_AGENT_BLOCK_COPY[block] : null;
    // Fee floors, wages and registration rules still apply to a shorter deal.
    // Suggest the nearest affordable length without selecting or signing it.
    const shorter = block === 'cantAfford'
      ? options.filter(n => n < terms.years).reverse()
          .find(n => freeAgentBlock(career, f, n) === null)
      : undefined;
    return { f, i, options, years, block, refusal, shorter, terms };
  });
  const ready = offers.filter(o => !o.block || o.shorter !== undefined);
  // Keep a player in place when changing the length takes the fee over budget.
  const wages = offers.filter(o => o.block === 'overCap');
  const declined = offers.filter(o => o.block === 'notInterested').length;
  const visible = readyOnly ? ready : filter === 'wages' ? wages : offers;
  return (
    <section aria-label="Free agents" className="mt-3 pt-2 border-t border-border/40">
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">
        Free agents{career.transferWindow === null ? ', and the window being shut does not stop these' : ''}
      </div>
      {(pending || summerError) && <div ref={offerFeedback} tabIndex={-1}>
        {pending && (
          <div className="mb-3 space-y-1 rounded-xl border border-primary/40 bg-primary/5 p-3 text-xs">
            <p role="status" className="font-semibold">Summer {worldYear(career) + 1} offer sent to {pending.name}</p>
            <p>{pending.years} years · {limitsText(pending)}</p>
            <p>We’ll check the deal when next season starts. It’s off if you change clubs or bring him in now.</p>
            {onCommit && <button type="button" className="min-h-11 font-semibold text-primary"
              onClick={() => setSummerError(onCommit(current => withdrawSummerOffer(current, pending))
                ? undefined : 'Couldn’t withdraw the offer. Reopen the desk to check it.')}>
              Withdraw offer
            </button>}
            <SummerBudgetForecast career={career} />
          </div>
        )}
        {summerError && <p role="alert" className="mb-2 text-xs text-destructive">{summerError}</p>}
      </div>}
      {onCommit && canModelReleases(career) && (
        <div className="mb-3 rounded-xl border border-border bg-card px-3 pb-3 text-left" data-cm-rival-releases>
          <button type="button" role="switch" aria-checked={active} aria-label="Rival club releases"
            className="flex min-h-12 w-full items-center justify-between gap-3 text-left text-sm font-semibold"
            onClick={() => setReleaseError(!onCommit(current => current === career ? changeRivalReleases(current, !active) : null))}>
            Rival club releases
            <span aria-hidden className={cn('flex items-center gap-1.5 text-xs', active ? 'text-primary' : 'text-muted-foreground')}>
              {active ? 'On' : 'Off'}
              <span className={cn('flex h-5 w-9 rounded-full p-1', active ? 'justify-end bg-primary' : 'bg-muted-foreground')}>
                <span className="h-3 w-3 rounded-full bg-background" />
              </span>
            </span>
          </button>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Each summer, up to {MAX_RIVAL_RELEASES} clubs can release a senior reserve by mutual agreement.
            Your league is checked first. Only clubs with enough cover qualify. These moves happen only in this save.
          </p>
          {active && <p role="status" className="mt-2 text-xs font-medium">
            {departures.length} of {MAX_WAITING_RELEASES} places filled · Next review after season {career.season}
          </p>}
          {!active && departures.length > 0 && <p className="mt-2 text-xs">Previous releases stay available until they sign or leave.</p>}
          {releaseError && <p role="alert" className="mt-2 text-xs text-destructive">Couldn’t save that change. Reopen your career and try again.</p>}
        </div>
      )}
      {(pool.length > 0 || query) && <input ref={field} type="search" aria-label="Find a free agent" value={query}
        placeholder="Find a free agent" onChange={event => setQuery(event.target.value)}
        className="mb-2 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base" />}
      {lookup.active && <p role="status" className="text-xs text-muted-foreground">{visible.length} of {pool.length} free agents</p>}
      {pool.length === 0 && <p className="text-xs text-muted-foreground">No free agents available right now.</p>}
      {pool.length > 0 && (
        <div className="mb-2 space-y-1 text-xs">
          {defendingLeagueChampion(career) && <p className="leading-relaxed text-muted-foreground">
            As league champs, you can re-sign players whose deals just expired if we have their old contract. Wages and signing bonuses still apply.
          </p>}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Free agent filters">
            <button type="button" onClick={() => setFilter(readyOnly ? 'all' : 'ready')}
              className={cn('min-h-11 rounded-lg border px-3 font-semibold', readyOnly
                ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground')}>
              {readyOnly ? 'Show all' : 'Can sign now'} ({readyOnly ? offers.length : ready.length})
            </button>
            {(wages.length > 0 || filter === 'wages') && (
              <button type="button" onClick={() => setFilter(filter === 'wages' ? 'all' : 'wages')}
                className={cn('min-h-11 rounded-lg border px-3 font-semibold', filter === 'wages'
                  ? 'border-primary bg-primary/10 text-primary' : 'border-border text-foreground')}>
                {filter === 'wages' ? 'Show all' : 'Over wage cap'} ({filter === 'wages' ? offers.length : wages.length})
              </button>
            )}
          </div>
          {declined > 0 && <p className="leading-relaxed text-muted-foreground" role="status">
            {declined} {declined === 1 ? 'player declined' : 'players declined'}{lookup.active ? ' in this search' : ''}.
          </p>}
          {filter === 'wages' && !!offers.length && (
            <p role="status" className="leading-relaxed text-muted-foreground">
              {wages.length
                ? 'These players are open to talks. Check what you’d need for wages and signing bonuses.'
                : 'No wage blocks here. Show all to see the other deals.'}
            </p>
          )}
          {filter !== 'wages' && !ready.length && !!offers.length && <p role="status" className="text-muted-foreground">
            {readyOnly ? 'Show all to see what’s blocking each deal.' : 'No deals available on these terms. Check the reasons below.'}
          </p>}
        </div>
      )}
      <WorkPermit career={career} players={visible.map(o => o.f)} />
      <div className="max-h-80 overflow-y-auto">
        {visible.map(({ f, i, options, years, block, refusal, shorter, terms: t }) => {
          const other = freeAgentPositions(career, f).slice(1);
          const plan = onCommit && eligibleForSummer(career, f)
            && (!block || block === 'squadFull' || block === 'overCap' || block === 'cantAfford');
          const identity = offerIdentity(career.season, f);
          return (
            <div key={f.name} className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2 border-b border-border/30 last:border-0">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="min-w-0 text-xs text-foreground truncate" title={f.name}>{f.name}</span>
                  {f.generated && <MadeUpTag title="Not a real player. This game made him up." />}
                </div>
                {f.rivalExit && <p className="my-1 text-xs leading-normal">
                  <span className="font-medium text-primary">Left {f.rivalExit.club} · Season {f.since}</span><br />
                  <span className="text-muted-foreground">Mutual release with {f.rivalExit.ahead} higher-rated players in his position group.</span>
                </p>}
                <div className="text-xs text-muted-foreground">
                  {f.position}, {f.rating} rated, {f.age}{!f.rivalExit && ', ' + (f.trimmed ? 'released to meet the squad limit' : FREE_AGENT_REASON[f.reason])}
                </div>
                {other.length > 0 && <p className="text-xs text-primary">Also plays {other.join(', ')}</p>}
                {refusal && <p className="my-1 text-xs leading-relaxed">{refusal.title}</p>}
                {shorter !== undefined && <p role="status" className="my-1 text-xs leading-relaxed text-primary">
                  A {shorter}-year deal fits your budget. The signing bonus is {money(freeAgentTerms(f, career, shorter).fee)}.
                </p>}
                <div className="text-xs text-muted-foreground">
                  {t.wage}k a week for {t.years} years, {money(t.fee)} to sign, no transfer fee
                </div>
                {(plan || !block || block === 'cantAfford' || block === 'overCap') && <>
                  <ContractLengthPicker name={f.name} years={t.years} lengths={options}
                    onChange={value => setLengths(current => ({ ...current, [f.name]: value }))} />
                  <CommitmentEstimate career={career} age={f.age} years={t.years} wage={t.wage} bonus={t.fee} />
                </>}
              </div>
              <div className="grid min-w-0 gap-1">
                <button
                  data-sign-index={i}
                  onClick={() => years === undefined ? onSignFreeAgent(f.name) : onSignFreeAgent(f.name, years)}
                  disabled={!!block}
                  title={refusal ? refusal.title : `${t.years} years at ${t.wage}k a week and ${money(t.fee)} to sign. No transfer fee, and the window being shut does not matter.`}
                  className={cn('w-full sm:w-auto min-h-11 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all',
                    block ? 'bg-secondary text-muted-foreground cursor-not-allowed' : 'bg-primary text-primary-foreground hover:opacity-90')}
                >
                  {refusal ? refusal.face : `Sign · ${t.wage}k/w · ${t.years}y · ${money(t.fee)}`}
                </button>
                {plan && <button type="button" aria-expanded={preview === identity}
                  className="min-h-11 rounded-lg border border-border px-2 text-xs font-semibold"
                  onClick={() => { setPreview(preview === identity ? undefined : identity); setExtra(undefined); setSummerError(undefined); }}>
                  {preview === identity ? 'Close offer' : 'Offer next summer'}
                </button>}
              </div>
              {plan && preview === identity && (
                <div className="col-span-full space-y-1 rounded-lg bg-secondary/50 p-3 text-xs leading-relaxed">
                  <strong>{f.name} · Summer {worldYear(career) + 1} to {worldYear(career) + 1 + t.years}</strong>
                  <label className="flex flex-wrap items-center gap-2">
                    Spending limit
                    <span className="relative inline-flex max-w-full items-center">
                      <select className="min-h-11 max-w-full appearance-none rounded-lg border border-border bg-card pl-2 pr-7 text-sm text-foreground"
                        value={extra ?? 0} onChange={event => setExtra(Number(event.target.value) || undefined)}>
                        <option value={0}>Today’s price</option>
                        <option value={10}>Allow up to 10% more</option>
                        <option value={25}>Allow up to 25% more</option>
                      </select>
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4 text-foreground" />
                    </span>
                  </label>
                  <p>{limitsText({ ...t, extra })} Nothing comes out today.</p>
                  <p>One offer at a time. If you stay and he agrees, we’ll pay his asking price next season.
                    He’ll need to be free and fit your squad, wage cap and budget.</p>
                  <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground"
                    onClick={() => {
                      revealOffer.current = true;
                      if (onCommit(current => offerSummerStart(current, {
                        club: career.clubName, season: career.season, name: f.name, identity, ...t, ...(extra && { extra }),
                      }))) {
                        setSummerError(undefined);
                        setPreview(undefined);
                      } else setSummerError('Couldn’t send the offer. Reopen the desk to check his terms.');
                    }}>Send summer offer</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
