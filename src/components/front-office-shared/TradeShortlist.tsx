import { TradeOutlook } from './TradeOutlook';
import { useState } from 'react';
import { Bookmark, ShieldCheck, X } from 'lucide-react';
import { lineupImpact, type FinderPlayer } from '@/lib/tradeFinder';
import { compareTargets, type TargetDeal, type TargetQuotes, type TargetRank, type TargetRow } from '@/lib/tradeTargets';
import { salaryDelta, targetLimit, type TradePlan } from '@/lib/tradeShortlist';
import { cn } from '@/lib/utils';

const action = 'min-h-11 rounded-lg px-2 font-semibold text-primary hover:bg-primary/10 disabled:opacity-50';
const primary = 'min-h-11 rounded-lg bg-primary px-3 font-bold text-primary-foreground disabled:opacity-50';
const money = (m: number) => (m < 0 ? '−' : '') + '$' + Math.abs(Math.round(m * 100) / 100) + 'M';
const signed = (v: number) => (v > 0 ? '+' : '') + Math.round(v * 100) / 100;

interface PlanProps {
  mine: readonly FinderPlayer[];
  targets: TargetRow[];
  plan: TradePlan;
  toggle: (list: keyof TradePlan, id: string) => void;
  compare: () => void;
  locked: boolean;
}

export function Shortlist({ mine, targets, plan, toggle, compare, locked }: PlanProps) {
  const [search, setSearch] = useState('');
  const protectedCount = plan.protected.length;
  const matches = mine.filter(p => (p.pos + ' ' + p.name).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b.ovr - a.ovr);
  return <div className="rounded-xl border bg-background px-3">
    <div className="flex min-h-11 items-center gap-2 font-bold">
      <Bookmark className="size-4 text-primary" aria-hidden />Shortlist
      <span className="ml-auto tabular-nums">{targets.length} / {targetLimit}</span>
    </div>
    {!targets.length && <p className="pb-2 leading-relaxed text-muted-foreground">Bookmark up to three targets to compare the best deal for each. Your lists stay in this browser.</p>}
    {targets.map(({ player, teamId }) => <div key={player.id} className="flex items-center justify-between gap-2 border-t">
      <div className="min-w-0 break-words"><b>{player.name}</b>
        <span className="block text-muted-foreground">{teamId} · {player.pos} · {player.ovr} OVR</span>
      </div>
      <button type="button" className={cn(action, 'grid min-w-11 place-items-center')} aria-label={'Remove ' + player.name + ' from shortlist'}
        onClick={() => toggle('targets', player.id)}><X className="size-4" aria-hidden /></button>
    </div>)}
    <details className="border-t">
      <summary className="cursor-pointer py-3.5 font-semibold"><ShieldCheck className="mr-1 inline size-4 text-primary" aria-hidden />
        Protect players · {protectedCount}</summary>
      <p className="text-muted-foreground">Checked players stay out of targeted offers. You can still trade them manually or shop them in Trade Finder.</p>
      <input type="search" aria-label="Search your roster" value={search} placeholder="Name or position"
        className="my-2 min-h-11 w-full rounded-lg border bg-card px-2 text-sm" onChange={e => setSearch(e.target.value)} />
      <div className="max-h-48 overflow-y-auto overscroll-contain" role="group" aria-label="Protected players">
        {matches.map(p => <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-2 border-t px-1">
          <input type="checkbox" checked={plan.protected.includes(p.id)} onChange={() => toggle('protected', p.id)} aria-label={'Protect ' + p.name} />
          <span className="min-w-0 grow break-words">{p.name}</span>
          <b className="shrink-0">{p.pos} · {p.ovr}</b>
        </label>)}
        {!matches.length && <p className="pb-3">No players found.</p>}
      </div>
    </details>
    {targets.length > 0 && <button type="button" className={cn(primary, 'mb-3 w-full')} disabled={locked}
      onClick={compare}>Compare shortlist</button>}
    {targets.length === targetLimit && <p className="pb-3 text-muted-foreground">Remove a target to add another.</p>}
  </div>;
}

