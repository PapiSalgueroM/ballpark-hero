import type { ClubManagerSaveResult } from '@/lib/clubManagerSaveResult';
import { Suspense, cloneElement, isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CareerState, CupRound, TableRow } from '@/lib/clubManager';
import { careerLeagueOf, championsLeagueScorerRace, cupSatOutBy, domesticCupScorerRace, uclGroupRule, worldUclFormatOf } from '@/lib/clubManager';
import { entryDatesOf, kickoffOf, shortDate, worldYearOf, type CalDate } from '@/lib/clubManagerCalendar';
import { uclGroupFootnote } from '@/lib/clubManagerUclGroups';
import { leaguePhaseFootnote } from '@/lib/uclLeaguePhase';
import type { WorldCompKey, WorldKoRound } from '@/lib/worldCompetition';
import { useRevealScroll } from '@/hooks/useRevealScroll';
import { ClubWorldCupCard } from '@/components/club-manager/ClubWorldCupCard';
import { readClubWorldCupOwnKnockouts } from '@/lib/soccerClubWorldCup';
import { UclSquadDesk } from './UclSquadDesk';
import { IntercontinentalCupCard } from '@/components/club-manager/IntercontinentalCupCard';
import { Intercontinental2027StageACard } from '@/components/club-manager/Intercontinental2027StageACard';
import { AfcQualifierCard } from './AfcQualifierCard';
import { CafQualifierCard } from './CafQualifierCard';
import { Concacaf2027PreviewCard } from './Concacaf2027PreviewCard';
import { Libertadores2027CalendarCard } from './Libertadores2027CalendarCard';
import type { Ofc2027Record } from '@/lib/clubManagerOfc2027';
import { CupScorersCard, cupScorerStatusLabel, type CupScorerScope } from '@/components/club-manager/CupScorersCard';
import { cupScorerRace, type CupScorerRace } from '@/lib/clubManagerCupScorers';
import { ANNUAL_INTERCONTINENTAL_EDITION, intercontinentalCupSchedule, INTERCONTINENTAL_CUP_YEAR } from '@/lib/clubIntercontinentalCup';
import {
  clubRun, firstStageNights, nextNight, nightLabel, ordinal, realFifthNation, roundPlural, routeWords, worldCompView, worldUclStatus, worldUelStatus,
  superCupStatus, superCupView, type SuperCupView,
  type WorldCompView, type WorldViewNight, type WorldViewTie,
} from '@/lib/clubManagerWorldView';

/**
 * Round 1509: a third tile, the Europa League, followed every season of today's world, shown by the same screen
 * by key (the Champions League's own words and its participant cards stay the Champions League's).
 *
 * Round 1503: the Cups panel as two tiles (the domestic cup and the Champions League), and the Champions League
 * screen behind the second one: Table (Groups in the eras), Matchdays, Knockouts and Final, and any club's run in
 * it. The same screen for the club in it and the club watching it from outside (clubManagerWorldView.ts reads
 * both). Small tiles and a back button, one view at a time; going back puts the page where it was.
 *
 * The domestic cup line stays in this lazy panel. ClubManager.tsx hands in CupBracketCard, UclGroupsCard
 * and UclBracketCard as elements, in the panel's old order, so its source keeps the order
 * scripts/simClubManagerEraMidSeason.mjs section 6 reads (the critic's correction 13, option A). The cards are
 * mounted unedited; this file only swaps the handler a tapped club calls, so a club tapped here opens its run
 * here, and a club page opened from here comes back to the view it was opened from.
 */

type Tab = 'table' | 'matchdays' | 'knockouts' | 'final' | 'scorers';
interface Nav { at: 'tiles' | 'cup' | 'ucl' | 'uel' | 'dsc' | 'usc' | 'cwc' | 'icc' | 'icc2024'; tab: Tab | null; run: string | null; night: number | null; ko: WorldKoRound | null; group: string | null }
const HOME: Nav = { at: 'tiles', tab: null, run: null, night: null, ko: null, group: null };
/** Round 1509: the competitions this screen shows, by key. */
const COMP_NAME: Record<WorldCompKey, string> = { ucl: 'Champions League', uel: 'Europa League' };
const depthOf = (n: Nav): number => (n.at === 'tiles' ? 0 : n.run ? 3 : n.tab ? 2 : 1);

