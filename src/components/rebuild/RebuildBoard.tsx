import { useEffect, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import { FlagImg } from '@/components/FlagImg';
import { GameNav } from '@/components/game/GameNav';
import { FORMATIONS, playerRating } from '@/lib/squadDeal';
import { nextRaise, OVERDRAFT_LIMIT, REBUILD_PRESETS, TIER_BUDGET, PERK_LABEL, SWAP_DISCOUNT, type ManagerProfile } from '@/lib/rebuildDeck';
import { MAX_SEATS, type SeatKind } from '@/lib/rebuildTable';
import { useRebuild, type RebuildState } from '@/hooks/useRebuild';
import type { ClubTier } from '@/lib/fetchRebuild';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { CelebrationStyles, revealAfter, revealDelay } from '@/components/club-manager/Celebration';
import { PowerUpPocket, VetoVerdict } from '@/components/rebuild/RebuildPowerUps';

const TIER_LABEL: Record<ClubTier, string> = {
  elite: 'Elite, barely any headroom',
  strong: 'Strong, needs a nudge',
  mid: 'Mid, real work to do',
  modest: 'Modest, everything to prove',
};

const TIER_STYLE: Record<ClubTier, string> = {
  elite: 'text-gold',
  strong: 'text-primary',
  mid: 'text-amber-500',
  modest: 'text-muted-foreground',
};


/* The manager's lift in words, never a "+N rating" label: who it lands on
   and roughly how hard. The XI reading beside it is the honest number. */
const LIFT_WORD: Record<number, string> = { 3: 'Big lift', 2: 'Real lift', 1: 'Small lift' };
const PROFILE_WORD: Record<ManagerProfile, string> = {
  youth: 'the under 25s',
  veterans: 'the over 30s',
  defence: 'the back line',
  attack: 'the front line',
  none: '',
};

function potLine(delta: number): string {
  if (delta > 0) return `€${delta}M into the pot`;
  if (delta < 0) return `€${-delta}M out of the pot`;
  return 'No change to the pot';
}

const SEAT_COUNTS = Array.from({ length: MAX_SEATS }, (_, i) => i + 1);

export function RebuildBoard() {
  const game = useRebuild();
  const { saveIssue, retrySave } = game;
  return <>
    {saveIssue && <div role="status" className="mx-auto mt-4 max-w-2xl rounded-xl border border-amber-500/50 bg-card p-3 text-sm">
      {saveIssue === 'failed' ? 'Your browser could not save this change. Keep this tab open and try again.'
        : saveIssue === 'moved' ? 'This save changed in another tab. Reload to continue from the latest run.'
          : 'Your saved run could not be restored. Reload to try again, or pick a club to start a new run.'}{' '}
      <button type="button" className="min-h-11 font-bold underline"
        onClick={saveIssue === 'failed' ? retrySave : () => window.location.reload()}>
        {saveIssue === 'failed' ? 'Retry save' : 'Reload saved run'}
      </button>
    </div>}
    <RebuildPlay game={game} />
  </>;
}

function RebuildPlay({ game }: { game: RebuildState }) {
  const {
    phase, loading, clubs, club, preset, setPreset, chooseClub, reset,
    run,
    seats, seat, solo, setSeatKinds, takeSeat, passOn, scoreboard, sharedSeason,
    startingXi, startRating, currentRating, target, budget, spendCeiling, finalFunds, objectives, grade, shareText,
    managerReading, offerPrice, canRedeal, canBudgetScout,
    canSecondSpin, swapCeiling, loanFee, peeked, verdictCards, secondSpin, partExchange, loanReplacement, sneakPeek, vetoCard, acceptVerdict,
    pickFinance, toManager, hireManager, keepManager, setFormation,
    spinning, spin, keepSpun, sellSpun, takeReplacement, promoteBench, takeForty, redealSpun, scoutWithinBudget,
    thinking, raiseWar, walkAway,
    finish, rivals, rivalsLoading, season,
  } = game;
  // Round 61: the owner's no scroll rule. Every phase change (envelopes, spin,
  // results) pulls the new screen into view instead of leaving the player
  // looking at the old one. Round 461: a hand over is a phase change too, and
  // so is the next seat's window, so the key carries the seat.
  const revealRef = useRevealScroll<HTMLDivElement>(`${phase}|${seat?.index ?? 0}`);
  const [copied, setCopied] = useState(false);

  // Round 333: while the wheel spins, the highlight cycles the unresolved
  // shirts so the reveal reads as a draw, not a jump cut.
  const [flash, setFlash] = useState<number | null>(null);
  const slotCount = run?.formation.slots.length ?? 0;
  const decided = run?.decided;
  useEffect(() => {
    if (!spinning || !decided) { setFlash(null); return; }
    const open = Array.from({ length: slotCount }, (_, i) => i).filter(i => !(i in decided));
    if (open.length === 0) return;
    let k = 0;
    const t = window.setInterval(() => { k += 1; setFlash(open[k % open.length]); }, 110);
    return () => window.clearInterval(t);
  }, [spinning, slotCount, decided]);

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked */ }
  };

  if (loading && phase === 'pick-club') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto h-6 w-40 animate-pulse rounded bg-muted" />
        <p data-no-prerender className="mt-4 text-sm text-muted-foreground">Loading clubs…</p>
      </div>
    );
  }

  // ---- Club picker ----
  if (phase === 'pick-club') {
    const byTier: Record<string, typeof clubs> = {};
    for (const c of clubs) (byTier[c.tier] ??= []).push(c);
    const order: ClubTier[] = ['elite', 'strong', 'mid', 'modest'];
    // Round 461: who is at the table, settled before the first pick and locked by it.
    const kinds: SeatKind[] = seats.map(s => s.kind);
    const seatsLocked = seats.some(s => s.club);
    const setCount = (n: number) => {
      const next = kinds.slice(0, n);
      while (next.length < n) next.push('human');
      setSeatKinds(next);
    };
    const toggleSeat = (i: number) => {
      if (i === 0) return;
      setSeatKinds(kinds.map((k, j) => (j === i ? (k === 'cpu' ? 'human' : 'cpu') : k)));
    };
    const takenBy = new Map(seats.filter(s => s.club).map(s => [s.club!.club, s]));

    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        <p className="text-center font-display text-xl font-bold text-foreground">
          {solo || !seat ? 'Pick a club to rebuild' : `${seat.emoji} ${seat.name}, pick your club`}
        </p>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Bigger clubs hand you a bigger pot. Two envelopes land first, then you spin for one
          shirt at a time: keep the man you draw or sell him for good, and answer to the board
          at the end.
        </p>

        <div className="mt-4 rounded-xl border border-border bg-card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Who's playing{seatsLocked ? ', locked' : ', up to four on one phone'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SEAT_COUNTS.map(n => (
              <button
                key={n}
                onClick={() => setCount(n)}
                disabled={seatsLocked}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-60 ${
                  seats.length === n ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-primary/40'
                }`}
              >
                {n === 1 ? 'Just me' : `${n} players`}
              </button>
            ))}
          </div>
          {!solo && (
            <div className="mt-2 flex flex-wrap gap-2">
              {seats.map((s, i) => (
                <button
                  key={s.index}
                  onClick={() => toggleSeat(i)}
                  disabled={i === 0 || seatsLocked}
                  aria-label={i === 0 ? `${s.name}, you` : `${s.name}, ${s.kind === 'cpu' ? 'CPU' : 'human'}, tap to switch`}
                  className={`rounded-lg border px-2 py-1.5 text-left text-xs transition-colors disabled:opacity-70 ${
                    s.kind === 'cpu' ? 'border-gold/40 bg-gold/5' : 'border-border bg-background'
                  }`}
                >
                  <span className="block font-bold text-foreground">{s.emoji} {s.name}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {i === 0 ? 'You, on this phone' : s.kind === 'cpu' ? 'CPU, tap for a human' : 'Human, tap for the CPU'}
                  </span>
                </button>
              ))}
            </div>
          )}
          {!solo && (
            <p className="mt-2 text-[10px] text-muted-foreground">
              Pass and play: each of you picks a club, then the windows run one at a time on this
              phone. When every window shuts, the finished XIs play one season together.
            </p>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-border bg-card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Market restriction, locked once you pick a club
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {REBUILD_PRESETS.map(p => (
              <button
                key={p.id}
                onClick={() => setPreset(p.id)}
                className={`rounded-lg border px-2 py-2 text-left transition-colors ${
                  preset === p.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'
                }`}
              >
                <span className="block text-xs font-bold text-foreground">{p.label}</span>
                <span className="block text-[10px] text-muted-foreground">{p.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {order.map(tier => (
          byTier[tier]?.length ? (
            <div key={tier} className="mt-6">
              <p className={`mb-2 text-xs font-semibold uppercase tracking-wider ${TIER_STYLE[tier]}`}>
                {TIER_LABEL[tier]} · €{TIER_BUDGET[tier]}M pot
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {byTier[tier].map(c => {
                  const taker = takenBy.get(c.club);
                  return (
                    <button
                      key={c.club}
                      onClick={() => chooseClub(c)}
                      disabled={!!taker}
                      className="rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 disabled:opacity-50"
                    >
                      <p className="truncate text-sm font-bold text-foreground">{c.club}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {taker ? `${taker.emoji} ${taker.name} has it` : `${c.squadSize} players · €${c.squadValueM}M`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null
        ))}

        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  // ---- The hand over (Round 461) ----
  // One seat: the squad is still coming down, same loading card as always.
  // More seats: the phone changes hands here. Nothing of the last window is
  // on this screen, only the numbers each shut window closed on.
  if (phase === 'handover') {
    if (!seat) return null;
    if (solo) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-16 text-center">
          <div className="mx-auto h-6 w-40 animate-pulse rounded bg-muted" />
          <p data-no-prerender className="mt-4 text-sm text-muted-foreground">Loading {seat.club?.club ?? 'the'}'s squad…</p>
        </div>
      );
    }
    const first = scoreboard.length === 0;
    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-2xl border border-primary/40 bg-card p-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {seat.kind === 'cpu' ? 'A CPU window' : first ? 'First up' : 'Pass the phone'}
          </p>
          <div className="mt-2 text-5xl">{seat.emoji}</div>
          <p className="mt-2 font-display text-2xl font-black text-foreground">{seat.name}</p>
          <p className="text-sm text-muted-foreground">{seat.club?.club ?? 'No club yet'}</p>
          {seat.kind === 'cpu' ? (
            <p className="mt-3 text-sm text-muted-foreground">
              {loading ? 'Loading the squads…' : `${seat.name} is doing the whole window right now.`}
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                {first
                  ? 'Everyone else, eyes off the screen while this window is open.'
                  : 'Everyone else, eyes off the screen. The last window is shut and none of it is showing.'}
              </p>
              <button
                onClick={takeSeat}
                disabled={loading}
                className="mt-4 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                {loading ? 'Loading the squads…' : `I'm ${seat.name}, open my window`}
              </button>
            </>
          )}
          {scoreboard.length > 0 && (
            <div className="mt-5 rounded-xl border border-border bg-background p-3 text-left">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Windows shut so far</p>
              {scoreboard.map(s => (
                <p key={s.index} className="mt-1 flex items-center justify-between text-xs text-foreground">
                  <span className="truncate">{s.emoji} {s.name} · {s.club}</span>
                  <span className={`ml-2 shrink-0 font-bold ${s.after >= s.target ? 'text-emerald-500' : 'text-muted-foreground'}`}>
                    {s.before} → {s.after}
                  </span>
                </p>
              ))}
            </div>
          )}
        </div>
        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  // ---- The shared season (Round 461): every seat's finished XI in one league ----
  if (phase === 'season') {
    if (!sharedSeason) return null;
    const seatRows = seats.filter(s => s.club);
    /* Round 530 review: the trophies start once the table has finished
       ticking and the seat cards once the trophies have, each chained off the
       kit's own helper. Written out (0.6 + table.length * 0.08) the step sat
       in this file five times, so a change to the kit's pace would have left
       these three blocks landing on top of each other. */
    const afterTable = revealAfter(sharedSeason.table.length, 0.5, 0.08) + 0.1;
    const afterTrophies = revealAfter(sharedSeason.trophies.length, afterTable) + 0.1;
    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        {/* Round 530: the table ticks in row by row, the trophies land after
            the last row, then each seat's card rises. Keyed on the table so an
            unrelated re-render (the share button flipping to Copied) never
            replays it. */}
        <div key={`season|${sharedSeason.table.map(r => r.clubName).join('|')}`} className="rounded-2xl border border-border bg-card p-4">
          <CelebrationStyles />
          <p className="cm-slam text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={{ animationDelay: '0.05s' }}>📅 The season, simulated</p>
          <p className="cm-rise mt-1 text-center text-sm text-muted-foreground" style={{ animationDelay: '0.25s' }}>
            Every finished XI in one league, {sharedSeason.gamesEach} games each, home and away.
            The results are a sim of the squads you built and nothing more.
          </p>

          <div className="mt-3 overflow-hidden rounded-lg border border-border">
            <div className="grid grid-cols-[1.2rem_1fr_1.6rem_1.6rem_1.6rem_2rem_2rem] gap-x-1 bg-background px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">
              <span>#</span><span>Club</span><span>W</span><span>D</span><span>L</span><span>GD</span><span>Pts</span>
            </div>
            {sharedSeason.table.map((r, i) => (
              <div
                key={`${r.name}|${r.clubName}`}
                className={`cm-tick-in grid grid-cols-[1.2rem_1fr_1.6rem_1.6rem_1.6rem_2rem_2rem] gap-x-1 border-t border-border/40 px-2 py-1 text-xs ${
                  r.seat !== undefined ? 'bg-primary/10 font-bold text-foreground' : 'text-muted-foreground'
                }`}
                style={{ animationDelay: revealDelay(i, 0.5, 0.08) }}
              >
                <span>{i + 1}</span>
                <span className="truncate">{r.emoji} {r.seat !== undefined ? `${r.name} · ${r.clubName}` : r.clubName}</span>
                <span>{r.w}</span><span>{r.d}</span><span>{r.l}</span>
                <span>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</span>
                <span>{r.pts}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-gold/40 bg-gold/5 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">The trophies</p>
            {sharedSeason.trophies.map((t, i) => (
              <p key={t.title} className="cm-tick-in mt-1 text-xs text-foreground" style={{ animationDelay: revealDelay(i, afterTable) }}>
                {t.emoji} <span className="font-bold">{t.title}:</span> {t.winner}
                <span className="text-muted-foreground"> ({t.detail})</span>
              </p>
            ))}
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {seatRows.map((s, k) => {
              const rec = sharedSeason.records.find(r => r.seat === s.index);
              const pos = sharedSeason.positions[k];
              return (
                <div key={s.index} className="cm-rise rounded-xl border border-border bg-background p-3" style={{ animationDelay: revealDelay(k, afterTrophies) }}>
                  <p className="flex items-center justify-between text-sm font-bold text-foreground">
                    <span className="truncate">{s.emoji} {s.name} · {s.club?.club}</span>
                    <span className="ml-2 shrink-0 text-primary">#{pos}</span>
                  </p>
                  {rec && (
                    <div className="mt-1 space-y-0.5 text-[11px] text-muted-foreground">
                      <p>🔥 Biggest win: <span className="text-foreground">{rec.biggestWin ?? 'none all season'}</span></p>
                      <p>🛡️ Longest unbeaten: <span className="text-foreground">{rec.longestUnbeaten} {rec.longestUnbeaten === 1 ? 'game' : 'games'}</span></p>
                      <p>⚽ Top scorer: <span className="text-foreground">{rec.topScorer ? `${rec.topScorer.player}, ${rec.topScorer.goals} goals` : 'nobody scored'}</span></p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {sharedSeason.thriller && (
            <p className="cm-rise mt-3 text-center text-xs text-muted-foreground" style={{ animationDelay: revealDelay(seatRows.length, afterTrophies) }}>🎢 Game of the season: {sharedSeason.thriller}</p>
          )}

          <div className="mt-5 flex justify-center gap-2">
            <button
              onClick={copyShare}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Share the season'}
            </button>
            <button
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground"
            >
              <RotateCcw className="h-4 w-4" /> New game
            </button>
          </div>
        </div>
        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  if (!seat || !club || !run) return null;

  const seatTag = !solo ? (
    <p className="text-center text-[10px] font-semibold uppercase tracking-wider text-primary">
      {seat.emoji} {seat.name} · {club.club}
    </p>
  ) : null;

  // ---- The two envelopes (Round 456) ----
  if (phase === 'envelopes') {
    const board = run.board;
    const card = run.financeCard;
    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        {seatTag}
        <p className="text-center font-display text-xl font-bold text-foreground">
          Two envelopes on the desk
        </p>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          The board's is open already. The finance one is yours to pick, and you pick it blind.
        </p>

        <div className="mt-5 rounded-2xl border border-gold/40 bg-gold/5 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">From the board</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-2xl">{board.emoji}</span>
            <p className="font-display text-lg font-black text-foreground">{board.title}</p>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{board.text}</p>
          <p className={`mt-2 text-sm font-bold ${board.delta > 0 ? 'text-emerald-500' : board.delta < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
            {potLine(board.delta)}
          </p>
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-gold">
            The demands. Each miss draws a punishment card
          </p>
          <ul className="mt-1 space-y-1">
            {board.demands.map(o => (
              <li key={o.id} className="text-sm text-foreground">{o.emoji} {o.text}</li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            From the finance department: pick one of {run.financeDeck.length}
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {run.financeDeck.map((c, i) => {
              const isFlipped = run.financeIndex === i;
              return (
                <button
                  key={c.id}
                  onClick={() => pickFinance(i)}
                  disabled={!!card}
                  aria-label={isFlipped ? c.title : `Envelope ${i + 1}`}
                  className={`aspect-[3/4] rounded-xl border-2 text-2xl font-black transition-all duration-300 ${
                    isFlipped
                      ? 'scale-110 border-gold bg-gold/15'
                      : card
                        ? 'border-border bg-card opacity-40'
                        : 'border-border bg-card hover:scale-105 hover:border-gold/60'
                  }`}
                >
                  {isFlipped ? c.emoji : '✉️'}
                </button>
              );
            })}
          </div>
          {card && (
            <div className="mt-4 rounded-2xl border border-gold/40 bg-background p-4 text-center animate-in fade-in zoom-in-90 duration-500">
              <div className="text-4xl">{card.emoji}</div>
              <p className="mt-1 font-display text-xl font-black text-foreground">{card.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{card.text}</p>
              {card.perk ? (
                <p className="mt-2 font-display text-2xl font-black text-primary">{PERK_LABEL[card.perk].emoji} {PERK_LABEL[card.perk].short}</p>
              ) : (
                <p className={`mt-2 font-display text-3xl font-black ${card.delta >= 0 ? 'text-emerald-500' : 'text-destructive'}`}>
                  {card.delta >= 0 ? '+' : ''}€{card.delta}M
                </p>
              )}
              <button
                onClick={toManager}
                className="mt-4 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"
              >
                Now hire a manager
              </button>
            </div>
          )}
        </div>
        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  // ---- The manager ----
  if (phase === 'manager') {
    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        {seatTag}
        <p className="text-center font-display text-xl font-bold text-foreground">
          Pick your manager
        </p>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Keep the man you have for free, or pay for one of three. Each gets more out of one
          kind of player, and the number beside each name is what your XI reads with him in
          charge today. €{budget}M in the pot.
        </p>

        <div className="mt-5 grid gap-2">
          {[...run.managerOptions, keepManager].map(m => (
            <button
              key={m.id}
              onClick={() => hireManager(m)}
              className="flex items-center justify-between rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="text-2xl">{m.emoji}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-foreground">{m.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{m.line}</span>
                </span>
              </span>
              <span className="ml-3 shrink-0 text-right">
                <span className="block text-sm font-bold text-primary">XI reads {managerReading(m)}</span>
                {m.profile !== 'none' && (
                  <span className="block text-[10px] text-muted-foreground">{LIFT_WORD[m.lift] ?? 'A lift'} for {PROFILE_WORD[m.profile]}</span>
                )}
                <span className="block text-[11px] text-gold">{m.cost === 0 ? 'Free' : `€${m.cost}M`}</span>
              </span>
            </button>
          ))}
        </div>

        {objectives.length > 0 && (
          <div className="mt-6 rounded-xl border border-gold/40 bg-gold/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">
              📋 The board's demands (each miss draws a punishment card)
            </p>
            <ul className="mt-2 space-y-1">
              {objectives.map(o => (
                <li key={o.objective.id} className="text-sm text-foreground">
                  {o.objective.emoji} {o.objective.text}
                </li>
              ))}
            </ul>
          </div>
        )}
        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  // ---- Done ----
  if (phase === 'done') {
    const hit = currentRating >= target;
    const penalties = run.reckoning?.notes ?? [];

    // Round 461: at a fuller table the whistle shuts this seat's window and
    // the phone moves on. The season waits for the last seat.
    if (!solo) {
      const next = seats[seat.index + 1] ?? null;
      const isCpu = seat.kind === 'cpu';
      return (
        <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
          {/* Round 530: the grade slams, the two ratings rise one after the
              other as their final values, the target lands after them and the
              board's notes tick in. Keyed on the seat so the next window's
              result plays its own reveal. */}
          <div key={`done|${seat.index}`} className="rounded-2xl border border-border bg-card p-6 text-center">
            <CelebrationStyles />
            <p className="cm-rise text-xs font-semibold uppercase tracking-wider text-primary" style={{ animationDelay: '0.05s' }}>
              {seat.emoji} {seat.name}{isCpu ? "'s window, played by the CPU" : "'s window is shut"}
            </p>
            <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.05s' }}>{club.club}</p>
            <div className="mt-3 flex items-center justify-center gap-4">
              <div className="cm-rise" style={{ animationDelay: '0.5s' }}>
                <p className="text-[11px] text-muted-foreground">Before</p>
                <p className="font-display text-4xl font-black text-muted-foreground">{startRating}</p>
              </div>
              <span className="cm-rise text-2xl text-muted-foreground" style={{ animationDelay: '0.6s' }}>→</span>
              <div className="cm-rise" style={{ animationDelay: '0.75s' }}>
                <p className="text-[11px] text-muted-foreground">After</p>
                <p className={`font-display text-5xl font-black ${hit ? 'text-emerald-500' : 'text-destructive'}`}>
                  {currentRating}
                </p>
              </div>
            </div>
            <p className="cm-rise mt-2 text-sm text-muted-foreground" style={{ animationDelay: '1s' }}>target was {target}</p>
            <p className="cm-slam mt-3 font-display text-2xl font-bold text-gold" style={{ animationDelay: '0.15s' }}>{grade}</p>
            <p className="cm-rise mt-2 text-xs text-muted-foreground" style={{ animationDelay: '1.1s' }}>
              Manager: {run.manager?.name ?? keepManager.name} · Sold {run.sold.length} · Signed {run.signed.length} · €{Math.abs(finalFunds)}M {finalFunds < 0 ? 'in debt' : 'left'}
            </p>
            {(run.sold.length > 0 || run.signed.length > 0) && (
              <div className="cm-rise mt-3 rounded-xl border border-border bg-background p-3 text-left text-xs" style={{ animationDelay: '1.2s' }}>
                {run.sold.length > 0 && (
                  <p className="text-muted-foreground">
                    <span className="font-semibold text-destructive">Out:</span> {run.sold.map(p => `${p.name} (€${p.marketValue}M)`).join(', ')}
                  </p>
                )}
                {run.signed.length > 0 && (
                  <p className="mt-1 text-muted-foreground">
                    <span className="font-semibold text-emerald-500">In:</span> {run.signed.map(p => `${p.name} (€${p.marketValue}M)`).join(', ')}
                  </p>
                )}
              </div>
            )}
            {penalties.length > 0 && (
              <div className="cm-rise mt-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-left" style={{ animationDelay: '1.2s' }}>
                <p className="text-xs font-semibold uppercase tracking-wider text-destructive">What the board did</p>
                {penalties.map((p, i) => (
                  <p key={i} className="cm-tick-in mt-1 text-xs text-muted-foreground" style={{ animationDelay: revealDelay(i, 1.3) }}>{p}</p>
                ))}
              </div>
            )}
            <button
              onClick={passOn}
              className="cm-rise mt-5 rounded-full bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:brightness-110"
              style={{ animationDelay: revealDelay(penalties.length, 1.3) }}
            >
              {next ? `Pass to ${next.name}` : 'Kick off the season'}
            </button>
          </div>
          <GameNav currentPath="/rebuild" />
        </div>
      );
    }

    /* Round 530 review: same chain as the shared season above, off the kit. */
    const afterSeasonTable = season ? revealAfter(season.table.length, 0.5, 0.08) + 0.1 : 0.6;

    return (
      <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-8">
        {/* Round 530: same reveal as the hand over card. The grade slams, the
            ratings rise as final values, the target lands, then the board's
            notes, the rival windows and the season tick in. Keyed on the seat. */}
        <div key={`done|${seat.index}`} className="rounded-2xl border border-border bg-card p-6 text-center">
          <CelebrationStyles />
          <p className="cm-rise text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={{ animationDelay: '0.05s' }}>
            {club.club}
          </p>
          <div className="mt-3 flex items-center justify-center gap-4">
            <div className="cm-rise" style={{ animationDelay: '0.5s' }}>
              <p className="text-[11px] text-muted-foreground">Before</p>
              <p className="font-display text-4xl font-black text-muted-foreground">{startRating}</p>
            </div>
            <span className="cm-rise text-2xl text-muted-foreground" style={{ animationDelay: '0.6s' }}>→</span>
            <div className="cm-rise" style={{ animationDelay: '0.75s' }}>
              <p className="text-[11px] text-muted-foreground">After</p>
              <p className={`font-display text-5xl font-black ${hit ? 'text-emerald-500' : 'text-destructive'}`}>
                {currentRating}
              </p>
            </div>
          </div>
          <p className="cm-rise mt-2 text-sm text-muted-foreground" style={{ animationDelay: '1s' }}>target was {target}</p>
          <p className="cm-slam mt-3 font-display text-2xl font-bold text-gold" style={{ animationDelay: '0.15s' }}>{grade}</p>
          <p className="cm-rise mt-2 text-xs text-muted-foreground" style={{ animationDelay: '1.1s' }}>
            Manager: {run.manager?.name ?? keepManager.name} · Sold {run.sold.length} · Signed {run.signed.length} · €{Math.abs(finalFunds)}M {finalFunds < 0 ? 'in debt' : 'left'}
          </p>

          {penalties.length > 0 && (
            <div className="cm-rise mt-4 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-left" style={{ animationDelay: '1.2s' }}>
              <p className="text-xs font-semibold uppercase tracking-wider text-destructive">What the board did</p>
              {penalties.map((p, i) => (
                <p key={i} className="cm-tick-in mt-1 text-xs text-muted-foreground" style={{ animationDelay: revealDelay(i, 1.3) }}>{p}</p>
              ))}
            </div>
          )}

          <div className="cm-rise mt-4 rounded-xl border border-border bg-background p-3 text-left" style={{ animationDelay: '1.3s' }}>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              🏁 The other managers' windows
            </p>
            {rivalsLoading && (
              <p className="mt-2 text-xs text-muted-foreground">The rivals are still doing their deals...</p>
            )}
            {rivals && rivals.length > 0 && (
              <div className="mt-2 space-y-2">
                {[{ name: 'You', emoji: '🫵', club: { club: club.club }, startRating, finalRating: currentRating, signings: run.signed.map(s => s.name) }, ...rivals]
                  .sort((a, b) => b.finalRating - a.finalRating)
                  .map((r, i) => (
                    <div key={r.name} className={`cm-tick-in flex items-center justify-between rounded-lg border px-3 py-2 ${r.name === 'You' ? 'border-primary/50 bg-primary/5' : 'border-border'}`} style={{ animationDelay: revealDelay(i) }}>
                      <span className="flex min-w-0 items-center gap-2 text-sm">
                        <span className="font-bold text-muted-foreground">#{i + 1}</span>
                        <span>{r.emoji}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-foreground">{r.name}</span>
                          <span className="block truncate text-[10px] text-muted-foreground">
                            {r.club.club}{r.signings.length ? ` · signed ${r.signings.slice(0, 2).join(', ')}${r.signings.length > 2 ? '...' : ''}` : ''}
                          </span>
                        </span>
                      </span>
                      <span className="ml-2 shrink-0 font-display text-xl font-black text-foreground">{r.finalRating}</span>
                    </div>
                  ))}
              </div>
            )}
            {!rivalsLoading && (!rivals || rivals.length === 0) && (
              <p className="mt-2 text-xs text-muted-foreground">The rivals sat this window out.</p>
            )}
          </div>

          {/* Season sim (owner 2026-08-05: full season with stats) */}
          {season && (
            <div className="mt-4 rounded-xl border border-border bg-background p-3 text-left">
              <p className="cm-slam text-xs font-semibold uppercase tracking-wider text-muted-foreground" style={{ animationDelay: '0.05s' }}>📅 The season, simulated</p>
              <p className="cm-rise mt-1 text-sm font-bold text-foreground" style={{ animationDelay: '0.25s' }}>{season.headline}</p>
              <div className="mt-2 overflow-hidden rounded-lg border border-border">
                <div className="grid grid-cols-[1.2rem_1fr_1.6rem_1.6rem_1.6rem_2rem_2rem] gap-x-1 bg-card px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">
                  <span>#</span><span>Club</span><span>W</span><span>D</span><span>L</span><span>GD</span><span>Pts</span>
                </div>
                {season.table.map((r, i) => (
                  <div
                    key={r.name}
                    className={`cm-tick-in grid grid-cols-[1.2rem_1fr_1.6rem_1.6rem_1.6rem_2rem_2rem] gap-x-1 border-t border-border/40 px-2 py-1 text-xs ${
                      r.isYou ? 'bg-primary/10 font-bold text-primary' : 'text-foreground'
                    }`}
                    style={{ animationDelay: revealDelay(i, 0.5, 0.08) }}
                  >
                    <span>{i + 1}</span>
                    <span className="truncate">{r.emoji} {r.isYou || r.isRival ? `${r.name} · ${r.clubName}` : r.clubName}</span>
                    <span>{r.w}</span><span>{r.d}</span><span>{r.l}</span>
                    <span>{r.gf - r.ga > 0 ? '+' : ''}{r.gf - r.ga}</span>
                    <span>{r.pts}</span>
                  </div>
                ))}
              </div>
              {/* The highlights and the golden boot land after the last row. */}
              <div className="mt-2 space-y-1">
                {season.highlights.map((h, i) => (
                  <p key={i} className="cm-tick-in text-xs text-muted-foreground" style={{ animationDelay: revealDelay(i, afterSeasonTable) }}>{h}</p>
                ))}
              </div>
              <div className="mt-2 space-y-0.5 text-xs text-foreground">
                {[
                  season.goldenBoot && <>👟 Golden Boot: <b>{season.goldenBoot.player}</b> ({season.goldenBoot.team}), {season.goldenBoot.goals} goals</>,
                  season.yourTopScorer && season.goldenBoot?.player !== season.yourTopScorer.player && <>⚽ Your top scorer: <b>{season.yourTopScorer.player}</b>, {season.yourTopScorer.goals} goals</>,
                  season.yourAssistKing && <>🎯 Your top assister: <b>{season.yourAssistKing.player}</b>, {season.yourAssistKing.assists} assists</>,
                ].filter(Boolean).map((line, i) => (
                  <p key={i} className="cm-tick-in" style={{ animationDelay: revealDelay(season.highlights.length + i, afterSeasonTable) }}>{line}</p>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-center gap-2">
            <button
              onClick={copyShare}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Share rebuild'}
            </button>
            <button
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground"
            >
              <RotateCcw className="h-4 w-4" /> New club
            </button>
          </div>
        </div>
        <GameNav currentPath="/rebuild" />
      </div>
    );
  }

  // ---- The spin loop (Round 333: the owner's core loop) ----
  const { formation, spun, deal, war, sold, signed, overpaid, post, perks, settledCount } = run;
  const onTrack = currentRating >= target;
  const incumbent = spun !== null ? startingXi[spun] : null;
  const spentAllSpins = settledCount >= formation.slots.length;
  const swapOpen = run.swapOpen;

  return (
    <div ref={revealRef} className="mx-auto max-w-2xl px-4 py-6">
      <div className="rounded-2xl border border-border bg-card p-4">
        {!solo && (
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">{seat.emoji} {seat.name}'s window</p>
        )}
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-lg font-black text-foreground">{club.club}</p>
            <p className={`text-[11px] ${budget < 0 ? 'font-bold text-destructive' : 'text-muted-foreground'}`}>
              {budget < 0 ? `€${-budget}M IN DEBT` : `€${budget}M to spend`} · overdraft to €{OVERDRAFT_LIMIT}M
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Rating / target</p>
            <p className={`font-display text-3xl font-black ${onTrack ? 'text-emerald-500' : 'text-foreground'}`}>
              {currentRating}
              <span className="text-base text-muted-foreground"> / {target}</span>
            </p>
            <p className="text-[10px] text-muted-foreground">started at {startRating}</p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        {settledCount === 0 && spun === null && !spinning && (
          <select
            value={formation.name}
            onChange={e => setFormation(e.target.value)}
            aria-label="Choose formation"
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground"
          >
            {FORMATIONS.map(f => <option key={f.name} value={f.name}>{f.name}</option>)}
          </select>
        )}
        <span className="text-xs font-semibold text-muted-foreground">
          {settledCount} of {formation.slots.length} shirts settled
        </span>
        {!spentAllSpins && (
          <button
            onClick={spin}
            disabled={spinning || spun !== null || !!war}
            className="ml-auto rounded-full bg-primary px-6 py-2 text-sm font-black tracking-wide text-primary-foreground hover:opacity-90 disabled:opacity-40"
          >
            {spinning ? 'SPINNING…' : 'SPIN'}
          </button>
        )}
        {spentAllSpins && (
          <button
            onClick={finish}
            disabled={!!war || run.verdict}
            className="ml-auto rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
          >
            Final whistle
          </button>
        )}
      </div>

      {verdictCards && <VetoVerdict verdict={verdictCards} vetoCard={vetoCard} acceptVerdict={acceptVerdict} />}

      {/* Board demands, live checklist */}
      {objectives.length > 0 && (
        <div className="mt-3 rounded-xl border border-gold/40 bg-gold/5 p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">📋 Board demands, each miss draws a punishment card</p>
          {objectives.map(o => (
            <p key={o.objective.id} className={`mt-1 text-xs ${o.met ? 'text-emerald-500' : 'text-muted-foreground'}`}>
              {o.met ? '✅' : '⬜'} {o.objective.text}
            </p>
          ))}
        </div>
      )}

      {/* Perks in hand */}
      <PowerUpPocket
        run={run}
        peeked={peeked}
        canSecondSpin={canSecondSpin}
        secondSpin={secondSpin}
        sneakPeek={sneakPeek}
        busy={spinning || !!war}
      />

      {/* Envelopes that arrived as you went */}
      {post.length > 0 && (
        <div className="mt-3 rounded-xl border border-border bg-card p-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">✉️ In the post</p>
          {post.slice(-3).map((ev, i) => (
            <p key={i} className="mt-1 text-xs text-muted-foreground">
              {ev.emoji} {ev.text}{' '}
              {ev.perk ? (
                <span className="font-bold text-primary">{PERK_LABEL[ev.perk].short}</span>
              ) : (
                <span className={ev.delta >= 0 ? 'font-bold text-emerald-500' : 'font-bold text-destructive'}>
                  {ev.delta >= 0 ? '+' : ''}€{ev.delta}M
                </span>
              )}
            </p>
          ))}
        </div>
      )}

      {/* Pitch view (owner 2026-08-05: "like a pitch and ur formation... not just a list") */}
      <div className="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-emerald-900/60 bg-gradient-to-b from-emerald-950/70 to-emerald-900/40">
        <div className="absolute inset-x-0 top-1/2 h-px bg-emerald-500/20" />
        <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-500/20" />
        {formation.slots.map((slot, i) => {
          const p = startingXi[i];
          const last = p ? p.name.split(' ').slice(-1)[0] : null;
          const isSettled = i in run.decided;
          const isSpun = spun === i;
          const isFlash = flash === i;
          return (
            <div
              key={i}
              style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-1.5 py-1 text-center transition-all ${
                isSpun ? 'z-10 scale-110 border-gold bg-gold/25'
                : isFlash ? 'z-10 scale-105 border-gold bg-gold/15'
                : isSettled ? 'border-emerald-400/70 bg-emerald-500/15'
                : p ? 'border-emerald-500/40 bg-background/85' : 'border-border bg-background/60'
              }`}
            >
              <span className="block text-[8px] font-bold uppercase text-muted-foreground">{slot.label}</span>
              <span className="block max-w-[64px] truncate text-[10px] font-semibold text-foreground">
                {last ?? (isSpun ? 'OPEN' : isSettled ? '40 overall' : 'EMPTY')}
              </span>
              {p && <span className="block text-[9px] font-bold text-primary">{playerRating(p)}</span>}
              {!p && isSettled && <span className="block text-[9px] font-bold text-muted-foreground">40</span>}
              {isSettled && <span className="block text-[8px] font-bold text-emerald-400">✓</span>}
            </div>
          );
        })}
      </div>

      {/* The drawn shirt: keep him or sell him, and selling is final */}
      {spun !== null && !deal && incumbent && (
        <div className="mt-4 rounded-2xl border border-gold/50 bg-card p-4 animate-in fade-in zoom-in-95 duration-300">
          <p className="text-center text-[10px] font-bold uppercase tracking-widest text-gold">
            The wheel lands on {formation.slots[spun].label}
          </p>
          <div className="mt-2 flex items-center justify-center gap-2">
            <FlagImg name={incumbent.nationality} size={16} />
            <p className="font-display text-xl font-black text-foreground">{incumbent.name}</p>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            rated {playerRating(incumbent)} · worth €{incumbent.marketValue}M · age {incumbent.age || '?'}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              onClick={keepSpun}
              className="rounded-full border border-emerald-500/60 bg-emerald-500/10 px-6 py-2.5 text-sm font-bold text-emerald-500 hover:bg-emerald-500/20"
            >
              KEEP HIM
            </button>
            <button
              onClick={sellSpun}
              className="rounded-full border border-destructive/60 bg-destructive/10 px-6 py-2.5 text-sm font-bold text-destructive hover:bg-destructive/20"
            >
              SELL, €{incumbent.marketValue}M
            </button>
          </div>
          {perks.swap > 0 && (
            <div className="mt-2 text-center">
              <button
                onClick={partExchange}
                className="rounded-full border border-primary/60 bg-primary/10 px-5 py-2 text-xs font-bold text-primary hover:bg-primary/20"
              >
                {PERK_LABEL.swap.emoji} PART EXCHANGE: see the three first
              </button>
            </div>
          )}
          <p className="mt-2 text-center text-[10px] text-muted-foreground">
            Selling is final. The scouts bring three prices, the bench is free, and a 40 overall is always there.
          </p>
        </div>
      )}

      {/* The replacement deal: three priced men, the free bench, the 40 overall */}
      {spun !== null && deal && (
        <div className="mt-4 rounded-2xl border border-border bg-card p-4">
          <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {swapOpen && incumbent
              ? `Part exchange: take one and ${incumbent.name} goes the other way`
              : incumbent ? `Fill the ${formation.slots[spun].label} shirt` : `The ${formation.slots[spun].label} shirt was already empty, fill it`}
          </p>
          {deal.offers.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-gold">
                {deal.offers.length === 3 ? "The scouts' three" : "The scouts' offers"}{swapOpen ? `, ${Math.round(SWAP_DISCOUNT * 100)}% off in the exchange` : perks.discount > 0 ? ', 20% off the one you take' : ''}
              </p>
              {deal.offers.map(p => {
                const price = offerPrice(p);
                const affordable = price <= (swapOpen ? swapCeiling : spendCeiling);
                return (
                  <button
                    key={p.name}
                    onClick={() => takeReplacement(p)}
                    disabled={!affordable || !!war}
                    className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left hover:border-primary/50 disabled:opacity-40"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FlagImg name={p.nationality} size={14} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-foreground">{p.name}</span>
                        <span className="block truncate text-[10px] text-muted-foreground">{p.club} · age {p.age || '?'}</span>
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 text-right">
                      <span className="block text-sm font-bold text-primary">{playerRating(p)}</span>
                      <span className="block text-[10px] text-gold">
                        {price < p.marketValue && <span className="mr-1 text-muted-foreground line-through">€{p.marketValue}M</span>}
                        €{price}M
                      </span>
                    </span>
                  </button>
                );
              })}
              {perks.loan > 0 && !swapOpen && (
                <div className="pt-1">
                  <p className="text-[10px] text-muted-foreground">{PERK_LABEL.loan.emoji} Or borrow one for the season (not a signing, he goes back after):</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {deal.offers.map(p => (
                      <button
                        key={p.name}
                        onClick={() => loanReplacement(p)}
                        disabled={loanFee(p) > spendCeiling || !!war}
                        className="rounded-full border border-primary/50 px-3 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 disabled:opacity-40"
                      >
                        Loan {p.name}, €{loanFee(p)}M
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {deal.bench.length > 0 && !swapOpen && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-500">Promote from your own squad, free</p>
              {deal.bench.map(p => (
                <button
                  key={p.name}
                  onClick={() => promoteBench(p)}
                  disabled={!!war}
                  className="flex w-full items-center justify-between rounded-lg border border-emerald-500/30 bg-background px-3 py-2 text-left hover:border-emerald-500/60 disabled:opacity-40"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FlagImg name={p.nationality} size={14} />
                    <span className="truncate text-sm font-medium text-foreground">{p.name}</span>
                  </span>
                  <span className="ml-2 shrink-0 text-right">
                    <span className="block text-sm font-bold text-primary">{playerRating(p)}</span>
                    <span className="block text-[10px] text-emerald-500">Free</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {canRedeal && (
            <div className="mt-3 text-center">
              <p className="text-xs text-muted-foreground">
                {perks.rescout > 0 ? 'You have a fresh list in your pocket.' : 'Nobody on the list is gettable with the money left.'}
              </p>
              {canBudgetScout && <p className="mt-1 text-xs text-muted-foreground" id="rebuild-budget-scout-note">
                Look within budget spends a Fresh List and replaces the paid offers. Asking prices fit your €{budget}M cash. Rival bids can raise the price.
              </p>}
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <button
                  onClick={redealSpun}
                  className="min-h-11 rounded-full border border-border px-5 py-2 text-sm font-semibold text-foreground hover:border-primary/50"
                >
                  Ask the scouts for a new list
                </button>
                {canBudgetScout && <button
                  onClick={scoutWithinBudget}
                  aria-describedby="rebuild-budget-scout-note"
                  className="min-h-11 rounded-full border border-primary/50 px-5 py-2 text-sm font-semibold text-primary hover:border-primary"
                >
                  Look within budget
                </button>}
              </div>
            </div>
          )}
          {swapOpen && incumbent ? (
            <button
              onClick={keepSpun}
              className="mt-3 w-full rounded-lg border border-emerald-500/50 px-3 py-2 text-center text-xs font-semibold text-emerald-500 hover:bg-emerald-500/10"
            >
              Call it off, keep {incumbent.name} (the exchange is used up)
            </button>
          ) : (
            <button
              onClick={takeForty}
              disabled={!!war}
              className="mt-3 w-full rounded-lg border border-border/60 px-3 py-2 text-center text-[11px] text-muted-foreground hover:border-destructive/40 hover:text-destructive disabled:opacity-40"
            >
              Take a 40 overall for this shirt
            </button>
          )}
        </div>
      )}

      {(sold.length > 0 || signed.length > 0) && (
        <div className="mt-4 rounded-xl border border-border bg-card p-3 text-xs">
          {sold.length > 0 && (
            <p className="text-muted-foreground">
              <span className="font-semibold text-destructive">Out:</span>{' '}
              {sold.map(p => `${p.name} (€${p.marketValue}M)`).join(', ')}
            </p>
          )}
          {signed.length > 0 && (
            <p className="mt-1 text-muted-foreground">
              <span className="font-semibold text-emerald-500">In:</span>{' '}
              {signed.map(p => `${p.name} (€${p.marketValue}M)`).join(', ')}
            </p>
          )}
          {run.loans.length > 0 && (
            <p className="mt-1 text-muted-foreground">
              <span className="font-semibold text-primary">On loan for the season:</span>{' '}
              {run.loans.map(l => `${l.player.name} (€${l.fee}M fee)`).join(', ')}
            </p>
          )}
          {overpaid > 0 && (
            <p className="mt-1 text-muted-foreground">
              <span className="font-semibold text-gold">Paid over value in wars:</span> €{overpaid}M
            </p>
          )}
        </div>
      )}

      {/* Live bidding war (owner 2026-08-05: rivals hijack deals in real time) */}
      {war && (
        <div data-ad-blocking-backdrop="" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gold/50 bg-card p-5 shadow-2xl">
            <p className="text-center text-xs font-bold uppercase tracking-widest text-gold">⚔️ Bidding war</p>
            <p className="mt-2 text-center font-display text-2xl font-black text-foreground">{war.player.name}</p>
            <p className="text-center text-xs text-muted-foreground">
              {war.player.club} · rated {playerRating(war.player)} · market value €{war.player.marketValue}M
            </p>
            <p className="mt-3 text-center font-display text-4xl font-black text-gold">€{war.price}M</p>
            <p className="text-center text-xs font-semibold text-muted-foreground">
              {war.outcome === 'won' ? '✅ DEAL DONE'
                : war.outcome === 'lost' ? '❌ DEAL LOST'
                : thinking ? `${run.rivalPlans[war.rivalIdx].emoji} ${run.rivalPlans[war.rivalIdx].name} is thinking…`
                : war.leader === 'you' ? 'Your bid leads'
                : `${run.rivalPlans[war.rivalIdx].emoji} ${run.rivalPlans[war.rivalIdx].name} leads`}
            </p>
            <div className="mt-3 max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border bg-background p-2">
              {[...war.log].reverse().map((l, i) => (
                <p key={i} className={`text-xs ${i === 0 ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>{l}</p>
              ))}
            </div>
            {war.outcome === 'live' && (
              <>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    onClick={raiseWar}
                    disabled={thinking || war.leader === 'you' || nextRaise(war.price) > spendCeiling}
                    className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                  >
                    Bid €{nextRaise(war.price)}M
                  </button>
                  <button
                    onClick={walkAway}
                    disabled={thinking || war.leader === 'you'}
                    className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground disabled:opacity-40"
                  >
                    Walk away
                  </button>
                </div>
                {war.leader === 'rival' && !thinking && nextRaise(war.price) > spendCeiling && (
                  <p className="mt-2 text-center text-[11px] text-destructive">
                    Even the overdraft cannot cover the next bid. Walk, or lose him anyway.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <GameNav currentPath="/rebuild" />
    </div>
  );
}
