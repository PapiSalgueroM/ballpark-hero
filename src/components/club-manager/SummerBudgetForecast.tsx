import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { currencySymbol } from '@/lib/clubManagerStart';
import { summerFinanceQuote, summerFinanceRange } from '@/lib/clubManagerSummerForecast';
import { formatNumber } from '@/lib/formatNumber';
import styles from './SummerBudgetForecast.module.css';

type Offer = { cashNow: number; guaranteedNextSummer: number };
type Quote = NonNullable<ReturnType<typeof summerFinanceQuote>>;

const lines: [keyof Pick<Quote, 'closingCash' | 'carried' | 'allocation' | 'divisionSupport' | 'sponsorRenewal' | 'sponsorBonus' | 'appearancePaid'
  | 'preseasonPrize' | 'appearanceOutstanding' | 'guaranteesDue' | 'guaranteesPaid' | 'guaranteesOutstanding' | 'opening'>, string, boolean?][] = [
  ['closingCash', 'Closing cash'],
  ['carried', 'Cash carried'],
  ['allocation', 'Board top-up'],
  ['divisionSupport', 'Of which division support', true],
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

function FinishSelect({ label, value, count, onChange }: { label: string; value: number; count: number; onChange: (value: number) => void }) {
  return <label className="block min-w-0 font-semibold">{label}
    <select value={value} onChange={event => onChange(Number(event.currentTarget.value))}
      className="mt-1 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-2">
      {Array.from({ length: count }, (_, i) => <option key={i + 1} value={i + 1}>#{i + 1}</option>)}
    </select>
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
  if (leagueSize < 1) return <p>The same-club summer forecast is unavailable for this career.</p>;
  const finish = Math.min(Math.max(1, first), leagueSize), other = Math.min(Math.max(1, second), leagueSize);
  const total = offer ? Math.round((offer.cashNow + offer.guaranteedNextSummer) * 100) / 100 : 0;
  const outright = offer ? { cashNow: total, guaranteedNextSummer: 0 } : undefined;
  const left = summerFinanceQuote(career, finish, outright);
  const right = summerFinanceQuote(career, offer ? finish : other, offer);
  const commitments = right ?? left;
  const short = !!offer && total > career.budget;
  const fmt = (amount: number) => `${currencySymbol(career)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const columns = offer ? ['All cash', 'Split fee'] : [`Finish #${finish}`, `Finish #${other}`];
  const cell = 'px-1 py-1 text-right align-top tabular-nums [overflow-wrap:anywhere]';
  return <>
    <p>{offer ? `Both deals promise ${fmt(total)} in transfer fees. Wages, the signing bonus and any swap or sell-on are separate.`
      : `Assume ${career.clubName} finishes this season with today's ${fmt(career.budget)} transfer kitty and you stay for season ${career.season + 1}.`}</p>
    <div className={offer ? '' : 'grid grid-cols-2 gap-2'}>
      <FinishSelect label={offer ? 'League finish for offer comparison' : 'First league finish'} value={finish} count={leagueSize} onChange={setFirst} />
      {!offer && <FinishSelect label="Second league finish" value={other} count={leagueSize} onChange={setSecond} />}
    </div>
    {short && <p>The all-cash fee is {fmt(total - career.budget)} above your transfer budget today.</p>}
    {((!left && !short) || !right) && <p>A summer budget estimate is unavailable for this scenario.</p>}
    {(left || right) && <table className={`${styles.comparison} w-full table-fixed border-collapse text-xs`}>
      <caption className="sr-only">Summer budget comparison</caption>
      <thead><tr><th scope="col" className="w-2/5 py-1 text-left">Transfer budget</th>{columns.map((label, i) => <th key={i} scope="col" className={cell}>{label}</th>)}</tr></thead>
      <tbody>
        <tr><th scope="row" className="py-1 text-left font-normal">Division used</th>
          {[left, right].map((quote, i) => <td key={i} className={cell}>{quote ? `${quote.division}${quote.divisionBasis === 'settled' ? ' (confirmed)' : ''}` : 'Unavailable'}</td>)}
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
    <p className="text-muted-foreground">Hypothetical finishes use today's division and board assessment. At season review, a confirmed division appears when league and playoff results settle it. This comparison assumes zero further sales, loan option payments, match income or unearned fees.</p>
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
