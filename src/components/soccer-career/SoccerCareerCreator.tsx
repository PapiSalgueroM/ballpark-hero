import { CareerClubBadge } from '@/components/soccer-career/CareerClubBadge';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FlagImg } from "@/components/FlagImg";
import AppearanceBuilder from "@/components/soccer-career/AppearanceBuilder";
import { CentreMountBoundary } from "@/components/soccer-career/SoccerCareerOverlays";
import { useAuth } from "@/contexts/AuthContext";
import { useRevealScroll } from "@/hooks/useRevealScroll";
import { groupByConfederation } from "@/lib/confederationGroups";
import { attrTreeFor, deriveAttributes, defaultPhysique, referenceLine, type AttrShape, type PlayerPhysique } from "@/lib/soccerCareerAttributes";
import { defaultAppearance, type PlayerAppearance } from "@/lib/soccerCareerAppearance";
import { alignOpeningSkills, skillOverall } from "@/lib/soccerCareerOverall";
import { earlyAcademyRating } from "@/lib/soccerCareerYouth";
import type { ClubData } from "@/lib/soccerCareerEngine";

const BuildEditor = lazy(() => import("@/components/soccer-career/SoccerCareerBuildEditor"));
const CREATION_SUPPORT_WAIT_MS = 15_000;

export type CareerCreationSupport = {
  clubs: ClubData[];
  frenchAcademyClubs?: typeof import("@/lib/soccerCareerEngine").frenchAcademyClubs;
  italianAcademyClubs?: typeof import("@/lib/soccerCareerEngine").italianAcademyClubs;
  spanishAcademyClubs?: typeof import("@/lib/soccerCareerEngine").spanishAcademyClubs;
  getYouthAcademyClub: typeof import("@/lib/soccerCareerEngine").getYouthAcademyClub;
  adjustClubsForYear: typeof import("@/lib/careerEras").adjustClubsForYear;
  rollStartingOverall: typeof import("@/lib/careerEras").rollStartingOverall;
  rollPotential: typeof import("@/lib/careerEras").rollPotential;
  potentialTier: typeof import("@/lib/careerEras").potentialTier;
  playsLike: typeof import("@/lib/careerEras").playsLike;
  leagueSeasonLine: typeof import("@/lib/soccerCareerLeague").leagueSeasonLine;
};

export type SoccerCareerDraft = {
  playerName: string; nationality: string; position: string; era: string;
  stats: Stats; overall: number; potential?: number; startYear: number; clubs: ClubData[];
  appearance: PlayerAppearance; physique: PlayerPhysique; attrShape: AttrShape; academyPreview: string | null;
  preferPlayedLeague?: true;
  academyStartAge?: 13;
  competitiveAwards?: true;
};

const NATIONALITIES = [
  "Albania","Algeria","Andorra","Angola","Argentina","Armenia","Australia","Austria","Azerbaijan",
  "Bahrain","Belarus","Belgium","Benin","Bolivia","Bosnia & Herzegovina","Brazil","Bulgaria",
  "Burkina Faso","Cameroon","Canada","Cape Verde","Chile","China","Colombia","Comoros",
  "Congo","Costa Rica","Croatia","Cuba","Curaçao","Cyprus","Czech Republic","DR Congo",
  "Denmark","Dominican Republic","Ecuador","Egypt","El Salvador","England","Estonia",
  "Ethiopia","Faroe Islands","Finland","France","Gabon","Georgia","Germany","Ghana",
  "Greece","Guatemala","Guinea","Guinea-Bissau","Haiti","Honduras","Hungary","Iceland",
  "India","Indonesia","Iran","Iraq","Ireland","Israel","Italy","Ivory Coast","Jamaica",
  "Japan","Jordan","Kazakhstan","Kenya","Kosovo","Kuwait","Latvia","Lebanon","Liberia",
  "Libya","Liechtenstein","Lithuania","Luxembourg","Madagascar","Mali","Malta","Mexico",
  "Moldova","Montenegro","Morocco","Mozambique","Netherlands","New Zealand","Nigeria",
  "North Korea","North Macedonia","Northern Ireland","Norway","Oman","Panama","Paraguay",
  "Peru","Philippines","Poland","Portugal","Qatar","Romania","Russia","Saudi Arabia",
  "Scotland","Senegal","Serbia","Sierra Leone","Slovakia","Slovenia","South Africa",
  "South Korea","Spain","Suriname","Sweden","Switzerland","Tajikistan","Tanzania",
  "Thailand","The Gambia","Togo","Trinidad and Tobago","Tunisia","Turkey","Uganda",
  "Ukraine","United Arab Emirates","Uruguay","USA","Uzbekistan","Venezuela","Vietnam",
  "Wales","Zambia","Zimbabwe",
];
export const POSITIONS = [
  { value: "GK", label: "Goalkeeper (GK)" }, { value: "CB", label: "Centre Back (CB)" },
  { value: "LB", label: "Left Back (LB)" }, { value: "RB", label: "Right Back (RB)" },
  { value: "CDM", label: "Defensive Mid (CDM)" }, { value: "CM", label: "Central Mid (CM)" },
  { value: "CAM", label: "Attacking Mid (CAM)" }, { value: "LW", label: "Left Wing (LW)" },
  { value: "RW", label: "Right Wing (RW)" }, { value: "ST", label: "Striker (ST)" },
];
/* Round 302, off the owner's tweaks document ("eras 2015/16, 2010/11, 05/06
   plus more eras"): the engine has modeled eight half decade windows since the
   era system landed, but this picker only exposed four decade starts, so a
   2005 or 2015 kickoff was unreachable. Every row below maps onto one of the
   eight ERA_DEFS windows in careerEras.ts, and simCareerEras keeps that true.
   Old values ("1990s" etc) only ever lived in creation screen state, never in
   a save, so renaming them breaks nothing. */
