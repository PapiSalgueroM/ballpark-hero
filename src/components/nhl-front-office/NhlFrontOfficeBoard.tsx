import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DraftNightCard } from '@/components/front-office-shared/DraftNightCard';
import { buildDraftNight } from '@/lib/draftNight';
import type { DraftNight } from '@/lib/draftNight';
import { Briefcase, Crown, RotateCcw, ShieldHalf } from 'lucide-react';
import ShareButtons from '@/components/game/ShareButtons';
import { CareerSaveGate } from '@/components/CareerSaveGate';
import { keepFrontOfficeRecap } from '@/components/front-office-shared/keepFrontOfficeRecap';
import { useLocalCareerSave, type LocalCareerSave } from '@/hooks/useLocalCareerSave';
import { NHL_TEAMS, NHL_TEAM_MAP } from '@/data/conquestDataNhl';
import {
  initNhlLeague, simNhlRound, nhlFoStandings, runNhlFoPlayoffs, nhlOffseason,
  nhlDraftClass, nhlProspectToPlayer, nhlStrength, nhlCapUsed, nhlCapRoom,
  nhlRelease, nhlSign, nhlTrade, nhlTradeValue, nhlAiMoves, nhlPoints, EASTERN, WESTERN, NHL_FO_DIVISIONS,
  NHL_FO_ROUNDS, NHL_GAMES_PER_ROUND, NHL_RATING_MODEL_VERSION, nhlSalaryFor, nhlAiDraftPicks, nhlDraftCapital, nhlConsumeDraftPick,
  type NhlLeague, type NhlProspect, type NhlSeriesResult, nhlExecuteTalksTrade,
  ensureNhlLeagueIds, NHL_ROSTER_MIN, NHL_ROSTER_MAX,
  nhlContributors, nhlSetContributors, nhlResetContributors, repairNhlContributors,
  nhlGoalieTrial, nhlGoalieTrialChoices, setNhlGoalieTrial,
  type NhlContributors, type NhlGmTeam, type NhlGmPlayer,
} from '@/lib/nhlFrontOffice';
import { appendFoRoundHistory, foCompletedRounds, foRatingChanges, readFoRoundGameOutcomes, readFoRoundHistory, readFoRoundInjuryReceipt, type FoRoundHistory, type FoRoundRecord } from '@/lib/foRoundHistory';
import { archiveNhlFoRounds, readNhlFoPostseason, readNhlFoRoundArchive } from '@/lib/nhlFoRoundArchive';
import { appendNhlDraftArchive, readNhlDraftArchive, recordNhlDraftSignings, snapshotNhlDraftRights, type NhlDraftSigning } from '@/lib/nhlFoDraftArchive';
import { readNhlRoundScoredMatches } from '@/lib/nhlFoRoundGoals';
import { NhlPlayoffScores } from '@/components/nhl-front-office/NhlPlayoffScores';
import { NhlDraftHistory } from '@/components/nhl-front-office/NhlDraftHistory';
import { FoRoundResults } from '@/components/front-office-shared/FoRoundResults';
import { FoRoundWindow } from '@/components/front-office-shared/FoRoundWindow';
import { createFoRegularCalendar, foRegularRoundWindow, readFoRegularCalendar } from '@/lib/foRegularCalendar';
import { shortDate } from '@/lib/calDate';
import { foRoundOpponentProfiles } from '@/lib/foRoundOpponentProfiles';
import { keyedRng } from '@/lib/keyedRng';
import { FoRoundOpponents } from '@/components/front-office-shared/FoRoundOpponents';
/* Round 631: waiving a man costs dead money and he cannot come back this season. */
import { deadMoneyFor, deadCapUsed, signRefusal, cutRefusal, rosterFullRefusal, tradeRefusal } from '@/lib/frontOfficeCuts';
/* Round 531: the cap on screen says which day its figure was read. */
import { capNote } from '@/lib/leagueCaps';
import { leagueNames } from '@/lib/foNames';
import { findTrades, type FinderFilters, type FinderOffer } from '@/lib/tradeFinder';
import { TradeFinderFilters, TradeFinderOfferDetails } from '@/components/front-office-shared/TradeFinderFilters';
/* Round 190: true negotiations, shared engine and shared card. The direct
   propose is a phone call now, not a coin flip. */
import { openTalks, standFirm, type TalksState } from '@/lib/foTradeTalks';
import { TradeTalksCard } from '@/components/front-office-shared/TradeTalksCard';
import { useGameCompletion } from '@/hooks/useGameCompletion';
import { recordActivity } from '@/lib/completions';
import { cn } from '@/lib/utils';
// Round 180: the owner upstairs, shared engine and card.
import {
  buildOwnerMandate, strengthRank, mandatePace, gradeSeason,
  FO_TRUST_START, type OwnerMandate, type FoSportWords,
} from '@/lib/foOwnerMandate';
import OwnerMandateCard from '@/components/front-office-shared/OwnerMandateCard';
/* Round 187: the verdict curtain. stageVerdict decides the presentation
   facts (confetti only for the champion GM, fired kills it outright) so
   the rule lives in the harnessed engine, not in this JSX. */
import { stageVerdict } from '@/lib/usCareerReveal';
/* Round 192: the GM faces the room. Shared engine and card; answers move
   trust and can tilt next season's mandate one tier. */
import { buildGmPresser, applyGmPressChoice, type GmPresser } from '@/lib/foGmPress';
import { GmPressCard } from '@/components/front-office-shared/GmPressCard';
import { ConfettiBurst, CelebrationStyles, revealDelay } from '@/components/club-manager/Celebration';
/* Round 204: the hub is boxes now, the same boxes Club Manager has had
   since Round 74. What each box says lives in the engine, not here. */
import { foHubTiles, type FoPanelKey } from '@/lib/foHub';
import { FoHubTiles, FoPanelHeader } from '@/components/front-office-shared/FoHubTiles';
import contributorsStyles from './NhlContributors.module.css';
import { NhlWaiverReceipt, type NhlWaiverReceiptEvent } from './NhlWaiverReceipt';
import { isFrontOfficeSave } from '@/lib/frontOfficeSave';
import { newSimulationWorldId } from '@/lib/simulationWorldId';
/* Round 987: the GM desk (staff, the re-sign desk, the pick ledger, packages
   and the deadline). One optional `gm` field on the save; absent, the board
   plays exactly as before. */
import { GmDeskMount } from '@/components/front-office-shared/GmDeskMount';
import { type GmDesk, gmPanelFor, readGmDesk, withGmBlock } from '@/lib/gmDesk';
import { gmStaffLevel } from '@/lib/gmStaff';
import {
  deskCopy, nhlDeadlineRefusal, nhlDeskAfterRound, nhlDeskEdges, nhlDeskOffseason, nhlDeskRoundOptions, nhlMirrorPickMove,
  nhlNoteArrivals, nhlPicksOf, nhlScoutRead, nhlSignDraftee, nhlStaffOf, nhlTradeWindow, openNhlDesk, syncNhlPicks, NHL_DESK_KEYS,
  NHL_XP_LIVE, NHL_XP_SOURCES,
} from '@/lib/nhlGmDesk';
/* By its full path, not './': the waiver, roster limit and draft capital harnesses bundle a copy of this board from a temp folder. */
import { NHL_DESK_PANELS, NHL_HUB_PANELS, NHL_RECAP_PANELS, type NhlDeskFacts } from '@/components/nhl-front-office/NhlGmDesk';
/* Round 1561: the GM's career, the NFL board's since Round 1533 and shared since Round 1559. The page carries only what
   every screen reads (gmCareerFace.ts: the record and XP readers, the hub boxes, the summer's ask) and the shared board
   pieces (the kit's state and when to ask, the holding box, the binding the three boxes read). The rest (the verdict,
   the market, a seat, the year out, the out of work screen) is the career kit (nhlCareerKit.ts), fetched when a screen
   needs it: useGmCareerKit below asks. Every import by its full '@/' path, as above. */
import { GM_HOST_KEYS, hostSeasonCounted, hostSummerMandate } from '@/lib/gmCareerFace';
import type { GmCareerBinding } from '@/lib/gmDeskHost';
import type { GmTree } from '@/lib/gmXp';
import { nhlCareerKitLoader } from '@/components/nhl-front-office/nhlCareerKitLoad';
import { useGmCareerKit } from '@/components/front-office-shared/useGmCareerKit';
import { GmCareerKitHolding } from '@/components/front-office-shared/GmCareerKitHolding';
import { careerBindingOf } from '@/components/front-office-shared/careerBinding';
import { GM_CAREER_PANELS, gmCareerFloor } from '@/components/front-office-shared/gmCareerDesk';

/* Round 180: 'fired' is new. Round 1561: zero trust upstairs ends the job, not the save (the out of work screen). */
type Phase = 'pick' | 'hub' | 'draft' | 'recap' | 'fired';
type Tab = 'team' | 'market' | 'trade' | 'round' | 'standings';

const SAVE_KEY = 'nhl-front-office-save-v1';
/* Round 631: what the market and the trade screen say about a man you let go this season. */
const CUT_SAID = 'You waived him this season.';

function openingEvidence(p: NhlGmPlayer) {
  const e = p.openingRatingEvidence;
  const basis = p.pos === 'G' ? 'save-rate-proxy' : p.pos === 'D' ? 'offense-usage-proxy' : 'offensive-production';
  return e && e.modelVersion === NHL_RATING_MODEL_VERSION && typeof e.originKey === 'string' && e.originKey.length > 0
    && Number.isInteger(e.openingOvr) && e.openingOvr >= 0 && e.openingOvr <= 99 && typeof e.partial === 'boolean'
    && (e.basis === basis || e.basis === 'unmeasured-prior')
    && (e.basis === 'offensive-production' || e.partial) ? e : null;
}
function ratingNote(p: NhlGmPlayer) {
  if (!p.openingRatingEvidence) return null;
  const e = openingEvidence(p);
  const basis = e?.basis === 'offensive-production' ? 'offensive production'
    : e?.basis === 'offense-usage-proxy' ? 'offense and usage proxy'
    : e?.basis === 'save-rate-proxy' ? 'save-rate proxy, shot quality unavailable' : 'unmeasured game prior';
  return <span data-rating-evidence className="block text-[10px] text-muted-foreground">
    {e ? `Opening estimate ${e.openingOvr}: ${basis}.${e.partial ? ' Limited opening evidence.' : ' Defense and other skills are not measured.'}` : 'Opening rating evidence unavailable.'}
  </span>;
}
function ratingMarker(p: NhlGmPlayer) {
  return openingEvidence(p)?.partial ? <span data-rating-partial title="Limited opening evidence" className="ml-0.5 text-[9px] text-muted-foreground">e</span> : null;
}

const NHL_WORDS: FoSportWords = { title: 'the Stanley Cup', playoffs: 'the playoffs', round: 'a series', games: 80 };

type Postseason = { series: NhlSeriesResult[]; champion: string; gradeLine: string | null };
type LastRound = FoRoundRecord & { team: string; season: number; otLosses: number; notes: string[] };
type PlayedRounds = { result: LastRound; history: FoRoundHistory };

function winterScope(league: NhlLeague, world: string | undefined) {
  return league.winterRngVersion === 1 && world ? `nhl-winter-v1-${world}-${league.season + 1}` : undefined;
}

function draftClassFor(league: NhlLeague, world: string | undefined, size: number, command: string) {
  const scope = winterScope(league, world);
  const taken = leagueNames(league);
  if (!scope) return nhlDraftClass(Math.random, size, taken);
  const classKey = `${scope}-class-${command}`;
  let next = 0;
  return nhlDraftClass(keyedRng(classKey), size, taken, () => `${classKey}-${++next}`);
}

function draftSigner(league: NhlLeague, scope: string | undefined) {
  if (scope) return (prospect: NhlProspect) => nhlProspectToPlayer(prospect,
    keyedRng(JSON.stringify([scope, 'sign', prospect.id])), league.ratingModelVersion, `nhl-rookie-${prospect.id}`);
}

function lastDateAdvanceRound(league: NhlLeague, team: string, desk: GmDesk | null) {
  if (desk && nhlStaffOf(desk, league, team).block.poach) return league.round;
  const market = desk ? nhlTradeWindow(league) : null;
  const limit = market?.open ? market.deadlineAfter : NHL_FO_ROUNDS - 1;
  const fixtureCount = Object.keys(league.teams).length * NHL_GAMES_PER_ROUND / 2;
  for (let round = league.round; round <= limit; round += 1) {
    if (league.schedule?.[round - 1]?.length !== fixtureCount
      || !foRoundOpponentProfiles({ ...league, round }, team, 'NHL', NHL_GAMES_PER_ROUND, id => id)) return round - 1;
  }
  return limit;
}

function readLastRound(value: unknown, league: NhlLeague, team: string): LastRound | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<LastRound>;
  const club = league.teams[team];
  const closed = league.champions.some(champion => champion.season === league.season);
  if (!club || row.team !== team || row.season !== league.season || typeof row.round !== 'number'
    || !Number.isInteger(row.round) || row.round < 1 || row.round !== league.round - (closed ? 0 : 1)
    || typeof row.wins !== 'number' || !Number.isInteger(row.wins) || row.wins < 0 || row.wins > club.wins
    || typeof row.losses !== 'number' || !Number.isInteger(row.losses) || row.losses < 0 || row.losses > club.losses
    || typeof row.otLosses !== 'number' || !Number.isInteger(row.otLosses) || row.otLosses < 0 || row.otLosses > club.otLosses
    || !Array.isArray(row.notes) || row.notes.length > 4
    || row.notes.some(line => typeof line !== 'string' || line.length > 640)) return null;
  const reports = Array.isArray(row.reports) && row.reports.length === 1
    && typeof row.reports[0] === 'string' && row.reports[0].length > 0 && row.reports[0].length <= 640 ? row.reports : undefined;
  const record = { team, season: league.season, round: row.round, wins: row.wins, losses: row.losses, otLosses: row.otLosses, notes: row.notes };
  const gameOutcomes = readFoRoundGameOutcomes(row.gameOutcomes, league, team, record);
  const injuryReport = readFoRoundInjuryReceipt(row.injuryReport, 'nhl');
  return { ...record, ...(gameOutcomes ? { gameOutcomes } : {}), ...(injuryReport ? { injuryReport } : {}),
    ...(reports ? { reports } : {}) };
}

function roundHeadlines(row: LastRound): string[] {
  return [`Round ${row.round}: you went ${row.wins}-${row.losses}-${row.otLosses}.`, ...row.notes];
}

function roundNotes(notes: string[]): string[] {
  const visible = notes.slice(0, 4);
  if (visible.some(note => / OVR [+-]1 to \d+\.$/.test(note))) return visible;
  const rating = notes.find(note => / OVR [+-]1 to \d+\.$/.test(note));
  return rating ? [...visible.slice(0, 3), rating] : visible;
}

const DRAFT_PAGE_SIZE = 12;
const DRAFT_SHORTLIST_LIMIT = 3;
type DraftFilter = 'all' | 'shortlist' | NhlProspect['pos'];

function validDraftShortlist(value: unknown, prospects: NhlProspect[] | null): string[] {
  if (!Array.isArray(value) || !prospects) return [];
  const ids = new Set(prospects.map(player => player.id));
  return [...new Set(value.filter((id): id is string => typeof id === 'string' && ids.has(id)))].slice(0, DRAFT_SHORTLIST_LIMIT);
}

