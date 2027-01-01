import { usesFrenchDraw } from '@/lib/soccerEuropeanQualifying';
import { CoppaBoard } from './CoppaBoard';
import { coppaFormat, coppaResults } from '@/lib/soccerCareerCoppa';
import type { PokalAppearance } from '@/lib/soccerCareerPokalPlayer';
import { readPokalBracket } from '@/lib/soccerCareerPokal';
import { EuropeanDraw } from './EuropeanDraw';
import { readCupRun } from '@/lib/soccerCareerCup';
import { CopaBracket } from './CopaBracket';
import { PokalBracket } from './PokalBracket';
import { CupScoringReport } from './CupScoringReport';
import { OpeningCupShootout, QualifyingCupShootout } from './OpeningCupShootout';
import { cupReplayKey, type CupBookmark } from './cupBookmarks';
import { CupPlayback } from './CupPlayback';
import { recordedClubWorldTotals, recordedCupTotals, recordedEuropeanFinalTotals, qualifyingShootout, savedCupReplay } from '@/lib/soccerCareerCupPlayback';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { CareerState, SeasonRecord } from '@/lib/soccerCareerEngine';
import type { SavedSeasonCompetition } from '@/lib/soccerSeasonCompetitions';
import { savedClubCampaign } from '@/lib/soccerSeasonCompetitions';
import { readSeasonRatingPath } from '@/lib/careerSeasonRatings';
import type { CalendarCupGame } from '@/lib/soccerSeasonCalendar';
import { readClubWorldCup } from '@/lib/soccerClubWorldCup';
import { focusDialogOnMount } from '@/lib/dialogA11y';
import { DevelopmentOverallLine } from '@/components/season-centre/DevelopmentOverallLine';
import { useBodyLock } from '@/components/season-centre/useBodyLock';
import { squadNow } from '@/lib/soccerClubSquad';
import { SquadTile } from './SquadTile';

export type CentreScreen = 'league' | SavedSeasonCompetition['id'] | 'squad';
export function CompetitionNavigation({ league, competitions, screen, onSelect }: {
  league: string; competitions: SavedSeasonCompetition[]; screen: CentreScreen; onSelect: (screen: CentreScreen) => void;
}) {
  const tabs = [{ id: 'league' as const, name: league }, ...competitions, { id: 'squad' as const, name: 'Current squad' }];
  return <nav aria-label="Season competitions" className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-border p-2 sm:flex sm:flex-wrap" data-centre-competitions>
    {tabs.map(tab => <button key={tab.id} type="button" aria-pressed={screen === tab.id} onClick={() => onSelect(tab.id)} data-centre-competition={tab.id}
      className={`min-h-11 min-w-0 rounded-lg border px-2 text-xs font-semibold sm:px-3 ${screen === tab.id ? 'border-primary bg-primary/15 text-primary' : 'border-border'}`}>
      {tab.name}
    </button>)}
  </nav>;
}

function cupRole(tie: PokalAppearance) {
  if (tie.role === 'injured') return 'Out injured';
  if (tie.role === 'suspended') return 'Suspended';
  if (tie.role === 'rested') return 'Not in the squad';
  const role = tie.role === 'sub' ? 'Came on at ' + tie.onAt + '′' : 'Started';
  return role + ' · ' + (tie.offAt - tie.onAt) + ' min';
}

