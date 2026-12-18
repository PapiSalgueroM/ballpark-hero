import CounterDesk from './CounterDesk';
import type { CounterBid } from '@/lib/usCareerCounter';
/* Round 207: the extension screen, one file, four games.

   The sibling of FreeAgencyPanel (Round 179). The engine is
   usCareerExtension.ts; this file is only the card.

   It shows both numbers on purpose. The offer and what the open market
   would pay sit next to each other, because the whole decision is which of
   those two you would rather have, and a screen that hid the market number
   would be asking you to guess instead of choose.

   House rules it follows: one card, no stacking, full width buttons for a
   phone, and the way out is always visible: turning it down is a button,
   not a corner.

   Round 530: the talk rises in when it opens. The board mounts this card
   the moment the final year is reached, so "on mount" is "a new talk", and
   a push re-renders the same card in place without replaying the entrance.
   The numbers are printed final from frame one (Round 147). Reduced motion
   lands everything on its final frame through CelebrationStyles. */

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { PenLine, TrendingUp } from 'lucide-react';
import { CelebrationStyles } from '@/components/club-manager/Celebration';
import { extensionHeadline } from '@/lib/usCareerExtension';
import type { ExtensionTalk } from '@/lib/usCareerExtension';
import { cn } from '@/lib/utils';
import motion from './ExtensionMotion.module.css';
import type { MarketResult, MarketWheel } from '@/lib/usCareerMarket';
import MarketChanceWheel from './MarketChanceWheel';

interface Props {
  talk: ExtensionTalk;
  /** The sport's word for the year you are about to play. */
  seasonWord: string;
  onPush: (bid?: CounterBid) => void;
  leverage?: number;
  onSign: () => void;
  onDecline: () => void;
  wheel?: MarketWheel;
  onWheelContinue?: () => void;
  odds?: Record<MarketResult, number>;
  /** Round 1569: with no offer, why not, in plain words (age, rating, the market).
   *  Null after a push pulled the offer: the push is why, and the note says so. */
  why?: string | null;
  /** Round 1569: the season ahead ends the career whatever happens (the
   *  engine's own age or length limit), so no market opens after it. Asked
   *  with an offer on the table too: signing does not buy another season. */
  lastSeason?: boolean;
  /** Round 1569: with no offer, the way to retire now, already wrapped in its
   *  confirmation by the board. */
  retire?: ReactNode;
}

