import CounterDesk from './CounterDesk';
import type { CounterBid } from '@/lib/usCareerCounter';
/* Round 179: one free agency screen, four games.

   Same move as CoachCareerPanel (Round 126): the four US career games all
   need the identical screen, so it exists once. The engine behind it is
   usCareerFreeAgency.ts; this file is only the cards.

   House rules it follows:
     THE TILE RULE. Each offer is its own small card. Nothing stacks long.
     NO SCROLL RULE. The parent board keys its useRevealScroll on the phase,
     so entering free agency pulls this into view; pushes re render in place.
     PHONES. Full width buttons, truncating team names, wrapping chip rows.

   Legal note: pitches come from the engine and are attributed to franchises
   and front offices, never to a named real person. Keep it that way.

   Round 530: the market opens as a moment. The header rises, the offers
   tick in one by one in the order the engine sorted them (incumbent first,
   then best money down), and the line from a push rises in under the
   header, keyed on its text so only a new line moves. The board mounts this
   panel when the window opens, so "on mount" is "a new window"; a push
   re-renders the same cards in place. Every dollar figure is final from
   frame one (Round 147). Reduced motion lands on the final frame through
   CelebrationStyles. */

import { useLayoutEffect, useRef, useState } from 'react';
import { Handshake, TrendingUp } from 'lucide-react';
import { CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
import { FA_TIER_WORD, faTotalValue } from '@/lib/usCareerFreeAgency';
import type { FaOffer, FaWindow } from '@/lib/usCareerFreeAgency';
import { cn } from '@/lib/utils';
import motion from './FreeAgencyFeedback.module.css';
import type { MarketResult, MarketWheel } from '@/lib/usCareerMarket';
import MarketChanceWheel from './MarketChanceWheel';
import MarketCompare from './MarketCompare';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface Props {
  window: FaWindow;
  /** 'a team' flavor word for the header: franchise, club, etc. */
  sportNoun: string;
  /** The one line from the last push, shown under the header. */
  talkLine: string | null;
  onPush: (index: number, bid?: CounterBid) => void;
  custom?: { leverage: number; maxYears: number };
  onSign: (index: number) => void;
  wheel?: MarketWheel;
  onWheelContinue?: () => void;
  compare?: boolean;
  reviewSigning?: boolean;
  odds?: Record<MarketResult, number>[];
  contact?: { teams: { id: string; label: string }[]; chance: number; onContact: (team: string) => void };
}

interface PushIntent {
  index: number;
  offer: FaOffer;
  window: FaWindow;
  opener: HTMLButtonElement;
}

interface SigningReview {
  index: number;
  window: FaWindow;
  source: FaOffer;
  offer: FaOffer;
}

export default function FreeAgencyPanel({ window: w, sportNoun, talkLine, onPush, onSign, wheel, onWheelContinue, compare = false, reviewSigning = false, odds, custom, contact }: Props) {
  const [intent, setIntent] = useState<PushIntent | null>(null);
  const [comparing, setComparing] = useState(false);
  const [review, setReview] = useState<SigningReview | null>(null);
  const [contactTeam, setContactTeam] = useState('');
  const signing = useRef<SigningReview | null>(null);
  const signingOpener = useRef<HTMLButtonElement | null>(null);
  const signingTitle = useRef<HTMLHeadingElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const returnPush = useRef<number | null>(null);
  const compareReturn = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (wheel && !wheel.seen) { returnPush.current = wheel.offerIndex; return; }
    let frame = 0;
    if (returnPush.current !== null) {
      const index = returnPush.current;
      returnPush.current = null;
      const target = root.current?.querySelector<HTMLButtonElement>(`[data-fa-sign="${index}"]`)
        ?? root.current?.querySelector<HTMLButtonElement>('[data-fa-sign]');
      target?.focus({ preventScroll: true });
      /* Release AX fix pass (the screens review, major 1): the answer to a push comes back into view by itself.
         The wheel stood where this window's top is, so after Continue the window opens from its top and a lower
         offer, with the receipt line that says what the push did, is under the fold (the window is 850 to
         1,100 px tall on a phone). The pushed card is brought the least distance that shows all of it, and only
         when part of it is outside the window; a card already in view moves nothing. One frame later, the way
         the board returns to a hub button, so the window has laid out before it is measured. */
      const card = root.current?.querySelector<HTMLElement>(`[data-fa-offer="${index}"]`);
      if (card) frame = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        if ((box.top < 0 || box.bottom > window.innerHeight) && typeof card.scrollIntoView === 'function') card.scrollIntoView({
          block: 'nearest', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        });
      });
    }
    if (!comparing && compareReturn.current !== null) {
      const y = compareReturn.current;
      compareReturn.current = null;
      root.current?.querySelector<HTMLButtonElement>('[data-market-compare-open]')?.focus({ preventScroll: true });
      window.scrollTo({ top: y, behavior: 'auto' });
    }
    return () => { if (frame) cancelAnimationFrame(frame); };
  }, [wheel, comparing]);
  const focusRequest = useRef<PushIntent | null>(null);
  const receipt = useRef<HTMLParagraphElement>(null);
  const settled = intent && w !== intent.window ? w.offers[intent.index] : null;
  const accepted = intent && settled?.team === intent.offer.team && settled.pushed;
  const annualChange = accepted ? Math.round((settled.salary - intent.offer.salary) * 10) / 10 : 0;
  const yearsChange = accepted ? settled.years - intent.offer.years : 0;
  const totalChange = accepted ? Math.round((faTotalValue(settled) - faTotalValue(intent.offer)) * 10) / 10 : 0;
  const outcome = accepted ? settled.gone ? 'withdrawn' : annualChange || yearsChange ? 'raised' : 'held' : null;
  const changes = [
    annualChange ? `${annualChange > 0 ? '+' : '-'}$${Math.abs(annualChange)}M a year` : null,
    yearsChange ? `${yearsChange > 0 ? '+' : ''}${yearsChange} year${Math.abs(yearsChange) === 1 ? '' : 's'}` : null,
    totalChange ? `${totalChange > 0 ? '+' : '-'}$${Math.abs(totalChange)}M total` : null,
  ].filter(Boolean);
  const resultLine = outcome === 'withdrawn' ? 'Offer withdrawn. Choose another deal.'
    : outcome === 'held' ? 'Offer held. The terms did not change.'
    : `Offer updated: ${changes.join(', ')}.`;

  useLayoutEffect(() => {
    if (!intent) return;
    if (!outcome) {
      focusRequest.current = null;
      setIntent(null);
      return;
    }
    if (focusRequest.current !== intent) return;
    focusRequest.current = null;
    const active = document.activeElement;
    if (active === intent.opener || active === document.body || !active?.isConnected) receipt.current?.focus({ preventScroll: true });
  }, [intent, outcome]);

  const push = (index: number, opener: HTMLButtonElement, bid?: CounterBid) => {
    const offer = w.offers[index];
    if (!offer || offer.pushed || offer.gone) return;
    const request = { index, offer: { ...offer }, window: w, opener };
    focusRequest.current = request;
    setIntent(request);
    if (bid) onPush(index, bid);
    else onPush(index);
  };

  const sameSigningQuote = (request: SigningReview) => reviewSigning && w === request.window
    && w.offers[request.index] === request.source && !request.source.gone
    && JSON.stringify(request.source) === JSON.stringify(request.offer);
  const closeSigning = () => { signing.current = null; setReview(null); };
  const sign = (index: number, opener: HTMLButtonElement) => {
    if (!reviewSigning) { onSign(index); return; }
    const source = w.offers[index];
    if (!source || source.gone) return;
    const request = { index, window: w, source, offer: { ...source } };
    signing.current = request;
    signingOpener.current = opener;
    setReview(request);
  };

  if (wheel && !wheel.seen && onWheelContinue) return <div ref={root}><MarketChanceWheel wheel={wheel} onContinue={onWheelContinue} /></div>;
  if (comparing) return <div ref={root}><MarketCompare window={w} onBack={() => setComparing(false)} /></div>;
  return (
    /* data-fa-window scopes the browser harness to this screen, because the
       sitewide ticker above it also talks about teams and signings. */
    <div ref={root} className="space-y-3" data-fa-window>
      <AlertDialog open={reviewSigning && !!review} onOpenChange={open => { if (!open) closeSigning(); }}>
        {review && <AlertDialogContent data-fa-sign-review className="max-h-[85svh] max-w-md overflow-y-auto"
          onOpenAutoFocus={event => { event.preventDefault(); signingTitle.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (signingOpener.current?.isConnected) signingOpener.current.focus({ preventScroll: true });
          }}>
          <AlertDialogHeader>
            <AlertDialogTitle ref={signingTitle} tabIndex={-1}>Sign with {review.offer.label}?</AlertDialogTitle>
            <AlertDialogDescription>This signs the deal and starts your next season with this team. Back keeps your offers open.</AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-secondary p-3 text-sm">
            <div><dt className="text-xs text-muted-foreground">Per year</dt><dd className="font-bold">${review.offer.salary}M</dd></div>
            <div><dt className="text-xs text-muted-foreground">Length</dt><dd className="font-bold">{review.offer.years} year{review.offer.years === 1 ? '' : 's'}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Total value</dt><dd className="font-bold">${faTotalValue(review.offer)}M</dd></div>
            <div><dt className="text-xs text-muted-foreground">Roster</dt><dd className="font-bold">{review.offer.quality} · {FA_TIER_WORD[review.offer.tier]}</dd></div>
          </dl>
          {!sameSigningQuote(review) && <p role="status" className="text-sm text-destructive">This offer changed. Go back and review it again.</p>}
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Back to offers</AlertDialogCancel>
            <AlertDialogAction className="min-h-11" disabled={!sameSigningQuote(review)} onClick={event => {
              const request = signing.current;
              if (!request || !sameSigningQuote(request)) { event.preventDefault(); if (request) setReview({ ...request }); return; }
              signing.current = null;
              setReview(null);
              onSign(request.index);
            }}>Confirm signing</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>}
      </AlertDialog>
      <CelebrationStyles />
      {compare && <button type="button" data-market-compare-open onClick={() => { compareReturn.current = window.scrollY; setComparing(true); }}
        className="min-h-11 w-full rounded-xl border border-border px-3 py-2 text-xs font-bold">Compare offers</button>}
      <div className="cm-rise rounded-2xl border border-gold/40 bg-card p-4 text-center">
        <p className="font-display text-lg font-bold text-foreground">🖊️ Free agency</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Your deal is up. Every {sportNoun} below is a real destination with its own money,
          length and roster. You can push any offer for more, once. Push too hard and an
          offer can disappear, but your own {sportNoun} never walks away.
          {compare && <> Your offers and each spent push survive reload. A wheel reveals the saved negotiation, never another attempt. For example, a 30% chance fills 30 of 100 equal parts; it does not promise a raise.</>}
        </p>
        <p className="mt-1 text-[11px] font-semibold text-gold">{w.note}</p>
        {talkLine && <p key={talkLine} className="cm-rise mt-2 rounded-xl bg-secondary px-3 py-2 text-xs text-foreground">{talkLine}</p>}
      </div>

      {contact && (
        <section className="space-y-2 rounded-xl border border-border bg-card p-3" aria-label="Contact a franchise">
          {w.contact ? (
            <p role="status" className="text-sm">
              {contact.teams.find(team => team.id === w.contact?.team)?.label} {w.contact.offered ? 'sent an offer. It is below your original deals.' : 'passed on making an offer.'}
            </p>
          ) : (
            <>
              <label className="block text-xs font-semibold">
                Choose a franchise
                <select value={contactTeam} onChange={event => setContactTeam(event.currentTarget.value)}
                  className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2">
                  <option value="">Select a franchise</option>
                  {[...contact.teams].sort((a, b) => a.label.localeCompare(b.label)).map(team => {
                    const listed = w.offers.find(offer => offer.team === team.id);
                    return <option key={team.id} value={team.id} disabled={!!listed}>
                      {team.label}{listed ? listed.gone ? ' (withdrawn)' : ' (offer already listed)' : ''}
                    </option>;
                  })}
                </select>
              </label>
              <p className="text-xs text-muted-foreground">One call this market. {Math.round(contact.chance * 100)}% chance of an offer. Your current deals stay open.</p>
              <button type="button" disabled={!contactTeam || w.offers.some(offer => offer.team === contactTeam)}
                onClick={() => contact.onContact(contactTeam)}
                className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50">Contact franchise</button>
            </>
          )}
        </section>
      )}

      <div className="space-y-2">
        {w.offers.map((o, i) => (
          /* Round 530 review: the tick in sits on a wrapper, not on the card.
             It fills forwards at opacity 1, and an animated value outranks a
             normal rule, so with both on one element a withdrawn offer could
             never dim once the tick had run; under reduced motion the kit's
             own .cm-tick-in { opacity: 1 } beat the dim as well. Same split
             GmPressCard uses for its hover scale. */
          <div key={`${o.team}-${i}`} className="cm-tick-in" style={{ animationDelay: revealDelay(i, 0.3, 0.14) }}>
            <div
              className={cn(
                'rounded-2xl border p-3',
                o.gone ? 'border-border bg-card opacity-45' : o.incumbent ? 'border-gold/50 bg-card' : 'border-border bg-card',
                intent?.index === i && outcome && motion.offer,
              )}
              data-fa-offer={i}
              data-fa-feedback={intent?.index === i && outcome ? outcome : undefined}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-black text-foreground">
                  {o.label}
                  {o.incumbent && <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold">Your team</span>}
                </p>
                <span className="shrink-0 text-[10px] font-bold text-muted-foreground">{FA_TIER_WORD[o.tier]}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                <span className="font-bold text-foreground">${o.salary}M x {o.years} yr{o.years === 1 ? '' : 's'}</span>
                <span>${faTotalValue(o)}M total</span>
                <span>Roster {o.quality}</span>
              </div>
              <p className="mt-1 text-[11px] italic text-muted-foreground">{o.gone ? 'Offer withdrawn.' : `"${o.pitch}"`}</p>
              {intent?.index === i && outcome && (
                <p ref={receipt} role="status" tabIndex={-1} data-fa-result={outcome}
                  className={cn('mt-2 rounded-lg bg-secondary px-2.5 py-2 text-xs font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary', motion.receipt)}>
                  {resultLine}
                </p>
              )}
              {!o.pushed && odds?.[i] && <p className="mt-2 text-[11px] text-muted-foreground" data-market-odds={i}>
                Before you push: <span data-market-chance="raised" data-probability={odds[i].raised}>Raise accepted {Math.round(odds[i].raised * 1000) / 10}%</span>
                {' · '}<span data-market-chance="held" data-probability={odds[i].held}>Held {Math.round(odds[i].held * 1000) / 10}%</span>
                {' · '}<span data-market-chance="withdrawn" data-probability={odds[i].withdrawn}>Withdrawn {Math.round(odds[i].withdrawn * 1000) / 10}%</span>
              </p>}
              {!o.pushed && !o.gone && custom && <CounterDesk label={o.label} offer={o}
                context={{ ...custom, canWalk: !o.incumbent && w.offers.filter(item => !item.gone).length > 1 }}
                send={(bid, button) => push(i, button, bid)} />}
              {!o.gone && (
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    data-fa-sign={onWheelContinue || reviewSigning ? i : undefined}
                    onClick={event => sign(i, event.currentTarget)}
                    className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
                  >
                    <Handshake className="h-3.5 w-3.5" /> Sign
                  </button>
                  <button
                    data-fa-push={onWheelContinue ? i : undefined}
                    onClick={event => push(i, event.currentTarget)}
                    disabled={o.pushed}
                    className={cn(
                      'flex min-h-[44px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold',
                      o.pushed
                        ? 'cursor-not-allowed border-border text-muted-foreground opacity-50'
                        : 'border-gold/50 text-gold hover:bg-gold/10',
                    )}
                  >
                    <TrendingUp className="h-3.5 w-3.5" /> {o.pushed ? 'Talks done' : 'Push for more'}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