export default function SeasonCompetitionPanel({ career, row, competition, calendar, navigation, exitLabel, onClose, leagueUnavailable, slot = 'soccer', bookmark, fixtureIndex, returnToFixtures }: {
  slot?: string; bookmark?: CupBookmark;
  fixtureIndex?: number; returnToFixtures?: (game: number) => void;
  career: CareerState; row: SeasonRecord; competition: SavedSeasonCompetition | null;
  navigation: ReactNode; exitLabel: string; onClose: () => void;
  calendar?: readonly CalendarCupGame[];
  leagueUnavailable?: string;
}) {
  const attempts = useMemo(() => competition?.id === 'domestic' ? recordedCupTotals(row)
    : competition?.id === 'club-world-cup' ? recordedClubWorldTotals(row)
    : competition?.id === 'club' ? recordedEuropeanFinalTotals(row) : null, [competition?.id, row]);
  const pokal = useMemo(() => competition?.id === 'domestic' ? readPokalBracket(row) : null, [competition?.id, row]);
  const coppa = useMemo(() => competition?.id === 'domestic' && row.cupRun?.coppa ? readCupRun(row)?.coppa : null, [competition?.id, row]);
  const copa = useMemo(() => competition?.id === 'domestic' && row.cupRun?.copa?.v === 2 ? readCupRun(row) : null, [competition?.id, row]);
  const [picked, setPicked] = useState<number | null>(bookmark?.game ?? fixtureIndex ?? null);
  const [initial, setInitial] = useState(bookmark);
  const replay = useMemo(() => {
    if (!competition || picked === null || !competition.matches[picked]) return null;
    const { steps, notes, returnLeg } = savedCupReplay(career, row, competition, picked);
    const kicks = competition.id === 'qualifying' && steps.at(-1)?.shootout
      ? qualifyingShootout(career, row, competition, picked) : null;
    // The saved first leg is step zero. Keep the running total separate
    // from the original replay steps used to identify old bookmarks.
    const knockout = competition.matches[picked].frenchKnockout && steps[0]?.label === 'First leg';
    const leg = knockout ? { kickoff: 1, knockout: true } as const : returnLeg;
    return { steps, notes, kicks, returnLeg: leg, identity: cupReplayKey(slot, career, row, competition, picked, steps) };
  }, [career, row, competition, picked, slot]);
  const [help, setHelp] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const fixtureReturn = useRef<{ index: number; top: number } | null>(null);
  useBodyLock();
  useLayoutEffect(() => {
    const panel = content.current;
    // An opened bookmark has already focused and aligned its replay controls.
    if (panel?.querySelector('[data-active-cup-replay]')) return;
    const returned = picked === null && !help ? fixtureReturn.current : null;
    if (panel && returned) {
      fixtureReturn.current = null;
      const fixture = panel.querySelector<HTMLButtonElement>(`[data-centre-cup-open="${returned.index}"]`);
      if (fixture) {
        panel.scrollTop = returned.top;
        fixture.focus({ preventScroll: true });
        return;
      }
    }
    if (panel) panel.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [picked, help]);
  const openFixture = (index: number) => {
    fixtureReturn.current = { index, top: content.current?.scrollTop ?? 0 };
    setInitial(undefined);
    setPicked(index);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('[role="dialog"]') !== event.currentTarget) return;
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
    if (event.key !== 'Tab') return;
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')];
    const first = stops[0], last = stops[stops.length - 1];
    if (!stops.includes(document.activeElement as HTMLElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
      event.preventDefault(); (event.shiftKey ? last : first)?.focus({ preventScroll: true });
    }
  };
  const match = picked === null ? null : competition?.matches[picked];
  // A quick season can retain both dated ties without a league calendar.
  const frenchQualifying = competition?.id === 'qualifying'
    && (row.year >= 2024 || competition.matches[0]?.frenchQualifyingAfter !== undefined
      || competition.matches[0]?.round === 'Third qualifying round, leg 1'
      || competition.matches[0]?.round === 'Playoff, leg 1');
  const calendarGame = match && calendar?.find(game => game.competition === competition?.id && game.matchIndex === picked);
  // The saved opening fixture is anchored even if an older league replay is unavailable.
  const path = match ? readSeasonRatingPath(row.ratingPath) : null;
  const opening = picked === 0 && (competition?.id === 'shield' || competition?.id === 'german-supercup');
  const closing = !!path && competition?.id === 'club-world-cup' && !!readClubWorldCup(row);
  const anchoredOverall = closing ? path?.[4] : opening ? path?.[0] : undefined;
  const development = calendarGame?.development ?? (anchoredOverall === undefined ? null : { overall: anchoredOverall, change: null });
  const currentSquad = !competition && !leagueUnavailable ? squadNow(career) : null;
  const title = leagueUnavailable ? 'League replay unavailable' : competition?.name ?? 'Current squad';
  const stages = competition?.id === 'club' ? savedClubCampaign(career, row)?.firstStage?.stages ?? [] : [];
  const rounds: { name: string; games: { index: number; game: SavedSeasonCompetition['matches'][number] }[] }[] = [];
  for (const [index, game] of (competition?.matches ?? []).entries()) {
    const name = game.round.replace(/, (?:leg|game) \d+$/, '');
    const previous = rounds[rounds.length - 1];
    if (previous?.name === name) previous.games.push({ index, game });
    else rounds.push({ name, games: [{ index, game }] });
  }
  const context = !competition && !leagueUnavailable
    ? currentSquad ? `${currentSquad.club} · Current squad · ${currentSquad.year}/${String(currentSquad.year + 1).slice(-2)}` : 'Current squad unavailable'
    : `${row.club} · ${row.year}/${String(row.year + 1).slice(-2)}`;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-3 backdrop-blur-sm" data-season-centre data-centre-saved-competition>
    <div role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={focusDialogOnMount} onKeyDown={keyDown}
      className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card outline-none
        [@media(max-height:760px)]:[&:has([data-active-cup-replay])_[data-centre-competitions]]:hidden">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border p-3">
        <h2 className="min-w-0 flex-1 text-sm font-black">📺 {title}</h2>
        <button type="button" aria-label="How saved competitions work" onClick={() => setHelp(value => !value)} className="h-11 w-11 shrink-0 rounded-lg border border-border font-bold">?</button>
        <button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-border px-3 text-xs font-semibold" data-centre-exit>{exitLabel}</button>
        <p className="w-full text-xs text-muted-foreground" data-centre-competition-context>{context}</p>
      </div>
      {navigation}
      <div ref={content} className="min-h-0 overflow-y-auto overscroll-contain p-4">
        {help ? <div className="space-y-3 text-sm" data-centre-competition-help>
          <h3 ref={heading} tabIndex={-1} className="font-bold outline-none">Your saved competitions</h3>
          <p>Pick a competition, then a game. All games returns you to the fixture you first opened. These are the opponents and scores your career kept. Missing scores and early-round opponents stay marked as missing.</p>
          <p>The score is always shown from your club's side. An aggregate score covers the whole tie. Your league season keeps its place when you switch back.</p>
          {coppa ? <p>Open {competition.name} for all 16 clubs. The home team comes first in the draw and your score comes first in replays. Each tie uses its deciding date. {coppaFormat(row.year, row.playedLeague?.league)}</p>
            : copa ? <p>Pick All 16 clubs for the full draw. Your own replays show your score first. The semi-finals have two legs.</p>
            : pokal ? <p>Pick All 64 clubs to follow the whole draw. The home team comes first there. Your own replays show your score first. The dates and results are simulated.</p>
            : competition.matches[0]?.frenchPhase && row.year <= 2023 ? <p>
              You played each of your three group opponents home and away. The top two went through.
              Open the last group report to see how you finished. Dates follow your league calendar.
              {row.year < 2009 ? ' The round of 16 had two legs. Dates show when each leg could be played.'
                : ' Each round of 16 leg had two possible weeks. Your save doesn’t say which week you played.'}
              {row.year < 2009 && competition.matches.some(m => m.frenchKnockout && !m.frenchKnockout.label)
                && ' Inter Milan could play the return a week later. Your save doesn’t record which week.'}
              {row.year <= 2020 && ' Away goals could settle a two-leg tie.'}
              {row.year === 2019 && ' Some return legs moved from March to August 2020.'}
              {row.year === 2019 && competition.matches.some(m => m.neutral && m.frenchKnockout && m.round !== 'Final')
                && ' From the quarter-finals on, each round was one game in Lisbon.'}
              {usesFrenchDraw(row.year, career.frenchGroupPots)
                && (row.year === 2005 ? ' Each club came from a different pot. Liverpool could face another English club as defending champions.'
                  : ' Each club came from a different pot and association.')}
              {row.year >= 2021 && usesFrenchDraw(row.year, career.frenchGroupPots)
                && ' If a different team won a playoff in your career, they took that spot in the draw.'}
            </p>
            : competition.matches[0]?.frenchPhase ? <p>Dates follow the Champions League match windows. You can see how many league games your club played before each round. Your opponents and scores come from your save. Open the last league phase report to see if you made the knockouts. Open a return leg to replay the tie.</p>
            : frenchQualifying ? <p>The first leg has a match report. Open the second leg to follow the tie, including extra time and penalties. Dates follow that season’s draw when available.</p>
            : <p>The bracket is your club's saved route. Other knockout ties were not kept. A recorded group table is shown whole; a league phase with only your club's row stays one row. Cup placement between league games is simulated, without invented calendar dates.</p>}
          <p>Current squad opens the same eleven, bench and selection plan as the Squad tile on your career page. It is the current squad on our ratings, not a saved matchday lineup.</p>
          <p>Example: a saved first-leg win of 2-1 and second-leg draw of 1-1 stay separate games. The deciding leg shows 3-2 on aggregate when the save kept it.</p>
          <p>The Community Shield is one saved neutral opening match. The German Supercup also opens the season. If you miss the match, a club win adds no personal trophy. Example: 1-1 and 5-4 on penalties stays a 1-1 match. Shootout kicks never become player goals. Your recorded appearance and contribution are already in the season totals.</p>
          <p>When the saved match can reproduce every penalty, open Replay shootout to step through the kicks. You can go back or jump to the end without changing the result.</p>
          <p>Use Replay cup tie to follow saved legs, extra time or penalties. A score without any other saved moments stays a match report.</p>
          <button type="button" onClick={() => setHelp(false)} className="min-h-11 rounded-lg border border-border px-3 text-xs font-bold">‹ Back</button>
        </div> : leagueUnavailable ? <div className="space-y-3" data-centre-league-unavailable>
          <h3 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">League replay unavailable</h3>
          <p className="text-sm">{leagueUnavailable}</p>
          <p className="text-xs text-muted-foreground">Use the competition buttons to open the cup games this season kept.</p>
        </div> : !competition ? <div className="space-y-3" data-centre-current-squad>
          <h3 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">Your current squad</h3>
          <p className="text-xs text-muted-foreground">The eleven and bench below belong to your current club and its next season. Past matchday lineups were not kept in your career save.</p>
          {career.retired ? <p className="text-sm">Your playing career is over, so there is no current squad to show.</p> : !currentSquad ? <p className="text-sm">No current squad is recorded for this stage of your career.</p> : <SquadTile career={career} />}
        </div> : match && replay ? <div className="space-y-3" data-centre-cup-game={picked}>
          {fixtureIndex !== undefined && returnToFixtures && <button type="button" onClick={() => returnToFixtures(picked ?? fixtureIndex)}
            className="mr-2 min-h-11 rounded-lg border border-border px-3 text-xs font-bold">‹ Fixtures</button>}
          <button type="button" onClick={() => setPicked(null)} className="min-h-11 rounded-lg border border-border px-3 text-xs font-bold">‹ All games</button>
          <h3 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">{match.round}</h3>
          <DevelopmentOverallLine report={development} unit="game" leagueClosingEstimate={closing} />
          <CupPlayback key={replay.identity.tie} identity={replay.identity} initial={initial}
            club={row.club} opponent={match.opponent} steps={replay.steps} notes={replay.notes} returnLeg={replay.returnLeg}>
          <div className="rounded-xl bg-muted/30 p-4 text-center">
            <p className="text-sm font-semibold">{row.club} vs {match.opponent ?? 'Opponent not recorded'}</p>
            <p className="my-2 text-3xl font-black tabular-nums" data-centre-cup-score>{match.goalsFor === null || match.goalsAgainst === null ? 'Score not recorded' : `${match.goalsFor}-${match.goalsAgainst}`}</p>
            {match.neutral ? <p className="text-xs text-muted-foreground">Neutral ground</p> : match.home !== undefined ? <p className="text-xs text-muted-foreground">{match.home ? 'Home' : 'Away'}</p> : competition?.id === 'german-supercup' && <p className="text-xs text-muted-foreground">Venue not recorded</p>}
            {match.result && <p className="text-xs font-semibold">{match.result}</p>}
            {match.note && <p className="mt-1 text-xs text-muted-foreground">{match.note}</p>}
            {match.pokalAppearance ? <div data-pokal-appearance="" className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <p className="font-bold text-primary">{cupRole(match.pokalAppearance)}</p>
              {match.pokalAppearance.onAt > 0 && <p className="text-xs tabular-nums">
                Goals {match.pokalAppearance.goals.length} · Assists {match.pokalAppearance.assists.length}
                {match.pokalAppearance.clean && ' · Clean sheet'}
              </p>}
            </div> : match.playerGoals !== undefined && <p className="mt-1 text-xs">You scored {match.playerGoals}{opening && <span> in 90 minutes</span>}</p>}
          </div>
          </CupPlayback>
          {replay.kicks && <QualifyingCupShootout key={slot + ':' + replay.identity.tie + ':' + replay.kicks.kicks}
            club={row.club} log={replay.kicks} />}
          {opening && (competition.id === 'shield' || competition.id === 'german-supercup') &&
            <OpeningCupShootout key={competition.id} row={row} competition={competition.id} />}
          <div className="flex gap-2">
            <button type="button" disabled={picked === 0} onClick={() => { setInitial(undefined); setPicked(value => (value ?? 0) - 1); }} className="min-h-11 flex-1 rounded-lg border border-border text-xs font-bold disabled:opacity-40">‹ Previous game</button>
            <button type="button" disabled={picked === competition.matches.length - 1} onClick={() => { setInitial(undefined); setPicked(value => (value ?? 0) + 1); }} className="min-h-11 flex-1 rounded-lg border border-border text-xs font-bold disabled:opacity-40">› Next game</button>
          </div>
        </div> : <div className="space-y-3">
          <h3 ref={heading} tabIndex={-1} className="text-sm font-bold outline-none">{competition.result}</h3>
          <p className="text-xs text-muted-foreground">Scores are from {row.club}'s side. Your season totals include all competitions.</p>
          {attempts && <section aria-label="Club cup stats" className="space-y-2 rounded-xl border border-border p-3">
            <h4 className="text-sm font-bold">{row.club} in the {competition.id === 'club' ? 'final' : 'cup'}</h4>
            <dl className="grid grid-cols-4 gap-x-1 text-center text-xs">
              {([['Shots', attempts.shots], ['On target', attempts.onTarget], ['Goals', attempts.goals], ['Saves', attempts.saves]] as const)
                .map(([label, value]) => <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-lg font-bold tabular-nums">{value}</dd>
                </div>)}
            </dl>
            <p className="text-xs text-muted-foreground">{competition.id === 'club' ? 'Final only.' : `From ${attempts.games} recorded ${attempts.games === 1 ? 'game' : 'games'}.`} Shootouts don’t count.</p>
          </section>}
          {competition.pokalTotals && <section aria-label="Your DFB-Pokal stats" className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
            <h4 className="text-sm font-bold">Your cup run</h4>
            <dl className="grid grid-cols-3 gap-x-1 gap-y-2 text-center text-xs">
              {([['Games', competition.pokalTotals.apps], ['Starts', competition.pokalTotals.starts],
                ['Minutes', competition.pokalTotals.minutes], ['Goals', competition.pokalTotals.goals],
                ['Assists', competition.pokalTotals.assists], ['Clean sheets', competition.pokalTotals.cleanSheets]] as const)
                .map(([label, value]) => <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-lg font-bold tabular-nums">{value}</dd>
                </div>)}
            </dl>
          </section>}
          {competition.id === 'club' && <CupScoringReport career={career} row={row} />}
          {competition.note && <p className="text-xs text-muted-foreground">{competition.note}</p>}
          {competition.europeanDraw && <EuropeanDraw key={row.year + row.club} rounds={competition.europeanDraw} club={row.club} />}
          {copa?.copa?.v === 2 && <CopaBracket key={row.year} run={copa} draw={copa.copa} club={row.club} />}
          {coppa && <CoppaBoard view={{ club: row.club, year: row.year, league: row.playedLeague?.league ?? 'Serie A',
            coppa: coppaResults(coppa.field, coppa.field[3][0].legs.at(-1)!.date) }} />}
          {pokal && <PokalBracket key={row.year} games={pokal} club={row.club} />}
          {competition.group && <div className="overflow-x-auto rounded-lg border border-border p-2">
            <table className="w-full table-auto text-left text-xs tabular-nums">
              <caption className="pb-2 text-left font-bold">{competition.group.label}</caption>
              <thead><tr><th scope="col">Club</th><th scope="col" className="px-1">P</th><th scope="col" className="px-1">GD</th><th scope="col" className="px-1">Pts</th></tr></thead>
              <tbody>{competition.group.rows.map(team => <tr key={team.club}>
                <th scope="row" className="break-words py-1 font-medium">{team.club}</th><td className="px-1">{team.played}</td><td className="px-1">{team.gf - team.ga}</td><td className="px-1">{team.points}</td>
              </tr>)}</tbody>
            </table>
          </div>}
          {stages.map((stage, stageIndex) => <section key={stageIndex} className="space-y-2 rounded-xl border border-border p-2" data-centre-cup-table={stageIndex}>
            <h4 className="text-xs font-bold">{stage.label}: {stage.position} of {stage.of}</h4>
            {!stage.table && <p className="text-xs text-muted-foreground">Only your club's row was kept.</p>}
            <div className="overflow-x-auto"><table className="w-full text-xs tabular-nums"><thead><tr><th className="text-left">Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>Pts</th></tr></thead><tbody>
              {(stage.table ?? [stage.myRow]).map((team, index) => <tr key={index} className={team.club === row.club ? 'font-bold text-primary' : ''}><td className="min-w-24 break-words py-1 text-left">{team.club}</td><td className="text-center">{team.w + team.d + team.l}</td><td className="text-center">{team.w}</td><td className="text-center">{team.d}</td><td className="text-center">{team.l}</td><td className="text-center">{team.gf}</td><td className="text-center">{team.ga}</td><td className="text-center">{team.pts}</td></tr>)}
            </tbody></table></div><p className="text-xs text-muted-foreground">{stage.footnote}</p>
          </section>)}
          {competition.matches.length === 0 ? <p className="text-sm" data-centre-cup-missing>{coppa ? 'The draw starts at the round of 16.' : 'No match details recorded.'}</p> : <div className="space-y-2" data-centre-cup-games data-centre-cup-bracket>
            <h4 className="text-xs font-bold">{competition.id === 'shield' || competition.id === 'german-supercup' ? 'Saved opening match' : competition.id === 'qualifying' ? (competition.matches.length > 2 ? 'Your qualifying run' : 'Your qualifying tie') : copa || coppa ? 'Your cup run' : "Recorded bracket: your club's path"}</h4>
            <p className="text-xs text-muted-foreground">{competition.id === 'shield' ? 'This competition has one neutral match.' : competition.id === 'german-supercup' ? 'One saved match. Venue not recorded.' : competition.id === 'qualifying' ? (frenchQualifying ? 'View the first leg or replay the tie from the second.' : 'Pick a leg to watch it back.') : pokal || coppa || copa || competition.europeanDraw ? 'Pick a game for the highlights.' : 'Other knockout ties were not kept.'}</p>
            {rounds.map((round, roundIndex) => <section key={roundIndex} data-centre-cup-round={roundIndex} className="rounded-xl border border-border p-2">
              <h5 className="mb-2 text-xs font-bold">{roundIndex > 0 ? '↓ ' : ''}{round.name}</h5>
              <div className={pokal || coppa || copa || competition.id === 'qualifying' ? 'grid gap-2' : 'grid grid-cols-2 gap-2'}>{round.games.map(({ game, index }) => <button key={index} type="button" onClick={() => openFixture(index)} data-centre-cup-open={index} className="min-h-20 min-w-0 rounded-xl border border-border bg-muted/20 p-3 text-left">
                {coppa ? <span className="block text-xs font-bold text-primary">{game.result}</span>
                  : copa ? <span className="block text-xs font-bold text-primary">{game.result}{game.neutral ? ' · Neutral' : game.home === undefined ? ' · On aggregate' : game.home ? ' · Home' : ' · Away'}</span>
                  : <span className="block text-xs font-bold">{game.round}</span>}
                {competition.id === 'qualifying' && <span className="block text-xs text-muted-foreground">{game.qualifyingDateLabel && game.qualifyingDateLabel + ' · '}{game.home ? 'Home' : 'Away'}</span>}
                {(game.spanishQualifyingAfter ?? game.frenchQualifyingAfter) !== undefined && <span className="block text-xs text-muted-foreground">
                  {(game.spanishQualifyingAfter ?? game.frenchQualifyingAfter) === 0 ? 'Before your league opener' : 'After league game ' + (game.spanishQualifyingAfter ?? game.frenchQualifyingAfter)}
                </span>}
                {game.germanDateLabel && <span className="block break-words text-xs text-muted-foreground">{game.germanDateLabel}</span>}
                <span className="block break-words text-xs">{game.opponent ?? 'Opponents not recorded'}</span>
                {game.pokalAppearance && <span className="block text-xs text-primary">{cupRole(game.pokalAppearance)}</span>}
                <span className="block text-sm font-black tabular-nums">{game.goalsFor === null || game.goalsAgainst === null ? game.result ?? 'Score not recorded' : `${game.goalsFor}-${game.goalsAgainst}`}</span>
                {competition.id === 'qualifying' && game.result && (!game.qualifyingDateLabel || frenchQualifying) &&
                  <span className="block break-words text-xs text-muted-foreground">
                    <strong className="text-foreground">{game.result}</strong> · {game.note?.split(' · ').filter(part => part !== game.qualifyingDateLabel).join(' · ')}
                  </span>}
              </button>)}</div>
            </section>)}
          </div>}
        </div>}
      </div>
    </div>
  </div>;
}