export default function ExtensionCard({ talk, seasonWord, leverage, onPush, onSign, onDecline, wheel, onWheelContinue, odds, why, lastSeason, retire }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const returnFromWheel = useRef(false);
  useLayoutEffect(() => {
    if (wheel && !wheel.seen) { returnFromWheel.current = true; return; }
    if (!returnFromWheel.current) return;
    returnFromWheel.current = false;
    const target = root.current?.querySelector<HTMLButtonElement>('[data-ext-sign]')
      ?? root.current?.querySelector<HTMLButtonElement>('[data-ext-decline]');
    target?.focus({ preventScroll: true });
  }, [wheel]);
  const o = talk.offer;
  /* Under, at, or over what the market would pay. Stated as a fact, not as
     advice: the card never tells you which one to take. */
  const gap = o ? Math.round(((o.salary - talk.market) / Math.max(0.1, talk.market)) * 100) : 0;
  if (wheel && !wheel.seen && onWheelContinue) return <div ref={root}><MarketChanceWheel wheel={wheel} onContinue={onWheelContinue} /></div>;
  return (
    <div ref={root} className="space-y-3" data-extension-talk>
      <CelebrationStyles />
      <div className="cm-rise rounded-2xl border border-gold/40 bg-card p-4 text-center">
        <p className="font-display text-lg font-bold text-foreground">
          <PenLine className="mr-1 inline h-4 w-4 text-gold" /> The final year
        </p>
        {lastSeason ? (
          /* Round 1569: the old words promised free agency after a season
             that ends the career, so the market never came. With an offer
             (a kicker a year under his age limit can still draw one) the
             promise was just as false, so the same words, and the choice
             the card actually gives. The other words say "if your career
             goes on": the last season call is sure only of the age and
             length limits, and a rating that falls through the year can
             still end a career the card did not call. */
          <p className="mt-1 text-xs text-muted-foreground">
            This is the last {seasonWord} on your deal, and it will be the last {seasonWord} of your
            career whatever happens, so no market opens after it. {o ? 'Sign it or play it out.' : 'Play it out or retire now.'}
            {o && onWheelContinue && <> This talk and your one push survive reload. A wheel reveals the already saved result. For example, 30% fills 30 of 100 equal parts; spinning changes no terms.</>}
          </p>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">
            This is the last {seasonWord} on your deal. Sign the extension and you are set,
            usually a little under what the open market pays. Turn it down and you play the
            year out and, if your career goes on, reach free agency, where everybody bids and nothing is promised.
            {onWheelContinue && <> This talk and your one push survive reload. A wheel reveals the already saved result. For example, 30% fills 30 of 100 equal parts; spinning changes no terms.</>}
          </p>
        )}
        <p key={talk.note} data-extension-reply={talk.pushed ? 'resolved' : 'opening'} className={cn('mt-1 text-[11px] font-semibold text-gold', talk.pushed && motion.reply)}>{!o && lastSeason ? (talk.pulled ? `${talk.label} pulled the offer.` : `${talk.label} are letting your deal run out.`) : talk.note}</p>
      </div>
      {!o && why && (
        <p data-extension-why="" className="cm-rise rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground" style={{ animationDelay: '0.1s' }}>
          {why}
        </p>
      )}

      {o ? (
        <div className={cn('cm-rise rounded-2xl border bg-card p-3', talk.pushed ? 'border-border' : 'border-primary/50')} style={{ animationDelay: '0.2s' }}>
          <div className="flex items-center justify-between">
            <span className="min-w-0 truncate font-display text-sm font-bold text-foreground">{talk.label}</span>
            <span className="shrink-0 rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-primary">
              {o.mood === 'eager' ? 'Keen' : o.mood === 'fair' ? 'Fair' : 'Lukewarm'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {/* data-ext-salary so a harness reads the OFFER rather than the
                first dollar figure on the card, which is the market number. */}
            <div className="rounded-xl border border-border bg-background px-2 py-1.5" data-ext-salary={o.salary}>
              <p className="text-sm font-black text-foreground">${o.salary}M</p>
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">a year</p>
            </div>
            <div className="rounded-xl border border-border bg-background px-2 py-1.5">
              <p className="text-sm font-black text-foreground">{o.years}</p>
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">year{o.years === 1 ? '' : 's'}</p>
            </div>
            <div className="rounded-xl border border-border bg-background px-2 py-1.5">
              <p className={cn('text-sm font-black', gap >= 0 ? 'text-emerald-400' : 'text-muted-foreground')}>
                {gap >= 0 ? '+' : ''}{gap}%
              </p>
              <p className="text-[9px] uppercase tracking-wider text-muted-foreground">vs market</p>
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">{o.line}</p>
          {!talk.pushed && odds && <p className="mt-2 text-[11px] text-muted-foreground" data-market-odds="extension">
            Before you push: <span data-market-chance="raised" data-probability={odds.raised}>Raise accepted {Math.round(odds.raised * 1000) / 10}%</span>
            {' · '}<span data-market-chance="held" data-probability={odds.held}>Held {Math.round(odds.held * 1000) / 10}%</span>
            {' · '}<span data-market-chance="withdrawn" data-probability={odds.withdrawn}>Withdrawn {Math.round(odds.withdrawn * 1000) / 10}%</span>
          </p>}
          {!talk.pushed && leverage !== undefined && <CounterDesk label={talk.label} offer={o}
            context={{ leverage, maxYears: 5, canWalk: true }} send={bid => onPush(bid)} />}
          <div className="mt-3 grid gap-1.5">
            <button
              data-ext-sign={onWheelContinue ? '' : undefined}
              onClick={onSign}
              className={cn('w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90', onWheelContinue && 'min-h-11')}
            >
              Sign it: {extensionHeadline(talk)}
            </button>
            <button
              data-ext-push={onWheelContinue ? '' : undefined}
              onClick={() => onPush()}
              disabled={talk.pushed}
              className={cn('w-full rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-foreground disabled:opacity-40', onWheelContinue && 'min-h-11')}
            >
              <TrendingUp className="mr-1 inline h-3.5 w-3.5" />
              {talk.pushed ? 'You have made your case' : 'Ask for more, once'}
            </button>
          </div>
        </div>
      ) : null}

      <button
        data-ext-decline={onWheelContinue ? '' : undefined}
        onClick={onDecline}
        className={cn('cm-rise w-full rounded-full border border-border bg-card px-4 py-2.5 text-sm font-bold text-muted-foreground hover:border-gold hover:text-foreground', onWheelContinue && 'min-h-11')}
        style={{ animationDelay: o ? '0.4s' : '0.2s' }}
      >
        {o ? 'Turn it down and play the year out' : 'Play the year out'}
      </button>
      {!o && retire}
    </div>
  );
}