const ERAS = [
  { value: "1990-94", label: "Early 90s (1990 start)", startYear: 1990 },
  { value: "1995-99", label: "Late 90s (1995 start)", startYear: 1995 },
  { value: "2000-04", label: "Early 2000s (2000 start)", startYear: 2000 },
  { value: "2005-09", label: "Late 2000s (2005 start)", startYear: 2005 },
  { value: "2010-14", label: "Early 2010s (2010 start)", startYear: 2010 },
  { value: "2015-19", label: "Late 2010s (2015 start)", startYear: 2015 },
  { value: "2020-24", label: "2020s (2020 start)", startYear: 2020 },
  { value: "2025", label: "2025 start", startYear: 2025 },
  { value: "2026", label: "Current era (2026 start)", startYear: 2026 },
];

type Stats = { pace: number; shooting: number; passing: number; dribbling: number; defending: number; physical: number; reflexes: number };

function generateStatsFromOverall(overall: number, position: string): Stats {
  return alignOpeningSkills(referenceLine(position, overall), position, overall);
}

/* ─── Position-specific attribute display ───

   Round 131 rebuilt this. It used to hand back six hardcoded rows per position
   group with labels invented on the spot, so a midfielder's "Dribbling" bar
   was secretly reading his shooting stat and his "Composure" bar was reading
   his reflexes, which for an outfielder is a number nothing else in the game
   touches. It looked like six attributes and it was six mislabelled ones.

   Now it reads the real family list for the position and, under each family,
   names the specific attribute that stands out. Still six rows, because a
   phone screen is a phone screen and the tile rule is the tile rule, but every
   row is honest and the whole tree is one tap away on its own screen. */
type AttrHolder = {
  pace: number; shooting: number; passing: number; dribbling: number;
  defending: number; physical: number; reflexes: number;
  position?: string; physique?: PlayerPhysique | null; attrShape?: AttrShape | null;
};

export const FAMILY_COLORS: Record<string, string> = {
  pace: "bg-emerald-500",
  shooting: "bg-red-500",
  passing: "bg-blue-500",
  dribbling: "bg-yellow-500",
  defending: "bg-purple-500",
  physical: "bg-orange-500",
  reflexes: "bg-cyan-500",
};

export function getPositionStatBars(pos: string, s: AttrHolder) {
  const derived = deriveAttributes(s, pos, s.physique, s.attrShape);
  return attrTreeFor(pos).map(fam => {
    const kids = derived.filter(d => d.family === fam.key);
    let top = kids[0];
    for (const k of kids) if (k.value > top.value) top = k;
    return {
      l: fam.label,
      v: Math.round(s[fam.key]) || 0,
      c: FAMILY_COLORS[fam.key] || "bg-emerald-500",
      top: top ? `${top.label} ${top.value}` : "",
    };
  });
}

/* ─── Stat Bar ─── */
export function StatBarGame({ label, value, color, top }: { label: string; value: number; color: string; top?: string }) {
  const rc = value >= 80 ? "text-green-400" : value >= 65 ? "text-emerald-400" : value >= 50 ? "text-yellow-400" : "text-red-400";
  return (
    <div className="flex items-center gap-2">
      <span className="w-[5.5rem] shrink-0 min-w-0">
        <span className="block text-xs text-muted-foreground truncate">{label}</span>
        {top && <span className="block text-[9px] text-muted-foreground/70 truncate">{top}</span>}
      </span>
      <div className="flex-1 h-2 rounded-full bg-muted/40 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: `${value}%` }} />
      </div>
      <span className={`text-xs font-bold w-6 text-right ${rc}`}>{value}</span>
    </div>
  );
}

