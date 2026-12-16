import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Trash2 } from 'lucide-react';
import { FlagImg } from '@/components/FlagImg';
import { GameNav } from '@/components/game/GameNav';
import { ResultScreen } from '@/components/game/ResultScreen';
import { RestoredResult, useFreshFinish } from '@/components/game/RestoredResult';
import { playerRating } from '@/lib/squadDeal';
import { TOTAL_PACKS, useMysteryBox } from '@/hooks/useMysteryBox';
import type { PackTier } from '@/lib/fetchPackPool';
import motion from './MysteryBoxMotion.module.css';

const TIER_STYLE: Record<PackTier, { label: string; cls: string }> = {
  superstar: { label: 'SUPERSTAR', cls: 'border-purple-500 bg-purple-500/15 text-purple-400' },
  star: { label: 'Star', cls: 'border-gold bg-gold/10 text-gold' },
  quality: { label: 'Quality', cls: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-500' },
  squad: { label: 'Squad player', cls: 'border-border bg-card text-foreground' },
  fringe: { label: 'Fringe', cls: 'border-border bg-muted/40 text-muted-foreground' },
};

export function MysteryBoxBoard() {
  const {
    loading, formation, packIndex, current, revealed, squad, compatibleSlots, swapSlots, swapStatus, swapSaveFailed,
    discards, saveRefused, retryDraftSave, staleDraft, finished, rating, filled, bestPull, openPack, place, swap, discard, shareText,
  } = useMysteryBox();
  const [placedSlot, setPlacedSlot] = useState<number | null>(null);
  const previous = useRef({ packIndex, squad });
  /* Round 951: the moment plays when the last pack is settled here, never on a reopen or reload. */
  const freshFinish = useFreshFinish(!loading, finished);

  useEffect(() => {
    if (packIndex !== previous.current.packIndex) {
      const added = squad.findIndex((player, i) => player && player.name !== previous.current.squad[i]?.name);
      setPlacedSlot(packIndex > previous.current.packIndex && added >= 0 ? added : null);
    }
    previous.current = { packIndex, squad };
  }, [packIndex, squad]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-6 w-40 animate-pulse rounded bg-muted" />
        <p data-no-prerender className="mt-4 text-sm text-muted-foreground">Stacking today's boxes…</p>
      </div>
    );
  }

  if (squad.length === 0 && packIndex === 0 && !revealed && !finished && !current) {
    // Round 52: the pool fetch failed entirely. This used to render a silent
    // empty shell with no explanation and no way out.
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-3xl">📦</p>
        <p className="mt-2 font-display text-lg font-bold text-foreground">The packs did not arrive</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The player pool could not be loaded. It is usually a connection blip.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      {/* Header */}
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Packs opened
            </p>
            <p className="font-display text-3xl font-black text-foreground">
              {packIndex}<span className="text-base text-muted-foreground">/{TOTAL_PACKS}</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">XI rating</p>
            <p className="font-display text-3xl font-black text-primary">{rating}</p>
            <p className="text-[10px] text-muted-foreground">{filled}/11 filled · {discards} binned</p>
            {swapStatus && <p className="text-[10px] text-muted-foreground">{swapStatus === 'used' ? 'Swap used' : '1 swap available'}</p>}
          </div>
        </div>
      </div>

      {staleDraft && (
        <div className="mt-4 rounded-xl border border-border bg-card p-3 text-sm" role="alert">
          <p>This Mystery Box draft changed in another tab.</p>
          <button type="button" onClick={() => window.location.reload()}
            className="mt-1 inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-semibold hover:bg-muted">
            Reload saved draft
          </button>
        </div>
      )}

      {saveRefused && !swapSaveFailed && !staleDraft && (
        <div className="mt-4 rounded-xl border border-border bg-card p-3 text-sm">
          <p role="status">Your browser could not save this draft.</p>
          <button type="button" onClick={retryDraftSave}
            className="mt-1 inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-semibold hover:bg-muted">
            Retry draft save
          </button>
        </div>
      )}

      {/* Finished */}
      {/* Round 951: the last pack ends on the shared result moment, the XI
          below stays as the review. A full XI is a win, most of one (six or
          more of the eleven) a good try, five or fewer not this time; the
          rating, empty slots counted at 45, is the score either way. */}
      {finished && (
        <RestoredResult restored={!freshFinish}>
        <ResultScreen
          className="mt-4"
          outcome={filled === 11 ? 'win' : filled * 2 > 11 ? 'close' : 'loss'}
          score={rating}
          scoreLabel="XI rating"
          outcomeEmoji="📦"
          headline="Final squad"
          statLine={<>{filled}/11 filled{bestPull ? <> · best pull: <span className="font-semibold text-gold">{bestPull.name}</span></> : null}</>}
          funFact="Same boxes for everyone today, the skill is what you keep."
          emojiGrid={shareText.split('\n').slice(1, -2).join('\n')}
          share={{ score: `XI ${rating}`, gameName: 'Mystery Box', gamePath: '/mystery-box', customText: shareText }}
          playNext={<p className="text-sm text-muted-foreground">Fresh boxes tomorrow.</p>}
        />
        </RestoredResult>
      )}

      {/* Pack area */}
      {!finished && (
        <div className="mt-4 rounded-2xl border border-border bg-card p-6 text-center">
          {!revealed ? (
            <>
              <Package className="mx-auto h-14 w-14 text-gold" />
              <p className="mt-2 text-sm text-muted-foreground">
                Pack {packIndex + 1} of {TOTAL_PACKS} is sealed.
              </p>
              <button
                onClick={openPack}
                disabled={staleDraft}
                className="mt-4 rounded-full bg-primary px-8 py-3 font-display text-lg font-black text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                Open it
              </button>
            </>
          ) : current ? (
            <>
              <div key={`${packIndex}:${current.name}:${current.nationality}`} data-mystery-card={packIndex} data-pack-tier={current.tier} className={motion.drawn}>
              <span className={`inline-block rounded-full border-2 px-4 py-1 text-xs font-black uppercase tracking-wider ${TIER_STYLE[current.tier].cls}`}>
                {TIER_STYLE[current.tier].label}
              </span>
              <div className="mt-3 flex items-center justify-center gap-2">
                <FlagImg name={current.nationality} size={22} />
                <p className="font-display text-2xl font-black text-foreground">{current.name}</p>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {current.club} · {current.position} · {current.age > 0 ? `${current.age}y` : '-'}
              </p>
              <p className="mt-2">
                <span className="font-display text-3xl font-black text-primary">{playerRating(current)}</span>
                <span className="ml-2 text-sm text-gold">€{current.marketValue}M</span>
              </p>

              {compatibleSlots.length > 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Tap a highlighted slot below to keep him, or bin him.
                </p>
              ) : swapSlots.length > 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Tap a highlighted player below to use your one swap, or bin this pull.
                </p>
              ) : (
                <p className="mt-3 text-xs text-destructive">
                  No compatible slot is open. Bin him to move on.
                </p>
              )}
              </div>

              {swapSaveFailed && !staleDraft && (
                <p role="alert" className="mt-3 text-sm text-destructive">The swap could not be saved. Try again.</p>
              )}
              <button
                onClick={discard}
                disabled={staleDraft}
                className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-destructive/40 px-5 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" /> Bin him
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* Squad list */}
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Your 4-3-3
      </p>
      <div className="mt-2 space-y-1.5">
        {formation.slots.map((slot, i) => {
          const p = squad[i];
          const swapGain = current && p && swapSlots.includes(i) ? playerRating(current) - playerRating(p) : 0;
          const highlight = !staleDraft && !!current && (compatibleSlots.includes(i) || swapGain > 0);
          return (
            <button
              key={i}
              data-mystery-slot={i}
              data-placement={p && placedSlot === i ? 'latest' : undefined}
              disabled={!highlight}
              aria-label={swapGain > 0 && current && p ? `Swap in ${current.name} for ${p.name} (+${swapGain} OVR)` : undefined}
              onClick={() => swapGain > 0 ? swap(i) : place(i)}
              className={`relative flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-all ${p && placedSlot === i ? motion.placed : ''} ${
                highlight
                  ? 'border-gold bg-gold/10 cursor-pointer'
                  : p
                    ? 'border-primary/40 bg-card'
                    : 'border-border bg-card opacity-70'
              }`}
            >
              {highlight && <span key={`${packIndex}:${current.name}:${current.nationality}`} data-compatible-cue="" aria-hidden="true" className={motion.compatible} />}
              <span className="flex min-w-0 items-center gap-2">
                <span className="w-10 shrink-0 text-[10px] font-bold text-muted-foreground">{slot.label}</span>
                {p ? (
                  <>
                    <FlagImg name={p.nationality} size={14} />
                    <span title={p.name} className="truncate text-sm font-medium text-foreground">{p.name}</span>
                  </>
                ) : (
                  <span className="text-sm italic text-muted-foreground">
                    {highlight ? 'place him here' : 'empty'}
                  </span>
                )}
              </span>
              {swapGain > 0 ? (
                <span className="ml-2 shrink-0 text-xs font-semibold text-gold">Swap +{swapGain} OVR</span>
              ) : p && (
                <span className="ml-2 shrink-0 text-xs">
                  <span className="font-bold text-primary">{playerRating(p)}</span>
                  <span className="text-gold"> €{p.marketValue}M</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!finished && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {TOTAL_PACKS - packIndex} packs left for {11 - filled} empty slots, you can only afford{' '}
          {Math.max(0, TOTAL_PACKS - packIndex - (11 - filled))} more bins.
        </p>
      )}

      <div className="mt-2 text-center">
        <Link to="/" className="inline-flex items-center rounded-full px-4 py-2 text-xs text-muted-foreground hover:text-primary">
          See all games →
        </Link>
      </div>

      <GameNav currentPath="/mystery-box" />
    </div>
  );
}