function OfcQualifierCard({ record }: { record: Ofc2027Record }) {
  return (
    <details className="space-y-2 rounded-xl border border-border bg-card p-3 text-left" data-cm-ofc-qualifier>
      <summary className="cursor-pointer text-sm font-bold">{record.qualifier} qualified for the 2027 Intercontinental Cup</summary>
      <p className="text-xs text-muted-foreground">Simulated OFC Pro League results from your save. {record.champion} won the final.
        {record.champion !== record.qualifier && ' South Melbourne is affiliated with the AFC, so the place goes to the highest-finishing OFC club.'}</p>
      <table className="w-full text-left text-xs">
        <caption className="font-semibold">Circuit standings</caption>
        <thead><tr><th scope="col">Club</th><th scope="col">Pts</th><th scope="col">GD</th></tr></thead>
        <tbody>{record.table.map(row => <tr key={row.club}><th scope="row" className="font-normal">{row.club}</th><td>{row.points}</td><td>{row.goalDifference}</td></tr>)}</tbody>
      </table>
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Circuit scores</summary>
        <ul className="divide-y divide-border">
          {record.circuit.map(match => (
            <li key={match.clubA + match.clubB} className="py-1">{shortDate(match.date)} · {match.clubA} {match.goalsA}:{match.goalsB} {match.clubB}</li>
          ))}
        </ul>
      </details>
      <ul className="divide-y divide-border text-xs" aria-label="OFC Pro League finals scores">
        {record.knockout.map(match => (
          <li key={match.clubA + match.clubB + match.stage} className="py-1">
            <span className="block text-muted-foreground">{shortDate(match.date)} · {match.stage}</span>
            {match.clubA} {match.goalsA}:{match.goalsB} {match.clubB}
            {match.decidedBy === 'penalties' && <span> ({match.winner} on penalties)</span>}
            {match.decidedBy === 'extra time' && <span> (after extra time)</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

/* The club page replaces the whole hub (ClubManager.tsx draws ClubDetailScreen alone), which unmounts this panel.
   A club page opened from here leaves where the player stood, and the panel takes it back on its next mount, once,
   for the same save at the same week. Nothing else ever sets it, so a visit to Club home starts at the tiles. */
let resume: { key: string; nav: Nav } | null = null;
const saveKey = (c: CareerState): string => `${c.clubName}|${c.season}|${c.week}`;

const tileClass = 'min-h-[44px] rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const backClass = 'inline-flex min-h-[44px] min-w-[44px] items-center gap-1 pr-2 text-xs text-muted-foreground hover:text-foreground';
const pillClass = (on: boolean): string => cn(
  'shrink-0 min-h-[44px] px-3 rounded-full border text-xs font-bold transition-colors',
  on ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-muted-foreground hover:border-primary',
);

function Tile({ icon, title, value, sub, onClick, testId, buttonRef }: {
  icon: string; title: string; value: string; sub?: string; onClick: () => void; testId: string; buttonRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={buttonRef} type="button" onClick={onClick} className={tileClass} data-cm-world-tile={testId}>
      <div className="text-base leading-none mb-1">{icon}</div>
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{title}</div>
      <div className="text-sm font-bold font-display text-foreground break-words">{value}</div>
      {sub && <div className="text-xs leading-snug text-muted-foreground break-words mt-0.5">{sub}</div>}
    </button>
  );
}

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={backClass} data-cm-world-back>
      <ChevronLeft className="w-3.5 h-3.5" /> {label}
    </button>
  );
}

function ScorersTile({ race, scope, onClick, buttonRef }: {
  race: CupScorerRace; scope: CupScorerScope; onClick: () => void; buttonRef?: Ref<HTMLButtonElement>;
}) {
  const top = race.rows[0];
  return (
    <div className="grid">
      <Tile icon="⚽" title="Top scorers" testId="scorers" onClick={onClick} buttonRef={buttonRef}
        value={cupScorerStatusLabel(race.status, scope)}
        sub={top ? `${top.name}, ${top.goals} ${top.goals === 1 ? 'goal' : 'goals'}` : undefined} />
    </div>
  );
}

function ScorersView({ race, scope, myClub, competition, onBack, focusOnOpen }: {
  race: CupScorerRace; scope: CupScorerScope; myClub: string; competition: string; onBack: () => void; focusOnOpen?: boolean;
}) {
  const section = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (focusOnOpen) section.current?.focus({ preventScroll: true });
  }, [focusOnOpen]);
  return (
    <section ref={section} aria-label="Top scorers" tabIndex={focusOnOpen ? -1 : undefined}
      className="space-y-2" data-cm-world-view="scorers">
      <Back label={competition} onClick={onBack} />
      <h3 className="text-sm font-bold text-foreground">Top scorers</h3>
      <CupScorersCard race={race} myClub={myClub} competition={competition} scope={scope} />
    </section>
  );
}

function ClubName({ club, mine, onClick }: { club: string; mine: boolean; onClick: (club: string) => void }) {
  return (
    <button type="button" onClick={() => onClick(club)} data-cm-world-club={club}
      className={cn('min-h-[44px] min-w-0 break-words text-left text-xs hover:underline', mine ? 'text-primary font-bold' : 'text-foreground')}>
      {club}
    </button>
  );
}

const dateText = (d: CalDate | null, beforeMove?: boolean): string => (beforeMove ? 'Played before you moved' : d ? shortDate(d) : 'Date to come');

const Loading = () => <div role="status" className="min-h-48 py-12 text-center text-sm text-muted-foreground">Loading...</div>;

/** The league phase's three zones (rows F7 and F8 of Round 1228's ledger), or the eras' top two. */
function zoneOf(format: 'g8' | 'l36', pos: number): 'through' | 'playoff' | 'out' {
  if (format === 'g8') return pos <= 2 ? 'through' : 'out';
  return pos <= 8 ? 'through' : pos <= 24 ? 'playoff' : 'out';
}
const ZONE_BAR: Record<'through' | 'playoff' | 'out', string> = {
  through: 'border-l-emerald-500', playoff: 'border-l-amber-500', out: 'border-l-transparent',
};

function TableRows({ rows, format, myClub, onClub, played }: { rows: TableRow[]; format: 'g8' | 'l36'; myClub: string; onClub: (c: string) => void; played: boolean }) {
  /* The number columns are as narrow as their figures, so at 320 a one word name (Panathinaikos) fits whole. */
  const cols = 'grid grid-cols-[1.25rem_1fr_1.1rem_1.1rem_1.1rem_1.75rem_1.75rem] gap-x-1 items-center';
  return (
    <div className="bg-card border border-border rounded-2xl p-3" data-cm-world-table={rows.length}>
      <div className={cn(cols, 'text-xs text-muted-foreground pb-1 border-b border-border/60')}>
        <span>#</span><span>Club</span><span className="text-center">W</span><span className="text-center">D</span><span className="text-center">L</span><span className="text-center">GD</span><span className="text-right">Pts</span>
      </div>
      {rows.map((r, i) => {
        const zone = played ? zoneOf(format, i + 1) : 'out';
        const gd = r.gf - r.ga;
        return (
          <button type="button" key={r.club} onClick={() => onClub(r.club)} data-club={r.club} data-zone={zoneOf(format, i + 1)}
            className={cn(cols, 'w-full min-h-[44px] text-left text-xs border-b border-border/30 last:border-b-0 border-l-4 pl-1 hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary', ZONE_BAR[zone], r.club === myClub && 'bg-primary/10')}>
            <span className="font-bold text-muted-foreground">{i + 1}</span>
            <span className="min-w-0 break-words leading-tight text-foreground">{r.club}</span>
            <span className="text-center text-muted-foreground">{r.w}</span>
            <span className="text-center text-muted-foreground">{r.d}</span>
            <span className="text-center text-muted-foreground">{r.l}</span>
            <span className="text-center text-muted-foreground tabular-nums">{gd > 0 ? `+${gd}` : gd}</span>
            <span className="text-right font-bold text-foreground tabular-nums">{r.pts}</span>
          </button>
        );
      })}
    </div>
  );
}

function FixtureList({ night, myClub, onClub, participant }: { night: WorldViewNight; myClub: string; onClub: (c: string) => void; participant: boolean }) {
  if (!night.fixtures.length) {
    return <p className="text-xs text-muted-foreground">{night.stage === 'md' ? 'No fixtures for this night.' : 'Drawn once the round before it is done.'}</p>;
  }
  /* The club in it: the engine plays the other ties of a two legged round in full on the second leg's night, so a
     played first leg night has their fixtures and no score yet. */
  const waiting = participant && night.played && night.stage !== 'md' && night.fixtures.some(f => f.homeGoals === null || f.awayGoals === null);
  return (
    <>
    <div className="bg-card border border-border rounded-2xl px-3 py-1" data-cm-world-fixtures={night.fixtures.length}>
      {night.fixtures.map(f => {
        const scored = f.homeGoals !== null && f.awayGoals !== null;
        const middle = scored ? `${f.homeGoals}-${f.awayGoals}`
          : night.played && night.stage === 'md' ? 'not kept' : 'v';
        return (
          <div key={`${f.home}|${f.away}`} className="grid grid-cols-[1fr_4.5rem_1fr] gap-x-2 items-center border-b border-border/30 last:border-b-0" data-cm-world-fixture={scored ? 'played' : 'open'}>
            <ClubName club={f.home} mine={f.home === myClub} onClick={onClub} />
            <span className={cn('text-center text-xs tabular-nums', scored ? 'font-bold text-foreground' : 'text-muted-foreground')}>{middle}</span>
            <div className="flex justify-end"><ClubName club={f.away} mine={f.away === myClub} onClick={onClub} /></div>
          </div>
        );
      })}
    </div>
    {waiting && <p className="text-xs text-muted-foreground px-1" data-cm-world-waiting>The other ties show their scores once the second leg is played.</p>}
    </>
  );
}

/** How a settled tie went, in words. */
function tieWords(t: WorldViewTie): string {
  if (!t.winner || !t.agg) return 'To be played';
  /* A tie settled before Round 670 went to penalties at 90 minutes and carries no aet. */
  const how = t.pens ? `${t.aet ? 'level after extra time, ' : ''}${t.winner} win on penalties`
    : t.byAwayGoals ? `${t.winner} through on away goals`
      : t.aet ? `${t.winner} win after extra time` : `${t.winner} ${t.round === 'F' ? 'win' : 'through'}`;
  const score = t.legs === 2 ? `${t.agg[0]}-${t.agg[1]} on aggregate` : `${t.agg[0]}-${t.agg[1]}`;
  return `${score}, ${how}`;
}

function TieCard({ t, myClub, onClub }: { t: WorldViewTie; myClub: string; onClub: (c: string) => void }) {
  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-1" data-cm-world-tie={`${t.round}-${t.slot}`}>
      <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 items-center">
        <ClubName club={t.home} mine={t.home === myClub} onClick={onClub} />
        <span className="text-xs text-muted-foreground">v</span>
        <div className="flex justify-end"><ClubName club={t.away} mine={t.away === myClub} onClick={onClub} /></div>
      </div>
      {t.legs === 2 && t.leg1 && <p className="text-xs text-muted-foreground">First leg: {t.home} {t.leg1[0]}-{t.leg1[1]} {t.away}</p>}
      {t.legs === 2 && t.leg2 && <p className="text-xs text-muted-foreground">Second leg: {t.away} {t.leg2[1]}-{t.leg2[0]} {t.home}</p>}
      <p className={cn('text-xs', t.winner ? 'text-foreground font-bold' : 'text-muted-foreground')}>{tieWords(t)}</p>
    </div>
  );
}

/** A participant's card, mounted unedited with the handler a tapped club calls swapped for this screen's. */
function withClubHandler(el: ReactElement | undefined, onClub: (club: string) => void): ReactNode {
  if (!el || !isValidElement(el)) return null;
  return <Suspense fallback={<Loading />}>{cloneElement(el as ReactElement<{ onClubClick?: (c: string) => void }>, { onClubClick: onClub })}</Suspense>;
}

/** The results of the nights played, as the group ledger keys them, for the eras' group footnote. */
function resultsOf(view: WorldCompView): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const n of view.nights) {
    if (n.stage !== 'md') continue;
    for (const f of n.fixtures) if (f.homeGoals !== null && f.awayGoals !== null) out[`${f.home}|${f.away}`] = [f.homeGoals, f.awayGoals];
  }
  return out;
}

