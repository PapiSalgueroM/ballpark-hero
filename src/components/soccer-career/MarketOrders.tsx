import { formatNetWorth, type CareerState } from '@/lib/soccerCareerEngine';
import { MIN_TRADE, TRADE_FEE, moneyAct, spendable, type MoneyAction, type MoneyState } from '@/lib/soccerMoney';

type Order = Extract<MoneyAction, { t: 'buy' | 'sell' }>;

// Trades are deterministic. The money engine creates a fresh ledger and
// writes only to the supplied host. Never preview a card hand or quiz here.
function quote(career: CareerState, order: Order) {
  const copy: CareerState & { money?: MoneyState } = { ...career };
  if (!moneyAct(copy, order).ok) return null;
  const log = copy.money?.log;
  const amount = log?.[log.length - 1]?.a;
  return amount !== undefined && Number.isFinite(amount) ? Math.abs(amount) : null;
}

export function MarketOrders({ career, id, pt, onMoney }: {
  career: CareerState;
  id: string;
  pt: boolean;
  onMoney: (action: MoneyAction) => void;
}) {
  const free = spendable(career);
  const fee = TRADE_FEE * 100;
  const minimum = formatNetWorth(MIN_TRADE);
  function option(label: string, order: Order) {
    const amount = quote(career, order);
    const sell = order.t === 'sell';
    const side = sell ? (pt ? 'Vender' : 'Sell') : (pt ? 'Comprar' : 'Buy');
    const text = amount === null ? '—' : formatNetWorth(amount);
    return (
      <button key={label} type="button" disabled={amount === null}
        aria-label={side + ' · ' + label + (amount === null ? '' : ' · ' + text)}
        onClick={() => onMoney(order)}
        className={'min-h-11 min-w-0 rounded-xl border px-1 py-1.5 text-[11px] leading-tight tabular-nums [overflow-wrap:anywhere] ' +
          (amount === null ? 'border-white/5 bg-white/5 text-white/45' : sell
            ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/30'
            : 'border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30')}>
        <span className="block">{label}</span>
        <strong className="mt-0.5 block text-xs">{text}</strong>
      </button>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-[11px] leading-snug text-white/75">{pt
        ? `Taxa de ${fee}% na compra e na venda. Compra mínima de ${minimum}.`
        : `${fee}% fee on each purchase and sale. Minimum purchase ${minimum}.`}</p>
      <h3 className="text-[11px] font-bold text-sky-200">{pt ? 'Comprar · valor a pagar' : 'Buy · you pay'}</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {option('10%', { t: 'buy', id, amount: free * 0.1 })}
        {option('25%', { t: 'buy', id, amount: free * 0.25 })}
        {option(pt ? 'Metade' : 'Half', { t: 'buy', id, amount: free * 0.5 })}
        {option(pt ? 'Tudo' : 'The lot', { t: 'buy', id, amount: free })}
      </div>
      <h3 className="text-[11px] font-bold text-amber-200">{pt ? 'Vender · valor líquido' : 'Sell · you receive after fees'}</h3>
      <div className="grid grid-cols-3 gap-1.5">
        {option(pt ? '25%' : 'A quarter', { t: 'sell', id, frac: 0.25 })}
        {option(pt ? 'Metade' : 'Half', { t: 'sell', id, frac: 0.5 })}
        {option(pt ? 'Tudo' : 'All of it', { t: 'sell', id, frac: 1 })}
      </div>
    </div>
  );
}
