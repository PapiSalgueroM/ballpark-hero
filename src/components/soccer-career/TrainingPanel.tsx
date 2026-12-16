/* ─── Round 81: training ground mini games. ───
   Skill drills, one bank per season, straight off the owner's list:
   trace-the-cones dribbling, click-burst pace, penalty placement shooting.
   Score 50+ banks +1 to the drilled stat next season, 80+ banks +2, applied
   through the engine's existing statBoostNextSeason pipeline. Tile rule:
   a menu of drill tiles, each drill takes over the panel, back buttons
   everywhere. All timers cleaned up on unmount.

   Round 159, three of his asks in one pass: the cone slalom finally shows
   its stopwatch ticking while you run it, keepers get their own version of
   the shooting drill (they SAVE penalties instead of taking them, feeding
   the same reflexes stat the engine always mapped them to), and a fourth
   drill arrived: Passing Gates, tap the lit gate before it shuts. */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { focusDialogOnMount, escapeCloses } from '@/lib/dialogA11y';
import type { CareerState } from "@/lib/soccerCareerEngine";
import { trainingStatFor, type TrainingDrill } from "@/lib/soccerCareerEngine";
import DrillBoard from "./DrillBoard";
import FirstTouchBoard from "./FirstTouchBoard";
/* Round 1032: imported by alias, so a harness that copies this panel elsewhere
   (simTrainingFeedbackMotion) still resolves it. */
import ThroughBallBoard from "@/components/soccer-career/ThroughBallBoard";
import { DRILL_META, drillForPosition, drillStatFor, type DrillKind } from "@/lib/careerDrills";
import feedback from "./TrainingFeedback.module.css";
import { usePracticeClock } from "@/hooks/usePracticeClock";
import { settlePendingSaves } from "@/lib/safeStorage";

/* Round 468: "arcade" is the position drill, played on the shared arcade
   engine in DrillBoard. It sits beside the Round 81 tiles rather than
   replacing them, and it banks through its own rule (applyDrillResult). */
/* Round 1032: "throughball" is the CM and CAM position drill, on its own board. */
type Screen = "menu" | "dribbling" | "pace" | "shooting" | "passing" | "result" | "arcade" | "firsttouch" | "throughball" | "decisions" | "press";
const BreakThePressBoard = lazy(() => import("@/components/soccer-career/BreakThePressBoard"));
const PassingDecisionBoard = lazy(() => import("@/components/soccer-career/PassingDecisionBoard"));

const CONES = [
  { x: 50, y: 90 }, { x: 24, y: 78 }, { x: 68, y: 68 }, { x: 30, y: 56 },
  { x: 72, y: 44 }, { x: 38, y: 32 }, { x: 62, y: 20 }, { x: 50, y: 8 },
];

const ZONES = [
  { id: 0, label: "top left", w: 0.12 }, { id: 1, label: "top middle", w: 0.08 }, { id: 2, label: "top right", w: 0.12 },
  { id: 3, label: "bottom left", w: 0.24 }, { id: 4, label: "bottom middle", w: 0.20 }, { id: 5, label: "bottom right", w: 0.24 },
];

function keeperPick(random: () => number = Math.random): number {
  const r = random();
  let acc = 0;
  for (const z of ZONES) { acc += z.w; if (r < acc) return z.id; }
  return 4;
}

