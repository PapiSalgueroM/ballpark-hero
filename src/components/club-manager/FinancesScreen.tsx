import { useState } from 'react';
import { cn } from '@/lib/utils';
import { TICKET_TIERS, WAGE_ROOM_STEP, canBuyWageRoom, gatePricePerFan, legacySeason, money, moneyIn, wageCapOf, wageRoomQuote } from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import {
  CONCESSION_TIERS, booksOf, concessionPerFan, concessionReaction, projectFinances,
  readShirtSales, shirtPendingPence, sponsorTable, ticketPerFan, ticketReaction,
} from '@/lib/clubManagerFinances';
/* The one word about the fans anywhere on the game, the same one the header
   meter prints. This desk used to print a second one from its own stored
   number and the two disagreed on screen. */
import { fanMeter } from '@/lib/clubManagerMeters';
import { kittyChange } from '@/lib/clubManagerHubLines';
import type { ConcessionTier, FinanceProjection, ProjectionLine, ShirtSalesLedger } from '@/lib/clubManagerFinances';
import { currencySymbol } from '@/lib/clubManagerStart';
import { formatNumber } from '@/lib/formatNumber';
import { AppearanceFeeLedger } from './AppearanceFeeCard';
import { SellOnLedger } from './SellOnLedger';
import { TransferInstalmentLedger } from './TransferInstalmentLedger';
import { FinancialHearing } from './FinancialHearing';
import { BoardFunding } from './BoardFunding';
import { SummerBudgetForecast } from './SummerBudgetForecast';

/* ─── Round 467: the finances desk. ───
   The projection first, because it is the screen he asked for and it has to
   sit on a phone's first screen. Then prices with the reactions written
   beside them, then the sponsor desk (three shapes with a push, and the bad
   brand set apart), then Round 171's books card.

   The sponsor desk keeps the shape scripts/playSponsors.mjs pins: exactly
   three [data-sponsor-offer] cards, each with exactly one button inside it
   that signs at the printed fee. The push control and the bad brand's card
   live outside those elements on purpose. */

interface FinancesScreenProps {
  onCommit?: (make: (current: CareerState) => CareerState | null) => boolean;
  career: CareerState;
  onTickets: (tier: 0 | 1 | 2) => void;
  onConcessions: (tier: ConcessionTier) => void;
  onBuyWageRoom: (steps: number, budget: number, cap: number) => boolean | void;
  onSponsor: (offerId: string) => void;
  onPush: (offerId: string) => void;
}

/* Round 514: the formatter is handed in rather than imported, because this
   helper sits outside the component and would otherwise keep printing pounds
   while the rest of the screen followed the setting. */
function Row({ line, tone, fmt }: { line: ProjectionLine; tone: 'in' | 'out'; fmt: (n: number) => string }) {
  return (
    <tr data-projection-line={line.id}>
      <td className="py-0.5 pr-1 text-foreground">
        {line.label}
        {line.note && <span className="text-muted-foreground"> · {line.note}</span>}
      </td>
      <td className="py-0.5 text-right tabular-nums text-muted-foreground">{line.unavailable ? 'Unavailable' : fmt(line.actual)}</td>
      <td className={cn('py-0.5 pl-2 text-right tabular-nums font-bold', tone === 'in' ? 'text-emerald-400' : 'text-foreground')}>{line.unavailable || line.projectionUnavailable ? 'Unavailable' : fmt(line.projected)}</td>
    </tr>
  );
}

const BONUS_FOR: Record<string, string> = { title: 'winning the league', europe: 'reaching Europe', topHalf: 'a top half finish' };

