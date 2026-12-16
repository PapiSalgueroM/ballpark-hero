import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Dumbbell, Trophy, RotateCcw, ChevronLeft, Flame, HeartPulse } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import { CareerSaveGate } from '@/components/CareerSaveGate';
import { useLocalCareerSave, type LocalCareerSave } from '@/hooks/useLocalCareerSave';
import { hasCareerSaveLock, localCareerSaveLockName, withCareerSaveLock } from '@/lib/careerSaveLock';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { markRestoredFinish } from '@/lib/restoredFinish';
import { cn } from '@/lib/utils';
import { Confetti, ConditionBar, HitFlash } from '@/components/soccer-career/CareerFx';
import FightRing from '@/components/fight-career/FightRing';
import {
  WEIGHT_CLASSES, STYLES, TACTICS, weightById,
  legacyOf, ratingOf, effectiveAttrs, winBonusRemaining,
  conditionTrack, canRetire, RETIRE_MIN_FIGHTS, archiveCareer, sanitizePastFighters,
  type PastFighter, type FightCareerState, type Offer, type BoutResult, type CampPlan, type RoundLog,
  type Tactic, type FightStyle, type WeightId,
} from '@/lib/fightCareer';
/* Round 916: the life between fights. The board starts a career, runs a camp
   and takes a fight through the life layer's wrappers, which call the same
   engine functions this file used to call directly. */
import { lifeSharpness, type FightLife, type TrainerId, type ManagerId } from '@/lib/fightCareerLife';
import { lifeNewCareer, lifeRunCamp, lifeTakeFight, lifeRetire, nextLifeStep, lifeLoadState } from '@/lib/fightCareerLifeFlow';
import { FightRecord, PurseStatement } from '@/components/fight-career/FightRecord';
import { PurseTerms } from '@/components/fight-career/PurseTerms';
import { fmtBank } from '@/lib/fightCareerMoney';
import { CornerPicker, LifeStepCard, LifeTiles, LifePanel, type LifeView } from '@/components/fight-career/FightLifePanels';

type Phase = 'setup' | 'hub' | 'camp' | 'plan' | 'fight' | 'result' | 'retired';

const SAVE_KEY = 'fight-career-save-v1';
/* Round 1546: finished careers, kept under their own key so the v1 save is
   untouched and starting again does not wipe them. */
const PAST_KEY = 'fight-career-past-v1';
const CAMP_WEEKS = 6;
/* Three seconds leaves time to read a round before the next bell. */
const ROUND_RECAP_MS = 3000;

/* Round 916: `offerId` is the fight the camp was run for. Without it a reload
   on the game plan screen had a phase and no opponent, and drew nothing. */
interface SaveShape { st: FightCareerState; phase: Phase; offerId?: string }

/* Round 916: every state the board holds has its life block in place. A save
   from before the round gets a default one when it is read (ensureLife). */
type LiveState = FightCareerState & { life: FightLife };

/* A small labelled bar. Kept deliberately plain: this screen already has a lot
   of numbers on it and a phone has about 360 usable pixels across. */
function Bar({ label, value, max = 99, tone = 'bg-primary' }: {
  label: string; value: number; max?: number; tone?: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
        <div className={cn('h-full rounded-full transition-all duration-500', tone)}
          style={{ width: `${Math.max(2, Math.min(100, (value / max) * 100))}%` }} />
      </div>
      <span className="w-7 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{Math.round(value)}</span>
    </div>
  );
}

export default function FightCareerBoard() {
  const save = useLocalCareerSave(SAVE_KEY);
  if (save.status === 'moved') return <div className="space-y-3 rounded-lg border bg-card p-4">
    <p role="status">This career changed in another tab. Reload to see your latest offer, agreement and bank.</p>
    <button onClick={() => window.location.reload()} className="min-h-11 rounded-md border px-4">Reload career</button>
  </div>;
  return <CareerSaveGate save={save} subject="career"><FightCareer save={save} /></CareerSaveGate>;
}

