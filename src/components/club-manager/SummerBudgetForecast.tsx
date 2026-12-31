import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { summerFinanceQuote, summerFinanceRange, summerLoanChoices, type SummerTransferScenario } from '@/lib/clubManagerSummerForecast';
import { formatNumber } from '@/lib/formatNumber';
import styles from './SummerBudgetForecast.module.css';

type Offer = SummerTransferScenario;
type Quote = NonNullable<ReturnType<typeof summerFinanceQuote>>;

const lines: [keyof Pick<Quote, 'closingCash' | 'carried' | 'allocation' | 'divisionSupport' | 'loanOptionIncome' | 'sponsorRenewal' | 'sponsorBonus' | 'appearancePaid'
  | 'preseasonPrize' | 'appearanceOutstanding' | 'guaranteesDue' | 'guaranteesPaid' | 'guaranteesOutstanding' | 'opening'>, string, boolean?][] = [
  ['closingCash', 'Closing cash'],
  ['carried', 'Cash carried'],
  ['allocation', 'Board top-up'],
  ['divisionSupport', 'Of which division support', true],
  ['loanOptionIncome', 'Loan sale income', true],
  ['sponsorRenewal', 'Sponsor payment', true],
  ['sponsorBonus', 'Sponsor bonus', true],
  ['preseasonPrize', 'Preseason prize', true],
  ['appearancePaid', 'Appearance fees paid', true],
  ['appearanceOutstanding', 'Appearance fees still owed', true],
  ['guaranteesDue', 'Instalments due', true],
  ['guaranteesPaid', 'Instalments paid', true],
  ['guaranteesOutstanding', 'Instalments still owed', true],
  ['opening', 'Opening budget'],
];

function SummerPayments({ left, right, columns, fmt }: {
  left: Quote | null;
  right: Quote | null;
  columns: string[];
  fmt: (value: number) => string;
}) {
  const bills = (quote: Quote | null) => quote ? [...quote.appearancePayments, ...quote.payments] : [];
  const bySide = [bills(left), bills(right)];
  const signed = bySide[right ? 1 : 0];
  const proposal = right?.guaranteedNextSummer ?? 0;
  if (!signed.length && !proposal) return null;
  return <details className="rounded-lg border border-border bg-secondary/30 px-2 [overflow-wrap:anywhere]">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Who gets paid next summer?</summary>
    <section aria-label="Projected transfer payments" className="space-y-2 pb-2">
      <p>We pay earned appearance fees first, then instalments. We keep {fmt(5)} in reserve. Any unpaid balance carries over.</p>
      <ol className="divide-y divide-border">
        {Array.from({ length: signed.length + Number(proposal > 0) }, (_, i) => {
          const bill = signed[i];
          return <li key={bill?.id ?? 'proposal'} className="py-2">
            <p className="font-bold">{i + 1}. {bill ? bill.seller : 'This offer'}</p>
            {bill && <p>{bill.player}{bill.generated && ' (generated)'} · {'threshold' in bill
              ? `Fee earned after ${bill.threshold} league games`
              : `${bill.late ? 'Overdue since' : 'Due in'} season ${bill.season}`}</p>}
            <p>{fmt(bill?.balance ?? proposal)} due</p>
            <dl className="mt-1 grid grid-cols-2 gap-2 tabular-nums">
              {[left, right].map((quote, side) => {
                const paid = bill ? bySide[side][i]?.paid : quote?.proposedPaid;
                const owed = bill ? bySide[side][i]?.outstanding : Math.round((proposal - (paid ?? 0)) * 100) / 100;
                return <div key={side} className="min-w-0">
                  <dt className="font-semibold">{columns[side]}</dt>
                  <dd>{paid === undefined ? 'Unavailable' : !bill && !side ? 'No bill' : <>
                    <span className="block">{fmt(paid)} paid</span>
                    <span className="block">{owed ? fmt(owed) + ' still owed' : 'Paid in full'}</span>
                  </>}</dd>
                </div>;
              })}
            </dl>
          </li>;
        })}
      </ol>
    </section>
  </details>;
}

