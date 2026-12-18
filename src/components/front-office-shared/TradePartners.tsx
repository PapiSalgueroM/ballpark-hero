import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { FinderDepthSlots, FinderPlayer } from '@/lib/tradeFinder';
import { partnerSearch, type Fit, type PartnerOrder } from '@/lib/tradePartners';
import type { TargetRow } from '@/lib/tradeTargets';

const pick = 'mt-1 min-h-11 w-full rounded-lg border bg-background px-2 text-xs';
const perPage = 12;

export default function TradePartners({ mine, eligible, rows, slots, locked, check, notice }: {
  mine: readonly FinderPlayer[]; eligible: FinderPlayer[]; rows: TargetRow[]; slots: FinderDepthSlots;
  locked: boolean; notice: string; check: (fits: Fit[], keep: boolean) => void;
}) {
  const [checked, setChecked] = useState('');
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState('');
  const [order, setOrder] = useState<PartnerOrder>('balanced');
  const [strict, setStrict] = useState(true);
  const [keep, setKeep] = useState(false);
  const [page, setPage] = useState(0);
  const fits = open ? partnerSearch(mine, eligible, rows, slots, position, order, strict) : [];
  const current = Math.min(page, Math.max(0, Math.ceil(fits.length / perPage) - 1));
  const start = current * perPage;
  const batch = fits.slice(start,start + perPage);
  const signature = JSON.stringify([keep, batch.map(x => [x.row.player.id, x.send.id])]);
  return <section className="rounded-xl border bg-background px-3">
    <button type="button" className="flex min-h-12 w-full items-center gap-2 text-left font-bold" aria-expanded={open}
      onClick={() => setOpen(!open)}><ArrowLeftRight size={16} className="text-primary" />Find a trade partner
      <span className="ml-auto">{open ? '−' : '+'}</span>
    </button>
    {open && <div className="space-y-2 pb-3">
      <p className="leading-relaxed text-muted-foreground">Match two different positions. Your starters must improve, and neither team can lose a filled slot. Injured and protected players stay put. Compare the sum of starter ratings before and after each swap.</p>
      <div className="grid grid-cols-2 gap-2">
        <label>Position to add<select className={pick} value={position} onChange={e => { setPosition(e.target.value); setPage(0); }}>
          <option value="">All needs</option>{[...new Set(rows.map(r => r.player.pos))].sort().map(p => <option key={p}>{p}</option>)}
        </select></label>
        <label>Priority<select className={pick} value={order} onChange={e => { setOrder(e.target.value as PartnerOrder); setPage(0); }}>
          <option value="balanced">Gains for both</option><option value="young">Youngest addition</option><option value="salary">Most salary saved</option>
        </select></label>
      </div>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={strict} onChange={e => { setStrict(e.target.checked); setPage(0); }} />
        Require a gain for their starters too</label>
      <label className="flex min-h-10 items-center gap-2"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} />
        Exclude offers that cost a draft pick</label>
      {batch.length ? <>
        <p className="font-semibold">Potential swaps {start + 1}–{start + batch.length} of {fits.length}</p>
        <div className="max-h-56 divide-y overflow-y-auto rounded-lg border bg-card px-2">
          {batch.map(({ row, send, ours, theirs }) => <div key={row.teamId + ':' + row.player.id + ':' + send.id} className="space-y-1 py-2">
            <b className="block break-words">{row.teamId} · {row.player.name} · {row.player.pos} {row.player.ovr}</b>
            <p>Send {send.name} · {send.pos} {send.ovr}</p>
            <p className="font-semibold text-primary">Our core +{ours} · Their core +{theirs}</p>
          </div>)}
        </div>
        <p className="text-muted-foreground">Check this group against the other GMs’ trade rules, contracts and finances. You can review any accepted proposal before confirming.</p>
        <button type="button" disabled={locked} className="min-h-11 w-full rounded-lg bg-primary px-2 font-bold text-primary-foreground disabled:opacity-50"
          onClick={() => { setChecked(signature); check(batch, keep); }}>Check {batch.length} {batch.length === 1 ? 'swap' : 'swaps'} with GMs</button>
        {notice && checked === signature && <p role="status" className="font-semibold">{notice}</p>}
        {fits.length > perPage && <div className="flex justify-between font-semibold text-primary">
          <button className="min-h-11 disabled:opacity-40" type="button" disabled={!current} onClick={() => setPage(current-1)}>Previous group</button>
          <button className="min-h-11 disabled:opacity-40" type="button" disabled={start+batch.length >= fits.length} onClick={() => setPage(current+1)}>Next group</button>
        </div>}
      </> : <p className="py-2 text-muted-foreground">No matching swaps. Try another position, allow a neutral return for their team or check your protected list.</p>}
    </div>}
  </section>;
}