interface SaveShape {
  worldId?: string;
  league: NhlLeague; myTeam: string; phase: Phase; titles: number; seasonsPlayed: number;
  draftClass: NhlProspect[] | null; picksLeft: number;
  draftShortlist?: string[];
  draftBatchesLeft?: number;
  /* Round 180. Optional so pre-180 saves keep loading; repaired on load. */
  mandate?: OwnerMandate | null; trust?: number; fired?: boolean;
  /* Round 192. The presser itself is transient (a reload ends the scrum,
     same rule as trade talks), but an ANSWERED tilt and the season's
     headline deal survive, so the next mandate honors what was said. */
  pressTilt?: -1 | 0 | 1; seasonTradeLine?: string | null;
  /* Round 431. Present on a save written from the recap screen, so the recap
     can be drawn again after a reload. Absent on older saves. */
  postseason?: Postseason | null;
  lastRound?: LastRound;
  roundHistory?: FoRoundHistory;
  /* Round 987: the GM desk (src/lib/gmDesk.ts). Absent on every save written
     before it, and on those the board plays exactly as it did until the GM
     opens a desk box. Each block inside is validated alone. */
  gm?: unknown;
}

function ContributorPicker({ league, team, onApply, onAuto, onTrial, onBack }: {
  league: NhlLeague; team: NhlGmTeam; onApply: (value: NhlContributors) => boolean; onAuto: () => boolean;
  onTrial: (goalieId: string, finish: (saved: boolean) => void) => void; onBack: () => void;
}) {
  const effective = nhlContributors(team);
  const [draft, setDraft] = useState<NhlContributors>(() => nhlContributors(team));
  const [receipt, setReceipt] = useState<{ id: number; text: string } | null>(null);
  const [prospectId, setProspectId] = useState('');
  const [trialSaveFailed, setTrialSaveFailed] = useState(false);
  const sequence = useRef(0), back = useRef<HTMLButtonElement>(null), notice = useRef<HTMLDivElement>(null);
  const rosterKey = JSON.stringify(team.players.map(p => [p.id, p.pos, p.out, p.ovr]));
  const savedKey = JSON.stringify(effective);
  useEffect(() => { setDraft(nhlContributors(team)); }, [rosterKey, savedKey]);
  useLayoutEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  useLayoutEffect(() => { if (receipt) notice.current?.focus({ preventScroll: true }); }, [receipt]);
  useEffect(() => {
    if (!receipt) return;
    const timer = setTimeout(() => setReceipt(null), 500);
    return () => clearTimeout(timer);
  }, [receipt]);
  const healthy = team.players.filter(p => p.out === 0);
  const groups = [
    { key: 'forwards' as const, label: 'Forwards', weight: '50%', players: healthy.filter(p => p.pos === 'C' || p.pos === 'W'), cap: 6 },
    { key: 'defense' as const, label: 'Defense', weight: '30%', players: healthy.filter(p => p.pos === 'D'), cap: 4 },
    { key: 'goalie' as const, label: 'Goalie', weight: '20%', players: healthy.filter(p => p.pos === 'G'), cap: 1 },
  ];
  const ids = (value: NhlContributors, key: typeof groups[number]['key']) => key === 'goalie' ? value.goalie === null ? [] : [value.goalie] : value[key];
  const saved = team.contributors;
  const covers = saved ? groups.flatMap(group => {
    const preferred = ids(saved, group.key);
    const injured = team.players.filter(p => p.out > 0 && preferred.includes(p.id));
    if (!injured.length) return [];
    const healthyCover = group.players.filter(p => ids(effective, group.key).includes(p.id) && !preferred.includes(p.id));
    return [{ key: group.key, injured, healthyCover }];
  }) : [];
  const complete = groups.every(group => {
    const chosen = ids(draft, group.key);
    return chosen.length === Math.min(group.cap, group.players.length) && new Set(chosen).size === chosen.length && chosen.every(id => group.players.some(p => p.id === id));
  });
  const changed = groups.some(group => {
    const selected = ids(draft, group.key), current = ids(effective, group.key);
    return selected.length !== current.length || selected.some(id => !current.includes(id));
  });
  const preview = complete ? nhlStrength({ ...team, contributors: draft }) : null;
  const trial = nhlGoalieTrial(league, team.abbr);
  const trialChoices = nhlGoalieTrialChoices(league, team.abbr);
  const prospect = trialChoices?.eligible.find(row => row.player.id === prospectId);
  const saveTrial = (id: string) => {
    onTrial(id, saved => {
      setTrialSaveFailed(!saved);
      if (saved) setProspectId('');
    });
  };
  const toggle = (key: typeof groups[number]['key'], id: string, cap: number) => {
    setDraft(previous => {
      const selected = ids(previous, key);
      if (key === 'goalie') return { ...previous, goalie: id };
      if (selected.includes(id)) return { ...previous, [key]: selected.filter(value => value !== id) };
      if (selected.length >= cap) return previous;
      return { ...previous, [key]: [...selected, id] };
    });
  };
  const commit = (automatic: boolean) => {
    if (!(automatic ? onAuto() : complete && changed && onApply(draft))) return;
    setReceipt({ id: ++sequence.current, text: automatic ? 'Automatic contributors restored.' : 'Simulation contributors applied.' });
  };
  return (
    <section className={contributorsStyles.panel} data-nhl-contributors aria-label="Simulation contributors">
      <button ref={back} type="button" onClick={onBack} className={cn(contributorsStyles.action, 'rounded-lg border border-border px-3 text-xs font-semibold')}>Back to roster</button>
      <h3 className="mt-3 font-bold text-foreground">Simulation contributors</h3>
      <p className="mt-1 text-xs text-muted-foreground">Choose whose ratings feed the simulation. This does not set lines or ice time. Only healthy players can contribute.</p>
      <p className="mt-2 text-xs text-muted-foreground">Select six forwards, four defensemen and one goalie, or every healthy player when a group is thin. Uncheck a selected forward or defenseman before choosing a replacement. Each vacant spot counts as rating 62.</p>
      {covers.length > 0 && <div className="mt-2 space-y-1 text-xs text-muted-foreground">
        {covers.map(({ key, injured, healthyCover }) => (
          <p key={key}>{injured.map(p => p.name).join(', ')} {injured.length === 1 ? 'is' : 'are'} out.
            {healthyCover.length > 0 && ` ${healthyCover.map(p => p.name).join(', ')} ${healthyCover.length === 1 ? 'is' : 'are'} filling in ${key === 'goalie' ? 'at goalie' : key === 'defense' ? 'on defense' : 'at forward'}.`}
          </p>
        ))}
        <p>Saved choices return when healthy. Applying a new selection for a group replaces that group's saved choices.</p>
      </div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {groups.map(group => {
          const selected = ids(draft, group.key), required = Math.min(group.cap, group.players.length);
          return <fieldset key={group.key} className="min-w-0 rounded-lg border border-border p-2" data-nhl-group={group.key}>
            <legend className="px-1 text-xs font-bold">{group.label} {selected.length}/{group.cap} · {group.weight}</legend>
            <div className={contributorsStyles.choices}>
              {[...group.players].sort((a, b) => b.ovr - a.ovr).map(player => {
                const checked = selected.includes(player.id);
                return <label key={player.id} className={contributorsStyles.choice}>
                  <input type={group.key === 'goalie' ? 'radio' : 'checkbox'} name={group.key === 'goalie' ? 'nhl-contributor-goalie' : undefined} checked={checked} disabled={group.key !== 'goalie' && !checked && selected.length >= required} onChange={() => toggle(group.key, player.id, required)} data-nhl-contributor={player.id} />
                  <span className={contributorsStyles.name}>{player.name}<span className="block text-[10px] text-muted-foreground">{player.pos} · rating {player.ovr}</span></span>
                </label>;
              })}
              {group.players.length === 0 && <p className="py-2 text-xs text-muted-foreground">No healthy {group.label.toLowerCase()}.</p>}
            </div>
          </fieldset>;
        })}
      </div>
      <p className="mt-3 text-sm font-semibold" data-nhl-strength-preview>{preview === null ? 'Finish your selection to see its strength.' : `Strength preview ${preview.toFixed(1)} · forwards 50%, defense 30%, goalie 20%`}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" data-nhl-apply onClick={() => commit(false)} disabled={!complete || !changed} className={cn(contributorsStyles.action, 'rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-40')}>Apply contributors</button>
        <button type="button" data-nhl-auto onClick={() => commit(true)} disabled={team.contributors === undefined} className={cn(contributorsStyles.action, 'rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-40')}>Use automatic</button>
      </div>
      <div ref={notice} tabIndex={-1} role="status" className={contributorsStyles.receipt} data-nhl-contributor-feedback>
        {receipt && <span key={receipt.id} className={contributorsStyles.committed}>{receipt.text}</span>}
      </div>
      {(trial || !!trialChoices?.eligible.length) && (
        <section aria-label="Goalie development trial" className="mt-2 space-y-2 rounded-lg border border-border p-3 text-xs">
          <h4 className="font-semibold">Goalie development trial</h4>
          {trial ? (
            <>
              <p aria-live="polite">
                {trial.result?.kind === 'developed' ? `${trial.goalieName} gained 1 OVR after 4 trial starts.`
                  : trial.result ? `${trial.goalieName} finished with ${trial.starts} of 4 trial starts. See Round results.`
                  : `${trial.goalieName} · Rounds ${trial.firstRound} and ${trial.firstRound + 1} · ${trial.starts} of 4 trial starts.`}
              </p>
              {!trial.result && trial.starts === 0 && <button type="button" onClick={() => saveTrial('')}
                className={cn(contributorsStyles.action, 'rounded-lg border border-border px-3 text-xs font-semibold')}>Cancel goalie trial</button>}
            </>
          ) : (
            <>
              <p className="text-muted-foreground">Give a goalie under 23 Games 2 and 4 of the next two rounds. Four trial starts add 1 OVR up to his potential. You can use one trial each season.</p>
              <label className="block font-semibold">Prospect goalie
                <select value={prospectId} onChange={event => setProspectId(event.target.value)}
                  className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-background px-2 font-normal">
                  <option value="">Choose a goalie</option>
                  {trialChoices?.eligible.map(({ player }) => <option key={player.id} value={player.id}>{player.name} · {player.ovr} OVR</option>)}
                </select>
              </label>
              {prospect && <p>Team strength {trialChoices?.usualStrength.toFixed(2)} usual · {prospect.strength.toFixed(2)} for his starts.</p>}
              <button type="button" disabled={!prospect} onClick={() => saveTrial(prospectId)}
                className={cn(contributorsStyles.action, 'rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground disabled:opacity-40')}>Book goalie trial</button>
            </>
          )}
          {trialSaveFailed && <p role="alert" className="text-destructive">The goalie trial could not be saved. Try again.</p>}
        </section>
      )}
    </section>
  );
}

export default function NhlFrontOfficeBoard() {
  const save = useLocalCareerSave(SAVE_KEY);
  return <CareerSaveGate save={save}><NhlFranchise save={save} /></CareerSaveGate>;
}

function NhlFranchise({ save }: { save: LocalCareerSave }) {
  const { confirmed, write: writeSave } = save;
  const worldId = useRef<string>();
  const [phase, setPhase] = useState<Phase>('pick');
  const [saveError, setSaveError] = useState(false);
  /* Round 204: the hub is tiles now, so null means the hub itself and a
     tab key means you have opened that box. Club Manager's Round 74 rule,
     brought to the four GM games. */
  const [tab, setTab] = useState<Tab | null>(null);
  const [throughRound, setThroughRound] = useState<number | null>(null);
  const [dateAdvanceNote, setDateAdvanceNote] = useState<string | null>(null);
  const [myTeam, setMyTeam] = useState('');
  const [league, setLeague] = useState<NhlLeague | null>(null);
  const archivedRounds = useMemo(() => league ? readNhlFoRoundArchive(league) : [], [league]);
  const archivedDrafts = useMemo(() => league ? readNhlDraftArchive(league, worldId.current) : [], [league]);
  const [starting, setStarting] = useState(false), [startError, setStartError] = useState('');
  const startPending = useRef(false), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const [contributorsOpen, setContributorsOpen] = useState(false);
  const contributorsOpener = useRef<HTMLButtonElement>(null), contributorReturn = useRef(false), contributorCommit = useRef<NhlLeague | null>(null);
  useLayoutEffect(() => {
    if (!contributorsOpen && contributorReturn.current) { contributorReturn.current = false; contributorsOpener.current?.focus({ preventScroll: true }); }
  }, [contributorsOpen]);
  const [feed, setFeed] = useState<string[]>([]);
  const lastRound = useRef<LastRound | null>(null);
  const roundHistory = useRef<FoRoundHistory | null>(null);
  /* Round 530: a done deal or a signing slams in at the top of the feed the
     moment it happens. Matched on the line's text, never its index, so the
     moment anything else is prepended it reads as an ordinary row. Transient
     like the reveal, never persisted. */
  const [feedSlam, setFeedSlam] = useState<{ text: string; n: number } | null>(null);
  const [series, setSeries] = useState<NhlSeriesResult[]>([]);
  const [champion, setChampion] = useState('');
  const [draftClass, setDraftClass] = useState<NhlProspect[] | null>(null);
  const [draftFilter, setDraftFilter] = useState<DraftFilter>('all');
  const [draftPage, setDraftPage] = useState(0);
  const [draftShortlist, setDraftShortlist] = useState<string[]>([]);
  const [shortlistSaveFailed, setShortlistSaveFailed] = useState(false);
  const draftList = useRef<HTMLDivElement>(null);
  const shortlistReturn = useRef<HTMLSelectElement>(null);
  /* Round 515: draft night. Transient on the board and never persisted,
     the Round 186 rule for reveals. */
  const [draftNight, setDraftNight] = useState<DraftNight | null>(null);
  const [picksLeft, setPicksLeft] = useState(0);
  const [draftBatchesLeft, setDraftBatchesLeft] = useState<number | null>(null);
  const legacyRecap = useRef<string | null>(null);
  const draftAction = useRef(false);
  useEffect(() => { draftAction.current = false; }, [league, draftClass, picksLeft, draftBatchesLeft]);
  const [tradePartner, setTradePartner] = useState('');
  // Round 82: trade finder
  const [shopOffers, setShopOffers] = useState<FinderOffer[]>([]);
  const [shopTried, setShopTried] = useState(false);
  const [shopFilters, setShopFilters] = useState<FinderFilters>({});
  const [myTradePiece, setMyTradePiece] = useState('');
  /* Round 631: the man whose Waive button has been tapped once. The second
     tap is only offered once the dead money is on screen. Transient. */
  const [cutArmed, setCutArmed] = useState<string | null>(null);
  const [waiverReceipt, setWaiverReceipt] = useState<NhlWaiverReceiptEvent | null>(null);
  const waiverSequence = useRef(0), waiverCommit = useRef<NhlLeague | null>(null);
  const waiverBoard = useRef<HTMLDivElement>(null);
  const rosterRows = useRef<HTMLDivElement>(null);
  const waiverFocus = useRef<{ opener: Element | null; index: number } | null>(null);
  useLayoutEffect(() => {
    const request = waiverFocus.current;
    if (!request) return;
    waiverFocus.current = null;
    const active = document.activeElement;
    if (active !== request.opener && active !== document.body && active?.isConnected) return;
    const rows = rosterRows.current?.children;
    const row = rows?.[Math.min(request.index, rows.length - 1)];
    (row?.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? rosterRows.current)?.focus({ preventScroll: true });
  }, [waiverReceipt]);
  /* Round 190: the live phone call. Transient like the market window:
     never persisted, a reload simply ends the call. */
  const [talks, setTalks] = useState<{ state: TalksState; partner: string; myPieceId: string; wantId: string } | null>(null);
  const [titles, setTitles] = useState(0);
  const [seasonsPlayed, setSeasonsPlayed] = useState(0);
  const [wonNow, setWonNow] = useState(false);
  /* Round 180: the owner upstairs. */
  const [mandate, setMandate] = useState<OwnerMandate | null>(null);
  const [trust, setTrust] = useState(FO_TRUST_START);
  const [fired, setFired] = useState(false);
  const [gradeLine, setGradeLine] = useState<string | null>(null);
  /* Round 1561: the recap's GM XP line, transient like the presser (a reload shows none), and the club he has just
     taken a seat at (the arrival recap brings its top onto the screen once, keyed to the club). Never saved. */
  const [xpLine, setXpLine] = useState<string | null>(null);
  const [landedAt, setLandedAt] = useState<string | null>(null);
  /* Round 192: the room. Presser transient; tilt and trade line persist. */
  const [presser, setPresser] = useState<GmPresser | null>(null);
  const [pressTilt, setPressTilt] = useState<-1 | 0 | 1>(0);
  const [seasonTradeLine, setSeasonTradeLine] = useState<string | null>(null);
  /* Round 987: the GM desk. null is a save the desk has never been opened on. */
  const [gm, setGmState] = useState<GmDesk | null>(null);
  /* Every save reads the desk from here, so a handler that has just changed
     it saves the new one without touching any of the board's persist calls. */
  const gmLive = useRef<GmDesk | null>(null);
  const setGm = (d: GmDesk | null) => { gmLive.current = d; setGmState(d); };
  const [gmOpen, setGmOpen] = useState<string | null>(null);

  /* Round 1561: the career kit (nhlCareerKit.ts), null until it has arrived, asked for when a screen needs it and at
     no other time (the shared hook, the NFL board's rule): the recap and the fired screen, a press conference to
     answer, a career box opened, and the last round of the season, so the verdict's code is here before the press
     that closes the season (that press waits for it: closeWaits). A new front office fetches it with its ratings
     (start). A season being played, the draft and the pick screen never ask. The two career landings ('out' and the
     club he took) bring their top onto the screen. */
  const careerBoxOpen = gmPanelFor(GM_CAREER_PANELS, gmOpen) !== null;
  const careerKit = useGmCareerKit(nhlCareerKitLoader, {
    phase,
    presser: presser !== null,
    boxOpen: careerBoxOpen,
    lastPeriod: !!league && league.round >= NHL_FO_ROUNDS,
  }, { phase, landedAt });
  const { kit, failed: kitFailed, retry: retryKit, revealRef: careerRevealRef } = careerKit;
  const closeWaits = careerKit.waits;

  useGameCompletion('nhl-front-office', wonNow, titles * 100 + seasonsPlayed * 5);

  /* Round 180: rank my roster against the league and let ownership set the ask. */
  const mandateFor = (lg: NhlLeague, team: string, defendingChamp: boolean, tilt: -1 | 0 | 1 = 0): OwnerMandate => {
    const strengths = Object.fromEntries(Object.entries(lg.teams).map(([a, tm]) => [a, nhlStrength(tm)]));
    return buildOwnerMandate(strengthRank(strengths, team), Object.keys(lg.teams).length, defendingChamp, NHL_WORDS, lg.season, tilt);
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      confirmed.current = raw;
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!isFrontOfficeSave(parsed, 'NHL', NHL_FO_ROUNDS)) { setSaveError(true); return; }
      const s = parsed as SaveShape;
      if ([s.league.regularRngVersion, s.league.postseasonRngVersion, s.league.winterRngVersion].some(version => version !== undefined
        && (version !== 1 || !s.worldId))) {
        setSaveError(true);
        return;
      }
      const capital = nhlDraftCapital(s.league.teams[s.myTeam]);
      const legacyFinished = s.draftBatchesLeft === undefined && s.phase === 'draft' && s.picksLeft === 0
        && s.league.round === 1 && s.league.champions.some(c => c.season === s.league.season - 1);
      if (capital == null || (s.picksLeft ?? 0) > NHL_TEAMS.length * 2
        || (s.phase === 'draft' && !Number.isInteger(s.picksLeft))
        || (s.phase === 'draft' && s.league.round !== NHL_FO_ROUNDS && !legacyFinished)
        || (s.draftBatchesLeft !== undefined && (!Number.isInteger(s.draftBatchesLeft) || s.draftBatchesLeft < 0 || s.draftBatchesLeft > 2
          || (s.phase === 'draft' && s.picksLeft === 0 && s.draftBatchesLeft === 0)))) { setSaveError(true); return; }
      /* Round 568: FIRST, above every setState below, because everything
         past this line reads the league by id and a save written before the
         id fix can hold two men under one. The draft class is passed too: it
         is minted from the same counter, so it shares the id space. */
      ensureNhlLeagueIds(s.league, s.draftClass);
      if (s.league.teams[s.myTeam]) repairNhlContributors(s.league.teams[s.myTeam]);
      if (s.league.goalieTrial && !nhlGoalieTrial(s.league, s.myTeam)) delete s.league.goalieTrial;
      worldId.current = s.worldId;
      setLeague({ ...s.league, inSeasonRatings: true }); setMyTeam(s.myTeam);
      lastRound.current = readLastRound(s.lastRound, s.league, s.myTeam);
      roundHistory.current = readFoRoundHistory(s.roundHistory, s.league, s.myTeam, NHL_FO_ROUNDS, 'overtime', 'nhl');
      if (lastRound.current) setFeed(roundHeadlines(lastRound.current));
      setTitles(s.titles ?? 0); setSeasonsPlayed(s.seasonsPlayed ?? 0);
      setDraftClass(s.draftClass ?? null); setPicksLeft(s.picksLeft ?? 0);
      setDraftShortlist(s.phase === 'draft' && s.picksLeft > 0 && capital > 0 && !s.fired
        ? validDraftShortlist(s.draftShortlist, s.draftClass) : []);
      setDraftBatchesLeft(s.draftBatchesLeft ?? null);
      /* Round 180, repair-on-load: a pre-180 save gets an owner today. */
      setMandate(s.mandate ?? mandateFor(s.league, s.myTeam, false));
      setTrust(s.trust ?? FO_TRUST_START);
      setFired(s.fired ?? false);
      setPressTilt(s.pressTilt ?? 0);
      setSeasonTradeLine(s.seasonTradeLine ?? null);
      /* Round 987: no `gm` on the save means the desk stays off until it is opened. */
      setGm(s.gm === undefined ? null : readGmDesk(s.gm));
      /* Round 431: a reload on the recap screen used to replay the season.
         The save carried phase 'recap' with the league still at the final
         round and no postseason, this effect mapped it back to 'hub', the
         play box offered the final stretch again, and one click ran it and
         the whole postseason a second time on a season that was already
         closed: seasonsPlayed and titles advanced twice, every team played
         an extra round of games, and the mandate was graded twice. The save
         now carries the postseason, so the recap is simply drawn again. A
         save from before this round has nothing to draw, so it opens on the
         draft, which is where the recap's only button leads. */
      if (s.postseason) { setSeries(s.postseason.series); setChampion(s.postseason.champion); setGradeLine(s.postseason.gradeLine ?? null); }
      if (!s.fired && s.phase === 'recap' && !s.postseason) legacyRecap.current = raw;
      if (s.fired) setPhase('fired');
      else if (s.phase !== 'recap') setPhase(s.phase);
      else if (s.postseason) setPhase('recap');
      else openDraft(s.league, s.myTeam, s);
    } catch { setSaveError(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persist = useCallback((patch: Partial<SaveShape>, lg: NhlLeague | null, team: string,
    finish?: (saved: boolean) => void, played?: PlayedRounds, retainOnFailure = false) => {
    try {
      if (!lg) { finish?.(false); return; }
      const result = readLastRound(played?.result ?? lastRound.current, lg, team);
      const history = readFoRoundHistory(played?.history ?? roundHistory.current, lg, team, NHL_FO_ROUNDS, 'overtime', 'nhl');
      const canPin = (patch.phase ?? phase) === 'draft' && (patch.picksLeft ?? picksLeft) > 0;
      const shortlist = canPin ? validDraftShortlist(patch.draftShortlist ?? draftShortlist, patch.draftClass === undefined ? draftClass : patch.draftClass) : [];
      const bytes = JSON.stringify({
        ...(worldId.current === undefined ? {} : { worldId: worldId.current }),
        league: lg, myTeam: team, phase, titles, seasonsPlayed, draftClass, picksLeft,
        ...(draftBatchesLeft !== null ? { draftBatchesLeft } : {}),
        mandate, trust, fired, pressTilt, seasonTradeLine,
        postseason: champion ? { series, champion, gradeLine } : null,
        ...(gmLive.current ? { gm: gmLive.current } : {}), ...patch, lastRound: result ?? undefined, roundHistory: history ?? undefined,
        draftShortlist: shortlist.length ? shortlist : undefined,
      } satisfies SaveShape);
      const legacy = legacyRecap.current;
      writeSave(bytes, {
        ...(legacy !== null ? {
          prepare: current => keepFrontOfficeRecap('/nhl-front-office', legacy, current),
          failureMessage: 'Your season recap is still saved. Keep this page open and retry saving the draft.',
        } : { retry: played !== undefined || retainOnFailure || !finish }),
        finish: result => {
          if (result === 'written') legacyRecap.current = null;
          finish?.(result === 'written');
        },
      });
    } catch { finish?.(false); }
  }, [phase, titles, seasonsPlayed, draftClass, picksLeft, draftBatchesLeft, mandate, trust, fired, pressTilt, seasonTradeLine, champion, series, gradeLine, draftShortlist, writeSave]);

  const label = (abbr: string) => {
    const t = NHL_TEAM_MAP.get(abbr);
    return t ? `${t.city} ${t.name}` : abbr;
  };

  const start = async (abbr: string) => {
    if (startPending.current) return;
    startPending.current = true; setStarting(true); setStartError('');
    try {
    /* Round 1561: and the career kit beside the ratings, fetched in parallel: his record opens on the day he takes
       the club, at its tier (hostNewSeat below). A failed fetch of either is the line below and starts nothing. */
    const [{ NHL_OPENING_RATINGS }, k] = await Promise.all([import('@/data/nhlOpeningRatings'), nhlCareerKitLoader.load()]);
    if (!alive.current) return;
    careerKit.arrived(k);
    const { hostNewSeat, hostSeatTeams, leagueTiers, nhlDeskHost } = k;
    const lg = initNhlLeague(Math.random, NHL_OPENING_RATINGS);
    lg.regularCalendar = createFoRegularCalendar('nhl', lg.season);
    lg.roundGoals = { v: 1, season: lg.season, team: abbr, rounds: [] };
    lg.playoffGoalScoring = 1;
    worldId.current = newSimulationWorldId();
    if (lg.regularCalendar) {
      lg.regularRngVersion = 1;
      lg.postseasonRngVersion = 1;
      lg.winterRngVersion = 1;
    }
    lg.inSeasonRatings = true;
    setSaveError(false);
    const m = mandateFor(lg, abbr, false);
    setLeague(lg); setMyTeam(abbr); setPhase('hub'); setTab(null);
    setThroughRound(null); setDateAdvanceNote(null);
    lastRound.current = null;
    roundHistory.current = null;
    setWaiverReceipt(null);
    setFeed([
      `Welcome to the ${label(abbr)} front office. The ${lg.season}-${(lg.season + 1) % 100} season drops the puck now.`,
      `🏛️ The ownership mandate: ${m.text}`,
    ]);
    setChampion(''); setSeries([]); setTitles(0); setSeasonsPlayed(0);
    setMandate(m); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null);
    /* Round 192: the introduction presser. First day, full room. */
    setPresser(buildGmPresser(NHL_WORDS, {
      justHired: true, teamLabel: label(abbr), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed: 0,
    }));
    setPressTilt(0); setSeasonTradeLine(null);
    /* Round 987: a new front office opens with the desk on. Only a save from
       before it waits for the GM to open a desk box. */
    const desk = openNhlDesk(lg, abbr);
    setGm(desk); setGmOpen(null);
    /* Round 1561: and his record from the first day, so the Career box knows the tier he took over at (only a record
       built from an older save leaves the tier off). */
    setGm(withGmBlock(desk, GM_HOST_KEYS.seat, hostNewSeat(abbr, leagueTiers(hostSeatTeams(nhlDeskHost, lg, label)).get(abbr) ?? 4, lg.season)));
    setXpLine(null); setLandedAt(null);
    persist({ phase: 'hub', titles: 0, seasonsPlayed: 0, mandate: m, trust: FO_TRUST_START, fired: false, pressTilt: 0, seasonTradeLine: null }, lg, abbr);
    } catch {
      /* Round 1561 (closing check, finding 12): either fetch fails here, the ratings or the career kit, so the line names
         neither */
      if (alive.current) setStartError('We could not load the new front office. Try your team again. Your existing save is unchanged.');
    } finally {
      startPending.current = false;
      if (alive.current) setStarting(false);
    }
  };

  /* Round 192: one answer, three registers. Trust moves now, the tilt
     waits for the next mandate build. */
  const answerPress = (i: 0 | 1 | 2) => {
    if (!presser || !league) return;
    /* Round 1561: a presser is only ever built by a path that already holds the kit (a start, a close, a seat taken),
       so this guard never turns an answer away in play. Media eases a gamble's odds (the same option when he has no
       point or it does not gamble); one draw either way, as before. */
    if (!kit) return;
    const { hostPressOption, hostXpEffects } = kit;
    const res = applyGmPressChoice(trust, hostPressOption(presser.options[i], hostXpEffects(gm, 'nhl')), Math.random);
    setTrust(res.trust);
    setPressTilt(res.tilt);
    setFeed(f => [res.line, ...f].slice(0, 6));
    setPresser(null);
    persist({ trust: res.trust, pressTilt: res.tilt }, league, myTeam);
  };

  /* Round 530: the feed ticks in a row at a time. Rows are keyed on the
     period stamp plus their index, so a new round remounts them and they
     re-animate, while a re-render for anything else leaves them still. The
     slam row carries its own key, so a deal landing remounts that one row
     and nothing under it moves. The rows land on the kit's stagger from
     0.2s, so the feed reads before the tiles under it settle. */
  const feedRows = (lines: string[], stamp: string) => lines.map((n, i) => {
    const slamKey = feedSlam && i === 0 && feedSlam.text === n ? `slam:${feedSlam.n}` : null;
    return (
      <p
        key={slamKey ?? `${stamp}:${i}`}
        className={slamKey ? 'cm-slam font-semibold text-foreground' : 'cm-tick-in'}
        style={{ animationDelay: slamKey ? '0s' : revealDelay(i, 0.2) }}
      >
        {n}
      </p>
    );
  });
  const slamFeed = (line: string) => {
    setFeed(f => [line, ...f].slice(0, 6));
    setFeedSlam(s => ({ text: line, n: (s?.n ?? 0) + 1 }));
  };

  const my = league?.teams[myTeam];
  /* Round 987: with the desk on, the grade the draft board shows is your
     scouting director's read (his level sets the miss); the CPU clubs keep
     the engine's own. */
  const scoutLevel = gm && league ? gmStaffLevel(nhlStaffOf(gm, league, myTeam).block, 'scouting') : null;
  const gradeOf = (pr: NhlProspect): number => scoutLevel !== null && league
    ? nhlScoutRead(pr, myTeam, league.season, scoutLevel)
    : pr.grade;

  const playRounds = (target?: number) => {
    if (!league || !my || my.players.length > NHL_ROSTER_MAX) return;
    if (target !== undefined && (save.status !== 'idle' || !Number.isInteger(target) || target <= league.round
      || target > lastDateAdvanceRound(league, myTeam, gm)
      || !readFoRegularCalendar(league.regularCalendar, 'nhl', league.season))) return;
    /* Round 195: a played round counts as playing TODAY, the same per-session mark
       Club Manager has had since Round 157. Unscored on purpose: the
       scored completion stays the title. */
    if (target === undefined) recordActivity('/nhl-front-office');
    /* Round 431: a season's postseason runs once. The record carries an entry
       for this season the moment its playoffs are played, so a league that
       already has one is a closed season being clicked again, and the answer
       is to do nothing rather than play an extra round. */
    if (league.champions.some(c => c.season === league.season)) return;
    /* Round 1561: the close is the career kit's. The final round's button waits for it (closeWaits), so this is the
       belt: nothing is copied or drawn until it is here. */
    if (league.round >= NHL_FO_ROUNDS && !kit) return;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const regular = lg.round < NHL_FO_ROUNDS;
    const seededWorld = regular && lg.regularRngVersion === 1 ? worldId.current : undefined;
    let nextGm = gm;
    /* Round 987: with the desk on, the staff's edge and the trainer ride on
       the round; with it off the round is called exactly as before. */
    const prepareRound = (prior: LastRound | null, history: FoRoundHistory | null): PlayedRounds => {
      const rng = seededWorld
        ? keyedRng(JSON.stringify(['nhl-front-office', 'regular-round', 1, seededWorld, lg.season, lg.round]))
        : Math.random;
      const marketWasOpen = regular && nextGm && nhlTradeWindow(lg).open;
      const openingRatings = new Map(lg.teams[myTeam].players.map(player => [player.id, player.ovr]));
      const report = simNhlRound(lg, myTeam, rng, {
        ...(nextGm ? nhlDeskRoundOptions(nextGm, lg, myTeam) : undefined), recordGameOutcomes: true, recordInjuries: true,
      });
      const changes = foRatingChanges(lg.teams[myTeam].players, openingRatings);
      nhlAiMoves(lg, myTeam, rng);
      const tick = nextGm ? nhlDeskAfterRound(nextGm, lg, myTeam) : null;
      if (tick) nextGm = tick.desk;
      const news = [...(tick?.line ? [tick.line] : []), ...report.notes];
      const result: LastRound = { team: myTeam, season: lg.season, round: lg.round, wins: report.myWins,
        losses: report.myLosses, otLosses: report.myOtLosses, notes: roundNotes(news),
        ...(report.gameOutcomes ? { gameOutcomes: report.gameOutcomes } : {}),
        ...(report.injuryReport ? { injuryReport: report.injuryReport } : {}),
        ...(report.goalieTrialLine ? { reports: [report.goalieTrialLine] } : {}) };
      if (regular) lg.round += 1;
      if (marketWasOpen && !nhlTradeWindow(lg).open) {
        result.notes = roundNotes(['🔒 The trade deadline has passed. Deals open again once the season is over.', ...news]);
      }
      return { result, history: appendFoRoundHistory(history, prior, result, changes) };
    };
    let played = prepareRound(lastRound.current, roundHistory.current);
    const keepRound = () => {
      lastRound.current = played.result;
      roundHistory.current = played.history;
    };
    if (target !== undefined) {
      const staffOffer = () => nextGm && nhlStaffOf(nextGm, lg, myTeam).block.poach;
      while (lg.round <= target && !played.result.injuryReport && !staffOffer()) {
        played = prepareRound(played.result, played.history);
      }
      persist(nextGm ? { gm: nextGm } : {}, lg, myTeam, saved => {
        if (!saved) return;
        keepRound();
        if (nextGm !== gm) setGm(nextGm);
        setLeague(lg);
        setFeed(roundHeadlines(played.result)); setFeedSlam(null);
        setThroughRound(null);
        setDateAdvanceNote(played.result.round < target
          ? `Stopped after Round ${played.result.round} for ${staffOffer() ? 'a staff offer' : 'an injury'}.` : null);
        recordActivity('/nhl-front-office');
      }, played);
      return;
    }
    setThroughRound(null);
    setDateAdvanceNote(null);
    const { result } = played;
    if (nextGm !== gm) setGm(nextGm);
    if (!regular) {
      const postseasonRng = lg.postseasonRngVersion === 1 && worldId.current
        ? keyedRng(JSON.stringify(['nhl-front-office', 'postseason', 1, worldId.current, lg.season]))
        : Math.random;
      const { series: sr, champion: champ } = runNhlFoPlayoffs(lg, postseasonRng, nextGm ? nhlDeskEdges(nextGm, lg, myTeam) : undefined);
      lg.champions.push({ season: lg.season, team: champ });
      setSeries(sr);
      setChampion(champ);
      const won = champ === myTeam;
      setWonNow(won);
      const nt = titles + (won ? 1 : 0);
      const ns = seasonsPlayed + 1;
      setTitles(nt); setSeasonsPlayed(ns);
      /* Round 180: ownership grades the season against the mandate. */
      let newTrust = trust, nowFired = fired;
      let gradeResult: ReturnType<typeof gradeSeason>['result'] | null = null;
      let gradeVerdict: string | null = null;
      setXpLine(null);
      if (mandate && kit) {
        /* Round 1561: the verdict through the desk host, as the NFL's close. With the desk off it is gradeSeason then
           applyMandateResult over the same grade (nhlOutcome is the grade's one reader), the two calls this board made;
           with it on the season is also recorded once on his record and pays its GM XP. The counters handed in are the
           ones from before this season (the host's contract), and the desk is the one after the round's tick. */
        const { hostSeasonVerdict, hostXpRecapLine, nhlDeskHost, nhlOutcome } = kit;
        const v = hostSeasonVerdict(nhlDeskHost, lg, {
          team: myTeam, mandate, trust, fired, outcome: nhlOutcome(lg, myTeam, sr, champ), desk: nextGm, seasonsPlayed, titles,
        });
        const grade = v.grade!;
        newTrust = v.trust; nowFired = v.fired;
        gradeResult = grade.result;
        setTrust(v.trust); setFired(v.fired); setGradeLine(grade.verdict);
        gradeVerdict = grade.verdict;
        if (v.desk && v.desk !== nextGm) setGm(v.desk);
        /* the review's finding 6 on the NFL: a season that paid nothing prints no XP line */
        setXpLine(v.desk && v.award && v.award.total > 0 ? hostXpRecapLine({ award: v.award, levelAfter: v.levelAfter, desk: v.desk }, NHL_XP_LIVE) : null);
      }
      /* Round 192: the room reacts to the season that actually happened.
         A fired GM gets no presser, and a quiet, mandate-met, no-news
         summer gets provably nothing. */
      setPresser(buildGmPresser(NHL_WORDS, {
        justHired: false, teamLabel: label(myTeam), fired: nowFired, wonTitle: won,
        gradeResult, tradeLine: seasonTradeLine, seasonsPlayed: ns,
      }));
      setPhase('recap');
      setLeague(lg);
      keepRound();
      setFeed(roundHeadlines(result)); setFeedSlam(null);
      persist({ phase: nowFired ? 'fired' : 'recap', titles: nt, seasonsPlayed: ns, trust: newTrust, fired: nowFired, postseason: { series: sr, champion: champ, gradeLine: gradeVerdict } }, lg, myTeam);
      return;
    }
    keepRound();
    setLeague(lg);
    setFeed(roundHeadlines(result)); setFeedSlam(null);
    persist({}, lg, myTeam);
  };

  const commitDraft = (patch: Partial<SaveShape>, lg: NhlLeague, team: string, show: () => void) => {
    if (winterScope(lg, worldId.current)) {
      persist(patch, lg, team, saved => { if (saved) show(); }, undefined, true);
    } else {
      show();
      persist(patch, lg, team);
    }
  };

  /* Round 431: the step after the recap, a draft class for the season just
     closed. Shared by the recap's button and by the restore of an older save
     written on the recap screen, which has no postseason to draw. That restore
     passes the save's own fields as the patch, because persist's closure still
     holds the first render's defaults while the load effect runs. */
  const openDraft = (lg: NhlLeague, team: string, patch: Partial<SaveShape> = {}) => {
    if (draftAction.current) return;
    const count = nhlDraftCapital(lg.teams[team]);
    if (count == null) { setSaveError(true); return; }
    draftAction.current = true;
    const cls = draftClassFor(lg, worldId.current, Math.max(24, count + 10), 'opening');
    commitDraft({ ...patch, phase: 'draft', draftClass: cls, picksLeft: count, draftBatchesLeft: 2, draftShortlist: [] }, lg, team, () => {
      setDraftClass(cls); setPicksLeft(count); setDraftBatchesLeft(2); setDraftNight(null); setPhase('draft');
      setDraftFilter('all'); setDraftPage(0); setDraftShortlist([]); setShortlistSaveFailed(false);
    });
  };

  const startDraft = () => {
    if (!league) return;
    openDraft(league, myTeam);
  };

  const toggleDraftShortlist = (id: string) => {
    if (draftAction.current || !league || !draftClass?.some(player => player.id === id) || picksLeft <= 0) return;
    const next = draftShortlist.includes(id) ? draftShortlist.filter(held => held !== id) : [...draftShortlist, id];
    if (next.length > DRAFT_SHORTLIST_LIMIT) return;
    persist({ draftShortlist: next }, league, myTeam, saved => {
      setShortlistSaveFailed(!saved);
      if (!saved) return;
      setDraftShortlist(next);
      if (draftFilter === 'shortlist' && !next.includes(id)) shortlistReturn.current?.focus({ preventScroll: true });
    });
  };

  const draftPick = (id: string) => {
    if (!league || !draftClass || picksLeft <= 0 || draftAction.current) return;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const pr = draftClass.find(p => p.id === id);
    if (!pr) return;
    const mine = lg.teams[myTeam];
    if (draftBatchesLeft === null && mine.picks.length > picksLeft) mine.picks = mine.picks.slice(-picksLeft);
    const scope = winterScope(lg, worldId.current);
    const ownRights = scope ? snapshotNhlDraftRights(lg, [myTeam]) : undefined;
    const pickRound = mine.picks[0];
    if (!nhlConsumeDraftPick(mine)) return;
    draftAction.current = true;
    const sign = draftSigner(lg, scope);
    const drafted = sign ? sign(pr) : nhlProspectToPlayer(pr, Math.random, lg.ratingModelVersion);
    /* Round 987: with the desk on he signs the rules' entry level deal. */
    if (gm) nhlSignDraftee(drafted);
    mine.players.push(drafted);
    const signings = ownRights ? recordNhlDraftSignings(lg, [{ team: myTeam, prospect: pr, player: drafted }], ownRights) : undefined;
    /* Round 987: the re-sign desk learns he is a draft pick on an entry level
       deal, so he comes up restricted when it runs out. */
    const deskNow = gm ? nhlNoteArrivals(gm, lg, myTeam, [drafted.id], 'draft', pickRound) : null;
    if (deskNow && !scope) setGm(deskNow);
    const remaining = draftClass.filter(p => p.id !== id);
    /* Round 515: the rival picks were applied and thrown away, so real
       decisions the engine made happened where nobody could see them.
       Captured here for the reveal, from the same objects the engine used. */
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    const beforeBatches = draftBatchesLeft ?? Math.min(2, picksLeft);
    const nextPicks = Math.min(picksLeft - 1, mine.picks.length);
    const batchCount = nextPicks === 0 ? beforeBatches : Math.min(1, beforeBatches);
    let aiRemaining = remaining;
    for (let batch = 0; batch < batchCount; batch++) {
      const order = nhlFoStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const rights = signings ? snapshotNhlDraftRights(lg, order) : undefined;
      const aiDraft = nhlAiDraftPicks(lg, aiRemaining, order, Math.random, sign);
      aiRemaining = aiDraft.remaining;
      if (signings && rights) signings.push(...recordNhlDraftSignings(lg, aiDraft.picks, rights));
      for (const { team, prospect } of aiDraft.picks) {
        rivalPicks.push({ team, playerName: prospect.name, pos: String(prospect.pos), grade: gradeOf(prospect) });
      }
    }
    if (signings) appendNhlDraftArchive(lg, worldId.current, signings);
    const nextClass = aiRemaining;
    /* Round 530: every pick builds its reveal, the last one included. Round
       519 had named the final pick as not narrated: it left for the hub in
       this same handler, so its card never reached a render. The screen now
       stays on the draft after the last pick (no setPhase below) and leaves
       when the player presses Continue under the card. The offseason still
       runs right here, in the same order, drawing the same randomness. */
    const night = buildDraftNight(
      { team: myTeam, playerName: pr.name, pos: String(pr.pos), grade: gradeOf(pr) },
      rivalPicks,
    );
    const shortlist = validDraftShortlist(draftShortlist, nextClass);
    const showPick = () => {
      setDraftNight(night);
      setDraftShortlist(shortlist);
      setDraftClass(nextClass); setPicksLeft(nextPicks); setDraftBatchesLeft(beforeBatches - batchCount);
      setFeed(f => [`📥 Drafted ${pr.name} (${pr.pos}), true rating ${pr.trueOvr} vs scouted ${gradeOf(pr)}.`, ...f].slice(0, 6));
    };
    if (nextPicks <= 0) {
      if (!scope) showPick();
      finishDraft(lg, deskNow, scope ? showPick : undefined);
      return;
    }
    commitDraft({ draftClass: nextClass, picksLeft: nextPicks, draftBatchesLeft: beforeBatches - batchCount, draftShortlist: shortlist,
      ...(deskNow ? { gm: deskNow } : {}) }, lg, myTeam, () => {
      showPick();
      if (deskNow && scope) setGm(deskNow);
      setLeague(lg);
    });
  };

  const finishDraft = (lg: NhlLeague, deskNow: GmDesk | null = gm, showPick?: () => void) => {
      /* Round 987: with the desk on, the summer runs through the re-sign
         desk: nobody of yours leaves on the engine's coin flip. */
      const roundArchive = archiveNhlFoRounds(lg, myTeam, roundHistory.current, lastRound.current, champion ? { series, champion } : undefined);
      const scope = winterScope(lg, worldId.current);
      const rng = scope ? keyedRng(`${scope}-rollover`) : Math.random;
      let reserve = 0;
      const mintReserveId = scope ? () => `${scope}-reserve-${++reserve}` : undefined;
      let notes: string[];
      let deskAfter = deskNow;
      if (deskNow) {
        const summer = nhlDeskOffseason(lg, deskNow, myTeam, rng, mintReserveId);
        if (!summer.ok) {
          if (scope) draftAction.current = false;
          setFeed(f => [...summer.lines, ...f].slice(0, 6));
          return;
        }
        deskAfter = summer.desk;
        notes = [...summer.lines, ...summer.notes];
      } else notes = nhlOffseason(lg, rng, myTeam, mintReserveId ? { mintReserveId } : undefined);
      lg.regularCalendar = createFoRegularCalendar('nhl', lg.season);
      if (lg.roundGoals?.v === 1) lg.roundGoals = { v: 1, season: lg.season, team: myTeam, rounds: [] };
      if (roundArchive) lg.roundArchive = roundArchive;
      /* Round 180: ownership re-reads the roster and sets next season's ask. */
      /* Round 192: what you said at the podium tilts the ask, then the
         tilt is spent. */
      /* Round 1561: the ask he was shown is the ask he is graded on. The summer after he takes another club's seat
         keeps the offer's ask (built for this new season); on every other path the stored one is a season old and the
         ask built here stands, as before. */
      const m = hostSummerMandate(mandate, mandateFor(lg, myTeam, champion === myTeam, pressTilt), lg.season);
      const news = [
        `🏛️ The new mandate: ${m.text}`,
        ...(pressTilt === 1 ? ['🎙️ Your season-end answer raised the bar upstairs.']
          : pressTilt === -1 ? ['🎙️ Your ask for patience was heard. The bar sits softer.'] : []),
        ...notes,
      ].slice(0, 6);
      /* Round 530: the phase stays 'draft' so the last pick's card is seen;
         leaveDraft moves it on. The save says 'hub' as it always did, so a
         reload skips the reveal and opens where it opened before. */
      commitDraft({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0, mandate: m, pressTilt: 0,
        seasonTradeLine: null, postseason: null, ...(deskAfter ? { gm: deskAfter } : {}) }, lg, myTeam, () => {
        showPick?.();
        if (deskAfter) setGm(deskAfter);
        setWaiverReceipt(null);
        setMandate(m); setFeed(news);
        setPressTilt(0); setSeasonTradeLine(null);
        lastRound.current = null;
        roundHistory.current = null;
        setSeries([]); setChampion(''); setWonNow(false);
        setFeedSlam(null); setTab(null);
        setLeague(lg);
        setPicksLeft(0); setDraftBatchesLeft(0); setDraftShortlist([]);
      });
  };

  const draftWithoutPicks = () => {
    if (!league || !draftClass || (picksLeft > 0 && league.teams[myTeam].picks.length > 0) || draftAction.current) return;
    draftAction.current = true;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    if (draftBatchesLeft === null && picksLeft === 0 && lg.round === 1 && lg.champions.some(c => c.season === lg.season - 1)) {
      setDraftBatchesLeft(0);
      persist({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0 }, lg, myTeam);
      leaveDraft();
      return;
    }
    if (draftBatchesLeft === null && picksLeft === 0) lg.teams[myTeam].picks = [];
    const batches = draftBatchesLeft ?? Math.min(2, picksLeft);
    const scope = winterScope(lg, worldId.current);
    const sign = draftSigner(lg, scope);
    const signings: NhlDraftSigning[] | undefined = scope ? [] : undefined;
    let remaining = draftClass;
    const rivalPicks: { team: string; playerName: string; pos: string; grade: number }[] = [];
    for (let batch = 0; batch < batches; batch++) {
      const order = nhlFoStandings(lg).map(t => t.abbr).reverse().filter(a => a !== myTeam);
      const rights = signings ? snapshotNhlDraftRights(lg, order) : undefined;
      const resolved = nhlAiDraftPicks(lg, remaining, order, Math.random, sign);
      remaining = resolved.remaining;
      if (signings && rights) signings.push(...recordNhlDraftSignings(lg, resolved.picks, rights));
      rivalPicks.push(...resolved.picks.map(({ team, prospect }) => ({ team, playerName: prospect.name, pos: String(prospect.pos), grade: gradeOf(prospect) })));
    }
    if (signings) appendNhlDraftArchive(lg, worldId.current, signings);
    const night = buildDraftNight(null, rivalPicks);
    const showDraft = () => { setDraftClass(remaining); setDraftNight(night); };
    if (!scope) showDraft();
    finishDraft(lg, gm, scope ? showDraft : undefined);
  };

  const replaceDraftBoard = () => {
    if (!league || !draftClass || draftClass.length > 0 || picksLeft <= 0 || draftAction.current) return;
    draftAction.current = true;
    const batches = draftBatchesLeft ?? Math.min(2, picksLeft);
    const cls = draftClassFor(league, worldId.current, Math.max(24, picksLeft + 10), `replacement-${picksLeft}-${batches}`);
    commitDraft({ draftClass: cls, draftShortlist: [] }, league, myTeam, () => {
      setDraftClass(cls); setDraftFilter('all'); setDraftPage(0); setDraftShortlist([]);
    });
  };

  /* Round 530: the Continue button under the final pick's card. Nothing to
     persist: the last pick already wrote the hub. */
  const leaveDraft = () => {
    if (draftBatchesLeft === null && picksLeft === 0 && league?.round === 1) {
      if (draftAction.current) return;
      draftAction.current = true;
      persist({ phase: 'hub', draftClass: null, picksLeft: 0, draftBatchesLeft: 0 }, league, myTeam);
    }
    setPhase('hub');
    setTab(null);
  };

  const doRelease = (pid: string) => {
    if (!league || waiverCommit.current === league) return;
    setCutArmed(null);
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const team = lg.teams[myTeam], player = team.players.find(p => p.id === pid);
    if (!player) return;
    const rosterBefore = team.players.length, capBefore = nhlCapRoom(team, lg.cap);
    if (nhlRelease(team, lg.freeAgents, pid, lg.ratingModelVersion)) {
      waiverCommit.current = league;
      const rows = Array.from(rosterRows.current?.children ?? []);
      waiverFocus.current = { opener: document.activeElement, index: Math.max(0, rows.findIndex(row => (row as HTMLElement).dataset.rosterRow === pid)) };
      setLeague(lg); persist({}, lg, myTeam);
      setWaiverReceipt({ id: ++waiverSequence.current, playerName: player.name,
        rosterBefore, rosterAfter: team.players.length, capBefore, capAfter: nhlCapRoom(team, lg.cap),
        deadMoneyAfter: deadCapUsed(team) });
    }
  };
  const changeContributors = (value: NhlContributors | null): boolean => {
    if (!league || contributorCommit.current === league) return false;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const changed = value === null ? nhlResetContributors(lg.teams[myTeam]) : nhlSetContributors(lg.teams[myTeam], value);
    if (!changed) return false;
    contributorCommit.current = league;
    setLeague(lg); persist({}, lg, myTeam);
    return true;
  };
  const changeGoalieTrial = (goalieId: string, finish: (saved: boolean) => void) => {
    if (!league || contributorCommit.current === league) { finish(false); return; }
    const next = setNhlGoalieTrial(league, myTeam, goalieId);
    if (next === league) { finish(false); return; }
    persist({}, next, myTeam, saved => {
      if (saved) {
        contributorCommit.current = league;
        setLeague(next);
      }
      finish(saved);
    });
  };
  const doSign = (pid: string) => {
    if (!league) return;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    if (nhlSign(lg.teams[myTeam], lg.freeAgents, pid, lg.cap, lg.ratingModelVersion)) {
      /* Round 530: the signing lands in the feed as a slam. The man and the
         number are read off the roster he just joined, so the line can only
         say what the engine did. */
      const signed = lg.teams[myTeam].players.find(p => p.id === pid);
      if (signed) slamFeed(`✍️ ${signed.name} (${signed.pos}) signs, $${signed.salary}M a year.`);
      const deskNow = gm ? nhlNoteArrivals(gm, lg, myTeam, [pid], 'signing') : null;
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({}, lg, myTeam);
    }
  };
  /* Round 190: the direct deal is a phone call now. The instant verdict
     that lived here is exactly the three-button haggle the owner banned
     from Club Manager, so the same negotiation engine answers instead. */
  const talksArgsFor = (partner: string, myPieceId: string, wantId: string) => {
    if (!league) return null;
    const mySide = league.teams[myTeam];
    const their = league.teams[partner];
    const mine = mySide.players.find(p => p.id === myPieceId);
    const want = their.players.find(p => p.id === wantId);
    if (!mine || !want) return null;
    return {
      mine, want, theirRoster: their.players,
      myPickCount: mySide.picks.length, pickValue: 12, value: nhlTradeValue,
      theirCoverAtMyPos: their.players.filter(p => p.pos === mine.pos && p.ovr >= mine.ovr - 2).length,
      openPremium: 1.07,
    };
  };
  /* Round 987: with the desk on, every trade path asks the deadline first. */
  const deadlineBlock = (): boolean => {
    const why = gm && league ? nhlDeadlineRefusal(league) : null;
    if (why) setFeed(f => [`🔒 ${why}`, ...f].slice(0, 6));
    return !!why;
  };
  /* Round 987: an old trade path with the desk on. The pick it moved (the
     last on the list) moves in the ledger too, and the man who came in is
     written down as a trade. */
  const deskAfterTrade = (lg: NhlLeague, partner: string, arrivedId: string, pickRound: number | null): GmDesk | null => {
    if (!gm) return null;
    let d = gm;
    if (pickRound !== null) {
      const ledger = nhlMirrorPickMove(nhlPicksOf(d, lg), myTeam, partner, pickRound, lg.season);
      d = withGmBlock(d, NHL_DESK_KEYS.picks, ledger);
      syncNhlPicks(lg, ledger);
    }
    return nhlNoteArrivals(d, lg, myTeam, [arrivedId], 'trade');
  };
  const lastPickRound = (lg: NhlLeague, moving: boolean): number | null => {
    const list = lg.teams[myTeam].picks;
    return moving && list.length ? list[list.length - 1] : null;
  };
  const openTradeTalks = (theirPid: string) => {
    if (!tradePartner || !myTradePiece || deadlineBlock()) return;
    const args = talksArgsFor(tradePartner, myTradePiece, theirPid);
    if (!args) return;
    setTalks({ state: openTalks(args), partner: tradePartner, myPieceId: myTradePiece, wantId: theirPid });
  };
  const standFirmTalks = () => {
    if (!talks) return;
    const args = talksArgsFor(talks.partner, talks.myPieceId, talks.wantId);
    if (!args) return;
    setTalks({ ...talks, state: standFirm(talks.state, args, Math.random) });
  };
  const acceptTalks = () => {
    if (!league || !talks || !talks.state.pkg) return;
    if (deadlineBlock()) { setTalks(null); return; }
    const pkg = talks.state.pkg;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, pkg.addPick);
    const res = nhlExecuteTalksTrade(lg.teams[myTeam], lg.teams[talks.partner], talks.myPieceId, pkg.theirPlayerId, pkg.addPick, lg.cap);
    if (res === 'done') {
      slamFeed(`🤝 Deal done with ${label(talks.partner)}: ${pkg.theirPlayerName} arrives${pkg.addPick ? ', and a pick goes the other way' : ''}.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${pkg.theirPlayerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, talks.partner, pkg.theirPlayerId, pickRound);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ The agreed deal no longer fits (cap or roster rules).', ...f].slice(0, 6));
    }
    setTalks(null);
  };

  // Round 82: shop a player league-wide with the real trade rules
  const selectTradePlayer = (id: string) => {
    setMyTradePiece(id);
    setShopOffers([]);
    setShopTried(false);
  };
  const changeShopFilters = (filters: FinderFilters) => {
    setShopFilters(filters);
    setShopOffers([]);
    setShopTried(false);
  };
  const doShop = () => {
    if (!league || !myTradePiece || deadlineBlock()) return;
    const offers = findTrades(league.teams, myTeam, myTradePiece, league.cap, nhlTrade, nhlTradeValue, { filters: shopFilters });
    setShopOffers(offers); setShopTried(true);
  };
  const acceptShopOffer = (o: FinderOffer) => {
    if (!league || !myTradePiece || deadlineBlock()) return;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const pickRound = lastPickRound(lg, o.sweeten);
    const res = nhlTrade(lg.teams[myTeam], lg.teams[o.teamId], myTradePiece, o.playerId, o.sweeten, lg.cap);
    if (res === 'accepted') {
      slamFeed(`🤝 Trade finder deal done with ${label(o.teamId)}: ${o.playerName} arrives.`);
      setMyTradePiece(''); setShopOffers([]); setShopTried(false);
      /* Round 192: the room remembers the season's headline deal. */
      const line = `the deal that brought ${o.playerName} in`;
      setSeasonTradeLine(line);
      const deskNow = deskAfterTrade(lg, o.teamId, o.playerId, pickRound);
      if (deskNow) setGm(deskNow);
      setLeague(lg); persist({ seasonTradeLine: line }, lg, myTeam);
    } else {
      setFeed(f => ['❌ That offer went stale, shop him again.', ...f].slice(0, 6));
      setShopOffers([]); setShopTried(false);
    }
  };

  const reset = () => {
    writeSave(null, { finish: result => {
      if (result !== 'written') return;
      lastRound.current = null;
      roundHistory.current = null;
      setWaiverReceipt(null);
      setPhase('pick'); setLeague(null); setMyTeam('');
      setMandate(null); setTrust(FO_TRUST_START); setFired(false); setGradeLine(null);
      setPresser(null); setPressTilt(0); setSeasonTradeLine(null);
      setGm(null); setGmOpen(null);
      setXpLine(null); setLandedAt(null);
    } });
  };

  /* Round 987: the desk boxes. The first tap on one, on a save from before
     the desk, switches it on: the ledgers are opened from the league as it
     stands (every pick on the old lists kept) and saved with it. */
  const openDesk = (key: string | null) => {
    /* Round 1561: only a desk box of its own switches the desk on. A career box (Job market, Career, GM level)
       opens through setGmOpen alone, so looking writes nothing. */
    if (key !== null && !gm && league && gmPanelFor(NHL_DESK_PANELS, key)) {
      const desk = openNhlDesk(league, myTeam);
      const lg: NhlLeague = JSON.parse(JSON.stringify(league));
      syncNhlPicks(lg, nhlPicksOf(desk, lg));
      setGm(desk); setLeague(lg);
      persist({}, lg, myTeam);
    }
    setGmOpen(key);
  };
  const changeDesk = (next: GmDesk) => {
    setGm(next);
    persist({}, league, myTeam);
  };
  /* Round 1561: a point into a tree this desk routes. A save whose desk is off has nothing to spend from. The GM level
     screen is drawn only once the kit is here (careerBoxOpen asks for it). */
  const spendPoint = (tree: GmTree) => {
    if (!gm || !kit) return;
    const { hostSpendPoint } = kit;
    const next = hostSpendPoint(gm, tree, NHL_XP_LIVE);
    if (next) changeDesk(next);
  };
  const keepScoredSeasonBeforeLeaving = (nextLeague: NhlLeague) => {
    if (!league || (league.roundGoals?.v !== 1 && league.playoffGoalScoring !== 1)) return;
    const archive = archiveNhlFoRounds(league, myTeam, roundHistory.current, lastRound.current, champion ? { series, champion } : undefined);
    if (archive) nextLeague.roundArchive = archive;
  };
  /* Round 1561: take another club's seat in the same league, the second tap of an offer (the NFL board's takeSeat).
     The host reads the offer off the market itself (never trusted from the screen) and refuses anything else, leaving
     the league as it was. On a move: the new club, trust back to the start, its ask, a new stint on his record from
     next season, its own re-sign ledger and staff, his XP, the pick ledger and the retained rows untouched; his old
     club's contributors back to automatic. He meets the room on the arrival recap and runs his new club's draft. */
  const takeSeat = (teamId: string) => {
    if (phase !== 'fired' || !league) return;
    /* the market is drawn only once the kit is here (the fired screen waits for it) */
    if (!kit) return;
    const { hostOfferGoneLine, hostTakeoverLine, nhlLegacy, nhlTakeSeat } = kit;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    const legacy = nhlLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: hostSeasonCounted(phase, gm), mandate, series, champion,
    });
    const r = nhlTakeSeat(lg, gm, { myTeam, trust, fired, mandate, pressTilt, seasonTradeLine }, legacy, teamId, label);
    if (!r) { setFeed(f => [hostOfferGoneLine(), ...f].slice(0, 6)); return; }
    keepScoredSeasonBeforeLeaving(lg);
    const next = r.save;
    setLeague(lg);
    lastRound.current = null;
    roundHistory.current = null;
    setGm(r.desk);
    setMyTeam(next.myTeam);
    setTrust(next.trust ?? FO_TRUST_START);
    setFired(false);
    setMandate(next.mandate ?? null);
    setPressTilt(0);
    setSeasonTradeLine(null);
    setGradeLine(null);
    setXpLine(null);
    setWonNow(false);
    /* every transient of the old club: the open box, the tab, a waiver receipt, a draft night, a live phone call */
    setGmOpen(null); setTab(null); setFeedSlam(null); setWaiverReceipt(null); setDraftNight(null); setTalks(null);
    setCutArmed(null); setShopOffers([]); setShopTried(false); setTradePartner(''); setMyTradePiece(''); setContributorsOpen(false);
    /* The introduction presser, the call start makes: first day, full room. */
    setPresser(buildGmPresser(NHL_WORDS, {
      justHired: true, teamLabel: label(teamId), fired: false, wonTitle: false,
      gradeResult: null, tradeLine: null, seasonsPlayed,
    }));
    setFeed([hostTakeoverLine(label, r.offer)]);
    setLandedAt(teamId);
    setPhase('recap');
    persist({
      phase: 'recap', trust: next.trust, fired: false, mandate: next.mandate, pressTilt: 0, seasonTradeLine: null,
      postseason: { series, champion, gradeLine: null },
    }, lg, teamId);
  };
  /* Round 1561: a season out, the second tap of "Stay out a year" (the NFL board's sitOut). The league plays its draft,
     its summer, its rounds and its playoffs with nobody in his chair (the host's order, nhlAwayHost's engine calls),
     and the year goes on his record; his seasons and titles do not move. Saved here, so a reload cannot play it again.
     No activity mark: a year out is not a press of Play. */
  const sitOut = () => {
    if (phase !== 'fired' || !league) return;
    if (!kit) return; /* as takeSeat above */
    const { hostAwayRefusalLine, hostSatOutLine, hostSeasonAway, nhlAwayHost, nhlDeskHost, nhlLegacy } = kit;
    const lg: NhlLeague = JSON.parse(JSON.stringify(league));
    let desk = gm;
    if (!desk) { desk = openNhlDesk(lg, myTeam); syncNhlPicks(lg, nhlPicksOf(desk, lg)); }
    const legacy = nhlLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: hostSeasonCounted(phase, gm), mandate, series, champion,
    });
    const r = hostSeasonAway({ host: nhlDeskHost, away: nhlAwayHost(myTeam), league: lg, desk, legacy, rng: Math.random });
    if (r.ok === false) { const why = hostAwayRefusalLine(nhlDeskHost.pack, r.reason); setFeed(f => [why, ...f].slice(0, 6)); return; }
    keepScoredSeasonBeforeLeaving(lg);
    setLeague(lg);
    lastRound.current = null;
    roundHistory.current = null;
    setGm(r.desk);
    setChampion(r.report.champion);
    setSeries([]);
    setGradeLine(null);
    setXpLine(null);
    setGmOpen(null);
    setFeed([hostSatOutLine(r.report, label)]);
    persist({ phase: 'fired', fired: true, postseason: { series: [], champion: r.report.champion, gradeLine: null } }, lg, myTeam);
  };
  /* Round 1561: the career half of the facts, built once a render for the three career boxes by the shared
     careerBindingOf (careerBinding.ts says both halves): before the kit, the hub's record from the save alone; with
     it, the record read off the league and, while he is between seats, the market. */
  const careerOf = (lg: NhlLeague): GmCareerBinding => careerBindingOf({
    desk: gm, fired, nameOf: label, live: NHL_XP_LIVE, sources: NHL_XP_SOURCES,
    box: { team: myTeam, season: lg.season, seasonCounted: hostSeasonCounted(phase, gm), seasonsPlayed, titles, fired },
    take: offer => takeSeat(offer.teamId), sitOut: () => sitOut(), spend: spendPoint,
  }, kit && {
    host: kit.nhlDeskHost, league: lg, hostMarket: kit.hostMarket, hostEarnsLine: kit.hostEarnsLine,
    legacy: kit.nhlLegacy(lg, {
      team: myTeam, seasonsPlayed, titles, fired, seasonCounted: hostSeasonCounted(phase, gm),
      mandate, series, champion,
    }),
  });
  const deskFacts = (hub: NhlDeskFacts['hub']): NhlDeskFacts | null => league ? {
    teamId: myTeam, teamLabel: label(myTeam), seasonsPlayed, phase, hub, league,
    seasonOver: phase === 'recap', deskOn: gm !== null, clubName: label,
    say: line => setFeed(f => [line, ...f].slice(0, 6)),
    commit: (lg, desk, line) => {
      setGm(desk); setLeague(lg); slamFeed(line);
      persist({}, lg, myTeam);
    },
    career: careerOf(league),
  } : null;

  if (save.status === 'failed' && save.failureMessage) return null;

  if (phase === 'pick' || !league || !my) {
    return (
      <div className="space-y-4">
        {saveError && (
          <div role="alert" className="rounded-xl border border-destructive/40 bg-card p-4 text-sm">
            <p>We couldn&apos;t open this save. Pick a team to start a new franchise. Your old save stays here until you pick a team or delete it.</p>
            <button onClick={() => { writeSave(null, { finish: result => { if (result === 'written') setSaveError(false); } }); }} className="mt-3 rounded-lg border border-border px-3 py-2 font-semibold hover:border-primary">Delete unusable save</button>
          </div>
        )}
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">Take over an NHL front office</p>
          <p className="mt-1 text-xs text-muted-foreground">
            A curated roster snapshot with original simulation ratings. Work
            under the hard cap, chase points over an 80 game season, then the divisional
            bracket: sixteen teams, four best-of-7 rounds, one Cup. Saves automatically.
          </p>
        </div>
        {starting && <p role="status" className="text-center text-xs text-muted-foreground">Loading opening ratings...</p>}
        {startError && <p role="alert" className="text-center text-xs text-destructive">{startError}</p>}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {NHL_TEAMS.map(t => (
            <button key={t.id} disabled={starting} onClick={() => void start(t.id)} className="rounded-lg border border-border bg-card px-2 py-2 text-left transition-all hover:scale-[1.02] hover:border-primary/60 disabled:opacity-40">
              <span className="block h-1.5 w-full rounded-full" style={{ background: t.color }} />
              <span className="mt-1.5 block truncate text-xs font-bold text-foreground">{t.city} {t.name}</span>
              <span className="block truncate text-[10px] text-muted-foreground">{EASTERN.includes(t.id) ? 'Eastern' : 'Western'}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const room = nhlCapRoom(my, league.cap);
  const playoffSeries = (season: number) => {
    const postseason = archivedRounds.find(row => row.season === season)?.postseason;
    if (!postseason) return null;
    return <details key={season} className="rounded-lg border border-border px-2">
      <summary className="cursor-pointer py-2.5 font-semibold">Playoff series</summary>
      <ul aria-label="Saved playoff series" className="grid max-h-64 gap-1 overflow-y-auto pb-2 sm:grid-cols-2">
        {postseason.series.map(row => (
          <li key={`${row.name}:${row.home}`} className="grid grid-cols-2 gap-x-2 rounded-lg bg-muted/30 p-2 text-muted-foreground">
            <span className="col-span-2 font-medium text-foreground">{row.name}</span>
            <span className={row.winner === row.home ? 'font-semibold text-foreground' : undefined}>{label(row.home)} {row.homeWins}</span>
            <span className={row.winner === row.away ? 'font-semibold text-foreground' : undefined}>{label(row.away)} {row.awayWins}</span>
          </li>
        ))}
      </ul>
      {save.status === 'idle' && <NhlPlayoffScores rows={postseason.series} season={season} worldId={worldId.current} label={label} />}
    </details>;
  };
  const currentPlayoffScores = () => {
    if (save.status !== 'idle' || !champion) return null;
    const postseason = readNhlFoPostseason({ champion, series }, league, league.season);
    return postseason ? <NhlPlayoffScores rows={postseason.series} season={league.season} worldId={worldId.current} label={label} /> : null;
  };
  const regularCalendar = readFoRegularCalendar(league.regularCalendar, 'nhl', league.season);
  const dateChoices = regularCalendar && tab === 'round'
    ? Array.from({ length: Math.max(0, lastDateAdvanceRound(league, myTeam, gm) - league.round) }, (_, index) => league.round + index + 1)
      .flatMap(round => {
        const window = foRegularRoundWindow(regularCalendar, round);
        return window ? [{ round, label: `${shortDate(window.end)} ${window.end.y}` }] : [];
      })
    : [];
  const selectedDate = dateChoices.find(option => option.round === throughRound);
  const roundResults = <FoRoundResults completed={foCompletedRounds(league, NHL_FO_ROUNDS)} history={roundHistory.current} lastRound={lastRound.current}
    gameClubs={{ edition: {
      sport: 'ice-hockey', competition: 'nhl-front-office', startYear: league.season,
      ...(worldId.current ? { worldId: worldId.current } : {}),
    }, team: myTeam, label }} calendar={regularCalendar}
    scoredMatches={save.status === 'idle' ? (season, club, record) => readNhlRoundScoredMatches(
      season === league.season ? league.roundGoals : archivedRounds.find(entry => entry.season === season)?.roundGoals,
      season, club, record, worldId.current,
    ) : undefined}
    archived={{ season: league.season, entries: archivedRounds, playoffSeries }} />;
  const strength = Math.round(nhlStrength(my));

  /* Round 204: the facts each box carries, decided in src/lib/foHub.ts so
     the wording is harnessed rather than eyeballed. Eight of each
     conference make the playoffs, which is the real format and the cut the
     table box warns about. Round 987: built here, above the recap, because
     the recap mounts the re-sign desk too. */
  const myConfName = EASTERN.includes(myTeam) ? 'East' : 'West';
  const confTable = nhlFoStandings(league, EASTERN.includes(myTeam) ? EASTERN : WESTERN);
  const hubFacts: NhlDeskFacts['hub'] = {
    roster: my.players.map(p => ({ name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    freeAgents: league.freeAgents.map(p => ({ id: p.id, name: p.name, pos: p.pos, age: p.age, ovr: p.ovr, salary: p.salary, out: p.out })),
    capRoom: room,
    /* Round 631: the box offers only men the sign path would take. */
    ledger: my,
    rosterMax: NHL_ROSTER_MAX,
    wins: my.wins,
    losses: my.losses,
    period: league.round,
    periods: NHL_FO_ROUNDS,
    playWord: 'Play',
    periodWord: 'round',
    /* A round here is a stretch of the whole league, not one fixture. */
    hasFixtures: false,
    nextOpponent: null,
    lastResult: null,
    place: confTable.findIndex(x => x.abbr === myTeam) + 1,
    cut: 8,
    tableName: myConfName,
    tradeLine: seasonTradeLine,
    titles,
  };

  /* ---------------- Round 180: the reload path after a firing ---------------- */
  /* Round 1561: out of work, not the end (the NFL board's since Round 1533). The card says who let him go and what the
     phone did; the Job market, Career and GM level boxes sit under it; a new front office (which deletes the save)
     takes two taps. The screen is the career kit's: a save that loads straight into it waits for the kit in a
     holding box, then draws (useGmCareerKit asks for it). */
  if (phase === 'fired') {
    if (!kit) return <GmCareerKitHolding failed={kitFailed} onRetry={retryKit} />;
    const { GmOutOfWork, hostOutOfWorkCard, nhlDeskHost } = kit;
    const outFacts = deskFacts(hubFacts)!; /* the league is set past the pick screen */
    const market = outFacts.career.market;
    return (
      <div ref={careerRevealRef} className="space-y-4">
        <GmOutOfWork<NhlDeskFacts>
          sport="nhl"
          card={market ? hostOutOfWorkCard(nhlDeskHost, league, outFacts.career.seat, market, label) : { title: `Let go by the ${label(myTeam)}`, lines: [] }}
          desk={gm ?? readGmDesk(undefined)}
          facts={outFacts}
          open={gmOpen}
          onOpen={openDesk}
          onDesk={changeDesk}
          onNewFrontOffice={reset}
        />
        {currentPlayoffScores()}
        {(roundHistory.current || lastRound.current || archivedRounds.length > 0) && roundResults}
      </div>
    );
  }

  if (phase === 'recap') {
    /* Round 1561: the recap reads his record through the kit (the arrival line, the market line). A season closed in
       this tab already has it (the final round's button waited for it); a save that loads on the recap waits in a
       holding box, then draws. */
    if (!kit) return <GmCareerKitHolding failed={kitFailed} onRetry={retryKit} />;
    const { hostArrivalLine, hostArriving, nhlDeskHost, Phone } = kit;
    const cup = series.find(s => s.name === 'Stanley Cup Final');
    const myConf = EASTERN.includes(myTeam) ? 'East' : 'West';
    const myRank = nhlFoStandings(league, EASTERN.includes(myTeam) ? EASTERN : undefined)
      .filter(x => EASTERN.includes(myTeam) ? true : !EASTERN.includes(x.abbr))
      .findIndex(x => x.abbr === myTeam) + 1;
    /* Round 187: the verdict curtain. Every string below is exactly what
       Round 180 wrote; stageVerdict only decides confetti and tone. */
    /* Round 1561: the arrival recap. The day he takes another club's seat the season on this screen was not his: no
       Cup of his is staged, even when the club he joins won it, and the line under the title says who he takes over. */
    const recapCareer = careerOf(league);
    const arriving = hostArriving(recapCareer.seat, league.season);
    const arrivalLine = arriving ? hostArrivalLine(nhlDeskHost, league, recapCareer.seat, label) : null;
    const myTitle = champion === myTeam && !arriving;
    const firedMarketLine = fired ? recapCareer.market?.line ?? '' : null;
    const staging = stageVerdict({ iAmChampion: myTitle, fired });
    /* Round 987: the season is over and the summer runs after the draft, so
       the re-sign desk is a box here, under the verdict. Open, it takes the
       screen, with a back button to the recap. */
    const recapDesk = gm && !fired ? deskFacts(hubFacts) : null;
    if (gm && recapDesk && gmPanelFor(NHL_RECAP_PANELS, gmOpen)) {
      return (
        <div className="space-y-4">
          <GmDeskMount sport="nhl" desk={gm} facts={recapDesk} panels={NHL_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div
          ref={careerRevealRef}
          data-verdict-reveal
          className={cn(
            'relative overflow-hidden rounded-2xl border bg-card p-5 text-center',
            staging.cardTone === 'fired' ? 'border-destructive/50' : 'border-gold/50',
            staging.cardTone === 'title' && 'cm-win-pulse',
          )}
        >
          <CelebrationStyles />
          {staging.confetti && <ConfettiBurst seed={13} count={34} />}
          <Crown className="mx-auto h-10 w-10 text-gold" />
          <p className="cm-slam mt-2 font-display text-2xl font-black text-foreground" style={{ animationDelay: '0.05s' }}>{label(champion)} lift the {league.season + 1} Stanley Cup</p>
          <p className="cm-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: '0.3s' }}>
            {arrivalLine !== null
              ? arrivalLine
              : myTitle
              ? 'Your roster. Your Cup. Start the parade.'
              : `Your ${label(myTeam)} finished ${my.wins}-${my.losses}-${my.otLosses} (${nhlPoints(my)} pts), No. ${myRank} in the ${myConf}.`}
          </p>
          {/* Round 180: ownership's verdict on the mandate. */}
          {gradeLine && (
            <p className={cn('cm-slam mt-2 text-sm font-bold', fired ? 'text-destructive' : 'text-gold')} style={{ animationDelay: '0.5s' }}>{gradeLine}</p>
          )}
          {mandate && !fired && (
            <p className="cm-rise mt-1 text-[11px] text-muted-foreground" style={{ animationDelay: '0.7s' }}>Trust upstairs: {trust} of 100{trust <= 25 ? '. The seat is hot.' : '.'}</p>
          )}
          {/* Round 1561: what the season paid his GM, fired or not: his XP follows him. */}
          {xpLine && (
            <p data-gm-xp-recap className="cm-rise mt-1 text-[11px] font-semibold text-gold" style={{ animationDelay: '0.75s' }}>{xpLine}</p>
          )}
          {cup && (
            <p className="cm-tick-in mt-2 text-xs text-muted-foreground" style={{ animationDelay: '0.8s' }}>
              Cup Final: {label(cup.winner)} beat {label(cup.winner === cup.home ? cup.away : cup.home)} {Math.max(cup.homeWins, cup.awayWins)}-{Math.min(cup.homeWins, cup.awayWins)}
            </p>
          )}
          <div className="cm-rise mt-2 max-h-40 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground" style={{ animationDelay: '0.95s' }}>
            {series.filter(s => s.name !== 'Stanley Cup Final').map((s, i) => (
              <p key={i}>{s.name}: {label(s.winner)} {s.winner === s.home ? s.homeWins : s.awayWins}-{s.winner === s.home ? s.awayWins : s.homeWins}</p>
            ))}
          </div>
          <div className="cm-rise mt-3 flex items-center justify-center gap-3 text-sm" style={{ animationDelay: '1.2s' }}>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Cups <b className="text-gold">{titles}</b></span>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">Seasons <b className="text-primary">{seasonsPlayed}</b></span>
          </div>
          {/* Round 180: zero trust ends the job here instead of a draft. Round 1561: not the save. The market's own
              line says what the phone did, and the button only opens the out of work screen the save already holds. */}
          {fired ? (
            <div className="cm-loss-shake mt-4 rounded-2xl border border-destructive/50 bg-destructive/5 p-4">
              <p className="text-sm font-bold text-destructive">🪑 {firedMarketLine}</p>
              <button onClick={() => setPhase('fired')} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <Phone className="h-4 w-4" /> See who is calling
              </button>
            </div>
          ) : presser ? (
            /* Round 192: the room stands between the season and the draft.
               Answer it (or reload, which ends the scrum) to move on. */
            <div className="cm-rise mt-4 text-left" style={{ animationDelay: '1.35s' }}>
              {/* Round 530: the wrapper lands first and the card's own rise runs
                  from the same mark, so the box and its content arrive together. */}
              <GmPressCard presser={presser} onAnswer={answerPress} delay={1.35} />
            </div>
          ) : (
            <div className="cm-rise mt-4 flex flex-col items-center gap-3 sm:flex-row sm:justify-center" style={{ animationDelay: '1.35s' }}>
              <button onClick={startDraft} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90">
                <Briefcase className="h-4 w-4" /> Go to the draft
              </button>
              <ShareButtons
                gameName="NHL Front Office"
                gamePath="/nhl-front-office"
                score={`${titles} Cups in ${seasonsPlayed} seasons`}
                customText={`NHL Front Office 🏒 ${myTitle ? `My ${label(myTeam)} just won the Cup!` : `${label(champion)} lifted the Cup.`} ${titles} Cups in ${seasonsPlayed} seasons. douknowball.com/nhl-front-office`}
              />
            </div>
          )}
        </div>
        {lastRound.current && (
          <div aria-label="Last round" className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {roundHeadlines(lastRound.current).map((line, index) => <p key={index}>{line}</p>)}
          </div>
        )}
        {currentPlayoffScores()}
        {!arriving && roundResults}
        {gm && recapDesk && (
          <GmDeskMount sport="nhl" desk={gm} facts={recapDesk} panels={NHL_RECAP_PANELS} open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        )}
      </div>
    );
  }

  if (phase === 'draft' && draftClass) {
    /* Round 530: after the last pick the offseason has run and the season
       has rolled, so the heading reads the season as it stands rather than
       one on from it, and the board is put away: no picks, no grid, just the
       card and its Continue button. */
    const draftDone = picksLeft <= 0 && (draftBatchesLeft === 0 || (draftBatchesLeft === null && league.round === 1));
    const visible = draftClass
      .filter(player => draftFilter === 'all' || (draftFilter === 'shortlist' ? draftShortlist.includes(player.id) : player.pos === draftFilter))
      .map(player => ({ player, grade: gradeOf(player) }));
    if (gm) visible.sort((a, b) => b.grade - a.grade || a.player.id.localeCompare(b.player.id));
    const pages = Math.max(1, Math.ceil(visible.length / DRAFT_PAGE_SIZE));
    const page = Math.min(draftPage, pages - 1);
    const availablePicks = Math.min(picksLeft, my.picks.length);
    const noCapital = availablePicks <= 0;
    return (
      <div className="space-y-4">
        <CelebrationStyles />
        <div className="rounded-2xl border border-border bg-card p-4 text-center">
          <p className="font-display text-lg font-bold text-foreground">The {draftDone ? league.season : league.season + 1} Draft</p>
          {draftDone ? (
            <p className="mt-1 text-xs text-muted-foreground">
              That is your draft done. The offseason has run and the new season is set up on the hub.
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              You hold <b className="text-gold">{availablePicks}</b> pick{availablePicks === 1 ? '' : 's'}. {gm ? "Grades are your scouting director's read, and a better one misses by less." : 'Scout grades carry error.'}
            </p>
          )}
        </div>
        {draftNight && <DraftNightCard night={draftNight} onContinue={draftDone ? leaveDraft : undefined} />}
        {draftDone && !draftNight?.picks.length && <button onClick={leaveDraft} className="min-h-11 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Continue to the hub</button>}
        {!draftDone && noCapital && <button onClick={draftWithoutPicks} className="min-h-11 w-full rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">Finish the draft and offseason</button>}
        {!draftDone && !noCapital && draftClass.length === 0 && <div className="rounded-xl border border-border bg-card p-3 text-xs text-muted-foreground"><p>No prospects remain on this saved board. Generate another board to use your remaining picks.</p><button onClick={replaceDraftBoard} className="mt-2 min-h-11 w-full rounded-full bg-primary px-4 py-2.5 font-bold text-primary-foreground">Generate remaining prospects</button></div>}
        {!draftDone && !noCapital && draftClass.length > 0 && (
          <section aria-label="Draft prospects" className="space-y-2 rounded-xl border border-border bg-card p-3">
            <label className="block text-xs font-semibold">
              Filter prospects
              <select aria-label="Filter prospects" className="mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-2 text-sm"
                ref={shortlistReturn} value={draftFilter} onChange={event => {
                  setDraftFilter(event.target.value as DraftFilter); setDraftPage(0);
                  if (draftList.current) draftList.current.scrollTop = 0;
                }}>
                <option value="all">All positions</option>
                <option value="shortlist">Shortlist ({draftShortlist.length}/{DRAFT_SHORTLIST_LIMIT})</option>
                <option value="C">Center</option>
                <option value="W">Wing</option>
                <option value="D">Defense</option>
                <option value="G">Goalie</option>
              </select>
            </label>
            <p role="status" className="text-xs text-muted-foreground">
              {visible.length ? `${page * DRAFT_PAGE_SIZE + 1} to ${Math.min((page + 1) * DRAFT_PAGE_SIZE, visible.length)} of ${visible.length} prospects`
                : draftFilter === 'shortlist' ? 'Your shortlist is empty.' : 'No available prospects at this position.'}
            </p>
            {shortlistSaveFailed && <p role="alert" className="text-xs text-destructive">Could not save the shortlist. Try again.</p>}
            <div ref={draftList} className="grid max-h-96 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {visible.slice(page * DRAFT_PAGE_SIZE, (page + 1) * DRAFT_PAGE_SIZE).map(({ player, grade }) => {
                const pinned = draftShortlist.includes(player.id);
                return (
                  <div key={player.id} className="flex items-stretch gap-1.5 rounded-lg border border-border bg-background p-1">
                    <button onClick={() => draftPick(player.id)} className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-1 rounded-lg px-2 text-left hover:bg-primary/10">
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-bold">{player.name}</span>
                        <span className="block text-[10px] text-muted-foreground">{player.pos} · age {player.age}</span>
                      </span>
                      <span className="rounded-full bg-primary/15 px-2 py-1 text-sm font-black text-primary">{grade}</span>
                    </button>
                    <button type="button" aria-pressed={pinned} aria-label={'Shortlist ' + player.name}
                      disabled={!pinned && draftShortlist.length >= DRAFT_SHORTLIST_LIMIT} onClick={() => toggleDraftShortlist(player.id)}
                      className="min-h-11 min-w-11 rounded-lg border border-border px-1 text-xs font-semibold disabled:opacity-40">{pinned ? 'Saved' : 'Save'}</button>
                  </div>
                );
              })}
            </div>
            {pages > 1 && (
              <nav aria-label="Draft pages" className="flex items-center justify-between gap-2 text-xs">
                <button type="button" className="min-h-11 rounded-lg border border-border px-2 disabled:opacity-40" disabled={page === 0}
                  onClick={() => { setDraftPage(page - 1); if (draftList.current) draftList.current.scrollTop = 0; }}>Previous page</button>
                <span>Page {page + 1} of {pages}</span>
                <button type="button" className="min-h-11 rounded-lg border border-border px-2 disabled:opacity-40" disabled={page + 1 >= pages}
                  onClick={() => { setDraftPage(page + 1); if (draftList.current) draftList.current.scrollTop = 0; }}>Next page</button>
              </nav>
            )}
          </section>
        )}
        {feed.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
            {/* Keyed on the pick count so each pick's news ticks in, and on the
                season so the offseason lines after the last pick do too. */}
            {feedRows(feed.slice(0, 4), `${league.season}:d${picksLeft}`)}
          </div>
        )}
      </div>
    );
  }

  const t = NHL_TEAM_MAP.get(myTeam)!;

  const tiles = foHubTiles(hubFacts);
  /* Round 987: the desk's boxes sit under the board's own; a desk panel open hides the board's boxes. */
  const hubDesk = deskFacts(hubFacts);
  const deskPanelOpen = gmPanelFor(NHL_HUB_PANELS, gmOpen) !== null;
  const openPanel = (key: FoPanelKey) => { setCutArmed(null); setContributorsOpen(false); setGmOpen(null); setTab(key === 'play' ? 'round' : key); };
  /* Round 631: dead money on the cap line, only when there is any. */
  const dead = deadCapUsed(my);
  /* Round 631: at the engine's floor every Waive waits, at its ceiling every Sign does, and both say why. */
  const cutBlock = cutRefusal(my, NHL_ROSTER_MIN);
  const fullBlock = rosterFullRefusal(my, NHL_ROSTER_MAX);
  const overLimit = Math.max(0, my.players.length - NHL_ROSTER_MAX);
  const panelTitle = tiles.find(x => (x.key === 'play' ? 'round' : x.key) === tab)?.title ?? '';

  return (
    <div ref={waiverBoard} className="space-y-4">
      <CelebrationStyles />
      {/* Round 1561: the final round's button waits for the career kit; a fetch that failed says so here and asks again */}
      {kitFailed && closeWaits && <GmCareerKitHolding failed onRetry={retryKit} minHeight={0} />}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="rounded-full px-3 py-1 font-bold text-white" style={{ background: t.color }}>{label(myTeam)}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">{league.season}-{(league.season + 1) % 100} · Round {league.round}/{NHL_FO_ROUNDS}</span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Record <b className="text-foreground">{my.wins}-{my.losses}-{my.otLosses}</b> · <b className="text-primary">{nhlPoints(my)} pts</b></span>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground">Strength <b className="text-primary">{strength}</b></span>
        <span className={cn('rounded-full border border-border bg-card px-3 py-1', room < 3 ? 'text-destructive' : 'text-muted-foreground')}>Cap space <b>${room}M</b></span>
      </div>
      {regularCalendar && <div className="text-center text-xs"><FoRoundWindow calendar={regularCalendar} round={league.round} label="Upcoming modeled round window" /></div>}

      {overLimit > 0 && <div data-roster-limit role="status" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-xs space-y-2">
        <p>Your roster has {my.players.length} players, {overLimit} over this simulation's limit of {NHL_ROSTER_MAX}. Waive {overLimit === 1 ? 'one player' : `${overLimit} players`} before you play. Waivers keep the usual dead money costs.</p>
        {tab !== 'team' && <button onClick={() => openPanel('team')} className="min-h-11 rounded-full border border-border bg-card px-4 py-2 font-bold">Open roster</button>}
      </div>}

      <NhlWaiverReceipt event={waiverReceipt} fallbackFocus={() => waiverBoard.current?.querySelector<HTMLButtonElement>('button:not(:disabled):not([data-nhl-waiver-dismiss])') ?? null} />

      {/* Round 180: the owner card, always visible on the hub. The cut is the
          top 8 of my conference by points, the same read the bracket uses. */}
      {mandate && (
        <OwnerMandateCard
          mandate={mandate}
          trust={trust}
          pace={league.round > 1 && league.round <= NHL_FO_ROUNDS
            ? mandatePace(mandate, my.wins, (league.round - 1) / NHL_FO_ROUNDS,
                nhlFoStandings(league, EASTERN.includes(myTeam) ? EASTERN : WESTERN).slice(0, 8).some(x => x.abbr === myTeam))
            : null}
        />
      )}

      {/* Round 192: the introduction presser waits on the hub until answered. */}
      {presser && <GmPressCard presser={presser} onAnswer={answerPress} />}

      {/* Round 204: boxes, not pills. Each one already tells you the thing
          you used to have to tap to find out. */}
      {tab === null
        ? !deskPanelOpen && <FoHubTiles tiles={tiles} onOpen={openPanel} />
        : <FoPanelHeader title={panelTitle} onBack={() => setTab(null)} />}
      {tab === null && hubDesk && (careerBoxOpen && !kit
        /* Round 1561: a career box opened before the kit is here: the box's own header and the holding box, the shape
           the mount draws for a screen still loading, until it arrives (useGmCareerKit asks for it) */
        ? (
          <div data-gm-desk="panel" data-gm-panel={gmPanelFor(GM_CAREER_PANELS, gmOpen)?.key} className="space-y-3">
            <FoPanelHeader title={gmPanelFor(GM_CAREER_PANELS, gmOpen)?.title ?? ''} onBack={() => openDesk(null)} />
            <GmCareerKitHolding failed={kitFailed} onRetry={retryKit} minHeight={gmCareerFloor(gmOpen)} />
          </div>
        )
        : (
          <GmDeskMount sport="nhl" desk={gm ?? readGmDesk(undefined)} facts={hubDesk} panels={NHL_HUB_PANELS}
            open={gmOpen} onOpen={openDesk} onDesk={changeDesk} />
        ))}

      {feed.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-3 text-xs text-muted-foreground">
          {feedRows(feed.slice(0, 5), `${league.season}:r${league.round}`)}
        </div>
      )}

      {tab === 'team' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          {contributorsOpen ? <ContributorPicker league={league} team={my} onApply={value => changeContributors(value)}
            onAuto={() => changeContributors(null)} onTrial={changeGoalieTrial}
            onBack={() => { contributorReturn.current = true; setContributorsOpen(false); }} /> : <>
          <button ref={contributorsOpener} type="button" data-nhl-open-contributors onClick={() => setContributorsOpen(true)} className={cn(contributorsStyles.action, 'mb-3 w-full rounded-lg border border-border px-3 text-xs font-semibold')}>Choose simulation contributors</button>
          <p className="mb-2 text-center text-xs text-muted-foreground">
            Cap hit ${nhlCapUsed(my)}M of the ${league.cap}M ceiling
            {dead > 0 && <> · dead money <b className="text-destructive">${dead}M</b></>}
          </p>
          <p className="mb-2 text-center text-[10px] text-muted-foreground">{capNote()}</p>
          <p data-rating-legend className="mb-3 text-[10px] text-muted-foreground">
            OVR, potential and contracts are simulation values. The player list stays at its roster snapshot.
            {league.ratingModelVersion === NHL_RATING_MODEL_VERSION
              ? ' Opening estimates use 2024-25 and 2025-26 regular-season inputs: forwards measure offensive production, defensemen use offense and usage proxies, and goalies use save-rate proxies. The e marker means limited evidence. These do not measure every skill. Later ratings come from this saved simulation.'
              : ' This franchise keeps its saved grades, contracts and development.'}
          </p>
          {cutBlock && <p data-cut-block className="mb-2 text-center text-[10px] text-destructive">{cutBlock}</p>}
          <div ref={rosterRows} tabIndex={-1} role="group" aria-label="Roster players" className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => {
              /* Round 631: the cost is on screen before the second tap. */
              const cost = deadMoneyFor(p);
              const arming = cutArmed === p.id;
              return (
              <div key={p.id} data-roster-row={p.id} className="rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <div className="flex items-center justify-between">
                <span className="min-w-0">
                  <span className={cn('block truncate font-bold', p.out > 0 ? 'text-destructive' : 'text-foreground')}>{p.name} {p.out > 0 ? `(out ${p.out}r)` : ''}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · ${p.salary}M x{p.years}</span>
                  {ratingNote(p)}
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}{ratingMarker(p)}</b>
                  <button
                    onClick={() => setCutArmed(arming ? null : p.id)}
                    disabled={!!cutBlock}
                    title={cutBlock ?? `Waive him and $${cost.now}M stays on this season's cap`}
                    className={cn('min-h-11 rounded-full border border-border px-2 py-0.5 text-[10px] disabled:opacity-40',
                      arming ? 'text-foreground' : 'text-muted-foreground hover:border-destructive hover:text-destructive')}
                  >
                    {arming ? 'Keep' : `Waive, $${cost.now}M dead`}
                  </button>
                </span>
                </div>
                {arming && (
                  <div className="mt-1.5 rounded-lg border border-destructive/50 bg-destructive/10 p-2 space-y-1.5" data-cut-confirm>
                    <p className="text-[10px] text-foreground">
                      Waive {p.name}? ${cost.now}M of his ${p.salary}M stays on this season's cap as dead money
                      {cost.next > 0 ? `, and $${cost.next}M lands on next season's` : ''}. He goes to the pool and you cannot sign him back until the offseason.
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => doRelease(p.id)}
                        className="min-h-11 flex-1 rounded-lg bg-destructive px-2 py-1 text-[10px] font-bold text-destructive-foreground hover:opacity-90"
                      >
                        Waive him
                      </button>
                      <button
                        onClick={() => setCutArmed(null)}
                        className="min-h-11 flex-1 rounded-lg bg-secondary px-2 py-1 text-[10px] font-bold text-foreground hover:opacity-90"
                      >
                        Keep him
                      </button>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
          </>}
        </div>
      )}

      {tab === 'market' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <p className="mb-2 text-center text-xs text-muted-foreground">Free agents (cap space ${room}M). A man you waived waits until next season.</p>
          {fullBlock && <p data-sign-block className="mb-2 text-center text-[10px] text-destructive">{fullBlock}</p>}
          <div className="grid max-h-96 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {[...league.freeAgents].sort((a, b) => b.ovr - a.ovr).slice(0, 20).map(p => {
              /* Round 631: the engine's own refusal, so the button is never
                 live when pressing it would do nothing. */
              const refusal = signRefusal(my, p.id, CUT_SAID);
              const ask = league.ratingModelVersion === NHL_RATING_MODEL_VERSION ? nhlSalaryFor(p.ovr, league.ratingModelVersion) : p.salary;
              return (
              <div key={p.id} data-fa-row={p.id} className="flex items-center justify-between rounded-lg border border-border/60 bg-background px-2.5 py-1.5 text-xs">
                <span className="min-w-0">
                  <span className="block truncate font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.pos} · {p.age}y · wants ${ask}M</span>
                  {ratingNote(p)}
                  {refusal && <span className="block text-[10px] text-destructive">{refusal}</span>}
                </span>
                <span className="ml-2 flex shrink-0 items-center gap-1.5">
                  <b className="text-primary">{p.ovr}{ratingMarker(p)}</b>
                  <button onClick={() => doSign(p.id)} disabled={ask > room || !!refusal || !!fullBlock} title={refusal ?? fullBlock ?? undefined} className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-primary-foreground disabled:opacity-40">Sign</button>
                </span>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'trade' && (
        <div className="rounded-2xl border border-border bg-card p-3 space-y-2">
          {/* Round 987: with the desk on, the deadline shuts this screen too. */}
          {gm && nhlDeadlineRefusal(league) && <p data-nhl-deadline className="rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-center text-xs font-semibold">🔒 {nhlDeadlineRefusal(league)}</p>}
          {gm && !nhlDeadlineRefusal(league) && <p data-nhl-deadline className="text-center text-[11px] text-muted-foreground">Trade deadline: the break after round {nhlTradeWindow(league).deadlineAfter} is the last chance, and deals shut once round {nhlTradeWindow(league).deadlineAfter + 1} is played. Packages with picks and retained salary are on the Trade desk box.</p>}
          {/* Round 82: Trade Finder, shop a player and let the league bid */}
          <div className="rounded-xl border border-gold/30 bg-gold/5 p-2.5 space-y-2">
            <p className="text-center text-[11px] font-bold text-foreground">🔍 Trade Finder</p>
            <p className="text-center text-[10px] text-muted-foreground">Pick one of your players and shop him. Only deals the AI genuinely accepts show up, cap checked.</p>
            {/* Round 897: every man, not the top 8 (a club's goalies sat outside the
                cut), in a list that scrolls inside the card, as on the NBA board. */}
            <div data-trade-shop-list className="grid max-h-60 grid-cols-2 gap-1 overflow-y-auto">
              {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => (
                <button key={p.id} onClick={() => selectTradePlayer(p.id)} className={cn('flex items-center justify-between rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                  <span className="min-w-0 text-left"><span className="block truncate text-foreground">{p.name} ({p.pos})</span>{ratingNote(p)}</span><b className="shrink-0 text-primary">{p.ovr}{ratingMarker(p)}</b>
                </button>
              ))}
            </div>
            <TradeFinderFilters teams={league.teams} myTeam={myTeam} filters={shopFilters} onChange={changeShopFilters} />
            <button onClick={doShop} disabled={!myTradePiece} className="w-full rounded-full bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground disabled:opacity-40">
              Shop him around the league
            </button>
            {shopTried && shopOffers.length === 0 && (
              <p role="status" className="text-center text-[10px] text-muted-foreground">
                {shopFilters.position || shopFilters.noSalaryIncrease || shopFilters.keepPicks
                  ? 'No offers match your filters. Try changing them or shop another player.'
                  : 'Nobody bit. Shop another player or build a deal below.'}
              </p>
            )}
            {shopOffers.map(o => (
              <div key={o.teamId + o.playerId} className="flex items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1.5 text-[11px]">
                <span className="min-w-0">
                  <span className="block truncate text-foreground"><b>{o.teamId}</b> offer: {o.playerName} ({o.playerPos}) <b className="text-primary">{o.playerOvr}</b></span>
                  <TradeFinderOfferDetails offer={o} outgoingSalary={my.players.find(p => p.id === myTradePiece)?.salary ?? o.playerSalary} />
                </span>
                <button onClick={() => acceptShopOffer(o)} className="shrink-0 rounded-full bg-primary px-2.5 py-1 text-[9px] font-bold text-primary-foreground">Accept</button>
              </div>
            ))}
          </div>
          <p className="text-center text-[10px] font-bold uppercase text-muted-foreground pt-1">Or build your own deal</p>
          <div className="flex flex-wrap items-center justify-center gap-1">
            {NHL_TEAMS.filter(x => x.id !== myTeam).map(x => (
              <button key={x.id} onClick={() => setTradePartner(x.id)} className={cn('rounded-full border px-2 py-0.5 text-[10px] font-bold', tradePartner === x.id ? 'border-gold bg-gold/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}>
                {x.id}
              </button>
            ))}
          </div>
          {/* Round 190: an open call takes over the desk until it ends. */}
          {talks && (() => {
            const minePiece = my.players.find(p => p.id === talks.myPieceId);
            return minePiece ? (
              <TradeTalksCard
                talks={talks.state}
                partnerLabel={label(talks.partner)}
                mine={minePiece}
                onAccept={acceptTalks}
                onStandFirm={standFirmTalks}
                onWalkAway={() => setTalks(null)}
              />
            ) : null;
          })()}
          {tradePartner && !talks && (
            <>
              <p className="text-center text-[10px] text-muted-foreground">1. Pick who YOU send. 2. Tap who you want back and open talks. The other GM counters like a person: a pick to close the gap, a lesser man instead, or the dial tone.</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You send</p>
                  <div data-trade-send-list className="max-h-80 space-y-1 overflow-y-auto">
                  {[...my.players].sort((a, b) => b.ovr - a.ovr).map(p => (
                    <button key={p.id} onClick={() => selectTradePlayer(p.id)} className={cn('flex w-full items-center justify-between rounded-lg border px-2 py-1 text-[11px]', myTradePiece === p.id ? 'border-gold bg-gold/10' : 'border-border/60 bg-background')}>
                      <span className="min-w-0 text-left"><span className="block truncate text-foreground">{p.name} ({p.pos})</span>{ratingNote(p)}</span><b className="shrink-0 text-primary">{p.ovr}{ratingMarker(p)}</b>
                    </button>
                  ))}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-center text-[10px] font-bold uppercase text-muted-foreground">You get ({tradePartner})</p>
                  <div data-trade-get-list className="max-h-80 space-y-1 overflow-y-auto">
                  {[...league.teams[tradePartner].players].sort((a, b) => b.ovr - a.ovr).map(p => {
                    /* Round 631: the trade paths refuse a man you let go this season, so the screen says so. */
                    const back = tradeRefusal(my, p.id, CUT_SAID);
                    return (
                    <div key={p.id} data-trade-row={p.id} className="flex items-center justify-between gap-1 rounded-lg border border-border/60 bg-background px-2 py-1 text-[11px]">
                      <span className="min-w-0">
                        <span className="block truncate text-foreground">{p.name} ({p.pos}) <b className="text-primary">{p.ovr}{ratingMarker(p)}</b></span>
                        {ratingNote(p)}
                        {back && <span className="block text-[9px] text-destructive">{back}</span>}
                      </span>
                      <button onClick={() => openTradeTalks(p.id)} disabled={!myTradePiece || !!back} title={back ?? undefined} className="shrink-0 rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-bold text-primary-foreground disabled:opacity-40">Open talks</button>
                    </div>
                    );
                  })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'round' && (
        <>
          <div className="rounded-2xl border border-gold/40 bg-card p-4 text-center">
            <p className="mb-2 text-sm text-foreground">Each round simulates a stretch of games across the league. OT losses still earn a point.</p>
            <button onClick={() => playRounds()} disabled={overLimit > 0 || closeWaits} className="inline-flex items-center gap-2 rounded-full bg-primary px-8 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-40">
              <ShieldHalf className="h-4 w-4" /> {league.round >= NHL_FO_ROUNDS ? 'Final stretch + playoffs' : `Play Round ${league.round}`}
            </button>
            {dateChoices.length > 0 && <div className="mx-auto mt-3 max-w-sm space-y-2 text-left">
              <label className="block text-xs font-semibold">
                Advance through date
                <select value={selectedDate?.round ?? ''} onChange={event => setThroughRound(Number(event.target.value) || null)}
                  disabled={overLimit > 0 || save.status !== 'idle'}
                  className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
                  <option value="">Choose a modeled date</option>
                  {dateChoices.map(option => <option key={option.round} value={option.round}>{option.label} · Round {option.round}</option>)}
                </select>
              </label>
              <p className="text-xs text-muted-foreground">Stops after a new injury or staff offer.</p>
              <button type="button" disabled={!selectedDate || overLimit > 0 || save.status !== 'idle'}
                onClick={() => { if (selectedDate) playRounds(selectedDate.round); }}
                className="min-h-11 rounded-lg border border-border px-3 text-sm font-semibold disabled:opacity-50">Play through date</button>
            </div>}
            {dateAdvanceNote && <p role="status" className="mt-2 text-xs text-muted-foreground">{dateAdvanceNote}</p>}
            <p className="mt-2 text-[10px] text-muted-foreground">Top three per division plus two wild cards per conference make the divisional bracket. Every round is best-of-7.</p>
          </div>
          <FoRoundOpponents league={league} club={myTeam} competition="NHL" games={NHL_GAMES_PER_ROUND} label={label} worldId={worldId.current} />
          {roundResults}
        </>
      )}

      {tab === 'standings' && (
        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {NHL_FO_DIVISIONS.map(div => (
              <div key={div.name}>
                <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{div.name}</p>
                {nhlFoStandings(league, div.teams).map((x, i) => (
                  <div key={x.abbr} className={cn('flex items-center justify-between rounded px-2 py-0.5 text-[11px]', x.abbr === myTeam ? 'bg-gold/10' : '')}>
                    <span className={cn(i < 3 ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
                      {i + 1}. {label(x.abbr)}
                    </span>
                    <span className="text-muted-foreground">{x.wins}-{x.losses}-{x.otLosses} · {nhlPoints(x)}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-[10px] text-muted-foreground">Top three per division are in; the next two by points in each conference grab the wild cards.</p>
          <NhlDraftHistory entries={archivedDrafts} clubName={label} />
        </div>
      )}

      <div className="text-center">
        <button onClick={reset} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-destructive">
          <RotateCcw className="h-3 w-3" /> Abandon franchise and restart
        </button>
      </div>
    </div>
  );
}