export function CostChange({ deal }: { deal: TargetDeal }) {
  const delta = salaryDelta(deal);
  return <span>Contract change <b className="whitespace-nowrap">{delta === null ? 'Unknown' : (delta > 0 ? '+' : '') + money(delta)}</b></span>;
}

interface ComparisonProps {
  results: TargetQuotes[];
  rank: TargetRank;
  keep: boolean;
  cover: boolean;
  future?: boolean;
  budgetLabel: string;
  select: (row: TargetRow, deal?: TargetDeal) => void;
}

export function TradeComparison({ results, rank, keep, cover, future, budgetLabel, select }: ComparisonProps) {
  const choices = compareTargets(results, rank, keep, cover, future);
  return <div className="space-y-2">
    <p role="status" className="font-semibold">{choices.filter(c => c.best).length} of {choices.length} {choices.length === 1 ? 'target' : 'targets'} with a matching deal</p>
    <p className="leading-relaxed text-muted-foreground">Each deal is an alternative. Your top match comes first.</p>
    <details>
      <summary className="cursor-pointer py-3 font-semibold text-primary">How to read the numbers</summary>
      <p className="pb-2 leading-relaxed text-muted-foreground">Core change compares the sum of available starter ratings. An empty slot counts as zero. Trade value compares both players and deducts the cost of a pick. {budgetLabel} shows the room left after the deal. Contract change compares remaining salaries, including exercised options, before tax, dead money or replacements.</p>
    </details>
    {choices.map(({ row, best, count, total }, i) => {
      const { player, teamId } = row;
      const offer = best?.offer;
      const gaps = offer?.depth?.filter(line => line.after.length < line.before.length).map(line => line.position);
      return <article key={player.id} className={cn('space-y-2 rounded-xl border bg-card p-3', i === 0 && best && 'border-primary/60')}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 break-words">
            <h5 className="text-sm font-bold">{player.name}</h5>
            <p className="text-muted-foreground">{teamId} · {player.pos} · Age {player.age} · {money(player.salary)}/yr</p>
          </div>
          <b className="shrink-0 text-primary">{player.ovr} OVR</b>
        </div>
        {best && offer ? <>
          <p className="break-words border-t pt-2">Send <b>{best.outgoing.name}</b> · {best.outgoing.pos} · {best.outgoing.ovr} OVR
            {offer.sweeten ? (offer.pickRound ? ' + Round ' + offer.pickRound + ' pick' : ' + pick') : ' · No pick'}</p>
          <p className="flex flex-wrap gap-x-2 font-semibold">
            {offer.role && <span>Projected role · {offer.role}</span>}
            {!!gaps?.length && <span className="text-amber-600 dark:text-amber-400">New lineup gap · {gaps.join(', ')}</span>}
          </p>
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-secondary/50 p-2 tabular-nums sm:grid-cols-4 [&_b]:block [&_b]:whitespace-nowrap">
            <span>Core change <b>{signed(lineupImpact(offer))}</b></span>
            {best.partner && <span>Their core <b>{signed(best.partner.delta)}</b></span>}
            <span>Trade value <b>{signed(offer.gain)}</b></span>
            {offer.finances && <span>{budgetLabel} <b>{money(offer.finances.mine.after.room)}</b></span>}
            <CostChange deal={best} />
          </div>
          {best.projection && <TradeOutlook projection={best.projection} />}
          <div className="grid gap-1 sm:flex sm:justify-between">
            <button type="button" className={action} aria-label={'See packages for ' + player.name} onClick={() => select(row)}>{count} {count === 1 ? 'package' : 'packages'}</button>
            <button type="button" className={primary} aria-label={'Review best deal for ' + player.name} onClick={() => select(row, best)}>Review deal</button>
          </div>
        </> : <p className="text-muted-foreground">{total ? 'No packages match these filters.' : 'No accepted swap with the players available to trade.'}</p>}
      </article>;
    })}
  </div>;
}