export default function TrainingPanel({ career, available, onComplete, onDrill, onClose }: {
  career: CareerState;
  available: boolean;
  onComplete: (drill: TrainingDrill, score: number) => void;
  /** Round 468: a banked position drill, wins out of ten. */
  onDrill: (kind: DrillKind, count: number) => void;
  onClose: () => void;
}) {
  const [screen, setScreen] = useState<Screen>("menu");
  const [drill, setDrill] = useState<TrainingDrill>("dribbling");
  const [score, setScore] = useState(0);
  const [readingResult, setReadingResult] = useState(false);
  const [banked, setBanked] = useState(false);
  const [practiceOnly, setPracticeOnly] = useState(!available);
  const practiceSeed = useRef(1);
  const nextRandom = () => {
    if (!practiceOnly) return Math.random();
    practiceSeed.current = (Math.imul(practiceSeed.current, 1664525) + 1013904223) >>> 0;
    return practiceSeed.current / 4294967296;
  };
  const [showRules, setShowRules] = useState(false);
  const legacyPlaying = screen === "dribbling" || screen === "pace" || screen === "shooting" || screen === "passing";
  const clock = usePracticeClock(legacyPlaying);

  // dribbling state
  const [coneIdx, setConeIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const dribbleStart = useRef<number | null>(null);
  /* Round 159: the stopwatch he asked for. Ticks every 100ms from the first
     cone to the last, on screen the whole run. */
  const [runClock, setRunClock] = useState(0);
  const runTimer = useRef<number | null>(null);

  // pace state
  const [clicks, setClicks] = useState(0);
  const [paceLeft, setPaceLeft] = useState(5.0);
  const [paceRunning, setPaceRunning] = useState(false);
  const paceTimer = useRef<number | null>(null);

  // shooting state
  const [penNo, setPenNo] = useState(0);
  const [goals, setGoals] = useState(0);
  const [lastPen, setLastPen] = useState<{ shot: number; dive: number; result: string } | null>(null);

  // Round 159: keeper variant state. The shooter's tell flashes, then he hits.
  const isGK = career.position === "GK";
  const [gkShotNo, setGkShotNo] = useState(0);
  const [gkSaves, setGkSaves] = useState(0);
  const [gkTell, setGkTell] = useState<number | null>(null);
  const [gkShot, setGkShot] = useState<number | null>(null);
  const [gkLast, setGkLast] = useState<{ shot: number; dive: number; saved: boolean } | null>(null);
  const gkTimer = useRef<number | null>(null);

  // Round 159: passing gates state.
  const [gateNo, setGateNo] = useState(0);
  const [gateHits, setGateHits] = useState(0);
  const [litGate, setLitGate] = useState<number | null>(null);
  const [gateWindow, setGateWindow] = useState(0);
  const gateTimer = useRef<number | null>(null);

  const toMenu = () => { clock.reset(); setShowRules(false); setScreen("menu"); };
  const openBoard = (next: Screen) => { clock.reset(); setShowRules(false); setScreen(next); };
  const close = () => {
    if (screen === "press" && !settlePendingSaves()) return;
    clock.clearAll();
    onClose();
  };

  const finish = (d: TrainingDrill, sc: number, reading = false) => {
    clock.clearAll();
    setReadingResult(reading);
    setDrill(d);
    setScore(Math.max(0, Math.min(100, Math.round(sc))));
    setScreen("result");
  };

  const resetDrills = () => {
    clock.reset(); setShowRules(false); setPracticeOnly(!available || banked);
    setConeIdx(0); setMistakes(0); dribbleStart.current = null;
    setRunClock(0);
    if (runTimer.current) { clock.clear(runTimer.current); runTimer.current = null; }
    setClicks(0); setPaceLeft(5.0); setPaceRunning(false);
    if (paceTimer.current) { clock.clear(paceTimer.current); paceTimer.current = null; }
    setPenNo(0); setGoals(0); setLastPen(null);
    setGkShotNo(0); setGkSaves(0); setGkTell(null); setGkShot(null); setGkLast(null);
    if (gkTimer.current) { clock.clear(gkTimer.current); gkTimer.current = null; }
    setGateNo(0); setGateHits(0); setLitGate(null); setGateWindow(0);
    if (gateTimer.current) { clock.clear(gateTimer.current); gateTimer.current = null; }
  };

  const openDrill = (d: TrainingDrill) => { resetDrills(); setDrill(d); setScreen(d); };
  const openReading = () => { resetDrills(); setScreen("decisions"); };

  /* ── dribbling handlers ── */
  const clickCone = (i: number) => {
    if (clock.isPaused()) return;
    if (i !== coneIdx) { setMistakes(m => m + 1); return; }
    if (coneIdx === 0) {
      dribbleStart.current = clock.now();
      // Round 159: the stopwatch starts with the run and ticks on screen.
      runTimer.current = clock.interval(() => {
        setRunClock(clock.now() - (dribbleStart.current ?? clock.now()));
      }, 100);
    }
    if (i === CONES.length - 1) {
      const elapsed = clock.now() - (dribbleStart.current ?? clock.now());
      if (runTimer.current) { clock.clear(runTimer.current); runTimer.current = null; }
      setRunClock(elapsed);
      const sc = 100 - mistakes * 8 - Math.max(0, elapsed - 4000) / 130;
      finish("dribbling", sc);
      return;
    }
    setConeIdx(i + 1);
  };

  /* ── pace handlers ── */
  const startPace = () => {
    if (clock.isPaused()) return;
    setPaceRunning(true);
    setClicks(0);
    setPaceLeft(5.0);
    const startedAt = clock.now();
    paceTimer.current = clock.interval(() => {
      const left = 5 - (clock.now() - startedAt) / 1000;
      if (left <= 0) {
        if (paceTimer.current) clock.clear(paceTimer.current);
        paceTimer.current = null;
        setPaceLeft(0);
        setPaceRunning(false);
      } else {
        setPaceLeft(left);
      }
    }, 100);
  };

  useEffect(() => {
    if (!paceRunning && paceLeft === 0 && screen === "pace") {
      finish("pace", clicks * 3.2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paceRunning, paceLeft]);

  /* ── shooting handlers ── */
  const takePen = (zone: number) => {
    if (clock.isPaused()) return;
    if (lastPen) return; // wait for the reveal to clear
    const dive = keeperPick(nextRandom);
    let result: string;
    let scored = false;
    if (zone <= 2 && nextRandom() < 0.12) {
      result = "Blazed over the bar!";
    } else if (zone === dive) {
      result = "Saved! Keeper guessed right.";
    } else {
      result = "GOAL!";
      scored = true;
    }
    setLastPen({ shot: zone, dive, result });
    const g = goals + (scored ? 1 : 0);
    setGoals(g);
    clock.timeout(() => {
      setLastPen(null);
      if (penNo === 4) finish("shooting", g * 20);
      else setPenNo(p => p + 1);
    }, 1100);
  };

  /* ── Round 159: keeper drill handlers. A tell flashes (honest about 65
        percent of the time), the shot comes, you dive by tapping a zone. ── */
  const gkNextShot = () => {
    setGkLast(null);
    setGkShot(null);
    const shot = keeperPick(nextRandom);
    const honest = nextRandom() < 0.65;
    const tell = honest ? shot : keeperPick(nextRandom);
    setGkTell(tell);
    gkTimer.current = clock.timeout(() => {
      setGkTell(null);
      setGkShot(shot);
    }, 650);
  };

  const gkDive = (zone: number) => {
    if (clock.isPaused()) return;
    if (gkShot === null || gkLast) return;
    const saved = zone === gkShot;
    const s = gkSaves + (saved ? 1 : 0);
    setGkSaves(s);
    setGkLast({ shot: gkShot, dive: zone, saved });
    gkTimer.current = clock.timeout(() => {
      if (gkShotNo === 4) finish("shooting", s * 20);
      else { setGkShotNo(n => n + 1); gkNextShot(); }
    }, 1100);
  };

  /* ── Round 159: passing gates handlers. Eight gates, each lit for a
        shrinking window; tap the lit one in time or it counts as sailed
        out of play. ── */
  const GATE_COUNT = 8;
  const gateWindowFor = (n: number) => Math.max(650, 1400 - n * 100);
  const lightGate = (n: number) => {
    const g = Math.floor(nextRandom() * 6);
    setLitGate(g);
    setGateWindow(gateWindowFor(n));
    gateTimer.current = clock.timeout(() => {
      // Too slow: the gate shuts itself and the drill moves on.
      setLitGate(null);
      if (n === GATE_COUNT - 1) finish("passing", (gateHitsRef.current) * 12.5);
      else { gateNoRef.current = n + 1; setGateNo(n + 1); lightGate(n + 1); }
    }, gateWindowFor(n));
  };
  // Refs mirror the two counters so the timeout chain reads fresh values.
  const gateHitsRef = useRef(0);
  const gateNoRef = useRef(0);
  const tapGate = (g: number) => {
    if (clock.isPaused()) return;
    if (litGate === null) return;
    if (gateTimer.current) { clock.clear(gateTimer.current); gateTimer.current = null; }
    const hit = g === litGate;
    if (hit) { gateHitsRef.current += 1; setGateHits(h => h + 1); }
    setLitGate(null);
    const n = gateNoRef.current;
    if (n === GATE_COUNT - 1) {
      finish("passing", gateHitsRef.current * 12.5);
    } else {
      gateNoRef.current = n + 1;
      setGateNo(n + 1);
      gateTimer.current = clock.timeout(() => lightGate(n + 1), 350);
    }
  };
  const startGates = () => {
    if (clock.isPaused()) return;
    gateHitsRef.current = 0;
    gateNoRef.current = 0;
    setGateHits(0);
    setGateNo(0);
    lightGate(0);
  };

  /* Round 784: the stat each drill trains comes from the engine's own mapping,
     so a keeper reads Positioning, Sweeping Speed, Distribution and Reflexes
     here, the same words his attribute screen uses, and the panel can never
     promise a stat the engine does not pay. */
  const drillMeta: Record<TrainingDrill, { emoji: string; name: string; stat: string }> = {
    dribbling: { emoji: "🌀", name: "Cone Slalom", stat: trainingStatFor(career.position, "dribbling").label },
    pace: { emoji: "⚡", name: "Sprint Burst", stat: trainingStatFor(career.position, "pace").label },
    shooting: isGK
      ? { emoji: "🧤", name: "Shot Stopping", stat: trainingStatFor(career.position, "shooting").label }
      : { emoji: "🎯", name: "Penalty Placement", stat: trainingStatFor(career.position, "shooting").label },
    passing: { emoji: "🚩", name: "Passing Gates", stat: trainingStatFor(career.position, "passing").label },
  };

  /* The keeper's first shot arrives shortly after the drill opens. */
  useEffect(() => {
    if (screen === "shooting" && isGK) {
      gkTimer.current = clock.timeout(gkNextShot, 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, isGK]);

  const tierText = practiceOnly || (!available && !banked) ? "Practice only. No career boost." : score >= 80 ? "Elite session! +2 " + drillMeta[drill].stat + " next season" :
    score >= 50 ? "Solid work. +1 " + drillMeta[drill].stat + " next season" :
    "Rough day. No gains this time";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={close}>
      <div role="dialog" aria-modal="true" aria-label="Training ground" data-soccer-practice-screen={screen} data-soccer-practice-paused={clock.paused} tabIndex={-1} ref={focusDialogOnMount} onKeyDown={escapeCloses(close)} className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl border border-border bg-card text-foreground shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border sticky top-0 bg-card z-10">
          <h2 className="text-base font-black">🏋️ Training Ground</h2>
          {(legacyPlaying || screen === "menu" || screen === "result") && <button aria-label="Practice rules" aria-expanded={showRules || screen === "menu"} onClick={() => { if (!showRules) clock.pause(); setShowRules(s => !s); }} className="min-h-11 min-w-11 rounded-lg bg-muted/30 text-sm font-bold">?</button>}
          <button onClick={close} className="min-h-11 rounded-lg bg-muted/30 px-3 text-xs font-bold">Close</button>
        </div>

        {/* Round 1337: the shared TrainingGround's shape. The menu shows one paragraph, the bank rule with its
            example, above the drills; the drill list and the pause rule join it behind the ?. */}
        {(showRules || screen === "menu") && <div data-practice-rules className="border-b border-border bg-primary/5 p-4 text-xs leading-relaxed space-y-2">
          {showRules && <p>Tap cones in order with as few slips as possible. Sprint Burst gives you five seconds to tap the track. Pick five penalty spots, or watch the tell and dive for five keeper shots. Hit eight passing gates before they close.</p>}
          {showRules && <p>Pause or opening these rules freezes the drill, including a shot reveal. Leaving the tab pauses it too. Close the rules, then choose Resume practice to carry on. Drills and Close discard the unfinished run.</p>}
          <p>One bank per season: 50 earns +1 to the shown stat next season, 80 earns +2. Example: three goals from five penalties score 60 and earn +1. A score below 50 uses the session without a gain.</p>
          <p>Keep practising after you bank. Extra runs are just for a score and do not change your career.</p>
        </div>}
        {legacyPlaying && <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-xs">
          <span role="status">{clock.paused ? "Practice paused. Your time and score are held." : "Pause any time. Drills leaves this run."}</span>
          <button data-practice-pause disabled={showRules} onClick={() => clock.isPaused() ? clock.resume() : clock.pause()} className="min-h-11 shrink-0 rounded-lg bg-muted/30 px-3 font-bold disabled:opacity-50">{clock.paused ? "Resume practice" : "Pause practice"}</button>
        </div>}
        {screen === "menu" && (
          <div className="p-4 space-y-3">
            <button onClick={() => openBoard("press")} className="w-full flex items-center gap-3 rounded-xl border border-border bg-muted/10 hover:bg-muted/25 p-3.5 text-left">
              <span className="text-3xl" aria-hidden="true">⚽</span>
              <span className="flex-1"><span className="block text-sm font-black">Break the Press</span><span className="block text-[10px] text-muted-foreground">Three passing puzzles plus the Transition Cup. Attack and defend in three knockout ties.</span></span>
              <span aria-hidden="true" className="text-muted-foreground">›</span>
            </button>
            <button onClick={openReading} className="w-full flex items-center gap-3 rounded-xl border border-border bg-muted/10 hover:bg-muted/25 p-3.5 text-left">
              <span className="text-3xl" aria-hidden="true">🧠</span>
              <span className="flex-1"><span className="block text-sm font-black">Read the pass</span><span className="block text-[10px] text-muted-foreground">Untimed decisions. Trains {drillMeta.passing.stat}. Uses the same one-season reward; practice stays free.</span></span>
              <span aria-hidden="true">›</span>
            </button>
            {/* Round 468: the drill your position actually plays, on the arcade
                engine. Always open, because practice is unlimited; only today's
                ten bank, and only while the season's session is still there. */}
            {(() => {
              const k = drillForPosition(career.position);
              const m = DRILL_META[k];
              return (
                <button onClick={() => openBoard(k === "throughball" ? "throughball" : "arcade")}
                  className="w-full flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 p-3.5 text-left transition-colors">
                  <span className="text-3xl">{m.emoji}</span>
                  <span className="flex-1">
                    <span className="block text-sm font-black">{m.name} <span className="ml-1 align-middle rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-black text-black">NEW</span></span>
                    <span className="block text-[10px] text-muted-foreground">Your {career.position} drill. Trains {drillStatFor(k, career.position).label}. Today's ten count, practice is free.</span>
                  </span>
                  <span className="text-muted-foreground">›</span>
                </button>
              );
            })()}
            <button onClick={() => openBoard("firsttouch")}
              className="w-full flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 p-3.5 text-left transition-colors">
              <span className="text-3xl">👟</span>
              <span className="flex-1"><span className="block text-sm font-black">First Touch</span><span className="block text-[10px] text-muted-foreground" data-first-touch-trains>Read the gate, time your control. Trains {drillStatFor("firsttouch", career.position).label}. Practice is always open.</span></span>
              <span className="text-muted-foreground">›</span>
            </button>
            {(!available || banked) && (
              <div className="rounded-xl border border-border bg-muted/10 p-4 text-center space-y-1">
                <div className="text-sm font-bold">Already trained this season</div>
                <p className="text-[11px] text-muted-foreground">Your season reward is used. Every drill is still open for practice.</p>
              </div>
            )}
            {isGK && (
              <p className="text-[11px] text-muted-foreground text-center" data-training-keeper-rule>
                You are in goal, so these train keeper skills: the slalom and First Touch are footwork for your Positioning, the sprint is your Sweeping Speed, the gates are your Distribution, and shot stopping is your Reflexes.
              </p>
            )}
            <div className="grid grid-cols-1 gap-2.5">
              {(Object.keys(drillMeta) as TrainingDrill[]).map(d => (
                <button key={d} onClick={() => openDrill(d)}
                  className="flex items-center gap-3 rounded-xl border border-border bg-muted/10 hover:bg-muted/25 p-3.5 text-left transition-colors">
                  <span className="text-3xl">{drillMeta[d].emoji}</span>
                  <span className="flex-1">
                    <span className="block text-sm font-black">{drillMeta[d].name}</span>
                    <span className="block text-[10px] text-muted-foreground">Trains {drillMeta[d].stat}</span>
                  </span>
                  <span className="text-muted-foreground">›</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {screen === "press" && <Suspense fallback={<p role="status" className="p-4 text-xs">Opening the pitch...</p>}>
          <BreakThePressBoard onBack={toMenu} />
        </Suspense>}
        {screen === "decisions" && <Suspense fallback={<p role="status" className="p-4 text-xs">Loading reading session...</p>}>
          <PassingDecisionBoard onComplete={points => finish("passing", points, true)} onBack={toMenu} />
        </Suspense>}
        {screen === "firsttouch" && <FirstTouchBoard career={career} canBank={available && !banked} onBank={onDrill} onBack={toMenu} />}

        {screen === "throughball" && <ThroughBallBoard career={career} canBank={available && !banked} onBank={onDrill} onBack={toMenu} />}

        {screen === "arcade" && (
          <DrillBoard career={career} canBank={available && !banked} onBank={onDrill} onBack={toMenu} />
        )}

        {screen === "dribbling" && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <button onClick={toMenu} className="min-h-11 min-w-11 text-muted-foreground hover:text-foreground">‹ Drills</button>
              <span>Cone {Math.min(coneIdx + 1, CONES.length)}/{CONES.length}</span>
              {/* Round 159: the stopwatch, live. His words: "there should be a
                  little stop watch going while u playing". */}
              <span className={`tabular-nums ${coneIdx > 0 ? "text-sky-300" : "text-muted-foreground"}`}>⏱ {(runClock / 1000).toFixed(1)}s</span>
              <span className="text-amber-400">{mistakes} slips</span>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Tap the glowing cones in order, bottom to top. Fast and clean scores best. The stopwatch starts on the first cone.</p>
            <div className="relative w-full h-80 rounded-xl border border-border overflow-hidden" style={{ background: "linear-gradient(180deg, #14532d, #166534)" }}>
              {/* pitch lines */}
              <div className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
              <div className="absolute left-1/2 top-1/2 w-20 h-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
              {CONES.map((c, i) => (
                <button key={i} onClick={() => clickCone(i)}
                  className={`absolute w-9 h-9 -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center text-sm font-black transition-all ${
                    i < coneIdx ? "bg-emerald-500/40 text-black/50 scale-90" :
                    i === coneIdx ? "bg-amber-400 text-black animate-pulse scale-110 shadow-lg" :
                    "bg-white/15 text-white/70"
                  }`}
                  style={{ left: `${c.x}%`, top: `${c.y}%` }}>
                  {i + 1}
                </button>
              ))}
            </div>
          </div>
        )}

        {screen === "pace" && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <button onClick={toMenu} className="min-h-11 min-w-11 text-muted-foreground hover:text-foreground">‹ Drills</button>
              <span className="tabular-nums">{paceLeft.toFixed(1)}s</span>
              <span className="text-emerald-400 tabular-nums">{clicks} steps</span>
            </div>
            {!paceRunning && paceLeft === 5.0 ? (
              <button onClick={startPace} className="w-full h-64 rounded-xl border-2 border-dashed border-border bg-muted/10 hover:bg-muted/20 text-center">
                <div className="text-4xl mb-2">🏁</div>
                <div className="text-sm font-black">Tap to start the 5 second sprint</div>
                <div className="text-[11px] text-muted-foreground">Then tap the track as fast as you can</div>
              </button>
            ) : (
              <button onClick={() => paceRunning && !clock.isPaused() && setClicks(c => c + 1)}
                className="w-full h-64 rounded-xl bg-gradient-to-b from-sky-900 to-sky-950 border border-border text-center select-none active:scale-[0.99]">
                <div className="text-5xl mb-2">🏃</div>
                <div className="text-2xl font-black tabular-nums">{clicks}</div>
                <div className="text-[11px] text-white/60">{paceRunning ? "GO GO GO" : "Time!"}</div>
              </button>
            )}
          </div>
        )}

        {screen === "shooting" && isGK && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <button onClick={toMenu} className="min-h-11 min-w-11 text-muted-foreground hover:text-foreground">‹ Drills</button>
              <span>Shot {gkShotNo + 1}/5</span>
              <span className="text-emerald-400">{gkSaves} saved</span>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">You are in goal. Watch the striker's hips for the tell, then tap where you dive. The tell is honest most of the time. Most of it.</p>
            <div className="relative w-full rounded-xl border border-border overflow-hidden p-4" style={{ background: "linear-gradient(180deg, #0c4a6e 0%, #14532d 70%)" }}>
              <div className="mx-auto w-full max-w-[320px] border-4 border-white/80 border-b-0 rounded-t-lg bg-black/20">
                <div className="grid grid-cols-3 grid-rows-2 h-40">
                  {ZONES.map(z => (
                    <button key={z.id} onClick={() => gkDive(z.id)} aria-label={`Dive ${z.label}`} data-training-zone={z.id}
                      className={`relative border border-white/15 transition-colors ${
                        gkTell === z.id ? "bg-amber-400/40 animate-pulse" : gkShot !== null && !gkLast ? "hover:bg-white/15" : ""
                      }`}>
                      {gkLast?.shot === z.id && <span className="absolute inset-0 flex items-center justify-center text-2xl"><span className={feedback.marker} data-training-marker="ball">⚽</span></span>}
                      {gkLast?.dive === z.id && <span className="absolute inset-0 flex items-center justify-center text-3xl"><span className={feedback.marker} data-training-marker="glove">🧤</span></span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-8 flex items-center justify-center">
                {gkTell !== null && <span className="text-sm font-black text-amber-300">He is shaping up...</span>}
                {gkShot !== null && !gkLast && <span className="text-sm font-black text-white">SHOT! Dive!</span>}
                {gkLast && <span data-training-feedback={gkLast.saved ? "success" : "miss"} className={`text-sm font-black ${gkLast.saved ? "text-emerald-300" : "text-red-300"} ${gkLast.saved ? feedback.success : feedback.miss}`}>{gkLast.saved ? "SAVED! What a stop!" : "In the net. Wrong way."}</span>}
              </div>
            </div>
          </div>
        )}

        {screen === "passing" && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <button onClick={toMenu} className="min-h-11 min-w-11 text-muted-foreground hover:text-foreground">‹ Drills</button>
              <span>Pass {Math.min(gateNo + 1, GATE_COUNT)}/{GATE_COUNT}</span>
              <span className="text-emerald-400">{gateHits} through</span>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">A gate lights up: hit it before it shuts. The windows get shorter as you go.</p>
            {litGate === null && gateNo === 0 && gateHits === 0 ? (
              <button onClick={startGates} className="w-full h-64 rounded-xl border-2 border-dashed border-border bg-muted/10 hover:bg-muted/20 text-center">
                <div className="text-4xl mb-2">🚩</div>
                <div className="text-sm font-black">Tap to start the passing drill</div>
                <div className="text-[11px] text-muted-foreground">Eight passes, shrinking windows</div>
              </button>
            ) : (
              <div className="relative w-full h-64 rounded-xl border border-border overflow-hidden p-3" style={{ background: "linear-gradient(180deg, #14532d, #166534)" }}>
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
                <div className="grid grid-cols-3 grid-rows-2 gap-3 h-full">
                  {[0, 1, 2, 3, 4, 5].map(g => (
                    <button key={g} onClick={() => tapGate(g)}
                      className={`rounded-xl border-2 transition-all flex items-center justify-center text-2xl ${
                        litGate === g
                          ? "border-amber-300 bg-amber-400/30 animate-pulse scale-105"
                          : "border-white/20 bg-white/5"
                      }`}>
                      {litGate === g ? "🚩" : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {screen === "shooting" && !isGK && (
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <button onClick={toMenu} className="min-h-11 min-w-11 text-muted-foreground hover:text-foreground">‹ Drills</button>
              <span>Penalty {penNo + 1}/5</span>
              <span className="text-emerald-400">{goals} scored</span>
            </div>
            <p className="text-[11px] text-muted-foreground text-center">Pick your spot. The keeper dives where he guesses. Top corners are riskier but nothing feels better.</p>
            <div className="relative w-full rounded-xl border border-border overflow-hidden p-4" style={{ background: "linear-gradient(180deg, #0c4a6e 0%, #14532d 70%)" }}>
              <div className="mx-auto w-full max-w-[320px] border-4 border-white/80 border-b-0 rounded-t-lg bg-black/20">
                <div className="grid grid-cols-3 grid-rows-2 h-40">
                  {ZONES.map(z => (
                    <button key={z.id} onClick={() => takePen(z.id)} aria-label={`Shoot ${z.label}`} data-training-zone={z.id}
                      className={`relative border border-white/15 transition-colors ${lastPen ? "" : "hover:bg-white/15"}`}>
                      {lastPen?.dive === z.id && <span className="absolute inset-0 flex items-center justify-center text-3xl"><span className={feedback.marker} data-training-marker="glove">🧤</span></span>}
                      {lastPen?.shot === z.id && <span className="absolute inset-0 flex items-center justify-center text-2xl"><span className={feedback.marker} data-training-marker="ball">⚽</span></span>}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-8 flex items-center justify-center">
                {lastPen && <span data-training-feedback={lastPen.result === "GOAL!" ? "success" : "miss"} className={`text-sm font-black text-white ${lastPen.result === "GOAL!" ? feedback.success : feedback.miss}`}>{lastPen.result}</span>}
              </div>
            </div>
          </div>
        )}

        {screen === "result" && (
          <div className="p-5 space-y-4 text-center" data-training-result={drill}>
            <div className={`space-y-4 ${feedback.result}`} data-training-summary>
              <div className="text-4xl">{drillMeta[drill].emoji}</div>
              <div>
                <div data-training-score className={`text-5xl font-black tabular-nums ${score >= 80 ? "text-emerald-400" : score >= 50 ? "text-sky-400" : "text-amber-400"}`}>{score}</div>
                <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">session score</div>
              </div>
              <p className="text-sm font-bold">{tierText}</p>
            </div>
            {!banked && available && !practiceOnly ? (
              <button
                onClick={() => { if (!available || banked || practiceOnly) return; setBanked(true); onComplete(drill, score); }}
                className="w-full h-11 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-black text-sm font-black">
                Bank the session
              </button>
            ) : (
              <button onClick={close} data-training-banked={banked ? "" : undefined} className={`w-full h-11 rounded-lg bg-muted/40 hover:bg-muted/60 text-sm font-black ${feedback.banked}`}>
                Back to your career
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => readingResult ? openReading() : openDrill(drill)} className="min-h-11 rounded-lg border border-border text-sm font-bold">Try again</button>
              <button onClick={toMenu} className="min-h-11 rounded-lg border border-border text-sm font-bold">Choose a drill</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