function FightCareer({ save: { confirmed, write } }: { save: LocalCareerSave }) {
  const [phase, setPhase] = useState<Phase>('setup');
  const [st, setSt] = useState<LiveState | null>(null);
  const [name, setName] = useState('');
  const [weight, setWeight] = useState<WeightId>('welter');
  const [style, setStyle] = useState<FightStyle>('outboxer');
  const [trainer, setTrainer] = useState<TrainerId>('allround');
  const [manager, setManager] = useState<ManagerId>('family');
  /* Which hub panel is open. Not saved: a reload lands on the hub itself. */
  const [view, setView] = useState<LifeView>('main');
  const [signWinBonus, setSignWinBonus] = useState(false);
  const [takeHome, setTakeHome] = useState(0);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [camp, setCamp] = useState<CampPlan>({ conditioning: 2, power: 2, defence: 1, speed: 1 });
  const [tactics, setTactics] = useState<Tactic[]>(['box', 'press', 'counter']);
  const [result, setResult] = useState<BoutResult | null>(null);
  const [shown, setShown] = useState(0);
  const [animate, setAnimate] = useState(true);
  const [paused, setPaused] = useState(false);
  /* Round 916 review: a restored game plan save whose fight is not on it.
     The camp is already on the fighter, so the next pick skips the camp. */
  const [campDone, setCampDoneState] = useState(false);
  const campDoneRef = useRef(false);
  const setCampDone = (v: boolean) => { campDoneRef.current = v; setCampDoneState(v); };
  /* Round 1546: which way out of the hub is waiting on a second tap. */
  const [confirmExit, setConfirmExit] = useState<'retire' | 'reset' | null>(null);
  const [past, setPast] = useState<PastFighter[]>([]);

  /* Round 916: the gap between fights shows one thing at a time, read off the
     save, so its key is part of what the reveal follows. */
  const step = st ? nextLifeStep(st) : null;
  const stepKey = !step ? '' : step.kind === 'beat' ? `b${step.event.id}` : `${step.kind[0]}${step.card.id}`;
  const revealRef = useRevealScroll<HTMLDivElement>(`${phase}:${st?.fightNo ?? 0}:${shown}:${view}:${stepKey}`);

  const legacy = useMemo(() => (st ? legacyOf(st) : null), [st]);
  useGameCompletion('fight-career', !!st?.retired, legacy?.score ?? 0);

  /* ── save and restore ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      confirmed.current = raw;
      if (!raw) return;
      const s = JSON.parse(raw) as SaveShape;
      if (!s?.st?.fighter?.name) return;
      /* Round 643: a retired career read back from storage is not a new
         retirement. This restore runs after mount, so without the mark the
         completion hook sees false then true and pays the legacy again on
         every reload. */
      if (s.st.retired) markRestoredFinish('fight-career');
      /* Round 916: a save from before the life layer has no life block and a
         damaged one may have a bad one. ensureLife leaves the fighter and the
         record exactly as stored and repairs or adds only that block. Cards
         that were waiting are ids on the block, so they are still waiting. */
      setSt(lifeLoadState(s.st));
      /* Never restore straight into a half played bout: the result is not on
         the save, so the fight would have no rounds to show. */
      const kept = s.phase === 'plan' ? s.st.offers.find(o => o.id === s.offerId) ?? null : null;
      if (kept) setOffer(kept);
      /* A game plan save from before this round has no offerId, and its camp
         is already on the fighter. It opens on the offers with the camp marked
         done, so picking a fight goes straight to the game plan and a second
         camp cannot be run on top of the first (Round 916 review). */
      if (s.phase === 'plan' && !kept && !s.st.retired) setCampDone(true);
      setPhase(s.st.retired ? 'retired' : s.phase === 'plan' && kept ? 'plan' : s.phase === 'setup' ? 'setup' : 'hub');
    } catch { /* a fresh career is the right fallback */ }
  }, [confirmed]);

  /* Round 1546: the past fighters, read once after mount (storage is never
     read during render, so the saved page and the first paint agree). */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PAST_KEY);
      if (raw) setPast(sanitizePastFighters(JSON.parse(raw)));
    } catch { /* an empty list is the right fallback */ }
  }, []);

  const keepPastFighter = useCallback((fighter: LiveState): boolean => {
    try {
      const raw = localStorage.getItem(PAST_KEY);
      const was = raw ? sanitizePastFighters(JSON.parse(raw)) : [];
      const next = archiveCareer(was, fighter);
      if (next !== was) {
        const bytes = JSON.stringify(next);
        localStorage.setItem(PAST_KEY, bytes);
        if (localStorage.getItem(PAST_KEY) !== bytes) return false;
      }
      setPast(next);
      return true;
    } catch { return false; }
  }, []);

  /* An accepted retirement can be archived again on load without adding it twice. */
  useEffect(() => {
    if (!st?.retired) return;
    if (hasCareerSaveLock()) {
      void withCareerSaveLock(localCareerSaveLockName(SAVE_KEY), () => keepPastFighter(st)).catch(() => {});
    } else {
      keepPastFighter(st);
    }
  }, [st, keepPastFighter]);

  const writeSave = (save: SaveShape, accepted: () => void) => {
    write(JSON.stringify(save), { finish: result => {
      if (result === 'written') accepted();
    } });
  };

  const persist = (next: LiveState, ph: Phase, offerId?: string, accepted?: () => void) => {
    /* While a restored camp is waiting for its fight, the save keeps saying
       "plan" so a second reload still knows the camp was run. */
    const stored = ph === 'hub' && campDoneRef.current ? 'plan' : ph;
    writeSave({ st: next, phase: stored, offerId }, () => {
      accepted?.();
      setSt(next);
      setPhase(ph);
    });
  };

  /* ── the bout reveal, beat by beat, and always skippable ── */
  const timer = useRef<number | null>(null);
  const clearRevealTimer = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  useEffect(() => {
    clearRevealTimer();
    if (phase !== 'fight' || !result) return;
    if (!animate) { setShown(result.rounds.length); return; }
    if (paused || shown >= result.rounds.length) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setShown(s => Math.min(s + 1, result.rounds.length));
    }, ROUND_RECAP_MS);
    return clearRevealTimer;
  }, [phase, result, shown, animate, paused, clearRevealTimer]);

  const togglePlayback = () => {
    clearRevealTimer();
    setPaused(p => !p);
  };
  const nextRound = () => {
    clearRevealTimer();
    setPaused(true);
    setShown(s => Math.min(s + 1, result?.rounds.length ?? 0));
  };
  const skipRecap = () => {
    clearRevealTimer();
    setPaused(true);
    setShown(result?.rounds.length ?? 0);
  };

  const start = () => {
    const next = lifeNewCareer(name, weight, style, trainer, manager);
    persist(next, 'hub');
  };

  const chooseOffer = (o: Offer) => {
    /* Leaving the hub disarms a Retire or Start again waiting on a second tap. */
    const choose = () => {
      setConfirmExit(null);
      setOffer(o);
      setSignWinBonus(false);
    };
    if (campDone && st) {
      persist(st, 'plan', o.id, () => { choose(); setCampDone(false); });
      return;
    }
    choose();
    setPhase('camp');
  };

  const intoCamp = () => {
    if (!st) return;
    if (!offer) return;
    persist(lifeRunCamp(st, camp, signWinBonus), 'plan', offer.id);
  };

  const fight = () => {
    if (!st || !offer) return;
    const res = lifeTakeFight(st, offer.id, tactics);
    if (!res) return;
    writeSave({ st: res.state, phase: 'hub' }, () => {
      setOffer(res.offer);
      setTakeHome(res.takeHome);
      setResult(res.result);
      setShown(animate ? 0 : res.result.rounds.length);
      setPaused(false);
      setSt(res.state);
      setPhase('fight');
    });
  };

  const backToHub = () => {
    if (!st) return;
    setResult(null);
    setOffer(null);
    setShown(0);
    setCamp({ conditioning: 2, power: 2, defence: 1, speed: 1 });
    setView('main');
    setConfirmExit(null);
    setPhase(st.retired ? 'retired' : 'hub');
  };

  const reset = () => {
    write(null, {
      prepare: st?.retired ? () => keepPastFighter(st) : undefined,
      failureMessage: 'Starting over could not be saved. Keep this page open and retry.',
      finish: result => {
        if (result !== 'written') return;
        setSt(null); setResult(null); setOffer(null); setShown(0); setView('main'); setPhase('setup'); setCampDone(false);
        setConfirmExit(null);
      },
    });
  };

  /* Round 1546: hanging them up. The save keeps the finished career, so a
     reload lands on the same verdict, and the completion is paid once. */
  const retireNow = () => {
    if (!st) return;
    const next = lifeRetire(st);
    if (!next) { setConfirmExit(null); return; }
    persist(next, 'retired', undefined, () => {
      setConfirmExit(null); setOffer(null); setView('main'); setCampDone(false);
    });
  };

  const campTotal = camp.conditioning + camp.power + camp.defence + camp.speed;

  /* ═══════════════ setup ═══════════════ */
  if (phase === 'setup' || !st) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border bg-card p-4">
          <label htmlFor="fight-career-name" className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">Your name</label>
          <input
            id="fight-career-name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Leave it blank and we will name you"
            maxLength={28}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          />
        </div>

        <div className="rounded-lg border bg-card p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Weight class</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WEIGHT_CLASSES.map(w => (
              <button key={w.id} onClick={() => setWeight(w.id)}
                className={cn('min-h-[44px] rounded-md border px-2 py-2 text-xs font-medium transition',
                  weight === w.id ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted')}>
                {w.label}
                <span className="block text-[10px] text-muted-foreground">{w.lbs} lbs</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4">
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">How you fight</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {STYLES.map(s => (
              <button key={s.id} onClick={() => setStyle(s.id)}
                className={cn('min-h-[44px] rounded-md border p-3 text-left transition',
                  style === s.id ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                <span className="block text-sm font-semibold">{s.label}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">{s.blurb}</span>
              </button>
            ))}
          </div>
        </div>

        <CornerPicker trainer={trainer} manager={manager} onTrainer={setTrainer} onManager={setManager} />

        <button onClick={start}
          className="min-h-[48px] w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground">
          Turn professional
        </button>

        {past.length > 0 && (
          <div className="rounded-lg border bg-card p-3">
            <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Your past fighters</p>
            <div className="space-y-1.5">
              {past.map(p => (
                <div key={p.key} className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="break-words text-[11px] text-muted-foreground">
                      {weightById(p.weight).label} · {p.wins}-{p.losses}{p.draws ? `-${p.draws}` : ''} · {p.titles ? `${p.titles} title win${p.titles > 1 ? 's' : ''}` : 'no belt'}{p.chose ? ' · walked away' : ''}
                    </p>
                  </div>
                  <span className="shrink-0 text-right text-[11px] font-semibold text-primary">{p.tier}<span className="block font-normal text-muted-foreground">{p.score}/100</span></span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const remaining = winBonusRemaining(st.life.winBonusEndsAt, st.fightNo);
  const f = st.fighter;
  const ea = effectiveAttrs(f);
  const rankLabel = st.champion ? 'CHAMPION' : f.rank >= 99 ? 'Unranked' : `#${f.rank}`;

  const Header = (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold">{f.name}</h2>
          <p className="text-xs text-muted-foreground">
            {weightById(st.weight).label} · {STYLES.find(s => s.id === f.style)?.label} · age {Math.floor(f.age)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn('text-sm font-bold', st.champion ? 'text-amber-500' : 'text-primary')}>{rankLabel}</p>
          <p className="text-xs tabular-nums text-muted-foreground">{f.wins}-{f.losses}{f.draws ? `-${f.draws}` : ''} ({f.kos} KO)</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        <Bar label="Power" value={ea.power} />
        <Bar label="Chin" value={ea.chin} />
        <Bar label="Speed" value={ea.speed} />
        <Bar label="Defence" value={ea.defence} />
        <Bar label="Damage" value={f.damage} max={82} tone="bg-destructive" />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Purse so far {st.earnings.toFixed(2)}m · bank {fmtBank(st.life.bank)} · fans {st.life.fanbase} · morale {st.life.morale}. Damage never heals, and it is what ends you.
      </p>
    </div>
  );

  /* ═══════════════ retired ═══════════════ */
  if (phase === 'retired' && legacy) {
    return (
      <div className="space-y-4" ref={revealRef}>
        {Header}
        <div className="rounded-lg border bg-card p-4 text-center">
          <Trophy className="mx-auto mb-2 h-7 w-7 text-amber-500" />
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Final verdict</p>
          <p className="text-2xl font-bold text-primary">{legacy.tier}</p>
          <p className="mb-3 text-sm text-muted-foreground">{legacy.score} out of 100</p>
          <ul className="space-y-1 text-left text-sm">
            {legacy.bullets.map((b, i) => <li key={i} className="text-muted-foreground">{b}</li>)}
          </ul>
        </div>
        <FightRecord history={st.history} />
        <ShareButtons
          gameName="Fight Career"
          gamePath="/fight-career"
          score={`${legacy.tier}, ${legacy.score}/100`}
          customText={`${f.name} retired ${f.wins}-${f.losses} with ${f.kos} knockouts and went down as a ${legacy.tier}.`}
        />
        <button onClick={reset} className="min-h-[48px] w-full rounded-md border px-4 py-3 font-semibold">
          <RotateCcw className="mr-2 inline h-4 w-4" />Start a new fighter
        </button>
      </div>
    );
  }

  /* ═══════════════ hub, the offers ═══════════════ */
  if (phase === 'hub') {
    /* Round 916: a change made on a hub screen is a change to the save. */
    const keep = (next: LiveState) => persist(next, 'hub');
    /* Whatever the gap is waiting on comes first, one thing at a time. It is
       read off the save, so a reload lands on the same card. */
    if (step) {
      return (
        <div className="space-y-4" ref={revealRef}>
          {Header}
          <LifeStepCard st={st} step={step} onChange={keep} />
          <FightRecord history={st.history} />
        </div>
      );
    }
    if (view !== 'main') {
      return (
        <div className="space-y-4" ref={revealRef}>
          <LifePanel st={st} view={view} onBack={() => setView('main')} onChange={keep} />
        </div>
      );
    }
    return (
      <div className="space-y-4" ref={revealRef}>
        {Header}
        <LifeTiles st={st} onOpen={v => { setConfirmExit(null); setView(v); }} />
        <div>
          <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">
            {st.champion ? 'Defend the title' : 'What do you take?'}
          </p>
          {remaining > 0 && <p className="mb-2 text-sm font-semibold">
            Signed win bonus · {remaining === 1 ? '1 bout left' : '2 bouts left'}. Each offer shows its listed purse.
          </p>}
          {campDone && (
            <p className="mb-2 rounded-md border border-primary/40 bg-primary/5 p-2 text-xs">
              Your camp is already done. Pick the fight it was for and go straight to the game plan.
            </p>
          )}
          <div className="space-y-2">
            {st.offers.map(o => {
              const gap = ratingOf(o.opponent) - ratingOf(f);
              const risk = gap >= 6 ? 'Dangerous' : gap >= -3 ? 'Even' : 'Comfortable';
              const tone = gap >= 6 ? 'text-destructive' : gap >= -3 ? 'text-amber-500' : 'text-emerald-500';
              return (
                <button key={o.id} onClick={() => chooseOffer(o)}
                  className="min-h-[56px] w-full rounded-lg border bg-card p-3 text-left transition hover:border-primary">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{o.label}</span>
                    <span className="shrink-0 text-sm font-bold text-primary">{o.purse.toFixed(2)}m</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {o.opponent.name} · {STYLES.find(s => s.id === o.opponent.style)?.label} · {o.rounds} rounds
                  </p>
                  <p className={cn('text-[11px] font-medium', tone)}>
                    {risk}{o.title ? ' · for the world title' : o.rankGain ? ` · up to ${o.rankGain} places` : ''}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
        <FightRecord history={st.history} />
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">Retire now</p>
              <p className="text-[11px] text-muted-foreground">
                {canRetire(st)
                  ? 'Go out on your own terms. It ends the career here and shows the verdict.'
                  : `Too early to walk away. You can hang them up after ${RETIRE_MIN_FIGHTS} fights, ${RETIRE_MIN_FIGHTS - st.fightNo} to go.`}
              </p>
            </div>
            <button
              disabled={!canRetire(st)}
              onClick={() => setConfirmExit(confirmExit === 'retire' ? null : 'retire')}
              className="min-h-[44px] shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-40">
              Retire
            </button>
          </div>
          {confirmExit === 'retire' && canRetire(st) && (
            <div className="mt-2 flex gap-2 border-t pt-2">
              <button onClick={retireNow}
                className="min-h-[44px] flex-1 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
                Yes, hang them up
              </button>
              <button onClick={() => setConfirmExit(null)}
                className="min-h-[44px] flex-1 rounded-md border px-3 py-1.5 text-xs">
                Not yet
              </button>
            </div>
          )}
        </div>
        {confirmExit === 'reset' ? (
          <div className="rounded-lg border border-destructive/50 p-3">
            <p className="mb-2 text-xs text-muted-foreground">
              Walk away and start a new fighter? This career is gone for good, with no verdict.
            </p>
            <div className="flex gap-2">
              <button onClick={reset}
                className="min-h-[44px] flex-1 rounded-md border border-destructive/60 px-3 py-2 text-sm text-destructive">
                Yes, start again
              </button>
              <button onClick={() => setConfirmExit(null)}
                className="min-h-[44px] flex-1 rounded-md border px-3 py-2 text-sm">
                Keep this career
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setConfirmExit('reset')}
            className="min-h-[44px] w-full rounded-md border px-4 py-2 text-sm text-muted-foreground">
            Start again
          </button>
        )}
      </div>
    );
  }

  /* ═══════════════ camp ═══════════════ */
  if (phase === 'camp' && offer) {
    const rows: { k: keyof CampPlan; label: string }[] = [
      { k: 'conditioning', label: 'Conditioning' },
      { k: 'power', label: 'Power' },
      { k: 'defence', label: 'Defence' },
      { k: 'speed', label: 'Speed' },
    ];
    return (
      <div className="space-y-4" ref={revealRef}>
        <button onClick={backToHub} className="flex min-h-[40px] items-center text-sm text-muted-foreground">
          <ChevronLeft className="h-4 w-4" />Back
        </button>
        <div className="rounded-lg border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Dumbbell className="h-4 w-4" />Six weeks of camp
          </p>
          <p className="mb-3 text-xs text-muted-foreground">
            You have {CAMP_WEEKS - campTotal} week{CAMP_WEEKS - campTotal === 1 ? '' : 's'} left to place.
            Each fight gives you six training weeks, already assigned. Use minus to free a week and plus to move it.
            Training can raise your attributes. Your trainer and camp upgrades can improve the gains from those weeks.
          </p>
          <div className="space-y-2">
            {rows.map(r => (
              <div key={r.k} className="flex items-center gap-2">
                <span className="w-24 shrink-0 text-sm">{r.label}</span>
                <button
                  aria-label={`Remove week from ${r.label}`}
                  onClick={() => setCamp(c => ({ ...c, [r.k]: Math.max(0, c[r.k] - 1) }))}
                  className="h-9 w-9 rounded-md border text-lg leading-none">-</button>
                <span className="w-6 text-center text-sm tabular-nums">{camp[r.k]}</span>
                <button
                  aria-label={`Add week to ${r.label}`}
                  disabled={campTotal >= CAMP_WEEKS}
                  onClick={() => setCamp(c => ({ ...c, [r.k]: c[r.k] + 1 }))}
                  className="h-9 w-9 rounded-md border text-lg leading-none disabled:opacity-40">+</button>
              </div>
            ))}
          </div>
        </div>
        <PurseTerms st={st} offer={offer} signed={remaining > 0} selected={signWinBonus} onSelect={setSignWinBonus} />
        <button onClick={intoCamp}
          className="min-h-[48px] w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground">
          Finish camp
        </button>
      </div>
    );
  }

  /* ═══════════════ the game plan ═══════════════ */
  if (phase === 'plan' && offer) {
    const oppStyle = STYLES.find(s => s.id === offer.opponent.style);
    return (
      <div className="space-y-4" ref={revealRef}>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Tonight</p>
          <p className="text-lg font-bold">{offer.opponent.name}</p>
          <p className="text-sm text-muted-foreground">{oppStyle?.label}. {oppStyle?.blurb}</p>
          <p className="mt-2 text-[11px] text-muted-foreground">
            He will change how he fights if you keep doing one thing, so give him three different looks.
          </p>
          {lifeSharpness(st) !== 0 && (
            <p className="mt-1 text-[11px] font-medium text-primary">
              Tonight you are {lifeSharpness(st) > 0 ? `${lifeSharpness(st)} points sharper` : `${-lifeSharpness(st)} points flatter`} than your numbers (power, speed, stamina, defence).
            </p>
          )}
        </div>
        {remaining > 0 && <PurseTerms st={st} offer={offer} signed />}
        <div className="space-y-3">
          {[0, 1, 2].map(i => (
            <div key={i}>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">
                {i === 0 ? 'First look' : i === 1 ? 'Second look' : 'Third look'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {TACTICS.map(t => (
                  <button key={t.id}
                    onClick={() => setTactics(prev => prev.map((p, j) => (j === i ? t.id : p)))}
                    className={cn('min-h-[44px] rounded-md border px-2 py-2 text-left text-xs transition',
                      tactics[i] === t.id ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                    <span className="block font-semibold">{t.label}</span>
                    <span className="block text-[10px] leading-tight text-muted-foreground">{t.blurb}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={animate} onChange={e => setAnimate(e.target.checked)} className="h-4 w-4" />
          Play the fight out round by round
        </label>
        <button onClick={fight}
          className="min-h-[48px] w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground">
          <Swords className="mr-2 inline h-4 w-4" />Fight
        </button>
      </div>
    );
  }

  /* ═══════════════ the fight, and the result underneath it ═══════════════ */
  if ((phase === 'fight' || phase === 'result') && result && offer) {
    const visible = result.rounds.slice(0, shown);
    const done = shown >= result.rounds.length;
    const won = result.winner === 'player';
    const latest = visible[visible.length - 1] ?? null;
    const track = conditionTrack(result);
    const at = shown > 0 ? track[Math.min(shown, track.length) - 1] : { round: 0, player: 100, opp: 100 };
    const myCard = visible.reduce((a, r) => a + r.playerScore, 0);
    const hisCard = visible.reduce((a, r) => a + r.oppScore, 0);
    /* A future round cannot change the comparison already on screen. */
    const busiest = Math.max(1, ...visible.map(r => Math.max(r.playerLanded, r.oppLanded)));
    const roundCard = (r: RoundLog) => (
      <div key={r.round} className={cn('rounded-md border p-2.5 text-xs',
        r.knockdown === 'player' ? 'border-emerald-500/60 bg-emerald-500/10'
          : r.knockdown === 'opp' ? 'border-destructive/60 bg-destructive/10' : 'bg-card')}>
        <div className="flex items-center justify-between font-semibold">
          <span>Round {r.round}</span><span className="tabular-nums">{r.playerScore} - {r.oppScore}</span>
        </div>
        <div className="mt-1.5 space-y-1" aria-hidden="true">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div data-landed-bar="player"
            className="h-full rounded-full bg-sky-400 motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${(r.playerLanded / busiest) * 100}%` }} /></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div data-landed-bar="opp"
            className="h-full rounded-full bg-rose-400 motion-safe:transition-[width] motion-safe:duration-500"
            style={{ width: `${(r.oppLanded / busiest) * 100}%` }} /></div>
        </div>
        <p data-round-tactics="" className="mt-1.5 text-muted-foreground">
          You: {TACTICS.find(t => t.id === r.tactic)?.label}. Opponent: {TACTICS.find(t => t.id === r.oppTactic)?.label}.
        </p>
        <p data-round-landed="" className="text-muted-foreground">You landed {r.playerLanded}. Opponent landed {r.oppLanded}.</p>
        {r.note && <p className={cn('mt-0.5 font-medium',
          r.knockdown === 'player' ? 'text-emerald-500' : r.knockdown === 'opp' ? 'text-destructive'
            : r.switched ? 'text-amber-500' : 'text-muted-foreground')}>
          {r.switched && <Flame className="mr-1 inline h-3 w-3" />}{r.note}
        </p>}
      </div>
    );
    return (
      <div data-fight-recap="" className="space-y-3" ref={revealRef}>
        <div className="relative overflow-hidden rounded-lg border bg-card p-3">
          {latest?.knockdown && animate && <HitFlash key={`kd-${visible.length}`}
            tone={latest.knockdown === 'player' ? 'bg-emerald-400/30' : 'bg-destructive/30'} />}
          <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold">
            <span className="min-w-0 truncate">{f.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">vs</span>
            <span className="min-w-0 truncate text-right">{offer.opponent.name}</span>
          </div>
          <FightRing round={latest} condition={at} finished={done ? result : null} />
          <div className="mt-2 flex items-start gap-3">
            <ConditionBar value={at.player} label="You" />
            <ConditionBar value={at.opp} label="Opponent" align="right" />
          </div>
          <div data-fight-cards="" className="mt-2 flex items-center justify-between text-xs tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground">{myCard}</span>
            <span>after {visible.length} of {done ? result.rounds.length : offer.rounds}</span>
            <span className="font-semibold text-foreground">{hisCard}</span>
          </div>
        </div>

        <div data-current-round={latest?.round ?? 0} aria-live="polite" aria-atomic="true">
          <h3 className="mb-1 text-sm font-semibold">Round recap</h3>
          {latest ? roundCard(latest) : <p className="rounded-md border bg-card p-2.5 text-xs text-muted-foreground">Waiting for the opening round.</p>}
        </div>
        <p className="text-[11px] text-muted-foreground">Figures show each round's stance and condition, not every punch.</p>

        {!done && <div data-fight-playback="" className="grid grid-cols-2 gap-2">
          <button onClick={togglePlayback} className="min-h-[44px] rounded-md border px-3 py-2 text-sm">{paused ? 'Play' : 'Pause'}</button>
          <button onClick={nextRound} className="min-h-[44px] rounded-md border px-3 py-2 text-sm">Next round</button>
          <button onClick={skipRecap} className="col-span-2 min-h-[44px] rounded-md border px-3 py-2 text-sm">Skip to the decision</button>
        </div>}

        {visible.length > 1 && <details data-round-scorecards="" className="rounded-md border bg-card">
          <summary className="flex min-h-[44px] cursor-pointer items-center px-3 text-sm">Earlier scorecards ({visible.length - 1})</summary>
          <div className="space-y-2 px-2 pb-2">{visible.slice(0, -1).map(roundCard)}</div>
        </details>}

        {done && (
          <>
            <div className={cn('relative overflow-hidden rounded-lg border p-4 text-center',
              won ? 'border-emerald-500/60 bg-emerald-500/10' : 'bg-card')}>
              {/* A win is the moment worth celebrating, and a stoppage is the
                  biggest one, so it gets the gold. A loss gets nothing: the
                  screen going quiet is the point. */}
              {won && <Confetti pieces={result.method === 'KO' || result.method === 'TKO' ? 46 : 28}
                gold={result.method === 'KO' || result.method === 'TKO'} />}
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {result.method === 'D' ? 'Drawn' : won ? 'You win' : 'You lose'}
              </p>
              <p className="text-xl font-bold">
                {result.method}{result.method === 'KO' || result.method === 'TKO' ? `, round ${result.endedRound}` : ''}
              </p>
              <p className="text-sm text-muted-foreground">
                Cards {result.playerCard} to {result.oppCard} · purse {offer.purse.toFixed(2)}m
              </p>
              {st.history[st.history.length - 1]?.purseStatement
                ? <PurseStatement fight={st.history[st.history.length - 1]} />
                : <p className="text-xs text-muted-foreground">
                    {takeHome.toFixed(2)}m of it reaches your bank once the corner is paid.
                  </p>}
              <p className="mt-1 flex items-center justify-center gap-1 text-xs text-muted-foreground">
                <HeartPulse className="h-3 w-3" />
                You took {result.damageTaken.toFixed(1)} damage tonight, and you keep it.
              </p>
            </div>
            <button onClick={backToHub}
              className="min-h-[48px] w-full rounded-md bg-primary px-4 py-3 font-semibold text-primary-foreground">
              {st.retired ? 'See how you are remembered' : 'Next'}
            </button>
          </>
        )}
      </div>
    );
  }

  return null;
}
