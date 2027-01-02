import { useMemo, useState } from 'react';
import { moneyIn, ROLE_INFO, type CareerState, type MarketPlayer } from '@/lib/clubManager';
import { PLAN_LIMIT, suggestSignings, windowCost, windowOptions } from '@/lib/clubManagerWindowPlan';

const button = 'min-h-11 rounded-lg border border-border px-3 py-2 text-sm font-bold disabled:opacity-50 hover:border-primary';

export function TransferWindowPlan({ career, market, onFind }: {
  career: CareerState; market: MarketPlayer[]; onFind: (player: MarketPlayer) => void;
}) {
  const [open, show] = useState(false);
  const [keys, choose] = useState<string[]>([]);
  const [reserve, setReserve] = useState(0);
  const [message, setMessage] = useState('');
  const options = useMemo(() => windowOptions(career, market), [career, market]);
  const cost = windowCost(options, keys, reserve);
  const cash = moneyIn(career);
  const signed = (value: number) => (value < 0 ? '−' : '') + cash(Math.abs(value));
  const weekly = (k: number) => signed(k / 1000);
  const toggle = (key: string) => {
    setMessage('');
    choose(old => old.includes(key) ? old.filter(k => k !== key) : old.length < PLAN_LIMIT ? [...old, key] : old);
  };
  const suggest = () => {
    const best = suggestSignings(options, reserve);
    if (best.length) choose(best);
    setMessage(best.length ? 'Suggested signings selected below.' : 'No group improves the squad within these limits. Your selection is unchanged.');
  };
  return <div className="min-w-0 rounded-xl border border-border bg-card text-sm">
    <button type="button" aria-expanded={open} className="min-h-11 w-full p-3 text-center font-bold" onClick={() => show(!open)}>Plan a transfer window</button>
    {open && <div className="space-y-3 px-3 pb-3">
      <p>Compare up to three signings at current asking terms. This preview spends nothing. Offers and counteroffers can change the final price.</p>
      <label className="block font-bold">Keep in reserve
        <select className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2" value={reserve}
          onChange={e => { setReserve(Number(e.target.value)); setMessage(''); }}>
          {[0, 10, 25, 50].map(n => <option key={n} value={n}>{n}% · {cash(career.budget * n / 100)}</option>)}
        </select>
      </label>
      <p className="text-xs leading-relaxed text-muted-foreground">Suggestions prioritize empty positions, then the biggest rating gains over your best players. Lower total cost breaks ties. They respect the reserve and wage ceiling.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button + ' flex-1 bg-primary text-primary-foreground'} onClick={suggest} disabled={career.transferWindow === null}>Suggest signings</button>
        <button type="button" className={button} onClick={() => { choose([]); setMessage(''); }}>Clear plan</button>
      </div>
      <div role="status" className="space-y-2 rounded-xl bg-secondary/40 p-3">
        <strong>{keys.length} of {PLAN_LIMIT} selected</strong>
        <dl className="grid grid-cols-2 gap-2">
          {Object.entries({
            'Club fees': cash(cost.fees), 'Signing bonuses': cash(cost.bonuses),
            'Budget left': signed(cost.remaining), 'Above reserve': signed(cost.headroom),
            'Weekly bill': weekly(cost.payroll), 'Wage ceiling': weekly(options.cap),
            'Full contracts': cash(cost.total), 'Squad size': cost.size + ' / 30',
            ...(options.slots ? { 'Foreign slots': cost.foreign + ' / ' + options.slots.limit } : {}),
          }).map(([name, value]) => <div className="min-w-0" key={name}><dt className="text-xs text-muted-foreground">{name}</dt><dd className="break-words font-bold tabular-nums">{value}</dd></div>)}
        </dl>
        <p className="text-xs text-muted-foreground">Full contracts include fees, bonuses and 52 weeks of wages per year.</p>
        {message && <p>{message}</p>}
        {cost.problems.map(problem => <p key={problem} className="font-semibold text-destructive">{problem}</p>)}
        {cost.payroll > options.cap && <p className="font-semibold">Board warning · {weekly(cost.payroll - options.cap)} above the weekly ceiling.</p>}
        {!!keys.length && !cost.problems.length && cost.payroll <= options.cap && <p className="font-semibold text-primary">Within the current limits</p>}
      </div>
      {options.candidates.map(({ key, name, quote }) => {
        if (!quote) return <p key={key} className="break-words">{name} · Unavailable</p>;
        const { player, terms, best, gain, approach, blocked } = quote;
        const picked = keys.includes(key);
        return <div key={key} className={'space-y-2 break-words rounded-xl border p-3 ' + (picked ? 'border-primary bg-primary/5' : 'border-border')}>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input className="h-5 w-5 shrink-0 accent-primary" type="checkbox" aria-label={'Plan for ' + name} checked={picked}
              disabled={!picked && (keys.length >= PLAN_LIMIT || !!approach.refusal)} onChange={() => toggle(key)} />
            <span className="min-w-0"><strong>{name} · {player.rating} OVR</strong><span className="block text-xs">{player.club} · {player.position} · Age {player.age}{player.generated && ' · Fictional'}</span></span>
          </label>
          <p>{best && gain !== null ? (gain > 0 ? '+' : '') + gain + ' OVR vs ' + best.name : 'No player at this primary position'}</p>
          {blocked && <p className="text-xs text-muted-foreground">{blocked}</p>}
          {!approach.refusal && <>
            <p>{cash(approach.askingFee)} fee · {cash(terms.bonus)} bonus · {weekly(terms.wage)}/week</p>
            <p className="text-xs">{ROLE_INFO[terms.role].label} · {terms.years} years · {cash(terms.total)} total</p>
            {picked && <button type="button" className={button + ' w-full'} disabled={!!blocked} onClick={() => onFind(player)}>Find in Buy</button>}
          </>}
        </div>;
      })}
      <p className="text-xs text-muted-foreground">Your shortlist is saved. This is a temporary preview. Opening a player or another screen resets the plan.</p>
    </div>}
  </div>;
}