const KO_ROUNDS: Record<'g8' | 'l36', WorldKoRound[]> = { g8: ['R16', 'QF', 'SF', 'F'], l36: ['PO', 'R16', 'QF', 'SF', 'F'] };
const ROUND_PILL: Record<WorldKoRound, string> = { PO: 'Play-offs', R16: 'Last 16', QF: 'Quarters', SF: 'Semis', F: 'Final' };

interface ViewProps {
  career: CareerState;
  /** Round 1509: which competition (the Champions League or the Europa League). */
  comp: WorldCompKey;
  view: WorldCompView;
  nav: Nav;
  go: (next: Nav) => void;
  onClub: (club: string) => void;
  groupsCard?: ReactElement;
  bracketCard?: ReactElement;
}

function TableView({ career, comp, view, nav, go, onClub, groupsCard }: ViewProps) {
  if (view.mode === 'in' && view.format === 'g8') return <div className="space-y-2">{withClubHandler(groupsCard, onClub)}</div>;
  const played = view.nightsDone > 0;
  if (view.groups) {
    const letter = nav.group ?? view.groups[0]?.letter ?? 'A';
    const g = view.groups.find(x => x.letter === letter) ?? view.groups[0];
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {view.groups.map(x => <button type="button" key={x.letter} className={pillClass(x.letter === g.letter)} onClick={() => go({ ...nav, group: x.letter })}>Group {x.letter}</button>)}
        </div>
        <TableRows rows={g.rows} format="g8" myClub={view.myClub} onClub={onClub} played={played} />
        <p className="text-xs text-muted-foreground px-1">The top two go through to the round of 16. {uclGroupFootnote(g.rows, uclGroupRule(career), resultsOf(view))}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground px-1" data-cm-world-legend>
        <span><span className="inline-block w-2 h-2 rounded-sm bg-emerald-500 mr-1" />1st to 8th: round of 16</span>
        <span><span className="inline-block w-2 h-2 rounded-sm bg-amber-500 mr-1" />9th to 24th: play-offs</span>
        <span>25th to 36th: out</span>
      </div>
      <TableRows rows={view.table ?? []} format="l36" myClub={view.myClub} onClub={onClub} played={played} />
      {/* fix-1509 minor 15: the Europa League's own order (ledger row U6) is not checked, so its table says whose it uses. */}
      <p className="text-xs text-muted-foreground px-1">{comp === 'uel' ? 'Clubs level on points are ordered the way the Champions League orders them. ' : ''}{leaguePhaseFootnote()}</p>
    </div>
  );
}

function MatchdaysView({ comp, view, nav, go, onClub }: ViewProps) {
  const last = view.nights.length - 1;
  const i = Math.max(0, Math.min(last, nav.night ?? Math.max(0, view.nightsDone - 1)));
  const n = view.nights[i];
  if (!n) return <p className="text-xs text-muted-foreground px-1">There are no {COMP_NAME[comp]} nights on this calendar.</p>;
  const step ='inline-flex min-h-[44px] min-w-[44px] items-center gap-1 px-2 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground disabled:opacity-40';
  return (
    <div className="space-y-2" data-cm-world-night={n.id}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className={step} disabled={i === 0} onClick={() => go({ ...nav, night: i - 1 })} aria-label="Night before"><ChevronLeft className="w-3.5 h-3.5" /> Before</button>
        <div className="text-center min-w-0">
          <div className="text-sm font-bold text-foreground">{nightLabel(n)}</div>
          <div className="text-xs text-muted-foreground">{dateText(n.date, n.beforeMove)} · {n.played ? 'played' : 'to play'}</div>
        </div>
        <button type="button" className={step} disabled={i === last} onClick={() => go({ ...nav, night: i + 1 })} aria-label="Night after">After <ChevronRight className="w-3.5 h-3.5" /></button>
      </div>
      <FixtureList night={n} myClub={view.myClub} onClub={onClub} participant={view.mode === 'in' && view.format === 'g8'} />
    </div>
  );
}

function KnockoutsView({ career, view, nav, go, onClub, bracketCard }: ViewProps) {
  if (view.mode === 'in' && view.format === 'g8') {
    const ko = career.uclKoRound;
    /* Between the two legs of my tie, the next game is its second leg. */
    const mine = ko && ko !== 'out' && ko !== 'won'
      ? view.ties.find(t => t.round === ko && (t.home === view.myClub || t.away === view.myClub)) : undefined;
    const secondLeg = !!mine && mine.legs === 2 && !!mine.leg1 && !mine.winner;
    return (
      <div className="space-y-2">
        {ko && ko !== 'out' && ko !== 'won' && (
          <p className="bg-card border border-border rounded-xl p-3 text-xs text-foreground" data-cm-world-next>You are still in it. Next up: {secondLeg ? `the second leg of the ${roundPlural(ko)}` : `the ${roundPlural(ko)}`}, against {career.uclDraw?.[ko] ?? 'a club to be drawn'}.</p>
        )}
        {ko === 'won' && <p className="bg-card border border-gold/40 rounded-xl p-3 text-xs text-gold font-bold">Champions of Europe.</p>}
        {!career.uclBracket?.length && <p className="text-xs text-muted-foreground px-1">The knockouts are drawn after matchday 6.</p>}
        {withClubHandler(bracketCard, onClub)}
      </div>
    );
  }
  const rounds = KO_ROUNDS[view.format];
  const drawn = rounds.filter(r => view.ties.some(t => t.round === r));
  const round = nav.ko ?? drawn[drawn.length - 1] ?? rounds[0];
  const ties = view.ties.filter(t => t.round === round);
  const i = rounds.indexOf(round);
  const first = firstStageNights(view);
  const seeds = view.format === 'l36' && round === 'R16' && !ties.length && view.nightsDone >= first ? (view.table ?? []).slice(0, 8).map(r => r.club) : [];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {rounds.map(r => <button type="button" key={r} className={pillClass(r === round)} onClick={() => go({ ...nav, ko: r })}>{ROUND_PILL[r]}</button>)}
      </div>
      {ties.length ? ties.map(t => <TieCard key={`${t.round}-${t.slot}`} t={t} myClub={view.myClub} onClub={onClub} />) : (
        <p className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground" data-cm-world-undrawn>
          {i === 0 ? `Drawn after matchday ${first}.` : `Drawn once the ${roundPlural(rounds[i - 1])} are done.`}
          {seeds.length > 0 && ` The top eight wait here for the play-off winners: ${seeds.join(', ')}.`}
        </p>
      )}
    </div>
  );
}