function ShirtTotals({ ledger, period, fmt }: { ledger: ShirtSalesLedger; period: 'current' | 'last'; fmt: (pence: number) => string }) {
  const amounts: [string, string, number][] = [
    ['gross', 'Gross sales', ledger.grossPence],
    ['production', 'Production cost', ledger.costPence],
    ['net', 'Net earned', ledger.grossPence - ledger.costPence],
    ['paid', 'Paid to the kitty', ledger.paidPence],
    ['pending', 'Pending net', shirtPendingPence(ledger)],
  ];
  if (ledger.openingPence > 0) amounts.push(['opening', 'Carried in', ledger.openingPence]);
  return (
    <dl data-shirt-totals={period} className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
      {amounts.map(([id, label, amount]) => (
        <div key={id} data-shirt-amount={id} className="min-w-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-bold text-foreground tabular-nums break-words">{fmt(amount)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FinancesScreen({ career: c, onCommit, onTickets, onConcessions, onBuyWageRoom, onSponsor, onPush }: FinancesScreenProps) {
  /* Round 514: the money symbol follows the start option. Shadowing the
     import here is one line instead of a career argument on every call. */
  const money = moneyIn(c);
  const [wageSteps, setWageSteps] = useState('1');
  const [adjustmentOpen, setAdjustmentOpen] = useState(false);
  const [wageError, setWageError] = useState(false);
  const quote = wageRoomQuote(c, Number(wageSteps));
  const wageCap = wageCapOf(c);
  const fmtWageAmount = (amount: number) => `${currencySymbol(c)}${formatNumber(Math.round(amount * 1_000_000))}`;
  const books = booksOf(c);
  const shirts = readShirtSales(books.season.shirts);
  const lastShirts = books.lastSeason ? readShirtSales(books.lastSeason.shirts) : null;
  const minor = (pence: number) => `${currencySymbol(c)}${formatNumber(Math.floor(pence / 100))}.${String(pence % 100).padStart(2, '0')}`;
  const p = projectFinances(c);
  const incompleteIncome = p.income.some(line => line.unavailable || line.projectionUnavailable);
  const shirtEstimateUnavailable = p.income.some(line => line.id === 'shirtSales' && line.projectionUnavailable);
  /* Round 1326 and Round 1328 joined: what the board covers and what that
     leaves the kitty. The kitty change is kittyChange, the one place the
     hub's Finances tile reads too, so the tile and this desk cannot
     disagree. The cover row sums the running costs the board pays, each
     spend line counted by its own kitty flag, never by its id. */
  const received = p.income.find(line => line.id === 'sellOnIncome');
  const kitty = kittyChange(p);
  const cover = (pick: 'actual' | 'projected') => Math.round(p.spend.filter(l => l.kitty === false).reduce((n, l) => n + l[pick], 0) * 100) / 100;
  const k = { coverActual: cover('actual'), coverProjected: cover('projected'), kittyActual: kitty.actual, kittyProjected: kitty.projected };
  const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${money(Math.abs(n))}`;
  const ticketTier = c.finance?.ticketTier ?? 1;
  const tReact = ticketReaction(ticketTier);
  const cReact = concessionReaction(books.concessionTier);
  const table = sponsorTable(c);
  const good = table.filter(o => o.rep === 'good');
  const bad = table.find(o => o.rep === 'bad');
  return (
    <div className="space-y-2">
      <style hidden data-finance-scroll-anchor>{'html:has([data-finance-projection]) { overflow-anchor: none; }'}</style>
      {/* Round 467: the projection. */}
      <div className="bg-card border border-border rounded-xl p-3" data-finance-projection>
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">📊 Projected to season end</div>
          <div className="text-xs text-muted-foreground tabular-nums">week {p.weeksPlayed}, {p.weeksLeft} left</div>
        </div>
        <table className="w-full text-xs leading-tight">
          <thead>
            <tr className="text-xs text-muted-foreground uppercase tracking-wider">
              <th className="text-left font-normal pb-0.5">In</th>
              <th className="text-right font-normal pb-0.5">so far</th>
              <th className="text-right font-normal pb-0.5 pl-2">season</th>
            </tr>
          </thead>
          <tbody>
            {p.income.map(l => <Row key={l.id} line={l} tone="in" fmt={money} />)}
            <tr className="border-t border-border" data-projection-total="income">
              <td className="py-0.5 font-bold text-foreground">{incompleteIncome ? 'Income (known rows)' : 'Income'}</td>
              <td className="py-0.5 text-right tabular-nums text-muted-foreground">{money(p.incomeActual)}</td>
              <td className="py-0.5 pl-2 text-right tabular-nums font-bold text-emerald-400">{money(p.incomeProjected)}</td>
            </tr>
            <tr><td colSpan={3} className="pt-1 text-xs text-muted-foreground uppercase tracking-wider">Out</td></tr>
            {p.spend.map(l => <Row key={l.id} line={l} tone="out" fmt={money} />)}
            <tr className="border-t border-border" data-projection-total="spend">
              <td className="py-0.5 font-bold text-foreground">Spend</td>
              <td className="py-0.5 text-right tabular-nums text-muted-foreground">{money(p.spendActual)}</td>
              <td className="py-0.5 pl-2 text-right tabular-nums font-bold text-foreground">{money(p.spendProjected)}</td>
            </tr>
            <tr className="border-t border-border" data-projection-total="cover">
              <td className="py-0.5 text-muted-foreground">Board covers running costs</td>
              <td className="py-0.5 text-right tabular-nums whitespace-nowrap text-muted-foreground">{signed(k.coverActual)}</td>
              <td className="py-0.5 pl-2 text-right tabular-nums whitespace-nowrap text-muted-foreground">{signed(k.coverProjected)}</td>
            </tr>
            {received && <tr className="text-muted-foreground">
              <td className="py-0.5">Sell-ons outside your budget</td>
              <td className="py-0.5 text-right tabular-nums">{signed(-received.actual)}</td>
              <td className="py-0.5 pl-2 text-right tabular-nums">{signed(-received.projected)}</td>
            </tr>}
            <tr className="border-t border-border" data-projection-total="kitty">
              <td className="py-0.5 font-bold text-foreground">{incompleteIncome ? 'Kitty change (known rows)' : 'Kitty change'}</td>
              <td className={cn('py-0.5 text-right tabular-nums whitespace-nowrap', k.kittyActual < 0 ? 'text-red-400' : 'text-emerald-400')}>{signed(k.kittyActual)}</td>
              <td className={cn('py-0.5 pl-2 text-right tabular-nums whitespace-nowrap font-bold', k.kittyProjected < 0 ? 'text-red-400' : 'text-emerald-400')}>{signed(k.kittyProjected)}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-xs text-muted-foreground mt-1.5">
          You have {fmtWageAmount(c.budget)} left to spend. The board covers player wages, staff wages and team travel, so those costs never leave the kitty. Recorded scout trips, academy upgrades and U21 fees come out of your transfer budget. So do signing fees when you promote players.
          {' '}Older saves may leave out past academy costs. Ground expansion, renewals, role settlements, loan recalls, broken loans, fines, board top ups and decisions can also change your budget outside this table. {p.caveat}
          {p.possibleBonus > 0 && c.sponsor?.bonusFor ? ` A ${money(p.possibleBonus)} sponsor bonus pays at the summer for ${BONUS_FOR[c.sponsor.bonusFor]}, not counted until it is earned.` : ''}
        </p>
      </div>

      <AppearanceFeeLedger career={c} />
      <TransferInstalmentLedger career={c} />
      <SellOnLedger career={c} />
      {onCommit && <BoardFunding career={c} commit={onCommit} />}
      <SummerBudgetForecast career={c} />
      {onCommit && <FinancialHearing career={c} commit={onCommit} />}
      <section aria-labelledby="transfer-wage-room" className="bg-card border border-border rounded-xl p-3 space-y-2">
        <h3 id="transfer-wage-room" className="text-sm font-bold text-foreground">Transfer budget to wages</h3>
        <p className="text-xs text-muted-foreground">The board offers {money(WAGE_ROOM_STEP.weekly / 1000)} more per week for every {money(WAGE_ROOM_STEP.cost)} you move from your transfer budget. The higher ceiling lasts until the season ends.</p>
        <p aria-live="polite" className="text-xs text-muted-foreground">{fmtWageAmount(c.budget)} in the transfer budget. Wage ceiling of {currencySymbol(c)}{formatNumber(wageCap)}k a week.</p>
        <button
          type="button"
          aria-expanded={adjustmentOpen}
          aria-controls="wage-room-quote"
          disabled={!canBuyWageRoom(c)}
          onClick={() => { setAdjustmentOpen(!adjustmentOpen); setWageError(false); }}
          className="min-h-11 rounded-lg border border-border px-3 text-sm font-bold hover:border-primary disabled:opacity-50"
        >
          Adjust wage budget
        </button>
        <div id="wage-room-quote" hidden={!adjustmentOpen} className="space-y-2">
          <label className="flex flex-wrap items-center gap-2 text-xs">
            Additional wage room in {money(WAGE_ROOM_STEP.weekly / 1000)} steps
            <input type="number" min={1} step={1} value={wageSteps}
              onChange={event => { setWageSteps(event.target.value); setWageError(false); }}
              className="min-h-11 w-24 rounded-lg border border-border bg-background px-2 text-sm tabular-nums" />
          </label>
          <p role="status" className="text-xs">
            {quote
              ? `Move ${fmtWageAmount(quote.cost)}. Keep ${fmtWageAmount(quote.budget)} for transfers. New ceiling ${currencySymbol(c)}${formatNumber(quote.wageCap)}k a week.`
              : 'Enter a whole number of steps within your available transfer budget.'}
          </p>
          {wageError && <p role="status" className="text-xs text-amber-400">The adjustment could not be saved. Check the current budget and try again.</p>}
          <button type="button" disabled={!quote}
            onClick={() => {
              if (onBuyWageRoom(Number(wageSteps), c.budget, wageCap) === false) {
                setWageError(true);
                return;
              }
              setWageSteps('1');
              setAdjustmentOpen(false);
            }}
            className="min-h-11 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground disabled:opacity-50">
            Confirm wage adjustment
          </button>
        </div>
      </section>

      <div data-shirt-sales className="bg-card border border-border rounded-xl p-3 space-y-1.5">
        <div className="text-xs text-muted-foreground uppercase tracking-wider">Shirt sales</div>
        <p className="text-xs text-muted-foreground">Simulated sales use club stature and your shown fan meter. One receipt per club week, no extra midweek pay.</p>
        {shirts ? (
          <>
            {books.season.shirts === undefined && <p className="text-xs text-muted-foreground">Older save: tracking starts with the next club week. No earlier shirt sales are added.</p>}
            <ShirtTotals ledger={shirts} period="current" fmt={minor} />
            {shirtEstimateUnavailable && <p data-shirt-projection-unavailable className="text-xs text-muted-foreground">Future shirt sales cannot be estimated safely. Current figures are shown; season totals use only known amounts.</p>}
          </>
        ) : (
          <p data-shirt-current-unavailable className="text-xs text-muted-foreground">Shirt sales totals are unavailable in this save. Income and kitty totals above include only known rows, excluding unknown shirt income. The existing club books and transfer kitty stay as they are. New shirt sales are paused while this record is unavailable.</p>
        )}
        <p className="text-xs text-muted-foreground">Production is already deducted. Net pays the kitty in {minor(1_000_000)} batches; smaller amounts stay pending. Pending carries at this club and stays behind if you leave. Opening or loading never pays.</p>
        <p className="text-xs text-muted-foreground">Example: earning {minor(600_000)} net a week over 2 weeks earns {minor(1_200_000)}: {minor(1_000_000)} paid and {minor(200_000)} pending. Season estimates use today's demand and the club weeks left.</p>
        {books.lastSeason && (
          <details className="text-xs text-muted-foreground">
            <summary className="min-h-[44px] flex items-center cursor-pointer font-semibold text-foreground">Last season's shirt sales</summary>
            {books.lastSeason.shirts === undefined ? (
              <p data-shirt-last-status>Last season's shirt sales were not recorded in this save.</p>
            ) : lastShirts ? (
              <ShirtTotals ledger={lastShirts} period="last" fmt={minor} />
            ) : (
              <p data-shirt-last-status>Last season's shirt sales totals are unavailable in this save. That season's income and result include only known rows, excluding unknown shirt income.</p>
            )}
          </details>
        )}
      </div>

      {/* Round 171's ticket policy, Round 467's food, and the reactions. */}
      <div className="bg-card border border-border rounded-xl p-3" data-pricing-desk>
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
          <div className="text-xs text-muted-foreground uppercase tracking-wider">🎟️ Prices</div>
          <div className="text-xs text-muted-foreground" data-fan-mood={fanMeter(c).shown}>Fans: <span className="font-bold text-foreground">{fanMeter(c).band}</span></div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {TICKET_TIERS.map((tt, i) => (
            <button
              key={tt.label}
              aria-pressed={ticketTier === i}
              onClick={() => onTickets(i as 0 | 1 | 2)}
              className={cn(
                'min-h-[44px] rounded-lg border p-1.5 text-left transition-colors',
                ticketTier === i ? 'border-primary bg-primary/10' : 'border-border bg-background/40 hover:border-primary',
              )}
            >
              <div className="text-xs font-bold text-foreground">{tt.emoji} {tt.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{tt.blurb}</div>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">Tickets about £{ticketPerFan(c)} a head. {tReact.fans} {tReact.board}</p>
        <div className="grid grid-cols-3 gap-1.5 mt-1.5">
          {CONCESSION_TIERS.map((ct, i) => (
            <button
              key={ct.label}
              aria-pressed={books.concessionTier === i}
              onClick={() => onConcessions(i as ConcessionTier)}
              className={cn(
                'min-h-[44px] rounded-lg border p-1.5 text-left transition-colors',
                books.concessionTier === i ? 'border-primary bg-primary/10' : 'border-border bg-background/40 hover:border-primary',
              )}
            >
              <div className="text-xs font-bold text-foreground">{ct.emoji} {ct.label}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{ct.blurb}</div>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-1">Food and drink about £{concessionPerFan(c)} a head, lifted by the stadium level. {cReact.fans} {cReact.board} The mood also follows the last five results, and it moves your home crowd: 0.9x furious, 1.1x singing.</p>
      </div>

      {/* Round 200: the commercial desk. Round 467: reach, a push, and a bad brand. */}
      <div data-sponsor-desk className="bg-card border border-border rounded-xl p-3">
        <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1.5">🤝 Shirt sponsor</div>
        {c.sponsor ? (
          <>
            <p className="text-xs text-foreground">
              <span className="font-bold">{c.sponsor.brand}</span>
              {c.sponsor.reach ? ` (${c.sponsor.reach})` : ''} pay {money(c.sponsor.perSeason)} a season.
              {c.sponsor.bonus > 0 && c.sponsor.bonusFor
                ? ` Plus ${money(c.sponsor.bonus)} for ${BONUS_FOR[c.sponsor.bonusFor]}.`
                : ' No bonuses, just the cheque.'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {c.sponsor.yearsLeft === 1 ? 'Final season of the deal.' : `${c.sponsor.yearsLeft} seasons left.`} Paid so far: <span className="font-bold text-foreground">{money(c.sponsor.paid)}</span>.
              {c.sponsor.rep === 'bad' ? ' The fans hate the shirt: 6 off the meter for as long as you wear it, and the ground thins out.' : ''}
            </p>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground mb-2">
              Offers on the table. The money lands in the same kitty as everything else, this season and every season the deal runs. Push for more and the brand comes up six percent, or walks.
            </p>
            <div className="space-y-1.5">
              {good.map(o => (
                <div key={o.id} className="rounded-lg border border-border bg-background/40 p-2">
                  <div data-sponsor-offer={o.id}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground min-w-0">{o.brand} <span className="font-normal text-muted-foreground">({o.reach})</span></span>
                      <span className="text-xs font-bold text-gold tabular-nums shrink-0">{money(o.perSeason)}/season</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                      {o.pitch} {o.years} season{o.years === 1 ? '' : 's'}.
                      {o.bonus > 0 && o.bonusFor ? ` Bonus ${money(o.bonus)} for ${o.bonusFor === 'title' ? 'the title' : o.bonusFor === 'europe' ? 'Europe' : 'a top half finish'}.` : ''}
                      {o.pushed > 0 ? ` Pushed ${o.pushed === 1 ? 'once' : 'twice'}, up from ${money(o.basePerSeason)}.` : ''}
                    </p>
                    <button
                      onClick={() => onSponsor(o.id)}
                      className="mt-1.5 w-full min-h-[44px] py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                    >
                      Sign with {o.brand.split(' ')[0]}
                    </button>
                  </div>
                  <button
                    onClick={() => onPush(o.id)}
                    data-sponsor-push={o.id}
                    className="mt-1 w-full min-h-[44px] py-1 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
                  >
                    Push for more
                  </button>
                </div>
              ))}
              {bad && (
                <div data-sponsor-bad={bad.id} className="rounded-lg border border-red-500/40 bg-red-500/5 p-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground min-w-0">{bad.brand} <span className="font-normal text-red-400">(fans will hate it)</span></span>
                    <span className="text-xs font-bold text-gold tabular-nums shrink-0">{money(bad.perSeason)}/season</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                    {bad.pitch} {bad.years} seasons, no bonus. Costs the fans 6 mood the day you sign and 8 off their target every week after, and buys a point with the board.
                    {bad.pushed > 0 ? ` Pushed ${bad.pushed === 1 ? 'once' : 'twice'}, up from ${money(bad.basePerSeason)}.` : ''}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                    <button
                      onClick={() => onSponsor(bad.id)}
                      className="min-h-[44px] py-1.5 rounded-lg text-xs font-bold bg-red-500/80 text-white hover:opacity-90 transition-opacity"
                    >
                      Take the money
                    </button>
                    <button
                      onClick={() => onPush(bad.id)}
                      data-sponsor-push={bad.id}
                      className="min-h-[44px] py-1.5 rounded-lg text-xs font-bold border border-border text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
                    >
                      Push for more
                    </button>
                  </div>
                </div>
              )}
              {books.walked.length > 0 && (
                <p className="text-xs text-muted-foreground">{books.walked.length === 1 ? 'One brand has' : `${books.walked.length} brands have`} walked this season after one push too many.</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Round 171: the books card. */}
      <div className="bg-card border border-border rounded-xl p-3" data-finance-books>
        <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1.5">💰 The books</div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-sm font-bold font-display text-foreground">{money(c.budget)}</div>
            <div className="text-xs text-muted-foreground">Transfer kitty</div>
          </div>
          <div>
            <div className="text-sm font-bold font-display text-emerald-400">{c.finance?.seasonGate ? money(c.finance.seasonGate) : money(0)}</div>
            <div className="text-xs text-muted-foreground">Matchday money this season</div>
          </div>
          <div>
            <div className="text-sm font-bold font-display text-foreground">{c.finance?.lastGate ? money(c.finance.lastGate) : '-'}</div>
            <div className="text-xs text-muted-foreground">Last home gate</div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1.5">Every home crowd pays the kitty: attendance times about £{gatePricePerFan(c)} a head, tickets plus food and drink at your prices. Scouts, the academy, the facilities and the staff desk spend from the same kitty in their own tabs. {legacySeason(c)
          ? 'If you stay at the club, unused transfer funds carry over up to one board allocation.'
          : 'If you stay at the club, all unused transfer funds roll into next season. The board can reduce its top-up when you already have money in the bank.'}</p>
      </div>
    </div>
  );
}
