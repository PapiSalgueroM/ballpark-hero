import { useMemo, useState } from 'react';
import { exerciseSellBack, moneyIn, sellBackOptionsOf, type CareerState } from '@/lib/clubManager';
import type { SaleCommit } from './SaleBuyerFinder';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-primary';
const labels = {
  waiting: 'Waiting', available: 'Open now', unavailable: 'Unavailable',
  expired: 'Expired', ended: 'Ended', exercised: 'Completed',
};

export function SellBackDesk({ career, commit }: { career: CareerState; commit: SaleCommit }) {
  const rows = useMemo(() => sellBackOptionsOf(career), [career]);
  const [confirm, setConfirm] = useState<{ id: string; state: CareerState } | null>(null);
  const [failure, setFailure] = useState<string>();
  if (!rows.length) return null;
  const money = moneyIn(career);
  const ready = rows.filter(r => r.status === 'available').length;
  return (
    <details data-cm-sell-back className="rounded-lg border border-border bg-card text-xs [overflow-wrap:anywhere]"
      onToggle={e => { if (!e.currentTarget.open) setConfirm(null); }}>
      <summary className="min-h-11 cursor-pointer p-3 font-bold">
        Sell-back options · {ready ? ready + ' open now' : rows.length}
      </summary>
      <p className="px-3 pb-2 text-muted-foreground">Your club decides whether to use these. The player still has to agree.</p>
      {rows.map(row => (
        <div key={row.id} className="space-y-1.5 border-t border-border p-3">
          <div className="flex flex-wrap justify-between gap-1 font-bold">
            <span>{row.name}</span><span className={row.status === 'available' ? 'text-primary' : 'text-muted-foreground'}>{labels[row.status]}</span>
          </div>
          <p>{row.seller} · {money(row.price)} · Summer of season {row.season + 1}</p>
          <p className="text-muted-foreground">{row.reason}</p>
          {row.status === 'available' && (confirm?.id === row.id && confirm.state === career ? <>
            <p>Send {row.name} back to {row.seller} now? You’ll get {money(row.price)} and close his other offers.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button + ' bg-primary text-primary-foreground'} onClick={() => {
                const ok = commit(now => now === career ? exerciseSellBack(now, row.id) : null);
                setFailure(ok ? undefined : row.id);
                setConfirm(null);
              }}>Confirm sale</button>
              <button type="button" className={button} onClick={() => setConfirm(null)}>Cancel</button>
            </div>
          </> : <button type="button" className={button + ' w-full'} onClick={() => {
            setFailure(undefined);
            setConfirm({ id: row.id, state: career });
          }}>Sell back for {money(row.price)}</button>)}
          {failure === row.id && <p role="alert">We couldn’t save the sale. Check your latest save and try again.</p>}
        </div>
      ))}
    </details>
  );
}