function FinalView({ comp, view, onClub }: ViewProps) {
  const night = view.nights.find(n => n.stage === 'F');
  const tie = view.ties.find(t => t.round === 'F');
  if (view.winner && tie) {
    return (
      <div className="bg-card border border-gold/40 rounded-2xl p-4 space-y-2 text-center" data-cm-world-final="done">
        <div className="text-xs text-muted-foreground uppercase tracking-wider">Winners of {view.season} in this save</div>
        <button type="button" onClick={() => onClub(view.winner!)} className="min-h-[44px] text-lg font-bold font-display text-gold hover:underline">🏆 {view.winner}</button>
        <p className="text-xs text-foreground">{tieWords(tie)}.</p>
        <p className="text-xs text-muted-foreground">Runners-up: <button type="button" onClick={() => onClub(view.runnerUp!)} className="min-h-[44px] hover:underline text-foreground">{view.runnerUp}</button></p>
        {night && <p className="text-xs text-muted-foreground">{dateText(night.date, night.beforeMove)}</p>}
      </div>
    );
  }
  return (
    <div className="bg-card border border-border rounded-2xl p-4 space-y-2 text-center" data-cm-world-final="open">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">The final</div>
      {tie ? (
        <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 items-center">
          <ClubName club={tie.home} mine={tie.home === view.myClub} onClick={onClub} />
          <span className="text-xs text-muted-foreground">v</span>
          <div className="flex justify-end"><ClubName club={tie.away} mine={tie.away === view.myClub} onClick={onClub} /></div>
        </div>
      ) : <p className="text-xs text-muted-foreground">The two finalists are not known yet.</p>}
      <p className="text-xs text-muted-foreground">{night?.date ? `To be played on ${shortDate(night.date)}.` : 'To be played after the semi-finals.'}</p>
      {comp === 'ucl' && view.format === 'l36' && (
        <p className="text-xs text-muted-foreground">It comes after your last league game, so the winner shows on your season review.</p>
      )}
    </div>
  );
}