function getOverallTier(ovr: number): { label: string; color: string; bgColor: string } {
  if (ovr >= 66) return { label: "Exceptional: Born Winner", color: "text-purple-400", bgColor: "bg-purple-500/15 border-purple-500/30" };
  if (ovr >= 62) return { label: "Gifted: High Ceiling", color: "text-amber-400", bgColor: "bg-amber-500/15 border-amber-500/30" };
  if (ovr >= 58) return { label: "Solid Foundation: Good Potential", color: "text-emerald-400", bgColor: "bg-emerald-500/15 border-emerald-500/30" };
  if (ovr >= 40) return { label: "Promising: Hard Work Ahead", color: "text-blue-400", bgColor: "bg-blue-500/15 border-blue-500/30" };
  return { label: "Raw Talent: Rough Around the Edges", color: "text-muted-foreground", bgColor: "bg-muted/20 border-border" };
}

/* ─── Round 131: every number, on its own screen ───
   The career page shows six family bars because that is what fits on a phone.
   This is where the rest of it lives: the specifics under each family with
   their real values, the frame that is pushing some of them around, and the
   plain english summary of what the whole build is worth in a season. One tap
   in, one tap back, nothing stacked under anything else. */

/* ─── Creation Screen ─── */
export function SoccerCareerCreator({ onBegin, initialSupport, loadSupport }: {
  onBegin: (draft: SoccerCareerDraft) => void;
  initialSupport?: CareerCreationSupport;
  loadSupport?: () => Promise<CareerCreationSupport>;
}) {
  const { user } = useAuth();
  const [playerName, setPlayerName] = useState("");
  const [nationality, setNationality] = useState("");
  const [nationalityOpen, setNationalityOpen] = useState(false);
  const [position, setPosition] = useState("");
  const [era, setEra] = useState("");
  const [earlyAcademy, setEarlyAcademy] = useState(false);
  const [intakeOffset, setIntakeOffset] = useState(0);
  const [intakeChoice, setIntakeChoice] = useState("");
  const eraStart = ERAS.find(e => e.value === era)?.startYear ?? 2020;
  const datedIntake = (nationality === "Spain" || nationality === "Italy" || nationality === "France") && !!era && eraStart >= 2000 && eraStart <= 2020;
  const startYear = eraStart + (datedIntake ? intakeOffset : 0);
  const firstSeason = startYear + (earlyAcademy ? 5 : 2);
  const [competitiveAwards, setCompetitiveAwards] = useState(false);
  const [preferPlayedLeague, setPreferPlayedLeague] = useState(false);
  const [previewStats, setPreviewStats] = useState<Stats | null>(null);
  const [appearance, setAppearance] = useState(() => defaultAppearance());
  const [physique, setPhysique] = useState(() => defaultPhysique("ST"));
  const [attrShape, setAttrShape] = useState<AttrShape>({});
  const [support, setSupport] = useState(initialSupport);
  const [clubsLoading, setClubsLoading] = useState(false);
  const [clubsError, setClubsError] = useState<"failed" | "timeout" | "roll" | null>(null);
  const loadGeneration = useRef(0);
  const loadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopSupportLoad = useCallback(() => {
    loadGeneration.current++;
    if (loadTimer.current !== null) clearTimeout(loadTimer.current);
    loadTimer.current = null;
  }, []);
  const [rolledOvr, setRolledOvr] = useState<number | null>(null);
  const [rolledPot, setRolledPot] = useState<number | null>(null);
  const [rollCount, setRollCount] = useState(0);
  const [bestPotSeen, setBestPotSeen] = useState(0);
  const [isRolling, setIsRolling] = useState(false);
  const [displayOvr, setDisplayOvr] = useState(0);
  const [scoutClub, setAcademyClub] = useState<ClubData | null>(null);
  const datedClubs = useMemo(() => {
    if (!datedIntake || !scoutClub || !support) return [];
    const age = earlyAcademy ? 13 : 16;
    return nationality === "Italy" ? support.italianAcademyClubs?.(startYear, age, support.clubs) ?? []
      : nationality === "France" ? support.frenchAcademyClubs?.(startYear, age, support.clubs, 'from2003') ?? []
        : support.spanishAcademyClubs?.(startYear, age) ?? [];
  }, [datedIntake, scoutClub, support, nationality, startYear, earlyAcademy]);
  const chosen = datedClubs.find(club => club.name === intakeChoice);
  const academyClub = chosen ?? scoutClub;
  /* Round 1604 (report 3f014b97): the club shown here is the club the career
     starts at. Every placement is drawn in one place, handed up to the page
     for initCareer, and remembers the nationality and era it was drawn for. */
  const academyFor = useRef("");
  const showAcademy = (club: ClubData | null, drawnFor = "") => {
    academyFor.current = drawnFor;
    setAcademyClub(club);
  };
  const placeAcademy = (engine: CareerCreationSupport, ovr: number, nat: string, eraValue: string) => {
    showAcademy(engine.getYouthAcademyClub(engine.adjustClubsForYear(engine.clubs, startYear), nat, ovr), `${nat}|${eraValue}|${startYear}`);
  };
  const rollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  // A roll belongs to the position it was made for. Keep the form itself mounted.
  useEffect(() => {
    setRolledOvr(null);
    setRolledPot(null);
    setIsRolling(false);
    setAcademyClub(null);
    return () => {
      stopSupportLoad();
      if (rollTimer.current !== null) clearInterval(rollTimer.current);
      rollTimer.current = null;
    };
  }, [position, stopSupportLoad]);
  // Round 79: the attribute point-spend build editor drill-in
  const [buildOpen, setBuildOpen] = useState(false);
  /* Coming back OUT of the build editor has the same problem in reverse, so
     the creation screen brings its own top with it too. skipFirst stays on
     here, because the very first render is just the page loading and nobody
     wants a game that scrolls the moment it opens. */
  const creationRef = useRevealScroll<HTMLDivElement>(buildOpen ? "build" : "creation");

  const canGenerate = playerName.trim().length > 0 && nationality && position && era;

  const handlePositionChange = (pos: string) => {
    stopSupportLoad();
    setClubsLoading(false);
    setClubsError(null);
    setPosition(pos);
    setPreviewStats(null);
    setPhysique(defaultPhysique(pos));
    setAttrShape({});
  };

  const startRoll = (engine: CareerCreationSupport) => {
    /* Round 78 gave everybody three looks from the scouts and then locked it.
       Round 131 takes the lock off, because he asked for it and because he was
       right: "have unlimited rerolls so people can try to get someone with a
       higher potential." Somebody chasing a dice roll is going to chase it
       either way, and the three roll version only ever meant closing the tab
       and opening it again, which is a worse game and the same outcome. The
       odds behind the roll have not moved a point, so a generational ceiling is
       exactly as rare per roll as it has always been. */
    setClubsError(null);
    const frames = 18;
    let drawn = 0;
    const start = performance.now();
    // Keep the same draws for every motion setting. If a background tab
    // throttled the timers, finish on return instead of waiting 18 more ticks.
    const tick = (finish: boolean) => {
      try {
        const last = finish || performance.now() - start >= frames * 60;
        let display: number;
        do {
          display = engine.rollStartingOverall(position);
          drawn++;
        } while (last && drawn < frames);
        if (drawn < frames) { setDisplayOvr(display); return; }
        const finalOvr = engine.rollStartingOverall(position);
        if (!Number.isInteger(finalOvr) || finalOvr < 25 || finalOvr > 99) throw new Error("Invalid starting rating");
        const pot = engine.rollPotential(finalOvr);
        if (!Number.isInteger(pot) || pot < finalOvr || pot > 99) throw new Error("Invalid potential");
        const stats = generateStatsFromOverall(finalOvr, position);
        // Publish a complete preview together, keeping a previous roll if this fails.
        placeAcademy(engine, finalOvr, nationality, era);
        setDisplayOvr(finalOvr);
        setRolledOvr(finalOvr);
        setRolledPot(pot);
        setPreviewStats(stats);
        setRollCount(prev => prev + 1);
        setBestPotSeen(prev => Math.max(prev, pot));
      } catch {
        setClubsError("roll");
      }
      if (rollTimer.current !== null) clearInterval(rollTimer.current);
      rollTimer.current = null;
      setIsRolling(false);
    };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) { tick(true); return; }
    setIsRolling(true);
    rollTimer.current = setInterval(() => tick(false), 60);
  };

  const doRoll = () => {
    if (!canGenerate || loadTimer.current !== null || rollTimer.current !== null) return;
    if (support) { startRoll(support); return; }
    if (!loadSupport) return;
    const generation = ++loadGeneration.current;
    setClubsError(null);
    setClubsLoading(true);
    const failSupportLoad = (error: "failed" | "timeout") => {
      if (generation !== loadGeneration.current) return;
      stopSupportLoad();
      setClubsLoading(false);
      setClubsError(error);
    };
    loadTimer.current = setTimeout(() => failSupportLoad("timeout"), CREATION_SUPPORT_WAIT_MS);
    let loading: Promise<CareerCreationSupport>;
    try { loading = loadSupport(); } catch { failSupportLoad("failed"); return; }
    loading.then(engine => {
      if (generation !== loadGeneration.current) return;
      stopSupportLoad();
      setSupport(engine);
      setClubsLoading(false);
      startRoll(engine);
    }, () => failSupportLoad("failed"));
  };

  const beginCareer = () => {
    if (!canGenerate || !support || !previewStats || rolledOvr === null || isRolling) return;
    onBegin({ playerName: playerName.trim(), nationality, position, era, stats: previewStats,
      overall: rolledOvr, potential: rolledPot ?? undefined, startYear,
      clubs: support.clubs, appearance, physique, attrShape, academyPreview: academyClub?.name ?? null,
      ...(preferPlayedLeague && { preferPlayedLeague: true as const }),
      ...(competitiveAwards && { competitiveAwards: true as const }),
      ...(earlyAcademy && { academyStartAge: 13 as const }) });
  };

  const openingStats = previewStats && earlyAcademy
    ? Object.fromEntries(Object.entries(previewStats).map(([stat, value]) => [stat, earlyAcademyRating(value)])) as Stats
    : previewStats;
  const openingOverall = earlyAcademy && openingStats && rolledOvr !== null
    ? skillOverall(openingStats, position) : rolledOvr ?? displayOvr;
  const rollOverall = isRolling ? (earlyAcademy ? earlyAcademyRating(displayOvr) : displayOvr) : openingOverall;
  const tier = rolledOvr !== null ? getOverallTier(openingOverall) : isRolling ? getOverallTier(rollOverall) : null;
  const rollPending = clubsLoading || isRolling;
  const reserveRollResults = rollPending || rolledOvr !== null;

  const handleBuildConfirm = (stats: Stats, calcOvr: number, ceiling: number) => {
    const overallChanged = rolledOvr !== calcOvr;
    setRolledOvr(calcOvr);
    setDisplayOvr(calcOvr);
    setRolledPot(ceiling);
    setPreviewStats(stats);
    setBuildOpen(false);
    /* Round 131: the academy that takes you depends on how good you are, and
       the build screen can now move that by fifty points, so the placement
       preview underneath has to be recalculated or it is quietly lying. */
    if (support && overallChanged) placeAcademy(support, calcOvr, nationality, era);
  };

  /* Round 1604: a placement belongs to the nationality and era it was drawn
     for. Change either after a roll (or during one) and it is drawn once more
     for the new choice, the roll itself kept, so the club shown is still the
     club Begin Career starts you at. */
  useEffect(() => {
    if (rolledOvr === null || isRolling || !support || !nationality || !era) return;
    if (academyFor.current === `${nationality}|${era}|${startYear}`) return;
    placeAcademy(support, rolledOvr, nationality, era);
  }, [nationality, era, startYear, rolledOvr, isRolling, support]);

  /* Round 1604: what still stands between the player and a roll, in plain words. */
  const missingPicks = [!nationality && "a nationality", !position && "a position", !era && "an era"].filter(Boolean) as string[];
  const pickList = missingPicks.length > 1 ? `${missingPicks.slice(0, -1).join(", ")} and ${missingPicks[missingPicks.length - 1]}` : (missingPicks[0] ?? "");
  const needName = !playerName.trim();
  /* Once a roll is on screen the name unlocks a reroll and Begin Career, not a
     first roll, so the two lines say that instead. */
  const missingFor = (goal: string) => !needName && !missingPicks.length ? ""
    : `${needName ? (missingPicks.length ? "Add your name, then pick " : "Add your name") : "Pick "}${pickList} to ${goal}.`;
  const missingLine = missingFor(rolledOvr !== null ? "roll again" : "roll your potential");
  const missingBeginLine = missingFor(rolledOvr !== null ? "start your career" : "roll your potential");

  // Tile rule: the build editor takes over the whole screen with a back button
  if (buildOpen && previewStats && rolledOvr !== null) {
    return (
      <CentreMountBoundary what="build editor" onClose={() => setBuildOpen(false)}>
        <Suspense fallback={<div role="status" className="max-w-xl mx-auto rounded-xl border border-border bg-card p-4 text-sm">Loading build editor...</div>}>
          <BuildEditor
            position={position}
            targetOvr={rolledOvr}
            baseStats={previewStats}
            rolledPot={rolledPot}
            physique={physique}
            onPhysique={setPhysique}
            shape={attrShape}
            onShape={setAttrShape}
            onConfirm={handleBuildConfirm}
            onCancel={() => setBuildOpen(false)}
          />
        </Suspense>
      </CentreMountBoundary>
    );
  }

  return (
    <div ref={creationRef} className="max-w-xl mx-auto space-y-5">
      <div className="text-center space-y-1">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight">⚽ Soccer Career</h1>
        <p className="text-muted-foreground text-sm">Create your player. Build your legend.</p>
      </div>
      <div className="space-y-4 bg-card border border-border rounded-xl p-4 sm:p-5">
        <h2 className="text-lg font-bold">Create Your Player</h2>
        <div data-game-entry="" tabIndex={-1} className="space-y-1.5">
          <Label htmlFor="pname">Player Name</Label>
          <Input id="pname" placeholder="Enter your player name..." value={playerName} onChange={e => setPlayerName(e.target.value)} maxLength={40} className="bg-muted/30" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soccer-career-nationality">Nationality</Label>
          {/* Round 76: position="popper" pins the list BELOW the trigger with
              its own scroll, fixing his bug where the item-aligned popup shot
              off the top of the screen and cut off the first nations. Flag
              sits to the RIGHT of the name, exactly as he asked. */}
          <Select value={nationality} onValueChange={value => { setNationality(value); setIntakeChoice(""); setIntakeOffset(0); }} open={nationalityOpen} onOpenChange={setNationalityOpen}>
            <SelectTrigger id="soccer-career-nationality" className="bg-muted/30"><SelectValue placeholder={<span>Choose nationality</span>} /></SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              {/* Keep the closed options for Radix typeahead and only draw flags in the open list or selected value. */}
              {groupByConfederation(NATIONALITIES, n => n).map(g => (
                <SelectGroup key={g.conf}>
                  <SelectLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{g.label}</SelectLabel>
                  {g.items.map(n => (
                    <SelectItem key={n} value={n}>
                      <span className="flex items-center gap-2">{n}{(nationalityOpen || nationality === n) && <FlagImg name={n} size={18} />}</span>
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soccer-career-position">Position</Label>
          <Select value={position} onValueChange={handlePositionChange}>
            <SelectTrigger id="soccer-career-position" className="bg-muted/30"><SelectValue placeholder={<span>Choose position</span>} /></SelectTrigger>
            <SelectContent>{POSITIONS.map(p => <SelectItem key={p.value} value={p.value}><span>{p.label}</span></SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="soccer-career-era">Starting Era</Label>
          <Select value={era} onValueChange={value => { setEra(value); setIntakeChoice(""); setIntakeOffset(0); }}>
            <SelectTrigger id="soccer-career-era" className="bg-muted/30"><SelectValue placeholder={<span>Choose era</span>} /></SelectTrigger>
            <SelectContent>{ERAS.map(e => <SelectItem key={e.value} value={e.value}><span>{e.label}</span></SelectItem>)}</SelectContent>
          </Select>
          {datedIntake && (
            <label className="block space-y-1 pt-1">
              <span className="text-sm font-medium">Academy start year</span>
              <select value={intakeOffset} className="block min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground [color-scheme:dark]"
                onChange={event => { setIntakeOffset(Number(event.target.value)); setIntakeChoice(""); }}>
                {[0, 1, 2, 3, 4].map(offset => <option key={offset} value={offset}>{eraStart + offset}</option>)}
              </select>
              <span className="block text-xs text-muted-foreground">Your first senior season starts in {firstSeason}.</span>
            </label>
          )}
          {era && Number(era.slice(0, 4)) < 2026 && (
            <p className="text-xs leading-relaxed text-muted-foreground" data-era-fields>
              In the big five leagues, title contenders have to be in that season’s top division. A team can still win the cup from a lower league. Results play out in your save.
            </p>
          )}
        </div>
        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
          <input type="checkbox" checked={earlyAcademy} onChange={event => { setEarlyAcademy(event.currentTarget.checked); setIntakeChoice(""); }}
            className="mt-1 h-4 w-4 shrink-0" />
          <span className="text-sm font-bold">
            Start in the academy at 13
            <span className="mt-1 block text-xs font-normal text-muted-foreground">Start with lower attributes and three extra development years before first-team training. The standard start is age 16.</span>
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border bg-muted/30 p-3">
          <input type="checkbox" checked={competitiveAwards} onChange={event => setCompetitiveAwards(event.currentTarget.checked)}
            className="mt-1 h-4 w-4 shrink-0" />
          <span className="text-sm font-bold">
            Competitive Ballon d'Or voting
            <span className="mt-1 block text-xs font-normal text-muted-foreground">Both modes reward performance and trophies. Standard voting protects standout seasons. Competitive voting uses points alone, even after 45 goals.</span>
          </span>
        </label>
      </div>

      {/* Round 54: create your appearance */}
      <AppearanceBuilder
        appearance={appearance}
        onChange={setAppearance}
        clubColor={academyClub?.color || "#10B981"}
      />

      {/* Generate Starting Potential. Round 1604: on the page before the form
          is complete too, its button off and one line saying what is missing. */}
      <div className={`bg-card border border-border rounded-xl p-4 sm:p-5 space-y-4 ${reserveRollResults ? "min-h-[490px]" : ""}`}>
        <h2 className="text-base font-bold text-center">Starting Potential</h2>

        {/* Only a complete form waits on the clubs, so an empty one never
            flashes a loading box on its first frame. */}
        {clubsLoading && canGenerate && (
          <div role="status" className="min-h-[180px] rounded-xl border border-border bg-muted/10 p-4 text-center text-sm text-muted-foreground animate-pulse">
            Loading clubs...
          </div>
        )}
        {!clubsLoading && clubsError && (
          <p role="alert" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-center text-xs text-amber-400">
            {clubsError === "roll" ? "Couldn’t generate a new player. Your choices are safe. Try rolling again." : clubsError === "timeout" ? "The clubs took too long to load. Try generating again." : "Couldn't load the clubs. Try generating again."}
          </p>
        )}

        {(rolledOvr !== null || isRolling) && (
          <div className={`min-h-[180px] rounded-xl border p-5 text-center space-y-2 transition-all ${tier ? tier.bgColor : "bg-muted/20 border-border"}`}>
            <div className={`text-6xl font-black tabular-nums transition-all ${isRolling ? "motion-safe:animate-pulse" : "motion-safe:animate-scale-in"} ${tier ? tier.color : "text-foreground"}`}>
              {rollOverall}
            </div>
            <div className={`text-sm font-bold ${tier ? tier.color : "text-muted-foreground"}`}>
              {isRolling ? "Rolling..." : tier?.label}
            </div>
            {/* Round 78: scout projection. Potential is rolled once and the
                engine walls growth at it, so this number actually matters. */}
            {!isRolling && rolledPot !== null && (
              <div className="pt-1 border-t border-border/50 space-y-0.5 motion-safe:animate-fade-in">
                <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Scout Projection</div>
                <div className={`text-sm font-bold ${support!.potentialTier(rolledPot).color}`}>
                  {support!.potentialTier(rolledPot).label} · {rolledPot} ceiling
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <Button
            onClick={doRoll}
            disabled={!canGenerate}
            aria-disabled={isRolling || clubsLoading || undefined}
            className={`h-auto min-h-11 min-w-0 flex-1 whitespace-normal text-sm font-bold text-black aria-disabled:pointer-events-none aria-disabled:opacity-50 ${rolledOvr !== null ? "bg-muted/40 hover:bg-muted/60 text-foreground" : "bg-emerald-600 hover:bg-emerald-500"}`}
            variant={rolledOvr !== null ? "outline" : "default"}
          >
            {clubsLoading && canGenerate ? "Loading..." : isRolling ? "🎰 Rolling..." : rolledOvr !== null ? "🎲 Roll again" : "🎲 Generate Starting Potential"}
          </Button>
        </div>
        {!clubsLoading && clubsError && (
          <div className="space-y-1 text-center">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => window.location.reload()}>
              Reload page
            </Button>
            <p className="text-xs text-muted-foreground">Reloading resets your setup choices.</p>
          </div>
        )}
        {!canGenerate && <p className="text-[11px] text-muted-foreground text-center">{missingLine}</p>}
        {rolledOvr !== null && !isRolling && (
          <p className="text-[11px] text-muted-foreground text-center">
            Roll {rollCount}. Reroll as many times as you like, it costs nothing.
            {bestPotSeen > (rolledPot ?? 0) ? ` Best ceiling you have turned up so far: ${support!.potentialTier(bestPotSeen).label.toLowerCase()}.` : ""}
          </p>
        )}

        {/* Academy preview */}
        {academyClub && !isRolling && (
          <div className="rounded-xl border border-border bg-muted/10 p-4 space-y-2 animate-fade-in">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground text-center">Academy Placement</div>
            {datedClubs.length > 0 && (
              <label className="block space-y-1">
                <span className="text-sm font-medium">{nationality === "Italy" ? "Italian" : nationality === "France" ? "French" : "Spanish"} academy</span>
                <select value={chosen?.name ?? ""} className="block min-h-11 w-full rounded-md border border-border bg-card px-3 text-base text-foreground [color-scheme:dark]"
                  onChange={event => setIntakeChoice(event.target.value)}>
                  <option value="">Scout pick ({scoutClub?.name})</option>
                  {datedClubs.map(club => <option key={club.id} value={club.name}>{club.name}</option>)}
                </select>
                <span className="block text-xs leading-relaxed text-muted-foreground">
                  Keep your scout’s pick or join a club that played in {nationality === "Italy" ? "Serie A" : nationality === "France" ? "Ligue 1" : "La Liga"} in {firstSeason}/{String(firstSeason + 1).slice(-2)}, your first senior season.
                  {nationality === "France" && !chosen && !datedClubs.some(club => club.name === scoutClub?.name)
                    && " Your scout’s pick is outside Ligue 1 that season."}
                  {nationality === "Italy" && !chosen && !datedClubs.some(club => club.name === scoutClub?.name)
                    && ` Your scout’s pick is outside Serie A that season.`}
                </span>
              </label>
            )}
            <div className="flex items-center justify-center gap-3">
              <CareerClubBadge colour={academyClub.color} label={academyClub.name.slice(0, 2).toUpperCase()} />
              <div>
                <div className="font-bold text-sm flex items-center gap-1"><FlagImg name={academyClub.country} size={16} />{academyClub.name} Youth</div>
                <div className="text-[11px] text-muted-foreground">{(() => {
                  /* Round 1037: the league the club is in the year he joins, or none */
                  const line = support!.leagueSeasonLine(academyClub, startYear);
                  return line ? `${line} · ` : "";
                })()}Tier {academyClub.tier}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Stats preview */}
      {openingStats ? (
        <div className="min-h-[420px] bg-card border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Starting Stats</h2>
            <span className={`text-2xl font-black ${openingOverall >= 55 ? 'text-green-400' : 'text-yellow-400'}`}>{openingOverall}</span>
          </div>
          <div className="space-y-2">
            {getPositionStatBars(position, { ...openingStats, physique, attrShape }).map(s => <StatBarGame key={s.l} label={s.l} value={s.v} color={s.c} top={s.top} />)}
          </div>
          {/* Round 79: who your build plays like, live off the actual numbers */}
          {!isRolling && (() => { const comp = support!.playsLike(openingStats, position); return (
            <div className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2 text-center">
              <span className="text-[11px] text-muted-foreground">Scouts say you play like </span>
              <span className="text-[12px] font-black">{comp.name}</span>
              {comp.pct > 0 && <span className="text-[11px] text-muted-foreground"> ({comp.pct}% match)</span>}
            </div>
          ); })()}
          {rolledOvr !== null && !isRolling && (
            <Button variant="outline" className="w-full h-10 text-sm font-bold" onClick={() => setBuildOpen(true)}>
              🎮 {earlyAcademy ? "Shape your projected build" : "Customize your build"}
            </Button>
          )}
        </div>
      ) : rollPending ? <div aria-hidden="true" className="min-h-[420px]" /> : null}

      {rolledOvr !== null && !rollPending && (
        <div className="rounded-xl border border-border px-3 py-2">
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={preferPlayedLeague} onChange={event => setPreferPlayedLeague(event.target.checked)} aria-describedby="played-league-creation" />
            Prefer played league seasons
          </label>
          <p id="played-league-creation" className="text-xs text-muted-foreground">
            {era !== '2026' && era !== '2025' && 'Play the Premier League, Bundesliga, Ligue 1, Serie A or La Liga from 2005/06 to 2025/26. Ligue 1 also goes back to 2003/04. Each season starts with its real clubs. '}
            From 2026, play match by match in the top two divisions in England, France, Germany, Italy and Spain. Pick a fast season instead before kickoff. Spain’s second division uses 20 first teams.</p>
        </div>
      )}
      <Button onClick={beginCareer} disabled={!canGenerate || rolledOvr === null || !previewStats || isRolling || !support}
        className="w-full h-12 text-lg font-bold bg-emerald-600 hover:bg-emerald-500 text-black disabled:opacity-40">
        ⚽ Begin Career
      </Button>
      {rolledOvr === null && canGenerate && <p className="text-xs text-muted-foreground text-center">Generate your starting potential to begin</p>}
      {!canGenerate && <p className="text-xs text-muted-foreground text-center">{missingBeginLine}</p>}
      {!user && <p className="text-xs text-muted-foreground text-center">Your career saves in this browser. No account needed.</p>}
    </div>
  );
}

/* ─── Transfer Window Card ─── */
