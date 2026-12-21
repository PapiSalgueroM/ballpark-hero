import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { minuteLabel } from '@/lib/clubManager';
import { majorInjuryLabel, matchInjuryLabel } from '@/lib/clubManagerInjuries';
import { shortDate } from '@/lib/calDate';
import { scorerLine } from '@/lib/clubManagerScorerLine';
import type { CareerState, MatchWeekReport, MatchStats } from '@/lib/clubManager';
import { MatchGoldenBoot } from '@/components/club-manager/CupScorersCard';
import { AI_STYLES, instructionsSummary, type TeamInstructions } from '@/lib/clubManagerTactics';
import { ConfettiBurst, CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import VictoryMoment from '@/components/game/VictoryMoment';
import { cardsAndSubsAt, reportLines } from '@/lib/clubManagerMatchCentre';
import type { CardsAndSubs } from '@/lib/clubManagerMatchCentre';
import { MatchFormReview } from './MatchFormReview';
import { MatchTimeline } from '@/components/club-manager/MatchTimeline';
import { ShootoutKicks } from '@/components/club-manager/ShootoutKicks';
import { FlankPlayReview } from '@/components/club-manager/FlankPlayReview';
import { RehearsedCornerReview } from './RehearsedCornerReview';
import { DefensiveCornerReview } from './DefensiveCornerReview';
import { DismissalPlanReport } from './DismissalPlanReport';
import { FitnessBenchReport } from './FitnessBenchReport';
import { LateEqualizerReport } from './LateEqualizerPanel';
import { ReturnPressReview } from './ReturnPressReview';
import { PhaseShapeReview } from './PhaseShapeReview';
import { AnalystReport } from './AnalystDesk';
import { ReturnToPlayReport } from './ReturnToPlayCard';
import { inFixtureOrder, mineFirstOfReport } from '@/lib/cmMatchDisplay';
import { BOARD_EDGE, boardMeter } from '@/lib/clubManagerMeters';
import type { MeterTone } from '@/lib/clubManagerMeters';

/* Round 1340: the board word under the number is the header meter's word, in the meter's colour (the same tone
   map as MetersStrip.tsx). src/test/cmReportBoardWord.test.tsx holds the two copies together. */
const BOARD_TONE: Record<MeterTone, string> = { good: 'text-emerald-400', mid: 'text-yellow-400', bad: 'text-red-400' };

/** Round 157: one stat as two bars meeting in the middle, matchday-app style.
 *  Round 1340: in the order of the fixture, home side first, my number and my bar keeping their tone. */
function StatBar({ label, mine, theirs, mineFirst, decimals = 0, suffix = '' }: {
  label: string; mine: number; theirs: number; mineFirst: boolean; decimals?: number; suffix?: string;
}) {
  const total = mine + theirs;
  const myShare = total > 0 ? (mine / total) * 100 : 50;
  const fmt = (n: number) => (decimals ? n.toFixed(decimals) : String(n)) + suffix;
  const [nFirst, nSecond] = inFixtureOrder(mineFirst,
    <span className="font-bold text-foreground tabular-nums" data-cm-stat-n="mine">{fmt(mine)}</span>,
    <span className="font-bold text-muted-foreground tabular-nums" data-cm-stat-n="theirs">{fmt(theirs)}</span>);
  const [barFirst, barSecond] = inFixtureOrder(mineFirst,
    <div className={cn('bg-primary', mineFirst ? 'rounded-l-full' : 'rounded-r-full')} style={{ width: `${myShare}%` }} />,
    <div className={cn('bg-muted-foreground/40', mineFirst ? 'rounded-r-full' : 'rounded-l-full')} style={{ width: `${100 - myShare}%` }} />);
  return (
    <div data-cm-stat={label}>
      <div className="flex items-center justify-between text-[10px] mb-0.5">
        {nFirst}
        <span className="text-muted-foreground uppercase tracking-wider text-[9px]">{label}</span>
        {nSecond}
      </div>
      <div className="flex h-1.5 rounded-full overflow-hidden bg-secondary gap-px">
        {barFirst}
        {barSecond}
      </div>
    </div>
  );
}

/** The full stats block, only when the report carries the Round 157 detail.
 *  Round 714: keeper saves (counted off the same play), and both dugouts'
 *  bookings and changes (counted off their committed lines), each only when
 *  the report recorded them, so an older report never prints a made up zero. */
function StatsBlock({ stats, counts, mineFirst }: { stats: MatchStats; counts: CardsAndSubs | null; mineFirst: boolean }) {
  return (
    <div className="space-y-2">
      {/* Round 472: possession wears its percent sign on both sides, because
          the two numbers are a split of one hundred and a bare "58" against a
          bare "42" reads as a count of something. */}
      <StatBar label="Possession" mine={stats.possession} theirs={100 - stats.possession} mineFirst={mineFirst} suffix="%" />
      <StatBar label="Shots" mine={stats.shots} theirs={stats.oppShots} mineFirst={mineFirst} />
      <StatBar label="On target" mine={stats.onTarget} theirs={stats.oppOnTarget} mineFirst={mineFirst} />
      <StatBar label="Expected goals" mine={stats.xg} theirs={stats.oppXg} mineFirst={mineFirst} decimals={2} />
      <StatBar label="Corners" mine={stats.corners} theirs={stats.oppCorners} mineFirst={mineFirst} />
      <StatBar label="Fouls" mine={stats.fouls} theirs={stats.oppFouls} mineFirst={mineFirst} />
      {stats.saves !== undefined && stats.oppSaves !== undefined && (
        <StatBar label="Keeper saves" mine={stats.saves} theirs={stats.oppSaves} mineFirst={mineFirst} />
      )}
      {counts && (
        <>
          <StatBar label="Yellow cards" mine={counts.yellows} theirs={counts.oppYellows} mineFirst={mineFirst} />
          <StatBar label="Red cards" mine={counts.reds} theirs={counts.oppReds} mineFirst={mineFirst} />
          <StatBar label="Substitutions" mine={counts.subs} theirs={counts.oppSubs} mineFirst={mineFirst} />
        </>
      )}
    </div>
  );
}

/** Round 1522: the instructions on the day and the numbers each one moves. Only on a report where they were set. */
function TacticsDayBlock({ tactics, myGoals, oppGoals }: { tactics: NonNullable<NonNullable<MatchWeekReport['detail']>['tactics']>; myGoals: number; oppGoals: number }) {
  const t = tactics.stats;
  const style = AI_STYLES[tactics.theirStyle];
  const words = (i: TeamInstructions) => instructionsSummary(i);
  const first = tactics.log[0];
  const later = tactics.log.slice(first && first.minute === 0 ? 1 : 0);
  const rows: [string, string, string][] = [
    ['wonHigh', 'Won back in their third', String(t.wonHigh)],
    ['crosses', 'Crosses', String(t.crosses)],
    ['offsides', 'Caught them offside', String(t.offsides)],
    ['wideGoals', 'Goals from wide', `${t.wideGoals} of ${myGoals}`],
    ['breakConceded', 'Conceded on the break', `${t.breakConceded} of ${oppGoals}`],
    ['legs', 'Legs', t.legs > 0 ? `${t.legs} fitness off each man who played` : t.legs < 0 ? `${-t.legs} fitness back for each man who played` : 'No extra cost'],
  ];
  return (
    <div className="mt-3 rounded-lg border border-border/60 p-2" data-cm-report-tactics={tactics.theirStyle}>
      <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1">Your instructions</div>
      <p className="text-[11px] text-foreground leading-snug">
        {first && first.minute === 0 ? words(first.instructions) : 'Balanced on all four'}
        {later.map((s, i) => <span key={i} className="text-muted-foreground">. {minuteLabel(s)}: {words(s.instructions)}</span>)}
      </p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{style.emoji} In this sim they played {style.label}.</p>
      <div className="mt-1.5 grid grid-cols-1 gap-0.5">
        {rows.map(([key, label, value]) => (
          <div key={key} className="flex items-center justify-between gap-2 text-[11px]" data-cm-report-tac={key}>
            <span className="text-muted-foreground">{label}</span>
            <span className="font-bold text-foreground tabular-nums text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Round 169: momentum as a continuous area chart, the way his match app
 * models draw it: one smooth flow line, our spells filled above the middle,
 * theirs below. Pure SVG from the same nine buckets the bars used, so the
 * data did not move, only the picture.
 */
function MomentumArea({ momentum }: { momentum: number[] }) {
  /* Round 472: the series is written onto the element it draws, so a harness
     can hold the picture to the sim's own numbers rather than to a shape. */
  const W = 100;
  const H = 40;
  const MID = H / 2;
  const AMP = 16;
  const pts = momentum.map((m, i) => ({
    x: momentum.length > 1 ? (i / (momentum.length - 1)) * W : 0,
    y: MID - m * AMP,
  }));
  // A smooth line through the buckets: quadratic segments via midpoints.
  let line = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const mx = (pts[i - 1].x + pts[i].x) / 2;
    const my = (pts[i - 1].y + pts[i].y) / 2;
    line += ` Q ${pts[i - 1].x} ${pts[i - 1].y} ${mx} ${my}`;
  }
  line += ` L ${pts[pts.length - 1].x} ${pts[pts.length - 1].y}`;
  const area = `${line} L ${W} ${MID} L 0 ${MID} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full h-10"
      preserveAspectRatio="none"
      aria-hidden="true"
      data-cm-momentum={momentum.join(' ')}
    >
      <defs>
        <clipPath id="cmMomUp"><rect x="0" y="0" width={W} height={MID} /></clipPath>
        <clipPath id="cmMomDown"><rect x="0" y={MID} width={W} height={MID} /></clipPath>
      </defs>
      <path d={area} className="fill-primary/45" clipPath="url(#cmMomUp)" />
      <path d={area} className="fill-red-400/40" clipPath="url(#cmMomDown)" />
      <line x1="0" y1={MID} x2={W} y2={MID} className="stroke-border" strokeWidth="0.5" />
      <path d={line} className="stroke-primary fill-none" strokeWidth="1" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

interface MatchReportCardProps {
  report: MatchWeekReport;
  career?: CareerState;
  clubName: string;
  onContinue: () => void;
  /** Round 1340: the career plays under No sacking, so the board word says what the header's meter says there. */
  noSack?: boolean;
}

/**
 * Full-width post-match report: scoreline, scorers, events, other results.
 *
 * Round 147, the animation pass: full time now lands in stages the way a
 * result actually lands. The verdict slams in after a beat, scorers stagger
 * through in minute order, a win pulses green, a defeat gives one short
 * shake, and a trophy pours confetti. Everything animates on opacity and
 * transform only and every element is laid out at its final size from the
 * first frame, so the no-scroll rule survives the theatre. The Continue
 * button works from frame one: the show never holds the game hostage. And
 * the scoreboard itself is the true final score from the first frame, a
 * line playClubManager enforces (see the comment inside).
 */
export function MatchReportCard({ report, career, clubName, onContinue, noSack = false }: MatchReportCardProps) {
  const r = report;
  /* Round 472. His words: real team names, never "them". The other club is on
     the report twice already, as home or away, so every heading that used to
     say Them says who it means. */
  const opponent = r.home === clubName ? r.away : r.home;
  /* Round 1340: the report reads like a scoreboard. The engine writes it home
     side first (the scoreline has always printed that way), so every column
     with a club on each side follows the scoreline: mine first at home and on
     a neutral ground, theirs first away. Each side keeps its own tone and its
     data attributes wherever it sits. */
  const mineFirst = mineFirstOfReport(r, clubName);
  /* Round 1340: the board word is the header meter's (boardMeter, and under No
     sacking the header's own words below the edge), never a second scale. */
  const board = boardMeter({ boardConfidence: r.confidence });
  const boardWord = noSack && board.value < BOARD_EDGE ? 'Lost the board · No sacking' : board.band;
  const boardTone = BOARD_TONE[board.tone];
  /* Round 1603 (player report b7b51855): a deciding second leg is headlined by the tie, THROUGH or OUT in the
     tie's tone, and the night it was settled on sits under it as a fact ("Lost 1-2 on the night"). Every other
     match keeps the night's word. The engine's reactions read the same way (judgedByTie in clubManager.ts). */
  const decider = r.tie?.leg === 2 && typeof r.tie.through === 'boolean';
  const tieThrough = decider && r.tie?.through === true;
  const resultTone = decider
    ? (tieThrough ? 'text-correct' : 'text-destructive')
    : r.won ? 'text-correct' : r.drawn ? 'text-yellow-400' : 'text-destructive';
  const resultWord = decider ? (tieThrough ? 'THROUGH' : 'OUT') : r.won ? 'VICTORY' : r.drawn ? 'DRAW' : 'DEFEAT';
  const myNight = r.home === clubName ? r.homeGoals : r.awayGoals;
  const theirNight = r.home === clubName ? r.awayGoals : r.homeGoals;
  const nightLine = decider ? `${r.won ? 'Won' : r.drawn ? 'Drew' : 'Lost'} ${myNight}-${theirNight} on the night` : '';
  /* Round 507: on a two legged tie the night and the shootout are different
     results, so "DEFEAT (PENS)" over a 0-3 that put you through reads as being
     knocked out. The shootout gets its own line saying which way it went (and
     since Round 1603 the headline on a deciding second leg is the tie, above). */
  /* Round 782: with the kicks played one by one, the count goes in the line. */
  const penCount = r.shootout ? ` ${r.shootout.mine}-${r.shootout.theirs}` : '';
  const penLine = r.decidedBy === 'pens'
    ? ((r.shootoutWon ?? r.won) ? `Through${penCount} on penalties` : `Out${penCount} on penalties`)
    : '';
  /* Round 670: a tie settled in extra time says so, and on a second leg says
     where the tie ended, because the night's word and the tie can differ (a
     second leg lost 1-2 after extra time can still be a tie won 3-2). */
  const aetThrough = r.tie?.through ?? r.won;
  const aetLine = r.decidedBy !== 'aet' ? ''
    : r.tie?.byLeaguePosition
      ? `Level ${r.tie.aggMine}-${r.tie.aggTheirs} after extra time. ${aetThrough ? 'Through' : 'Out'} on league position.`
    : r.tie?.leg === 2
      ? (r.tie.byAwayGoals
        ? `Level ${r.tie.aggMine}-${r.tie.aggTheirs} on aggregate after extra time, ${aetThrough ? 'through' : 'out'} on away goals`
        : `${aetThrough ? 'Through' : 'Out'} ${r.tie.aggMine}-${r.tie.aggTheirs} on aggregate after extra time`)
      : (aetThrough ? 'Won in extra time' : 'Lost in extra time');
  /* Round 670 polish: a shootout after extra time. On a second leg it is the
     aggregate that is still level, not the night printed under it. */
  const etPensLead = !r.detail?.et ? ''
    : r.tie?.leg === 2 ? `Still level ${r.tie.aggMine}-${r.tie.aggTheirs} on aggregate after extra time. ` : 'Still level after extra time. ';
  /* Round 781, a player's report: "show the aggregate score so the player
     knows what the score is after 2 legs". A second leg settled in ninety
     minutes had no line at all, so a 1-2 defeat that put you through 4-3 read
     as a defeat. Every second leg now says where the tie ended, and both legs
     print the first leg beside the night. */
  const aggLine = r.tie?.leg === 2 && r.decidedBy === 'regular'
    ? (r.tie.byAwayGoals
      ? `Level ${r.tie.aggMine}-${r.tie.aggTheirs} on aggregate, ${r.tie.through ? 'through' : 'out'} on away goals`
      : `${r.tie.through ? 'Through' : 'Out'} ${r.tie.aggMine}-${r.tie.aggTheirs} on aggregate`)
    : '';
  const legLine = r.tie?.leg === 2 && r.tie.leg1Mine !== undefined && r.tie.leg1Theirs !== undefined
    ? `First leg ${r.tie.leg1Mine}-${r.tie.leg1Theirs} ${r.tie.leg1Home ? 'at home' : 'away'} · Agg ${r.tie.aggMine}-${r.tie.aggTheirs}`
    : r.tie?.leg === 1
      ? `First leg. The tie is settled ${r.home === clubName ? 'at their ground' : 'at your ground'} next time.`
      : '';
  /* Round 157: the ratings list folds away because ten rows of numbers is a
     lot of card, but the man of the match is always on show. */
  const [showRatings, setShowRatings] = useState(false);
  const detail = r.detail ?? null;
  const motm = detail?.myRatings.find(x => x.motm) ?? null;
  /* Round 504: the other dugout's bookings and substitutions sit beside
     mine, each chip tagged with who it belongs to so a yellow for their
     winger and a yellow for my own full back never read as the same column.
     The tag is the club's initials for a multi word name and the name itself
     for a one word one, muted, because the full name on every chip would wrap
     a phone twice over. */
  const oppCards = detail?.oppCards ?? [];
  const oppSubs = detail?.oppSubs ?? [];
  const oppTag = (() => {
    const words = opponent.split(/\s+/).filter(Boolean);
    if (words.length <= 1) return opponent.slice(0, 10);
    return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
  })();
  /* Round 714: the bookings and changes over the whole match, off the report's own lines. */
  const detailLines = detail ? reportLines(detail) : null;
  const detailCounts = detail && detailLines ? cardsAndSubsAt(detailLines, detail.et ? detail.et.to : 90) : null;
  const hasChips = !!detail && (
    detail.cards.length > 0 || detail.injuries.length > 0 || detail.subs.length > 0 || oppCards.length > 0 || oppSubs.length > 0
  );
  /* Round 530: one running beat across all five chip groups, restarted on
     every render because the row is rebuilt on every render. */
  let chip = 0;
  const chipIn = () => ({ animationDelay: revealDelay(chip++, 0.6, 0.1) });

  /* The staged reveal, second draft. The first draft counted the score up
     from 0-0, and playClubManager flagged it within the hour: for a moment
     the screen showed a scoreline that contradicted the sim, and "the
     screen never lies about the sim" outranks theatre in this repo. So the
     SCOREBOARD is the true final from the first frame, and the show lives
     in everything around it: the verdict slams in after a beat, scorers
     stagger through in minute order, a win pulses, a defeat shakes once,
     a trophy pours confetti. Keyed off the report so every match re-runs. */
  const [verdict, setVerdict] = useState(false);
  useEffect(() => {
    setVerdict(false);
    const t = setTimeout(() => setVerdict(true), 450);
    return () => clearTimeout(t);
  }, [r.home, r.away, r.homeGoals, r.awayGoals]);

  /* Round 1340: each two sided block is built once per side and drawn in the
     fixture's order (mineFirst above). My scorers keep their beat and theirs
     theirs, wherever the column sits. */
  const [scorersFirst, scorersSecond] = inFixtureOrder(mineFirst,
    <div data-cm-scorer-col="mine">
      <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1 truncate">{clubName}</div>
      {r.myScorers.length === 0 && <p className="text-[10px] text-muted-foreground">-</p>}
      {r.myScorers.map((sc, i) => (
        <p key={i} className="text-[11px] text-foreground cm-rise" style={{ animationDelay: revealDelay(i, 0.35, 0.14) }}>
          ⚽ {scorerLine(sc)}
          {/* Round 1146: an own goal names one of theirs, and a man the game made up wears his tag here as on every other screen. */}
          {sc.gen && <MadeUpTag className="ml-1" />}
          {sc.assist && <span className="text-[9px] text-muted-foreground"> · 🅰️ {sc.assist}</span>}
        </p>
      ))}
    </div>,
    <div data-cm-scorer-col="theirs">
      <div className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1 truncate">{opponent}</div>
      {r.oppScorers.length === 0 && <p className="text-[10px] text-muted-foreground">-</p>}
      {r.oppScorers.map((sc, i) => (
        <p key={i} className="text-[11px] text-muted-foreground cm-rise" style={{ animationDelay: revealDelay(i, 0.45, 0.14) }}>⚽ {scorerLine(sc)}</p>
      ))}
    </div>);
  const [statsHeadFirst, statsHeadSecond] = inFixtureOrder(mineFirst,
    <span className="text-primary font-bold normal-case truncate">{clubName}</span>,
    <span className="font-bold normal-case truncate">{opponent}</span>);
  const [possFirst, possSecond] = detail ? inFixtureOrder(mineFirst,
    <span className="text-[10px] font-bold text-primary tabular-nums" data-cm-poss="mine">{detail.stats.possession}%</span>,
    <span className="text-[10px] font-bold text-muted-foreground tabular-nums" data-cm-poss="theirs">{100 - detail.stats.possession}%</span>) : [null, null];
  /* The momentum legend sits between two rows in the fixture's order, so it
     takes the same order; each name keeps its arrow, and the arrow, not the
     side, says above or below the line. */
  const [legendFirst, legendSecond] = inFixtureOrder(mineFirst,
    <span className="truncate" data-cm-legend="mine">▲ {clubName}</span>,
    <span className="truncate" data-cm-legend="theirs">▼ {opponent}</span>);
  const [shotsFirst, shotsSecond] = detail ? inFixtureOrder(mineFirst,
    <span className="text-foreground tabular-nums font-bold" data-cm-shots="mine">{detail.stats.shots} <span className="font-normal text-muted-foreground">({detail.stats.onTarget})</span></span>,
    <span className="text-muted-foreground tabular-nums font-bold" data-cm-shots="theirs">{detail.stats.oppShots} <span className="font-normal">({detail.stats.oppOnTarget})</span></span>) : [null, null];
  const [bestFirst, bestSecond] = detail ? inFixtureOrder(mineFirst,
    <div data-cm-best="mine">
      <div className="text-[8px] text-muted-foreground uppercase tracking-wider mb-0.5 truncate">{clubName} best</div>
      {detail.myRatings.slice(0, 3).map((p, i) => (
        <div key={i} className="flex items-center gap-1 text-[10px]">
          <span className="text-foreground truncate">{p.name}</span>
          <span className="ml-auto shrink-0 font-bold tabular-nums text-emerald-400">{p.rating.toFixed(1)}</span>
        </div>
      ))}
    </div>,
    <div data-cm-best="theirs">
      <div className="text-[8px] text-muted-foreground uppercase tracking-wider mb-0.5 truncate">{opponent} best</div>
      {(detail.oppRatings ?? []).slice(0, 3).map((p, i) => (
        <div key={i} className="flex items-center gap-1 text-[10px]">
          <span className="text-muted-foreground truncate">{p.name}</span>
          {p.gen && <MadeUpTag />}
          <span className="ml-auto shrink-0 font-bold tabular-nums text-muted-foreground">{p.rating.toFixed(1)}</span>
        </div>
      ))}
    </div>) : [null, null];

  return (
    <div className="max-w-md mx-auto space-y-4">
      <CelebrationStyles />
      <div className={cn(
        'relative overflow-hidden bg-surface-1 border border-border rounded-2xl p-5 text-center animate-in fade-in zoom-in-95 duration-300',
        /* Round 1603: a deciding second leg pulses for going through and shakes for going out. */
        verdict && (decider ? tieThrough : r.won) && 'cm-win-pulse',
        verdict && (decider ? !tieThrough : !r.won && !r.drawn) && 'cm-loss-shake',
      )}>
        {verdict && r.trophyWon && <ConfettiBurst seed={r.homeGoals * 7 + r.awayGoals * 3 + 1} count={34} />}
        <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">{r.compLabel}</div>
        {/* Round 169: the venue line his match app models lead with. */}
        {detail?.attendance !== undefined && (
          <div className="text-[9px] text-muted-foreground mb-1">
            🏟️ {detail.venue === 'home' ? 'Your ground' : detail.venue === 'away' ? 'Away day' : 'Neutral venue'}
            {' · '}crowd {detail.attendance.toLocaleString()}
            {detail.capacity ? ` of ${detail.capacity.toLocaleString()}` : ''}
          </div>
        )}
        {/* Round 472: the clock, read the way a scoreboard reads it. His
            words: stoppage time shown the way the big score apps do it. Both
            halves ran past their whistle, so both say by how much instead of
            the report printing a bare 90 and calling that the match. */}
        {detail?.added && (
          <div className="flex items-center justify-center gap-2 mb-2 text-[10px] text-muted-foreground">
            <span className="rounded-full bg-secondary px-2 py-0.5 tabular-nums" data-cm-added="h1">
              45+{detail.added.h1}&apos;
            </span>
            <span className="uppercase tracking-wider text-[8px]">Added time</span>
            <span className="rounded-full bg-secondary px-2 py-0.5 tabular-nums" data-cm-added="h2">
              90+{detail.added.h2}&apos;
            </span>
            {/* Round 670: and the thirty minutes after it, when they were played. */}
            {detail.et && (
              <span className="rounded-full bg-secondary px-2 py-0.5 tabular-nums font-bold text-foreground" data-cm-added="et">
                AET {detail.et.to}{detail.added.et ? `+${detail.added.et}` : ''}&apos;
              </span>
            )}
          </div>
        )}
        {/* Laid out at final size from frame one; only opacity moves in. */}
        <h2 className={cn('text-2xl font-display font-bold mb-3', resultTone, verdict ? 'cm-slam' : 'opacity-0')}>
          {resultWord}{r.decidedBy === 'pens' ? ' (PENS)' : r.decidedBy === 'aet' ? ' (AET)' : ''}
        </h2>
        {nightLine && (
          <div data-cm-night-line={r.won ? 'W' : r.drawn ? 'D' : 'L'} className="text-[11px] text-muted-foreground mb-1 tabular-nums">
            {nightLine}
          </div>
        )}
        {penLine && (
          <div className={cn('text-[11px] font-bold mb-2', (r.shootoutWon ?? r.won) ? 'text-correct' : 'text-destructive')}>
            {etPensLead}{penLine}
          </div>
        )}
        {aetLine && (
          <div data-cm-aet-line className={cn('text-[11px] font-bold mb-2', aetThrough ? 'text-correct' : 'text-destructive')}>
            {aetLine}
          </div>
        )}
        {aggLine && (
          <div data-cm-agg-line className={cn('text-[11px] font-bold mb-2', r.tie?.through ? 'text-correct' : 'text-destructive')}>
            {aggLine}
          </div>
        )}

        {/* Round 472: both names sit centred over their own half of the
            scoreboard. They used to be pushed in against the score, which left
            one club ragged on a narrow phone and was the last text on this
            card that was not centred. */}
        <div className="flex items-center justify-center gap-3">
          <div className="flex-1 min-w-0">
            <div className={cn('text-sm font-bold truncate', r.home === clubName ? 'text-primary' : 'text-foreground')}>{r.home}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-secondary font-display text-2xl font-bold text-foreground shrink-0 tabular-nums">
            {r.homeGoals} - {r.awayGoals}
          </div>
          <div className="flex-1 min-w-0">
            <div className={cn('text-sm font-bold truncate', r.away === clubName ? 'text-primary' : 'text-foreground')}>{r.away}</div>
          </div>
        </div>
        {legLine && (
          <div className="mt-1.5 text-[10px] text-muted-foreground tabular-nums" data-cm-leg-line={r.tie?.leg === 2 ? `${r.tie.aggMine}-${r.tie.aggTheirs}` : 'first'}>
            {legLine}
          </div>
        )}

        {(r.myScorers.length > 0 || r.oppScorers.length > 0) && (
          <div className="grid grid-cols-2 gap-3 mt-4">
            {scorersFirst}
            {scorersSecond}
          </div>
        )}

        {/* Round 782: the shootout kick by kick, only when the manager had set an order. */}
        {r.shootout && <ShootoutKicks shootout={r.shootout} clubName={clubName} opponent={opponent} className="mt-3" />}

        {/* Round 157: cards, injuries and subs with their minutes, right under
            the scorers where a matchday app puts them.
            Round 530: they tick in one chip at a time once the verdict has
            landed (0.45s) and the scorers have started rising, on a shorter
            step than the season lines because a busy match can carry a dozen
            chips and nobody waits three seconds for a substitution. The
            counter runs across all five groups so the row reads left to right
            in one sweep. Laid out at final size from frame one; only opacity
            and a 6px slide move, so the no-scroll rule holds. */}
        {detail && hasChips && (
          <div className="flex flex-wrap justify-center gap-1.5 mt-3">
            {detail.cards.map((c, i) => (
              <span key={`c${i}`} style={chipIn()} className={cn(
                'cm-tick-in text-[10px] rounded-full px-2 py-0.5 border',
                c.kind === 'red' ? 'bg-red-500/10 border-red-500/40 text-red-400' : 'bg-yellow-500/10 border-yellow-500/40 text-yellow-500',
              )}>
                {c.kind === 'red' ? '🟥' : '🟨'} {c.name} {minuteLabel(c)}
              </span>
            ))}
            {detail.injuries.map((inj, i) => (
              <span key={`i${i}`} style={chipIn()} className="cm-tick-in text-[10px] rounded-full px-2 py-0.5 border bg-secondary border-border text-foreground">
                🩹 {inj.name} {minuteLabel(inj)} ({matchInjuryLabel(inj.matchInjury, inj.majorInjury) ?? majorInjuryLabel(inj.majorInjury) ?? `${inj.weeks}w`})
              </span>
            ))}
            {detail.subs.map((s, i) => (
              <span key={`s${i}`} style={chipIn()} className="cm-tick-in text-[10px] rounded-full px-2 py-0.5 border bg-secondary border-border text-muted-foreground">
                <span className="text-emerald-400">▲ {s.on}</span> <span className="text-red-400">▼ {s.off}</span> {minuteLabel(s)}
              </span>
            ))}
            {oppCards.map((c, i) => (
              <span key={`oc${i}`} data-cm-opp-chip="card" style={chipIn()} className={cn(
                'cm-tick-in text-[10px] rounded-full px-2 py-0.5 border',
                c.kind === 'red' ? 'bg-red-500/10 border-red-500/30 text-red-400/80' : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-500/80',
              )}>
                <span className="text-[8px] uppercase tracking-wider text-muted-foreground/70">{oppTag}</span> {c.kind === 'red' ? '🟥' : '🟨'} {c.name}{c.gen && <MadeUpTag className="ml-1" />} {minuteLabel(c)}
              </span>
            ))}
            {oppSubs.map((s, i) => (
              <span key={`os${i}`} data-cm-opp-chip="sub" style={chipIn()} className="cm-tick-in text-[10px] rounded-full px-2 py-0.5 border bg-secondary/60 border-border/60 text-muted-foreground">
                <span className="text-[8px] uppercase tracking-wider text-muted-foreground/70">{oppTag}</span> <span className="text-emerald-400/80">▲ {s.on}</span>{s.onGen && <MadeUpTag className="ml-1" />} <span className="text-red-400/80">▼ {s.off}</span>{s.offGen && <MadeUpTag className="ml-1" />} {minuteLabel(s)}
              </span>
            ))}
          </div>
        )}

        {detail && (detail.dismissalReceipt || detail.dismissalPlan) && <DismissalPlanReport receipt={detail.dismissalReceipt}
          sentOff={detail.cards.some(card => card.kind === 'red')} />}
        {detail?.fitnessBenchReceipt !== undefined && <FitnessBenchReport receipt={detail.fitnessBenchReceipt} />}
        {detail?.lateEqualizerReceipt !== undefined && <LateEqualizerReport receipt={detail.lateEqualizerReceipt} />}
        {r.shortTurnaroundRecovery && (
          <div className="mt-3 rounded-lg border border-border p-2 text-xs" data-cm-short-turnaround-report>
            <p className="font-semibold">Light recovery applied</p>
            <p className="text-muted-foreground">
              {r.shortTurnaroundRecovery.opponent} is next on {shortDate(r.shortTurnaroundRecovery.finish)}. The confirmed gap was {r.shortTurnaroundRecovery.days} {r.shortTurnaroundRecovery.days === 1 ? 'day' : 'days'}.
            </p>
          </div>
        )}

        {r.trophyWon && (
          <div className="mt-4 py-2.5 px-3 rounded-xl bg-gold/10 border border-gold/40 text-gold font-bold text-sm">
            <VictoryMoment key={`${r.home}-${r.away}-${r.trophyWon}-${r.homeGoals}-${r.awayGoals}`}>
              {r.trophyWon} WON!
            </VictoryMoment>
          </div>
        )}

        {/* Round 157: the numbers behind the scoreline, derived once inside
            the sim from the same lambdas the goals were drawn from. */}
        {detail && (
          <div className="mt-4 bg-surface-2 border border-border/60 rounded-xl p-3">
            <div className="flex items-center justify-between gap-2 text-[9px] text-muted-foreground uppercase tracking-wider mb-2">
              {statsHeadFirst}
              <span className="shrink-0">Match stats</span>
              {statsHeadSecond}
            </div>
            <StatsBlock stats={detail.stats} counts={detailCounts} mineFirst={mineFirst} />
            {detail.play && <FlankPlayReview play={detail.play} opponent={opponent} />}
            {detail.cornerRoutine && <RehearsedCornerReview routine={detail.cornerRoutine} play={detail.play ?? []} />}
            {detail.defensiveCornerUsed === true && <DefensiveCornerReview play={detail.play ?? []} />}
            {detail.returnPressUsed === true && <ReturnPressReview play={detail.play ?? []} />}
            {detail.phaseHistory && <PhaseShapeReview play={detail.play ?? []} history={detail.phaseHistory} />}
            {detail.analystNote && <AnalystReport note={detail.analystNote} />}
            {detail.returnToPlay && <ReturnToPlayReport receipt={detail.returnToPlay} />}
            {detail.tactics && (
              <TacticsDayBlock
                tactics={detail.tactics}
                myGoals={detail.timeline.filter(e => e.kind === 'goal' && e.side === 'me').length}
                oppGoals={detail.timeline.filter(e => e.kind === 'goal' && e.side === 'opp').length}
              />
            )}
            {/* Round 169: momentum as one continuous flow, us above the
                line, them below, like his match app models draw it.
                Round 178: possession and shots ride ON the chart now, the
                same numbers the stats block carries, read from one place. */}
            <div className="mt-3">
              {/* Round 472: the two shares of the ball, both wearing a percent
                  sign and both under the name of the club that had it, so
                  they read as one hundred split two ways. */}
              <div className="flex items-center justify-between gap-2 mb-1">
                {possFirst}
                <span className="text-[9px] text-muted-foreground uppercase tracking-wider shrink-0">Balance of play</span>
                {possSecond}
              </div>
              <MomentumArea momentum={detail.momentum} />
              {/* Which half of the chart belongs to whom. The arrows do the
                  work: left and right would read as time, and time is the row
                  underneath. */}
              <div className="flex items-center justify-between gap-2 text-[8px] text-muted-foreground/80 uppercase tracking-wider">
                {legendFirst}
                {legendSecond}
              </div>
              {/* Round 670: a match with extra time draws twelve ten minute
                  buckets, so its axis runs to 120. */}
              <div className="flex justify-between text-[8px] text-muted-foreground/70">
                {detail.et
                  ? <><span>0'</span><span>60'</span><span>{detail.et.to}'</span></>
                  : <><span>0'</span><span>45'</span><span>90'</span></>}
              </div>
              <div className="flex items-center justify-between text-[9px] mt-0.5">
                {shotsFirst}
                <span className="text-muted-foreground uppercase tracking-wider text-[8px]">Shots (on target)</span>
                {shotsSecond}
              </div>
            </div>
          </div>
        )}

        {/* Round 714: the event timeline, both clubs either side of the clock. */}
        {detail && detail.timeline.length > 0 && (
          <MatchTimeline detail={detail} clubName={clubName} opponent={opponent} mineFirst={mineFirst} />
        )}

        {/* Round 157: the man of the match, and everyone's number behind him. */}
        {detail && motm && (
          <div className="mt-3 bg-surface-2 border border-border/60 rounded-xl p-3">
            <div className="flex items-center justify-between">
              <div className="text-[11px] text-foreground">
                ⭐ <span className="font-bold">{motm.name}</span>
                <span className="text-muted-foreground"> · Player of the match</span>
              </div>
              <span className="text-xs font-bold font-display text-gold tabular-nums">{motm.rating.toFixed(1)}</span>
            </div>
            {/* Round 178: top rated BOTH sides, like his match app models.
                The opposition sheet only exists when their world can field a
                real eleven; thin worlds keep the old one-liner. */}
            {detail.oppRatings && detail.oppRatings.length > 0 ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {bestFirst}
                {bestSecond}
              </div>
            ) : detail.oppBest ? (
              <div className="text-[10px] text-muted-foreground mt-1">{opponent}’s danger man on the day: {detail.oppBest}</div>
            ) : null}
            <button
              onClick={() => setShowRatings(v => !v)}
              aria-expanded={showRatings}
              className="mt-2 inline-flex min-h-11 items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              <ChevronDown className={cn('w-3 h-3 transition-transform', showRatings && 'rotate-180')} />
              {showRatings ? 'Hide player ratings' : 'All player ratings'}
            </button>
            {showRatings && (
              <div className="mt-1.5 space-y-0.5">
                {detail.myRatings.map((p, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="w-7 shrink-0 text-muted-foreground">{p.pos}</span>
                      <span className="text-foreground truncate">{p.name}</span>
                      {p.goals > 0 && <span className="shrink-0">{'⚽'.repeat(Math.min(p.goals, 3))}</span>}
                      {p.assists > 0 && <span className="shrink-0 text-muted-foreground">🅰️{p.assists > 1 ? `x${p.assists}` : ''}</span>}
                      <span className={cn(
                        'ml-auto shrink-0 font-bold tabular-nums rounded px-1',
                        p.rating >= 7.5 ? 'text-emerald-400' : p.rating >= 6.3 ? 'text-foreground' : 'text-red-400',
                      )}>
                        {p.rating.toFixed(1)}
                      </span>
                    </div>
                    <MatchFormReview player={p} career={career} />
                  </div>
                ))}
                {/* Round 178: the other dressing room's full sheet. */}
                {detail.oppRatings && detail.oppRatings.length > 0 && (
                  <>
                    <div className="text-[8px] text-muted-foreground uppercase tracking-wider pt-1.5 truncate">{r.won || r.drawn ? opponent : `${opponent} (they enjoyed it more)`}</div>
                    {detail.oppRatings.map((p, i) => (
                      <div key={`o${i}`} className="flex items-center gap-2 text-[10px]">
                        <span className="w-7 shrink-0 text-muted-foreground">{p.pos}</span>
                        <span className="text-muted-foreground truncate">{p.name}</span>
                        {p.gen && <MadeUpTag />}
                        {p.goals > 0 && <span className="shrink-0">{'⚽'.repeat(Math.min(p.goals, 3))}</span>}
                        <span className={cn(
                          'ml-auto shrink-0 font-bold tabular-nums rounded px-1',
                          p.rating >= 7.5 ? 'text-emerald-300/80' : p.rating >= 6.3 ? 'text-muted-foreground' : 'text-red-400/80',
                        )}>
                          {p.rating.toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {r.events.length > 0 && (
          <div className="mt-4 bg-surface-2 border border-border/60 rounded-xl p-3">
            {r.events.map((e, i) => (
              <p key={i} className="text-[11px] text-foreground py-0.5 cm-rise" style={{ animationDelay: revealDelay(i, 0.5, 0.1) }}>{e}</p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-center gap-5 mt-4">
          <div className="text-center">
            <div className="text-[9px] text-muted-foreground uppercase tracking-wider">League pos</div>
            <div className="text-lg font-bold font-display text-foreground">#{r.myPosition}</div>
          </div>
          <div className="text-center">
            <div className="text-[9px] text-muted-foreground uppercase tracking-wider">Board</div>
            <div className={cn('text-lg font-bold font-display', boardTone)}>
              {Math.round(r.confidence)}
              <span className={cn('text-[10px] font-normal ml-1', verdict ? 'cm-slam' : 'opacity-0', r.confidenceDelta >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                ({r.confidenceDelta >= 0 ? '+' : ''}{r.confidenceDelta})
              </span>
            </div>
            <div className={cn('text-[9px]', boardTone)} data-cm-board-word={board.tone}>{boardWord}</div>
          </div>
        </div>

        {career && <MatchGoldenBoot career={career} competition={r.competition} />}

        <button
          onClick={onContinue}
          className="mt-5 inline-flex items-center gap-2 px-8 py-3 min-h-[44px] bg-primary text-primary-foreground rounded-full font-semibold hover:opacity-90 transition-opacity"
        >
          Continue <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {r.otherResults.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">
            {r.competition === 'uclGroup' ? 'Other group result' : 'Around the grounds'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
            {r.otherResults.map((or, i) => (
              <div key={i} className="flex items-center justify-between text-[11px] py-0.5 border-b border-border/30 last:border-0 sm:[&:nth-last-child(2)]:border-0">
                <span className="text-muted-foreground truncate flex-1">{or.home}</span>
                <span className="font-bold text-foreground px-2 shrink-0">{or.hg}-{or.ag}</span>
                <span className="text-muted-foreground truncate flex-1 text-right">{or.away}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default MatchReportCard;