function RunView({ view, nav, onClubPage }: ViewProps & { onClubPage: (club: string) => void }) {
  const club = nav.run as string;
  const run = clubRun(view, club);
  /* Round 1509: how a Europa League club got in. */
  const how = routeWords(view.via?.[club]);
  return (
    <div className="space-y-2" data-cm-world-run={club}>
      <div className="bg-card border border-border rounded-2xl p-3 space-y-1">
        <div className="text-sm font-bold text-foreground break-words">{club}</div>
        {run?.place && <p className="text-xs text-muted-foreground">{run.place}</p>}
        <p className="text-xs text-foreground font-bold">{run ? run.finish : 'Not in this competition.'}</p>
        {how && <p className="text-xs text-muted-foreground" data-cm-world-via>Got in by {how}.</p>}
        <button type="button" onClick={() => onClubPage(club)} className="inline-flex min-h-[44px] items-center text-xs font-bold text-primary hover:underline" data-cm-world-club-page>Open {club}'s club page</button>
      </div>
      {run && run.rows.length > 0 && (
        <div className="bg-card border border-border rounded-2xl px-3 py-1">
          {run.rows.map(r => {
            /* The fixture reads home first, like every list on this screen; the final names no ground. */
            const venue = r.round === 'F' ? '' : r.home === club ? ' · home' : ' · away';
            const score = r.homeGoals !== null && r.awayGoals !== null ? `${r.homeGoals}-${r.awayGoals}` : r.status === 'unrecorded' ? 'not kept' : 'v';
            return (
              <div key={`${r.round}|${r.home}|${r.away}`} className="py-2 border-b border-border/30 last:border-b-0 text-xs" data-cm-world-run-row={r.status}>
                <div className="flex justify-between gap-2 text-muted-foreground"><span>{r.label}{venue}</span><span>{dateText(r.date, r.beforeMove)}</span></div>
                <div className="text-foreground break-words">{r.home} <span className="tabular-nums font-bold">{score}</span> {r.away}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** "2005-06" for a year. */
const seasonOfYear = (y: number): string => `${y}-${String((y + 1) % 100).padStart(2, '0')}`;

/** The lines under the heading: what this is and what stands in, each only where it is true. */
function headerLines(career: CareerState, view: WorldCompView): string[] {
  const lines: string[] = [];
  const modern = worldUclFormatOf(career) === 'l36';
  lines.push(view.mode === 'in'
    ? view.format === 'l36' ? 'You are in the 36-club league phase. Your matches are on the calendar.' : 'You are in it: your group is Group A.'
    : `You are following the competition from outside this season.`);
  /* fix-1509 (advice 21): a season one club whose real fifth place the game does not play says why it is in neither. */
  const fifth = view.mode === 'watching' ? realFifthNation(career) : null;
  if (fifth) lines.push(`${career.clubName} finished fifth in 2025-26. In the real 2026-27 that was a Champions League place, a one year bonus place ${fifth} earned (a European Performance Spot), which the game does not play: here ${fifth} has four places, fifth goes to the Europa League. Your first season starts after those places were assigned, so you follow it from outside.`);
  if (modern && view.format === 'g8') lines.push('This draw was already underway when the format changed. You will finish it in groups. The next modern draw uses the 36-club league phase.');
  if (view.holder) lines.push(`Holders: ${view.holder}, top of pot one in the draw.`);
  const eraSeason = seasonOfYear(career.startYear ?? 0);
  if (view.standIn && view.mode === 'watching') lines.push(`${view.standIn.club} stand in for ${view.standIn.for}, one of the real 32 of ${eraSeason}: that place belongs to a club of yours in this save, so the strongest club in this save's leagues from outside the 32 plays it.`);
  /* The club in it that is not one of the real 32 takes the place of one of them (initUclWorld leaves one over). */
  if (view.standIn && view.mode === 'in') lines.push(`${view.standIn.club} are in it in this save, in the place of ${view.standIn.for}, one of the real 32 of ${eraSeason}.`);
  if (view.eraField) lines.push(`Every season of this save draws from the same 32 clubs, the real ${eraSeason} field, whatever the leagues do${view.standIn ? ', with the one change named above' : ''}.`);
  /* fix-1502's seam: a move from a club in it to one watching opens a fresh draw of the whole field, which leaves
     out only the new club, so the old club can be in it with games the game played for it. */
  if (career.handover && view.mode === 'watching' && view.format === 'g8') lines.push('You took this job mid season. If your last club was in the Champions League, this is a fresh draw of the whole thing: your last club can be in it, with games the game played for it rather than the ones you played.');
  return lines;
}

/** Round 1509: the Europa League's lines under the heading: how my club stands, what this is, where the field
 *  came from. My club only ever follows it from outside in this round. */
function uelHeaderLines(career: CareerState, view: WorldCompView): string[] {
  const how = routeWords(view.earned);
  return [
    uelLeadLine(career, how),
    /* Round 1593: a season my club plays it, its nights are its own Thursdays, not the day after the Champions League's. */
    career.worldComps?.uel?.me === career.clubName && career.worldComps.uel.s === career.season
      ? 'This is the real format: 36 clubs in one table, then knockouts, every night on the day your calendar shows.'
      : 'This is the real format: 36 clubs in one table, then knockouts, each night but the final the day after the Champions League\'s.',
    career.season === 1
      ? 'This season\'s field is the real 2025-26 tables and cup winners, put through the game\'s rule.'
      : 'This season\'s field is last season\'s tables in your save, put through the game\'s rule.',
    /* 1502's rule for a job move: carried with the nights shown, or drawn again without the new club when the new
       club was in it (season one), or none. */
    ...(career.handover ? ['You took this job mid season. If your new club was in it, or the move changed who plays the Champions League, the game drew it again, so the nights before you moved can read differently.'] : []),
  ];
}

/** Round 1593: the first line under the Europa League's heading: in it, a moved manager's old club in it, a place
 *  earned in season one or before the nights were in the game, or outside. */
function uelLeadLine(career: CareerState, how: string | null): string {
  const slice = career.worldComps?.uel;
  if (slice && slice.s === career.season && slice.me === career.clubName) return `${career.clubName} are in it this season${how ? `, by ${how}` : ''}: your nights are on your calendar, every one on a Thursday.`;
  if (slice?.me && slice.me !== career.clubName) {
    return slice.clubs.includes(career.clubName)
      ? `${career.clubName} are in it too, but you joined in the middle of the season, so their nights this season are played without you.`
      : `${slice.me} are in it, and their nights go on without you now that you have moved.`;
  }
  if (how && career.season === 1) return `${career.clubName} earned a place in it by ${how}, but season one's places were settled before you arrived, so the place went to the next club in line and you follow it from outside.`;
  if (how) return `${career.clubName} earned a place in it by ${how} before your own Europa League nights were in the game, so this season you follow it from outside.`;
  return `${career.clubName} are not in it this season, so you are following it from outside.`;
}

/** Round 1509: the Europa League's ?, the rule and what stands in for the real thing. */
function UelHowItWorks() {
  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-2 text-xs text-muted-foreground" data-cm-world-help="uel">
      <p>36 clubs play eight games each, four at home and four away, in one table. 1st to 8th go straight to the round of 16, 9th to 24th play a two legged play-off for the other eight places, and 25th and below are out. Two legs from the play-offs to the semi-finals, then a one match final. A tie level on aggregate goes to extra time, then penalties.</p>
      <p>Who is in it, by the game's rule: in each league, the club just below its Champions League places, and your own country's cup winner. A club already in the Champions League, or a cup winner already in, hands its place down the table to the next club. Cups abroad are not played in the game, so from your second season their place goes down their league too. The last places go to the next best placed clubs of the leagues with the most Champions League places. In your first season the field is the real 2025-26 tables, cup winners and Conference League winner, put through the same rule. The winner goes into next season's Champions League (in a season your own club is in that one, only when the game's smaller field has room).</p>
      <p>What the game plays in place of the real thing: those places are simplified and the same every season. In the real 2026-27, England and Spain had a fifth Champions League place and France sent its fourth to Champions League qualifying, so the real field was not quite this one. The pots are set by how strong the clubs are in your save, the bracket and the order of clubs level on points are the Champions League's, and while you follow it from outside every night sits on your own calendar, the day after a Champions League night, with the final between the Champions League's semi-finals and its final, so the dates are the game's (your own nights, when you are in it, are below).</p>
      <p>Your club: finish in a Europa League place, win your cup, or have your cup's place passed down to you, and next season you play it (never through the last places, which stand in for the qualifying rounds). Eight league phase nights against eight different clubs, four at home, then the knockouts if you finish in the top 24. Your first season's places were settled before you arrived, so that season you follow it. The board counts a place the same way: through the season it reads your league place and, once it is played, your cup final.</p>
      <p>Every one of your nights is a Thursday on your own calendar, between your league weekends; a short league season plays its last few after the league is done. The real 2026-27 nights are Thursdays too, except matchday 1 (a Wednesday and a Thursday) and the final (Wednesday 26 May 2027, in Frankfurt), so the game's dates are its own. For example: 16th of 36 sends you to the knockout play-off; win the first leg 1-0 away, draw the second 2-2 at home, and you are through 3-2 on aggregate to the round of 16.</p>
      <p>The board sets a Europa League target (the semi-finals for a big club, else the knockouts, and the knockout play-off counts as the knockouts), the gates and the trips are paid like any European night, there is no prize money for any European cup in the game, and the winner plays next season's Champions League. The Conference League and the qualifying rounds are not in the game yet.</p>
      <p>Top scorers follows your edition through the final, even after your club goes out. Goals in regular play and extra time count toward the Golden Boot. The club beside a player is where they last scored. Two players tied on eight goals can share the award. Goals without a named scorer can leave it unconfirmed.</p>
    </div>
  );
}

function HowItWorks({ view }: { view: WorldCompView }) {
  const l36 = view.format === 'l36';
  return (
    <div className="bg-card border border-border rounded-xl p-3 space-y-2 text-xs text-muted-foreground" data-cm-world-help>
      {l36 ? (
        <p>36 clubs play eight games each, four at home and four away, in one table. 1st to 8th go straight to the round of 16, 9th to 24th play a two legged play-off for the other eight places, and 25th and below are out. Two legs from the play-offs to the semi-finals, then a one match final. A tie level on aggregate goes to extra time, then penalties.</p>
      ) : view.mode === 'in' && view.firstKo === 'QF' ? (
        /* The club in it in today's world plays the stand in: group winners into the quarter-finals, and my club as
           runner-up takes the last group winner's place (uclSeededField in clubManager.ts). */
        <p>Eight groups of four, everyone playing the other three home and away. The eight group winners go through to the quarter-finals. Finish second in your group and you go through as well, in the last group winner's place. Two legs to the semi-finals, then a one match final.</p>
      ) : (
        <p>Eight groups of four, everyone playing the other three home and away. The top two of each group go through to a round of 16 drawn winner against runner-up, never from the same group or the same country. Two legs to the semi-finals, then a one match final.{view.mode === 'watching' ? ' A tie level on aggregate goes to the side with more away goals, then extra time and penalties.' : ''}</p>
      )}
      {view.mode === 'in' ? (
        <p>The draw is the game's own, and every night sits on your own calendar, so the dates are the game's.</p>
      ) : <p>What the game plays in place of the real thing: the draw is its own, with the pots set by how strong the clubs are in this save and the holders first.{l36 ? '' : ' The quarter-finals and semi-finals follow a fixed bracket rather than an open draw.'} Every night sits on your own calendar, so the dates are the game's.{l36 ? ' The last places in the field go to the next best placed clubs of the strongest leagues, not through qualifying, and the winner is in next season\'s field as the holders.' : ''}</p>}
      {!l36 && view.mode === 'watching' && <p>In the 2015-16 and 2020-21 saves the group draw keeps Russian and Ukrainian clubs apart, as the real draws did. The round of 16 draw here does not. A save keeps its era's format for its whole life.</p>}
      <p>When scorer records are available, Top scorers follows the race through the final, even if your club goes out. Goals in regular play and extra time count. Shootouts are separate. If two players lead with eight goals each and the records confirm the tie, they share the Golden Boot.</p>
    </div>
  );
}

interface ScreenProps {
  career: CareerState;
  nav: Nav;
  go: (next: Nav) => void;
  /** Opens the club page (ClubDetailScreen), remembering where the player stood. */
  onClubPage: (club: string) => void;
  heading: ReactNode;
  groupsCard?: ReactElement;
  bracketCard?: ReactElement;
  /** Round 1509: which competition; the Champions League when left out. */
  comp?: WorldCompKey;
}

/** A competition's screen (the Champions League's, and since Round 1509 the Europa League's): the heading, the
 *  lines, four tiles, and the one view a tile opens. */
export function WorldCompScreen({ career, nav, go, onClubPage, heading, groupsCard, bracketCard, comp = 'ucl' }: ScreenProps) {
  const [help, setHelp] = useState(false);
  const view = useMemo(() => worldCompView(career, comp), [career, comp]);
  const name = COMP_NAME[comp];
  const back = (to: Nav): void => go(to);
  const openRun = (club: string): void => go({ ...nav, run: club });
  const props: ViewProps | null = view ? { career, comp, view, nav, go, onClub: openRun, groupsCard, bracketCard } : null;
  const watchingUcl = comp === 'ucl' && view?.mode === 'watching';
  const scoresOnly = watchingUcl && !career.worldComps?.ucl?.scorers;
  const europa = comp === 'uel' ? career.worldComps?.uel : undefined;
  const race = comp === 'ucl' && view ? championsLeagueScorerRace(career)
    : view && (europa?.me || europa?.scorers)
      ? cupScorerRace(europa.scorers, view.nightsDone, Boolean(view.winner)) : null;
  const scorersButton = useRef<HTMLButtonElement>(null);
  const returnScorersFocus = useRef(false);
  useLayoutEffect(() => {
    if (nav.tab !== null || !returnScorersFocus.current) return;
    returnScorersFocus.current = false;
    scorersButton.current?.focus({ preventScroll: true });
  }, [nav.tab]);

  if (nav.run && props) {
    return (
      <div className="space-y-2">
        <Back label={nav.tab ? TAB_NAMES[nav.tab](view!) : name} onClick={() => back({ ...nav, run: null })} />
        <RunView {...props} onClubPage={onClubPage} />
      </div>
    );
  }
  if (nav.tab === 'scorers' && race) {
    return <ScorersView race={race} scope={comp} myClub={career.clubName} competition={name} focusOnOpen={watchingUcl}
      onBack={() => {
        returnScorersFocus.current = watchingUcl;
        back({ ...nav, tab: null, run: null });
      }} />;
  }
  if (nav.tab && nav.tab !== 'scorers' && props) {
    const View = { table: TableView, matchdays: MatchdaysView, knockouts: KnockoutsView, final: FinalView }[nav.tab];
    return (
      <div className="space-y-2" data-cm-world-view={nav.tab}>
        <Back label={name} onClick={() => back({ ...nav, tab: null, run: null })} />
        <div className="text-sm font-bold text-foreground">{TAB_NAMES[nav.tab](view!)}</div>
        <View {...props} />
      </div>
    );
  }

  const link = comp !== 'ucl' ? null : (
    <Link to="/champions-league-format-history" className="inline-flex items-center min-h-[44px] text-xs text-primary hover:underline">
      The real competition's format, season by season
    </Link>
  );
  if (!view) {
    const modernLater = worldUclFormatOf(career) === 'l36' && career.season > 1;
    return (
      <div className="space-y-2" data-cm-world-none>
        {heading}
        <p className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground">
          {career.handover && modernLater
            ? `You joined after the draw, so there is nothing to follow here this season. The ${name} shows here again from next season.`
            : `There is nothing to follow here this season. The ${name} shows here again from next season.`}
        </p>
        {link}
      </div>
    );
  }
  const status = comp === 'ucl' ? worldUclStatus(career, view) : worldUelStatus(career, view);
  const first = firstStageNights(view);
  const drawn = KO_ROUNDS[view.format].filter(r => view.ties.some(t => t.round === r));
  const finalNight = view.nights.find(n => n.stage === 'F');
  const top = view.table?.[0]?.club;
  return (
    <div className="space-y-2" data-cm-world-mode={view.mode} data-cm-world-format={view.format} data-cm-world-comp={comp}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">{heading}</div>
        <button type="button" aria-label={`How the ${name} works here`} aria-expanded={help} onClick={() => setHelp(!help)} data-cm-world-help-toggle
          className="shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-border text-muted-foreground hover:text-foreground">
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
      <div className="bg-card border border-border rounded-xl p-3 space-y-1">
        <div className="text-sm font-bold text-foreground">{view.season} · {view.format === 'l36' ? '36 clubs in one table, then knockouts' : 'eight groups of four, then knockouts'}</div>
        <div className="text-xs text-foreground font-bold" data-cm-world-status>{status.value}</div>
        {(comp === 'ucl' ? headerLines(career, view) : uelHeaderLines(career, view)).map(l => <p key={l} className="text-xs text-muted-foreground">{l}</p>)}
      </div>
      {help && (comp === 'ucl' ? <HowItWorks view={view} /> : <UelHowItWorks />)}
      <div className="grid grid-cols-2 gap-2">
        <Tile icon="📋" title={view.format === 'l36' ? 'Table' : 'Groups'} testId="table" onClick={() => go({ ...nav, tab: 'table' })}
          value={view.format === 'l36' ? (top && view.nightsDone > 0 ? `${top} top` : '36 clubs') : `${view.groups?.length ?? 8} groups`} />
        <Tile icon="🗓️" title="Matchdays" testId="matchdays" onClick={() => go({ ...nav, tab: 'matchdays' })}
          value={`${view.nightsDone} of ${view.nights.length} nights played`} />
        <Tile icon="🧩" title="Knockouts" testId="knockouts" onClick={() => go({ ...nav, tab: 'knockouts' })}
          value={drawn.length ? `${ROUND_PILL[drawn[drawn.length - 1]]} drawn` : `Drawn after matchday ${first}`} />
        <Tile icon="🏆" title="Final" testId="final" onClick={() => go({ ...nav, tab: 'final' })}
          value={view.winner ? `Won by ${view.winner}` : finalNight?.date ? `On ${shortDate(finalNight.date)}` : 'To come'} />
      </div>
      {scoresOnly ? (
        <p className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground">
          This edition only recorded match scores. There is no Golden Boot record.
        </p>
      ) : race && <ScorersTile race={race} scope={comp} onClick={() => go({ ...nav, tab: 'scorers' })} buttonRef={scorersButton} />}
      {link}
    </div>
  );
}

const TAB_NAMES: Record<Tab, (v: WorldCompView) => string> = {
  table: v => (v.format === 'l36' ? 'The table' : 'The groups'),
  matchdays: () => 'Matchdays',
  knockouts: () => 'Knockouts',
  final: () => 'The final',
  scorers: () => 'Top scorers',
};

/** Round 1510: the domestic super cup's one card, behind the Cups panel's fourth tile. */
function SuperCupCard({ view, myClub, onClub }: { view: SuperCupView; myClub: string; onClub: (c: string) => void }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-3 space-y-2" data-cm-super-cup={view.stub ? 'stub' : view.winner ? 'done' : 'ahead'}>
      <div className="text-sm font-bold font-display text-foreground break-words">{view.name ?? 'Not confirmed'}</div>
      {view.format && <div className="text-xs text-muted-foreground">{view.format}</div>}
      {view.ground && <div className="text-xs text-muted-foreground">{view.ground}</div>}
      {view.stub && <div className="text-xs text-foreground" data-cm-super-cup-stub>{view.stub}</div>}
      {view.clubs.length > 0 && (
        <div className="space-y-0.5">
          {view.clubs.map(c => (
            <div key={c.club} className="flex flex-wrap items-center gap-x-2">
              <ClubName club={c.club} mine={c.club === myClub} onClick={onClub} />
              <span className="text-xs text-muted-foreground">{c.why}</span>
            </div>
          ))}
        </div>
      )}
      {view.matches.map(m => (
        <div key={m.label} className="border-t border-border/50 pt-2" data-cm-super-cup-match={m.homeGoals === null ? 'ahead' : 'played'}>
          <div className="text-xs text-muted-foreground">{m.label} · {dateText(m.date)}</div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2">
            <ClubName club={m.home} mine={m.home === myClub} onClick={onClub} />
            <span className="text-sm font-bold text-foreground text-center">{m.homeGoals === null ? 'v' : `${m.homeGoals}-${m.awayGoals}`}</span>
            <span className="text-right"><ClubName club={m.away} mine={m.away === myClub} onClick={onClub} /></span>
          </div>
          {m.winner && <div className="text-xs text-muted-foreground">{m.winner} won{m.pens ? ' on penalties' : m.aet ? ' after extra time' : ''}.</div>}
        </div>
      ))}
      {view.name && view.seasonOne && !view.stub && !view.mine && <div className="text-xs text-muted-foreground">The game plays this one: you follow it from outside{view.later ? ', and play in it from a summer your club earns a place' : ''}.</div>}
      {view.era && view.name && <div className="text-xs text-muted-foreground">This save keeps its era's super cup every season.</div>}
      {view.mark && <div className="text-xs text-muted-foreground" data-cm-super-cup-mark>{view.mark}</div>}
    </div>
  );
}

interface CupsPanelProps {
  career: CareerState;
  onCommit?: (change: (current: CareerState) => CareerState | null) => ClubManagerSaveResult;
  /** Opens a club page (ClubManager.tsx's setClubView). */
  onClubClick: (club: string) => void;
  cupTitle: string;
  cupValue: string;
  cupSub?: string;
  /** An optional override of the domestic cup's line. */
  cupLine?: ReactNode;
  /** The domestic bracket (CupBracketCard), absent in a league with no domestic cup. */
  cupBracket?: ReactElement;
  /** The Champions League heading. */
  uclHeading: ReactNode;
  /** The participant's cards: the groups (UclGroupsCard) and the bracket (UclBracketCard). */
  groupsCard?: ReactElement;
  bracketCard?: ReactElement;
}

/** The Cups panel: its tiles (the cup, the Champions League and, in today's world, the Europa League), then one
 *  competition at a time. */
export function CupsPanel({ career, onCommit, onClubClick, cupTitle, cupValue, cupSub, cupLine, cupBracket, uclHeading, groupsCard, bracketCard }: CupsPanelProps) {
  const key = saveKey(career);
  const [nav, setNav] = useState<Nav>(() => (resume && resume.key === key ? resume.nav : HOME));
  useEffect(() => { resume = null; }, []);
  const [reveal, setReveal] = useState(0);
  const stack = useRef<number[]>([]);
  const restore = useRef<number | null>(null);
  const viewRef = useRevealScroll<HTMLDivElement>(`cups:${reveal}`, { skipFirst: true });
  const go = (next: Nav): void => {
    const from = depthOf(nav);
    const to = depthOf(next);
    if (typeof window !== 'undefined') {
      if (to > from) stack.current.push(window.scrollY);
      else if (to < from) {
        let y: number | undefined;
        for (let i = to; i < from; i += 1) y = stack.current.pop() ?? y;
        restore.current = y ?? null;
      }
    }
    if (to > from) setReveal(r => r + 1);
    setNav(next);
  };
  /* Going back puts the page where it stood when the deeper view opened, so the tiles are where they were. */
  useLayoutEffect(() => {
    if (restore.current === null || typeof window === 'undefined') return;
    window.scrollTo(0, restore.current);
    restore.current = null;
  }, [nav]);
  const clubPage = (club: string): void => {
    resume = { key, nav };
    onClubClick(club);
  };
  const view = useMemo(() => worldCompView(career, 'ucl'), [career]);
  const status = worldUclStatus(career, view);
  /* Round 1509: the Europa League, followed every season of today's world (an era save keeps its era's format,
     which has none in this round, so it shows no tile). */
  const uelOn = worldUclFormatOf(career) === 'l36';
  const uelView = useMemo(() => (uelOn ? worldCompView(career, 'uel') : null), [career, uelOn]);
  const uelStatus = worldUelStatus(career, uelView);
  /* Round 1510: the country's super cup, every season (a country the game has no row for says so on the tile). */
  const dscView = useMemo(() => superCupView(career), [career]);
  const dscStatus = superCupStatus(dscView);
  /* Round 1514: the UEFA Super Cup, on the same card, wherever the Europa League is followed (today's world). */
  const uscView = useMemo(() => (uelOn ? superCupView(career, 'usc') : null), [career, uelOn]);
  const uscStatus = uscView ? superCupStatus(uscView) : null;
  /* The panel's old condition, word for word in effect: no group, and no knockout run still alive or won. */
  /* Round 1593: and not a season my club plays the Europa League. */
  const noEurope = status.mode !== 'in' && uelStatus.mode !== 'in';
  const euro = careerLeagueOf(career).euro;
  const annual = career.annualIntercontinental?.edition === ANNUAL_INTERCONTINENTAL_EDITION ? career.annualIntercontinental : undefined;
  const intercontinentalCup = annual?.openingMatches ?? career.intercontinentalCup2025;
  const openingCupYear = annual ? 2026 : INTERCONTINENTAL_CUP_YEAR;
  const currentYear = worldYearOf(career);
  const inauguralCup = career.intercontinentalCup2024;
  const inauguralCupSize = intercontinentalCupSchedule(2024).length;
  const inauguralWinner = inauguralCup?.length === inauguralCupSize ? inauguralCup.at(-1)?.winner : undefined;
  const nextCup = !!annual && currentYear > openingCupYear;
  const qualifiedClub = nextCup ? annual.uefaQualifiers.find(row => row.year === currentYear)?.club : undefined;
  const pending2027 = [...(annual?.afc2027 ? [] : ['AFC']), ...(annual?.caf2027 ? [] : ['CAF']), 'Concacaf', 'CONMEBOL', ...(annual?.ofc2027 ? [] : ['OFC'])];
  const showIntercontinentalCup = !!annual || !!intercontinentalCup || currentYear === INTERCONTINENTAL_CUP_YEAR;
  const cupWinner = intercontinentalCup?.length === intercontinentalCupSchedule(openingCupYear).length ? intercontinentalCup.at(-1)?.winner : undefined;

  let body: ReactNode;
  if (nav.at === 'cup') {
    const cupName = careerLeagueOf(career).cupName;
    const race = cupName !== null ? domesticCupScorerRace(career) : null;
    let line = cupLine;
    if (line === undefined) {
      const c = career;
      const cupSatOut = cupSatOutBy(c);
      const cupAlive = cupName !== null && c.cupRound !== 'out' && c.cupRound !== 'won';
      line = cupName === null ? (
        <div className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground">
          🏅 {cupSatOut
            ? <>{c.clubName} do not enter the {cupSatOut}, so the season is the league{careerLeagueOf(c).euro ? ' and Europe' : ''}.</>
            : <>Your {careerLeagueOf(c).name} season has no domestic cup. You play league fixtures{careerLeagueOf(c).euro ? ' and can qualify for Europe' : ''}.</>}
        </div>
      ) : (<>
      <div className="text-[10px] text-muted-foreground uppercase tracking-wider px-1">
        🏅 {cupName}
      </div>
      <div className="bg-card border border-border rounded-xl p-3 text-xs text-foreground">
        {cupAlive ? (
          <>🏅 <span className="font-bold">{careerLeagueOf(c).cupName}</span>: still alive. Next up, the <span className="font-bold">{c.cupRound === 'F' ? 'final' : c.cupRound === 'SF' ? 'semi-final' : c.cupRound === 'QF' ? 'quarter-final' : 'Round of 16'}</span> against <span className="font-bold">{c.cupDraw[c.cupRound as CupRound] ?? 'a club to be drawn'}</span>.</>
        ) : c.cupRound === 'won' ? (
          <>🏅 <span className="font-bold">{careerLeagueOf(c).cupName}</span>: WON. It is in the cabinet.</>
        ) : (
          <>🏅 <span className="font-bold">{careerLeagueOf(c).cupName}</span>: out{c.cupExit ? ` at the ${c.cupExit === 'F' ? 'final' : c.cupExit === 'SF' ? 'semi-final' : c.cupExit === 'QF' ? 'quarter-final' : 'Round of 16'}` : ''}. Next year.</>
        )}
      </div>
      </>);
    }
    body = nav.tab === 'scorers' && race && cupName ? (
      <div data-cm-cups-view="cup">
        <ScorersView race={race} scope="cup" myClub={career.clubName} competition={cupName}
          onBack={() => go({ ...nav, tab: null })} />
      </div>
    ) : (
      <div className="space-y-2" data-cm-cups-view="cup">
        <Back label="Cups" onClick={() => go(HOME)} />
        {line}
        {race && <ScorersTile race={race} scope="cup" onClick={() => go({ ...nav, tab: 'scorers' })} />}
        {cupBracket && isValidElement(cupBracket) && (
          <Suspense fallback={<Loading />}>{cloneElement(cupBracket as ReactElement<{ onClubClick?: (c: string) => void }>, { onClubClick: clubPage })}</Suspense>
        )}
      </div>
    );
  } else if (nav.at === 'ucl') {
    body = (
      <div className="space-y-2" data-cm-cups-view="ucl">
        {!nav.tab && !nav.run && <Back label="Cups" onClick={() => go(HOME)} />}
        {!nav.tab && !nav.run && onCommit && <UclSquadDesk key={[career.clubName, career.season, career.week].join(':')} career={career} commit={onCommit} />}
        <WorldCompScreen career={career} nav={nav} go={go} onClubPage={clubPage} heading={uclHeading} groupsCard={groupsCard} bracketCard={bracketCard} />
      </div>
    );
  } else if (nav.at === 'dsc') {
    body = (
      <div className="space-y-2" data-cm-cups-view="dsc">
        <Back label="Cups" onClick={() => go(HOME)} />
        <div className="text-xs text-muted-foreground uppercase tracking-wider">🛡️ Super cup</div>
        <SuperCupCard view={dscView} myClub={career.clubName} onClub={clubPage} />
      </div>
    );
  } else if (nav.at === 'usc' && uscView) {
    body = (
      <div className="space-y-2" data-cm-cups-view="usc">
        <Back label="Cups" onClick={() => go(HOME)} />
        <div className="text-xs text-muted-foreground uppercase tracking-wider">🏆 UEFA Super Cup</div>
        <SuperCupCard view={uscView} myClub={career.clubName} onClub={clubPage} />
      </div>
    );
  } else if (nav.at === 'cwc' && career.clubWorldCup2025) {
    body = (
      <div className="space-y-2" data-cm-cups-view="cwc">
        <Back label="Cups" onClick={() => go(HOME)} />
        <ClubWorldCupCard cup={career.clubWorldCup2025} />
      </div>
    );
  } else if (nav.at === 'icc2024' && inauguralCup) {
    body = (
      <div className="space-y-2" data-cm-cups-view="icc2024">
        <Back label="Cups" onClick={() => go(HOME)} />
        <IntercontinentalCupCard matches={inauguralCup} year={2024} />
      </div>
    );
  } else if (nav.at === 'icc' && showIntercontinentalCup) {
    const day = annual && (career.week === 0 ? kickoffOf(career) : entryDatesOf(career)[career.week - 1]);
    body = (
      <div className="space-y-2" data-cm-cups-view="icc">
        <Back label="Cups" onClick={() => go(HOME)} />
        {nextCup && <section className="space-y-1 rounded-xl border border-border bg-card p-3 text-left">
          <h3 className="text-sm font-bold">{currentYear} Intercontinental Cup</h3>
          <p className="text-xs text-muted-foreground">{qualifiedClub ? `${qualifiedClub} qualified for the final as Champions League winner.` : 'The Champions League winner takes the European place in the final.'}</p>
          <p className="text-xs text-muted-foreground">
            {currentYear === 2027 && pending2027.length < 5
              ? `The ${pending2027.slice(0, -1).join(', ')} and ${pending2027.at(-1)} places are pending.`
              : 'The other five qualifying places are pending.'}
          </p>
        </section>}
        {annual?.stageA2027 && <Intercontinental2027StageACard stage={annual.stageA2027}
          uefa={annual.uefaQualifiers.find(row => row.year === 2027)?.club} />}
        {annual?.ofc2027 && <OfcQualifierCard record={annual.ofc2027} />}
        {annual?.caf2027 && <CafQualifierCard record={annual.caf2027} />}
        {annual?.afc2027 && <AfcQualifierCard record={annual.afc2027} />}
        {day && <Concacaf2027PreviewCard day={day} />}
        {day && <Libertadores2027CalendarCard day={day} />}
        <IntercontinentalCupCard matches={intercontinentalCup ?? []} year={openingCupYear} />
      </div>
    );
  } else if (nav.at === 'uel') {
    body = (
      <div className="space-y-2" data-cm-cups-view="uel">
        {!nav.tab && !nav.run && <Back label="Cups" onClick={() => go(HOME)} />}
        <WorldCompScreen comp="uel" career={career} nav={nav} go={go} onClubPage={clubPage}
          heading={<div className="text-xs text-muted-foreground uppercase tracking-wider">🌍 Europa League</div>} />
      </div>
    );
  } else {
    body = (
      <div className="space-y-2" data-cm-cups-view="tiles">
        <p className="text-xs text-muted-foreground">Open a European cup, then choose Table or Groups for standings. Domestic cups use a knockout bracket.</p>
        {noEurope && (
          <div className="bg-card border border-border rounded-xl p-3 text-xs text-muted-foreground">No European football this season{euro ? '. Reach the Champions League places to change that' : ' in this league'}.</div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Tile icon="🏅" title={cupTitle} value={cupValue} sub={cupSub} testId="cup" onClick={() => go({ ...HOME, at: 'cup' })} />
          <Tile icon="⭐" title="Champions League" value={status.value} sub={status.sub} testId="ucl" onClick={() => go({ ...HOME, at: 'ucl' })} />
          {uelOn && <Tile icon="🌍" title="Europa League" value={uelStatus.value} sub={uelStatus.sub} testId="uel" onClick={() => go({ ...HOME, at: 'uel' })} />}
          <Tile icon="🛡️" title="Super cup" value={dscStatus.value} sub={dscStatus.sub} testId="dsc" onClick={() => go({ ...HOME, at: 'dsc' })} />
          {uscStatus && <Tile icon="🏆" title="UEFA Super Cup" value={uscStatus.value} sub={uscStatus.sub} testId="usc" onClick={() => go({ ...HOME, at: 'usc' })} />}
          {career.clubWorldCup2025 && <Tile icon="🌐" title="2025 Club World Cup" value={career.clubWorldCup2025.club}
            sub={readClubWorldCupOwnKnockouts(career.clubWorldCup2025) ? career.clubWorldCup2025.result : 'Result unavailable'} testId="cwc" onClick={() => go({ ...HOME, at: 'cwc' })} />}
          {inauguralCup && (currentYear === 2024 || inauguralCup.length > 0) && <Tile icon="🌐" title="2024 Intercontinental Cup"
            value={inauguralWinner ?? `${inauguralCup.length}/${inauguralCupSize} played`} sub={inauguralWinner && 'Winner'}
            testId="icc2024" onClick={() => go({ ...HOME, at: 'icc2024' })} />}
          {showIntercontinentalCup && <Tile icon="🌐" title={`${nextCup ? currentYear : openingCupYear} Intercontinental Cup`}
            value={nextCup ? qualifiedClub ?? 'Places pending' : cupWinner ?? `${intercontinentalCup?.length ?? 0}/5 played`}
            sub={nextCup ? qualifiedClub && 'Champions League qualifier' : cupWinner && 'Winner'} testId="icc" onClick={() => go({ ...HOME, at: 'icc' })} />}
        </div>
      </div>
    );
  }
  return <div ref={viewRef}>{body}</div>;
}

export default CupsPanel;