function FinishSelect({ label, value, count, onChange }: { label: string; value: number; count: number; onChange: (value: number) => void }) {
  return <label className="block min-w-0 font-semibold">{label}
    <span className="relative mt-1 flex min-w-0 items-center">
      <select value={value} onChange={event => onChange(Number(event.currentTarget.value))}
        className="min-h-11 w-full min-w-0 appearance-none rounded-md border border-border bg-background pl-2 pr-7 text-foreground">
        {Array.from({ length: count }, (_, i) => <option key={i + 1} value={i + 1}>#{i + 1}</option>)}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4" />
    </span>
  </label>;
}

function Scenarios({ career, offer }: { career: CareerState; offer?: Offer }) {
  const { leagueSize, championsLeaguePlaces } = summerFinanceRange(career);
  const cutoff = Math.min(leagueSize, Math.max(1, championsLeaguePlaces));
  const review = career.pendingSummary;
  const initial = review?.season === career.season && review.club === career.clubName &&
    Number.isInteger(review.position) && review.position >= 1 && review.position <= leagueSize ? review.position : cutoff;
  const alternate = initial === cutoff ? Math.min(cutoff + 1, leagueSize) : cutoff;
  const [first, setFirst] = useState(initial);
  const [second, setSecond] = useState(alternate === initial ? 1 : alternate);
  const [saleIds, setSaleIds] = useState<string[]>([]);
  const options = offer ? [] : summerLoanChoices(career);
  const selected = options.filter(row => saleIds.includes(row.id));
  const comparingSales = selected.length > 0;
  const singleShare = options.length === 1 ? options[0].receipt : undefined;
  if (leagueSize < 1) return <p>The same-club summer forecast is unavailable for this career.</p>;
  const finish = Math.min(Math.max(1, first), leagueSize), other = Math.min(Math.max(1, second), leagueSize);
  const total = offer ? Math.round((offer.cashNow + offer.guaranteedNextSummer + (offer.secondSummer ?? 0)) * 100) / 100 : 0;
  const outright = offer ? { cashNow: total, guaranteedNextSummer: 0 } : undefined;
  const left = summerFinanceQuote(career, finish, outright);
  const right = summerFinanceQuote(career, offer || comparingSales ? finish : other, offer,
    comparingSales ? selected.map(row => row.id) : undefined);
  const commitments = right ?? left;
  const pending = commitments?.conditional;
  const bases = [left?.divisionBasis, right?.divisionBasis];
  const divisionLabels = { settled: ' (confirmed)', projected: ' (projected)', playoff: ' (playoff)', current: '' };
  const short = !!offer && total > career.budget;
  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const columns = offer ? ['All cash', 'Split fee'] : !comparingSales ? [`Finish #${finish}`, `Finish #${other}`]
    : options.length === 1 ? ['Returns', 'Sold'] : ['All return', `${selected.length} sold`];
  const morePaid = right && left ? Math.round(100 * (right.appearancePaid + right.guaranteesPaid - left.appearancePaid - left.guaranteesPaid)) / 100 : 0;
  const cell = 'px-1 py-1 text-right align-top tabular-nums [overflow-wrap:anywhere]';
  return <>
    <p>{offer ? `Both deals promise ${fmt(total)} in transfer fees. Wages, the signing bonus and any swap or sell-on are separate.`
      : `Assume ${career.clubName} finishes this season with today's ${fmt(career.budget)} transfer kitty and you stay for season ${career.season + 1}.`}</p>
    {options.length === 1 && <label className="block min-w-0 font-semibold">Loan sale comparison
      <span className="relative mt-1 flex min-w-0 items-center">
        <select className="min-h-11 w-full min-w-0 appearance-none rounded-md border border-border bg-background pl-2 pr-7 text-foreground"
          value={selected[0]?.id ?? ''} onChange={event => setSaleIds(event.currentTarget.value ? [event.currentTarget.value] : [])}>
          <option value="">Compare league finishes</option>
          {options.map(row => <option key={row.id} value={row.id}>{row.name}{row.generated && ' (generated)'}{!row.receipt && ` · ${row.club} · ${fmt(row.fee)}`}</option>)}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4" />
      </span>
    </label>}
    {options.length > 1 && <fieldset className="min-w-0 space-y-1">
      <legend className="font-bold">Which loan deals go through?</legend>
      <p>Pick any sales to compare with everyone coming back. Each club decides whether to buy.</p>
      {options.map(row => <label key={row.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-2 py-1.5">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" checked={saleIds.includes(row.id)}
          onChange={event => {
            const checked = event.currentTarget.checked;
            setSaleIds(old => checked ? [...old, row.id] : old.filter(id => id !== row.id));
          }} />
        <span className="min-w-0 [overflow-wrap:anywhere]"><strong>{row.name}{row.generated && ' (generated)'}</strong>
          <span className="block">{row.club} · {fmt(row.fee)}</span>
        </span>
      </label>)}
      {comparingSales && <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={() => setSaleIds([])}>
        Clear sales and compare finishes
      </button>}
    </fieldset>}
    {singleShare && <p className="mt-2 [overflow-wrap:anywhere]">
      <strong>{singleShare.player}</strong> · {singleShare.buyer} · {fmt(singleShare.gross)}
    </p>}
    {options.map(row => row.receipt && !(singleShare && comparingSales) && <p key={row.id} className="mt-1 [overflow-wrap:anywhere]">
      If {row.club} buy {row.name}, {row.receipt.recipient} get {fmt(row.receipt.amount)}. You keep {fmt(row.net)}.
    </p>)}
    {comparingSales && left && right && <p aria-live="polite" className="rounded-lg bg-secondary/50 p-2 [overflow-wrap:anywhere]">
      {singleShare ? <>{singleShare.recipient} get {fmt(singleShare.amount)} ({singleShare.percent}%), so you get {fmt(right.loanOptionIncome)}.</> : <>
        {options.length === 1 && <>{selected[0].club} decide whether to buy {selected[0].name}{selected[0].generated && ' (generated)'}. </>}
        If the {selected.length === 1 ? 'deal goes' : 'deals go'} through, you get {fmt(right.loanOptionIncome)}.
      </>}
      {morePaid > 0 && <> You pay off {fmt(morePaid)} more in transfer fees.</>}
      {(!singleShare || morePaid > 0 || left.opening === right.opening) && (left.opening === right.opening
        ? <> Your budget stays at {fmt(left.opening)}.</>
        : <> You start with {fmt(right.opening - left.opening)} more.</>)}
    </p>}
    <div className={offer || comparingSales ? '' : 'grid grid-cols-2 gap-2'}>
      <FinishSelect label={offer ? 'League finish for offer comparison' : 'First league finish'} value={finish} count={leagueSize} onChange={setFirst} />
      {!offer && !comparingSales && <FinishSelect label="Second league finish" value={other} count={leagueSize} onChange={setSecond} />}
    </div>
    {short && <p>The all-cash fee is {fmt(total - career.budget)} above your transfer budget today.</p>}
    {((!left && !short) || !right) && <p>A summer budget estimate is unavailable for this scenario.</p>}
    {(left || right) && <table className={`${styles.comparison} w-full table-fixed border-collapse text-xs`}>
      <caption className="sr-only">Summer budget comparison</caption>
      <thead><tr><th scope="col" className="w-2/5 py-1 text-left">Transfer budget</th>{columns.map((label, i) => <th key={i} scope="col" className={cell}>{label}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row" className="py-1 text-left font-normal">Division used</th>
          {[left, right].map((quote, i) => <td key={i} className={cell}>{quote ? `${quote.division}${divisionLabels[quote.divisionBasis]}` : 'Unavailable'}</td>)}
        </tr>
        {offer && <>
          <tr><th scope="row" className="py-1 text-left font-normal">Fee at signing</th><td className={cell}>{fmt(total)}</td><td className={cell}>{fmt(offer.cashNow)}</td></tr>
          <tr><th scope="row" className="py-1 text-left font-normal">Fee next summer</th><td className={cell}>{fmt(0)}</td><td className={cell}>{fmt(offer.guaranteedNextSummer)}</td></tr>
        </>}
        {lines.map(([key, label, optional]) => {
          if (optional && !left?.[key] && !right?.[key]) return null;
          return <tr key={key} className={key === 'opening' ? 'border-t border-border font-bold' : ''}>
            <th scope="row" className={key === 'opening' ? 'py-1 text-left font-bold' : 'py-1 text-left font-normal'}>{label}</th>
            <td className={cell}>{left ? fmt(left[key]) : 'Unavailable'}</td><td className={cell}>{right ? fmt(right[key]) : 'Unavailable'}</td>
          </tr>;
        })}
        {pending && ([
          ['atQuote', 'Left at quoted bonus', true],
          ['atLimit', 'Left at bonus limit', pending.fee !== pending.limit.fee],
          ['afterBuybacks', 'Left at limit with all buybacks', !!commitments?.nextSummerBuybacks],
        ] as const).map(([key, label, visible]) => visible && <tr key={key} data-offer-budget={key}>
          <th scope="row" className="py-1 text-left font-normal">{label}</th>
          {[left, right].map((quote, index) => {
            const cash = quote?.conditional?.[key];
            return <td key={index} className={cell}>{cash == null ? 'Unavailable' : cash < 0 ? fmt(-cash) + ' short' : fmt(cash)}</td>;
          })}
        </tr>)}
        {(!!left?.laterGuarantees || !!right?.laterGuarantees) && <tr>
          <th scope="row" className="py-1 text-left font-normal">Due in season {career.season + 2}</th>
          {[left, right].map((quote, i) => <td key={i} className={cell}>{quote ? fmt(quote.laterGuarantees) : 'Unavailable'}</td>)}
        </tr>}
        {commitments && commitments.nextSummerBuybacks > 0 && <>
          <tr>
            <th scope="row" className="py-1 text-left font-normal">Optional buyback fees</th>
            {[left, right].map((quote, i) => <td key={i} className={cell}>{quote ? fmt(quote.nextSummerBuybacks) : 'Unavailable'}</td>)}
          </tr>
          <tr data-cm-forecast-buybacks="">
            <th scope="row" className="py-1 text-left font-normal">Budget after all buyback fees</th>
            {[left, right].map((quote, i) => {
              if (!quote) return <td key={i} className={cell}>Unavailable</td>;
              const balance = quote.opening - quote.nextSummerBuybacks;
              return <td key={i} className={cell}>{balance < 0 ? fmt(-balance) + ' short' : fmt(balance)}</td>;
            })}
          </tr>
        </>}
      </tbody>
    </table>}
    {bases.includes('playoff') && <p>A playoff decides your division. This estimate assumes you stay in your current league.</p>}
    {pending && <div className="space-y-1 rounded-lg bg-secondary/50 p-2 leading-relaxed [overflow-wrap:anywhere]" data-cm-forecast-offer>
      <p className="font-bold">{pending.name} · Conditional summer offer</p>
      <p>Quoted bonus {fmt(pending.fee)} · Limit {fmt(pending.limit.fee)}</p>
      <p>Weekly pay {pending.wage}k · Limit {pending.limit.wage}k</p>
      <p>Nothing is reserved. If he signs, his bonus comes out after the bills above. You still need wage room and a squad place.</p>
    </div>}
    <SummerPayments left={left} right={right} columns={columns} fmt={fmt} />
    {!!right?.laterGuarantees && <p>The {fmt(right.laterGuarantees)} due in season {career.season + 2} stays in your budget next summer. Any unpaid bills carry over too.</p>}
    {commitments && commitments.nextSummerBuybacks > 0 && <p>Buybacks are optional. The opening budget includes the cash you can choose to spend on them. The comparison uses transfer fees, with wages and signing bonuses separate.</p>}
    {offer && left && right && <p aria-live="polite">{Math.round((right.opening - left.opening) * 1_000_000) === 0
      ? 'Both deals leave the same opening budget.'
      : `The split leaves ${fmt(Math.abs(right.opening - left.opening))} ${right.opening > left.opening ? 'more' : 'less'} when next season opens.`}</p>}
    {commitments && (commitments.legacyConditional > 0 || commitments.appearanceTracking > 0 || commitments.loanOptions > 0) && <div>
      <p className="font-semibold">Possible payments outside the forecast</p>
      <ul className="list-disc space-y-1 pl-4">
        {commitments.legacyConditional > 0 && <li>Up to {fmt(commitments.legacyConditional)} payable on summer performance bonuses.</li>}
        {commitments.appearanceTracking > 0 && <li>Up to {fmt(commitments.appearanceTracking)} payable if players reach their appearance targets.</li>}
        {commitments.loanOptions > 0 && <li>Up to {fmt(commitments.loanOptions)} incoming if other clubs buy your loanees.</li>}
      </ul>
    </div>}
    {((left?.divisionSupport ?? 0) > 0 || (right?.divisionSupport ?? 0) > 0) && <p>Division support is included in the board top-up. It helps smaller clubs invest when their best XI trails the top flight.</p>}
    <p className="text-muted-foreground">{bases.includes('projected') || bases.includes('playoff')
      ? "Projections use this season's automatic promotion and relegation places."
      : "Hypothetical finishes use today's division and board assessment."} At season review, a confirmed division appears when league and playoff results settle it. The estimate excludes any other sales, match income and fees you haven't triggered yet.</p>
  </>;
}

export function SummerBudgetForecast({ career, offer }: { career: CareerState; offer?: Offer }) {
  const [opened, setOpened] = useState(false);
  const title = offer ? 'Compare cash and instalments' : 'Summer budget forecast';
  return <details className="min-w-0 rounded-xl border border-border bg-card px-3"
    onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">{title}</summary>
    {opened && <section aria-label={title} className="space-y-2 pb-3 text-xs"><Scenarios career={career} offer={offer} /></section>}
  </details>;
}
