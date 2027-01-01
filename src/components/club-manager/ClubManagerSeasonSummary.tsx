import { TransferPaymentOrder } from './TransferPaymentOrder';
import { WorldCoachHonour } from '@/components/club-manager/WorldCoachHonour';
import { useEffect, useRef, useState } from 'react';
import { LeaguePathCard } from '@/components/soccer/LeaguePathCard';
import { SegundaPlayoffCard } from '@/components/club-manager/SegundaPlayoffCard';
import { ChevronLeft, Trophy } from 'lucide-react';
import { ResultScreen } from '@/components/game/ResultScreen';
import { revealDelay } from '@/components/club-manager/Celebration';
import { cn } from '@/lib/utils';
import { dealAnswers, ExpiringDealsCheckpoint } from '@/components/club-manager/ExpiringDealsCheckpoint';
import { SerieBSurvivalReview } from './SerieBSurvivalReview';
import { SerieBField } from './SerieBField';
import { SerieBPlayoffReview } from './SerieBPlayoffReview';
import { italianChanges } from '@/lib/clubManagerItalianPyramid';
import { FrenchPromotionRace } from './FrenchPromotionRace';
import { frenchDivision } from '@/lib/clubManagerFrenchMovement';
import { careerLeagueOf, italianSurvivalTarget, incompleteFrenchFinish, needsEnglishJob, bookAwardsState, cabinetTrophyLabel, evalWorldUcl, expiringDeals, money, worldYear } from '@/lib/clubManager';
import { BOOK_FULL_SHARE, type AwardMan } from '@/lib/clubManagerLeagueBoards';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import { ClubSeasonHonour, CupScorerHonour, LeagueCoachHonour, LeagueKeeperShortlist, TeamLines } from '@/components/club-manager/SeasonHonoursCard';
import { BallonDorShortlist } from '@/components/club-manager/BallonDorShortlist';
import { LeagueGoldenBootLine } from '@/components/club-manager/LeagueLeadersCard';
import type { CareerState, SeasonSummary } from '@/lib/clubManager';
import type { SeasonFate } from '@/lib/clubManagerBoardVerdict';
import type { useClubManager } from '@/hooks/useClubManager';
import { SavePointsDoor } from '@/components/club-manager/SavePointsDoor';
import { GlobalCupsCard } from './GlobalCupsCard';
import { ClubWorldCupCard } from '@/components/club-manager/ClubWorldCupCard';
import { nationalQualifierView } from '@/lib/clubManagerNationalQualifiers';
import { nationalFinalsView } from '@/lib/clubManagerNationalFinals';
import { type NationalMentality } from '@/lib/soccerInternational';
import { SummerBudgetForecast } from '@/components/club-manager/SummerBudgetForecast';
import { PreseasonFriendlies } from '@/components/club-manager/PreseasonFriendlies';

/* Round 633: the five terms, in the order they are worth. Kept beside the
   screen that prints them rather than in the engine, because the wording is
   copy and the numbers are not. */
const SCORE_TERMS = [
  { key: 'form', label: 'League form' },
  { key: 'title', label: 'Title' },
  { key: 'cup', label: 'Cup run' },
  { key: 'euro', label: 'Europe' },
  { key: 'objectives', label: 'Board' },
] as const;

/* Round 1335: the summer move a season earned, in the review and on the career record. */
const FATE_LINE: Record<SeasonFate, string> = {
  up: 'You went up.',
  down: 'You went down.',
  escape: 'You stayed up when everyone had you going down.',
};

export default function ClubManagerSeasonSummary({ sm, c, g }: {
  sm: SeasonSummary;
  c: CareerState;
  g: Pick<ReturnType<typeof useClubManager>, 'nextSeason' | 'startNew'> & Partial<Pick<ReturnType<typeof useClubManager>, 'pointsSlot' | 'renew' | 'playNextNationalQualifier' | 'playNextNationalFinal' | 'commitFriendly' | 'commitEuropeanQualifier'>>;
}) {
  const trophyLine = sm.trophies.length ? sm.trophies.map(() => '🏆').join('') : '-';
  const safetyLine = !c.historicalItalianPyramid && !sm.fate && sm.season === c.season && sm.club === c.clubName ? italianSurvivalTarget(c) : undefined;
  const belowLine = safetyLine !== undefined && sm.position > safetyLine;
  const reviewedSeason = c.history.find(row => row.season === sm.season && row.club === sm.club);
  const lastSeason = reviewedSeason?.leagueId && reviewedSeason.leagueSize
    ? c.history.find(row => row.season === sm.season - 1 && row.club === reviewedSeason.club
      && row.leagueId === reviewedSeason.leagueId && row.leagueSize === reviewedSeason.leagueSize)
    : undefined;
  const pointsChange = lastSeason ? sm.points - lastSeason.points : 0;
  /* Optional: a summary stored before Round 633 carries no breakdown, and the
     block below simply does not render for it. */
  const parts = sm.seasonScoreParts;
  const partsTotal = parts ? parts.form + parts.title + parts.cup + parts.euro + parts.objectives : 0;
  /* Round 783: a move you booked through an application outranks the offers,
     and the rollover takes it whatever the button is tapped with. */
  const summerMove = c.jobHunt?.summerMove ?? null;
  let tick = 0;
  const tickIn = () => ({ animationDelay: revealDelay(tick++) });
  /* Round 1503: the Champions League a save follows from outside it plays its final after the last league game in
     today's world, so the season ends before the Cups tile can show it: the winner lands here. Read only. */
  const italy = italianChanges(c);
  const incompleteItaly = c.historicalItalianPyramid === 1 && !italy;
  const incompleteFrance = incompleteFrenchFinish(c);
  const leavesItaly = !summerMove && italy?.survival?.out.includes(c.clubName);
  const needsJob = leavesItaly || needsEnglishJob(c);
  const france = c.historicalFrenchPlayoffs && c.frenchPlayoffs && frenchDivision(c, careerLeagueOf(c).id);
  const watchedFinal = (() => {
    try {
      const r = c.uclGroup ? null : evalWorldUcl(c);
      return r?.done && r.winner && r.runnerUp ? { winner: r.winner, runnerUp: r.runnerUp } : null;
    } catch {
      return null;
    }
  })();
  /* Round 1311: the league's awards from the book. A summary written before them has no `awards`; it
     prints as it always did, plus, on a season the book could not settle, one line that says why. */
  const awards = sm.awards;
  const awardsBy = awards ? null : bookAwardsState(c);
  const [teamOpen, setTeamOpen] = useState(false);
  /* Round 1335: an offer asks before it moves the career. The question opens in place of the list, in the
     same panel, and only "Take the job" moves anything. Keyed on the season, so the next review opens on the
     list. Focus follows: to the question's button when it opens, back to the card that was tapped. */
  const [asking, setAsking] = useState<{ season: number; club: string } | null>(null);
  const askingOffer = asking && asking.season === sm.season ? sm.offers.find(o => o.club === asking.club) ?? null : null;
  const takeRef = useRef<HTMLButtonElement>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const backTo = useRef<string | null>(null);
  // A move out of Serie B is compulsory. The main action can take the
  // manager to the offers, but never picks a job or advances the save.
  const browseJobs = leavesItaly && sm.offers.length > 0;
  const showJobs = () => {
    const button = askingOffer ? takeRef.current : cardRefs.current[sm.offers[0].club];
    if (!button) return;
    setBackedIn(sm.season);
    button.focus({ preventScroll: true });
    button.scrollIntoView?.({ block: 'center', behavior: 'instant' });
  };
  /* Review fix: the list Back returns to is the one already on screen, so it does not rise in again (the
     cards would sit invisible for most of a second with focus on one of them). Keyed on the season. */
  const [backedIn, setBackedIn] = useState<number | null>(null);
  useEffect(() => {
    const button = askingOffer ? takeRef.current : backTo.current ? cardRefs.current[backTo.current] : null;
    backTo.current = null;
    if (!button) return;
    button.focus({ preventScroll: true });
    // The confirmation can be much taller than the offer it replaced.
    // Keep the decision and its context together, even above the mobile footer.
    const { top, bottom } = button.getBoundingClientRect();
    const height = window.visualViewport?.height ?? window.innerHeight;
    if (top < 64 || bottom > height - 76) {
      const panel = button.closest('[data-cm-offer-confirm]');
      const target = panel && panel.getBoundingClientRect().height <= height - 140 ? panel : button;
      target.scrollIntoView?.({ block: 'center', behavior: 'instant' });
    }
  }, [askingOffer]);
  /* Round 1597: the summer contracts checkpoint. The men are fixed when the review opens, so a man renewed here
     keeps his row and the page does not jump; reset if the review is ever handed another season. Not asked when
     the manager is leaving for a job he booked (summerMove): the squad stays with the old club. Round 1597 fix: a
     man out on loan from me in his last year is asked about too (expiringDeals), or he came home and walked unseen. */
  const freshDeals = () => ({ season: sm.season, ids: summerMove ? [] : expiringDeals(c).map(d => d.player.id), letGo: new Set<string>() });
  const [deals, setDeals] = useState(freshDeals);
  if (deals.season !== sm.season) setDeals(freshDeals());
  const openDeals = dealAnswers(c, deals.ids, deals.letGo).filter(r => r.answer === 'open').length;
  const qualifier = g.playNextNationalQualifier ? nationalQualifierView(c) : null;
  const needsQualifier = !!(qualifier?.played.length && qualifier.next);
  const [legNotice, setLegNotice] = useState('');
  const [qualifierNotice, setQualifierNotice] = useState('');
  const finals = g.playNextNationalFinal ? nationalFinalsView(c) : null;
  const needsFinal = !!(finals?.played.length && finals.next);
  const [finalsTactics, setFinalsTactics] = useState<NationalMentality>(c.nationJob?.mentality ?? 'balanced');
  const [finalsNotice, setFinalsNotice] = useState('');
  const mineInTeam = awards?.xi ? awards.xi.filter(m => (m[3] & 2) !== 0).length : 0;
  const winner = (m: AwardMan) => (
    <><span className={cn('font-bold', (m[3] & 2) !== 0 && 'text-primary')}>{m[0]}</span>{(m[3] & 1) !== 0 && <MadeUpTag className="ml-1" />} ({m[1]}, {m[2]})</>
  );
  return (
<ResultScreen
          won={sm.verdictGrade === 'A' || sm.verdictGrade === 'B' ? true : sm.verdictGrade === 'C' ? undefined : false}
          outcomeEmoji={sm.trophies.length > 0 ? '🏆' : sm.position <= 4 ? '🥈' : sm.verdictGrade === 'F' ? '😬' : '⚽'}
          headline={`Board verdict: ${sm.verdictGrade}`}
          statLine={`${sm.wins}W ${sm.draws}D ${sm.losses}L · GF ${sm.gf} GA ${sm.ga}`}
          funFact={belowLine ? `You finished #${sm.position}. The board wanted a top ${safetyLine} finish.` : sm.verdict}
          statRow={[
            { label: 'Finish', value: `#${sm.position}` },
            { label: 'Points', value: sm.points },
            { label: 'Season Score', value: sm.seasonScore },
          ]}
          emojiGrid={`🏟️ S${sm.season} · #${sm.position} · ${sm.points}pts · ${trophyLine}`}
          share={{
            score: `#${sm.position} (${sm.points} pts, ${sm.trophies.length} trophies)`,
            gameName: 'Club Manager',
            gamePath: '/club-manager',
          }}
          onPlayAgain={browseJobs ? showJobs : () => g.nextSeason()}
          playAgainDisabled={!browseJobs && (openDeals > 0 || needsQualifier || needsFinal || incompleteItaly || incompleteFrance || needsJob)}
          playAgainLabel={browseJobs ? (askingOffer ? 'Review job offer' : 'View job offers') : needsJob ? 'Choose your next club below'
            : incompleteItaly ? 'Check the Italian results first' : incompleteFrance ? 'Check the French results first' : openDeals > 0 ? `Answer ${openDeals} deal${openDeals === 1 ? '' : 's'} first`
            : needsQualifier ? 'Finish national qualifying first'
              : needsFinal ? 'Finish the national finals first'
                : summerMove ? `Start Season ${sm.season + 1} at ${summerMove.club}` : `Continue to Season ${sm.season + 1}`}
          playNext={
            <div className="space-y-3">
              {incompleteItaly && <p role="alert" className="rounded-xl border border-destructive p-3 text-sm">
                The Italian scores don’t match the final tables. We’ve kept your season intact. Try an earlier save or report this with your club and season.
              </p>}
              {italy && <section aria-label="Italian promotion and relegation" className="space-y-2 rounded-xl border border-border bg-card p-3 text-left text-sm">
                <h3 className="font-bold">Italy next season</h3>
                <p><span className="font-semibold text-primary">Up to Serie A</span> · {italy.up.join(', ')}</p>
                <p><span className="font-semibold text-foreground">Down to Serie B</span> · {italy.down.join(', ')}</p>
                {italy.survival && italy.promotedToB && <SerieBSurvivalReview result={italy.survival} promoted={italy.promotedToB} club={c.clubName} prima={italy.prima} lega={italy.lega} />}
                <SerieBField career={c} next={italy} />
                {italy.playoffs && <SerieBPlayoffReview result={italy.playoffs} club={c.clubName} admitted={italy.up.includes(italy.playoffs.promoted)} />}
              </section>}
              {france && !incompleteFrance && <FrenchPromotionRace career={c} division={france} />}
              {incompleteFrance && <p role="alert" className="rounded-xl border border-destructive p-3 text-sm">
                The French scores don’t match the final tables. We’ve kept this season intact. Try an earlier save or report the issue with your club and season.
              </p>}
              {qualifier && <details data-cm-national-qualifiers open={qualifier.played.length > 0 || undefined}
                className="rounded-xl border border-border bg-card px-3 text-left text-xs">
                <summary className="min-h-11 cursor-pointer py-3 font-bold">{qualifier.year} {qualifier.tournament} qualifying</summary>
                <div className="space-y-2 pb-3">
                  <p>Play the qualifiers one at a time with your national XI and tactics. If you continue to next season before playing, the game simulates the full campaign.</p>
                  <table className="w-full text-left tabular-nums">
                    <caption className="text-left">Qualifying group · top {qualifier.through} advance</caption>
                    <thead><tr><th scope="col">Nation</th><th scope="col" className="text-right">Played</th><th scope="col" className="text-right">GD</th><th scope="col" className="text-right">Pts</th></tr></thead>
                    <tbody>{qualifier.table.table.map(row => <tr key={row.nation}>
                      <th scope="row" className="font-medium">{row.nation}</th><td className="text-right">{row.played}</td>
                      <td className="text-right">{row.gf - row.ga}</td><td className="text-right">{row.points}</td>
                    </tr>)}</tbody>
                  </table>
                  {qualifier.next && <button type="button"
                    className="min-h-11 rounded-lg bg-primary px-3 font-semibold text-primary-foreground"
                    onClick={() => setQualifierNotice(g.playNextNationalQualifier?.(qualifier.next!.id) ? '' : 'The fixture could not be saved.')}>
                    Play qualifier {qualifier.played.length + 1} of {qualifier.fixtureCount}. {qualifier.next.home} vs {qualifier.next.away}
                  </button>}
                  {!qualifier.next && <p role="status">{qualifier.table.qualified ? 'Qualified for the finals.' : 'Did not qualify.'}</p>}
                  {qualifierNotice && <p role="status">{qualifierNotice}</p>}
                  {qualifier.played.length > 0 && <ol className="space-y-1">
                    {qualifier.played.map(match => <li key={match.home + match.away}>{match.home} {match.homeGoals}-{match.awayGoals} {match.away}</li>)}
                  </ol>}
                </div>
              </details>}
              {finals && <details data-cm-national-finals open={finals.played.length > 0 || undefined}
                className="rounded-xl border border-border bg-card px-3 text-left text-xs">
                <summary className="min-h-11 cursor-pointer py-3 font-bold">{finals.year} {finals.tournament} finals</summary>
                <div className="space-y-2 pb-3">
                  <p>Pick tactics for each match. Continue before the first match to simulate the finals in one go.</p>
                  {finals.next && <>
                    <label className="flex items-center gap-2">
                      Match tactics
                      <select className="min-h-11 rounded-lg border border-border bg-background px-2"
                        value={finalsTactics} onChange={e => setFinalsTactics(e.target.value as NationalMentality)}>
                        <option value="defensive">Defensive</option>
                        <option value="balanced">Balanced</option>
                        <option value="attacking">Attacking</option>
                      </select>
                    </label>
                    <button type="button" className="min-h-11 rounded-lg bg-primary px-3 font-semibold text-primary-foreground"
                      onClick={() => setFinalsNotice(g.playNextNationalFinal?.(finals.next!.id, finalsTactics) ? '' : 'The fixture could not be saved.')}>
                      Play {finals.next.round}. {finals.next.home} vs {finals.next.away}
                    </button>
                  </>}
                  {finals.result && <p role="status">{finals.result}</p>}
                  {finalsNotice && <p role="status">{finalsNotice}</p>}
                  {finals.played.length > 0 && <ol className="space-y-1">
                    {finals.played.map((match, i) => <li key={i}>
                      {match.round} · {match.home} {match.homeGoals}-{match.awayGoals} {match.away}
                      {match.mentality && <span className="capitalize"> · {match.mentality}</span>}
                      {match.pens && match.winner && ` · ${match.winner} won on penalties`}
                    </li>)}
                  </ol>}
                </div>
              </details>}
              {summerMove && (
                <div data-summer-move className="text-left bg-surface-2 border border-gold/40 rounded-xl p-3">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">🧳 Agreed during the season</div>
                  <p className="text-sm font-bold text-foreground">You take over at {summerMove.club} for Season {sm.season + 1}.</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{summerMove.blurb}</p>
                  <TransferPaymentOrder career={c} buyer={summerMove.club} when="summer" />
                </div>
              )}
              {needsJob && <p role="status" className="rounded-xl border border-border p-3 text-left text-sm">
                {leavesItaly ? 'Serie B is the lowest league you can manage in Italy. Pick a new job below to keep your career going.'
                  : c.clubName + ' dropped into the sixth tier. This career goes down to the National League. Pick a job below to keep going.'}
              </p>}
              {!summerMove && !needsJob && <div className="text-left"><SummerBudgetForecast key={sm.season} career={c} /></div>}
              {!summerMove && sm.offers.length > 0 && (
                <div data-cm-offers className="text-left bg-surface-2 border border-border/60 rounded-xl p-3">
                  <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">📞 Job offers on the table</div>
                  {askingOffer ? (
                    <div data-cm-offer-confirm role="group" aria-labelledby="cm-offer-question">
                      <p id="cm-offer-question" className="text-sm font-bold text-primary">Take the {askingOffer.club} job?</p>
                      <p className="text-xs text-muted-foreground mt-1">{askingOffer.blurb}</p>
                      <p className="text-xs text-foreground mt-1.5">
                        {c.customClub?.foundingItalianLeague
                          ? <>{c.customClub.replacedClub} will take {c.clubName}’s place when you leave. </>
                          : <>Your players and unspent money stay at {c.clubName}. </>}
                        You’ll start Season {sm.season + 1} with {askingOffer.club}’s squad and budget.
                      </p>
                      <TransferPaymentOrder career={c} buyer={askingOffer.club} when="summer" />
                      <div className="flex gap-2 mt-2.5">
                        <button
                          ref={takeRef}
                          data-cm-offer-take
                          disabled={needsQualifier || needsFinal || incompleteItaly || incompleteFrance}
                          onClick={() => g.nextSeason(askingOffer.club)}
                          className="min-h-[44px] flex-1 rounded-lg bg-primary px-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                        >
                          {needsQualifier ? 'Finish qualifying first' : needsFinal ? 'Finish the finals first' : 'Take the job'}
                        </button>
                        <button
                          data-cm-offer-back
                          onClick={() => { backTo.current = askingOffer.club; setBackedIn(sm.season); setAsking(null); }}
                          className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-border px-4 text-sm text-foreground hover:bg-primary/10 transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />Back
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Round 530: each offer rises in on its own beat, keyed on
                          the season so next year's offers rise again. The button
                          works from frame one; only its opacity is on the way in. */}
                      {sm.offers.map((o, i) => (
                        <button
                          key={`${sm.season}:${o.club}`}
                          ref={el => { cardRefs.current[o.club] = el; }}
                          data-cm-offer={o.club}
                          onClick={() => setAsking({ season: sm.season, club: o.club })}
                          className={cn('w-full mb-2 last:mb-0 rounded-lg border border-primary/40 bg-primary/5 p-2.5 text-left hover:bg-primary/15 transition-colors', backedIn !== sm.season && 'cm-rise')}
                          style={backedIn === sm.season ? undefined : { animationDelay: revealDelay(i) }}
                        >
                          <div className="text-sm font-bold text-primary">{o.club} want you as manager</div>
                          <div className="text-[10px] text-muted-foreground">{o.blurb}</div>
                        </button>
                      ))}
                      <p data-cm-offer-note className="text-xs text-muted-foreground">Tap an offer to see it first. Nothing moves until you take the job.</p>
                    </>
                  )}
                </div>
              )}
              <button onClick={g.startNew} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                Start a new manager (this career stays saved)
              </button>
            </div>
          }
        >
          {lastSeason && (
            <p className="mb-2 text-left text-xs tabular-nums text-muted-foreground">
              <span className="font-semibold text-foreground">Last season (S{lastSeason.season})</span>
              {' · '}#{lastSeason.position} · {lastSeason.points} pts
              {' · '}{pointsChange === 0 ? 'Same points this season' : `${pointsChange > 0 ? '+' : ''}${pointsChange} pts this season`}
            </p>
          )}
          {/* Round 530: every line below ticks in on its own beat, keyed on
              the season. ResultScreen mounts CelebrationStyles, so the
              classes are live here. A trophy line glows once it has landed:
              the glow sits on an inner span because cm-tick-in and
              cm-gold-glow both set the animation shorthand and would cancel
              each other on one element, which would leave the trophy line at
              opacity 0 for good. */}
          <div key={sm.season} data-season-lines className="text-left space-y-1.5 mb-2">
            <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
              <Trophy className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
              Champions: <span className="font-bold">{sm.champion}</span>
            </p>
            {watchedFinal && (
              <p data-cm-world-final-line className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">⭐</span>
                <span>Champions League: <span className="font-bold">{watchedFinal.winner}</span> beat {watchedFinal.runnerUp} in the final.</span>
              </p>
            )}
            {belowLine && (
              <p data-cm-unlinked-division className="rounded-lg border border-border bg-card p-3 text-left text-sm text-foreground">
                You finished in the drop zone. Serie B isn’t in this save, so {sm.club} will stay in Serie A.
              </p>
            )}
            {sm.fate && (
              <p data-cm-fate={sm.fate} className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">{sm.fate === 'up' ? '⬆️' : sm.fate === 'down' ? '⬇️' : '🛟'}</span>
                <span className="font-bold">{FATE_LINE[sm.fate]}</span>
              </p>
            )}
            {c.spanishPlayoffs?.season === sm.season && c.spanishPlayoffs.seeds.includes(c.clubName) && (
              <SegundaPlayoffCard field={c.spanishPlayoffs} club={c.clubName} />
            )}
            {sm.trophies.map(t => {
              /* The glow starts 0.35s after this line's own beat, once the
                 tick-in has finished. */
              const glowAt = revealDelay(tick, 0.95);
              return (
                <p key={t} className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                  <Trophy className="w-3.5 h-3.5 text-gold mt-0.5 shrink-0" />
                  <span>
                    You won the{' '}
                    <span className="cm-gold-glow font-bold rounded px-1 text-gold" style={{ animationDelay: glowAt }}>
                      {cabinetTrophyLabel(c.history, { name: t, season: sm.season })}
                    </span>!
                  </span>
                </p>
              );
            })}
            {sm.topScorer && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">⚽</span><span>Your top scorer: {sm.topScorer.name} ({sm.topScorer.goals} goals)</span>
              </p>
            )}
            {sm.topAssister && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">🎯</span><span>Your most assists: {sm.topAssister.name} ({sm.topAssister.assists})</span>
              </p>
            )}
            {/* Round 165: the season's individual honours. */}
            {sm.leagueGoldenBoot ? (
              <div className="cm-tick-in" style={tickIn()}><LeagueGoldenBootLine boot={sm.leagueGoldenBoot} /></div>
            ) : sm.goldenBoot && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">👟</span><span>Golden boot: <span className="font-bold">{sm.goldenBoot.name}</span> ({sm.goldenBoot.club}, {sm.goldenBoot.goals} goals)</span>
              </p>
            )}
            {awards?.ast && (
              <p data-cm-award="ast" className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">🅰️</span><span>Most assists in the league: {winner(awards.ast)}</span>
              </p>
            )}
            {awards?.glove && (
              <p data-cm-award="glove" className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">🧤</span><span>Most clean sheets: {winner(awards.glove)}</span>
              </p>
            )}
            {awards?.xi && (teamOpen ? (
              <div data-cm-team-open className="text-left rounded-xl border border-border p-3 space-y-2">
                <button type="button" data-cm-team-back onClick={() => setTeamOpen(false)} className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] pr-2 text-xs text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div className="text-sm font-bold text-foreground">🌟 Team of the season</div>
                <TeamLines xi={awards.xi} />
              </div>
            ) : (
              <button type="button" data-cm-team-tile onClick={() => setTeamOpen(true)} className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 py-2 text-left text-sm hover:border-primary">
                <span className="mr-1">🌟</span>Team of the season <span className="text-xs text-muted-foreground">{mineInTeam ? `${mineInTeam} of yours made it` : 'None of yours this time'}</span>
              </button>
            ))}
            {awards && awards.cov < BOOK_FULL_SHARE && (
              <p data-cm-award-thin className="text-[9px] text-yellow-500/80">The data covers only part of this league: {awards.cov} in 100 of the other clubs' goals had a name on them this season.</p>
            )}
            {awardsBy && awardsBy.by !== 'book' && sm.leagueGoldenBoot && (
              <p data-cm-award-withheld className="text-[10px] text-muted-foreground">
                {awardsBy.by === 'thin' ? `Only ${awardsBy.share} in 100 of the other clubs' goals had a name on them.` : 'The league book only covered part of this season.'}
                {' '}Most assists, most clean sheets and team of the season need more league records.
              </p>
            )}
            {awardsBy && awardsBy.by !== 'book' && !sm.leagueGoldenBoot && (
              <p data-cm-award-withheld className="text-[10px] text-muted-foreground">{awardsBy.by === 'thin'
                ? `Only ${awardsBy.share} in 100 of the other clubs' goals had a name on them, too few to settle awards on, so the golden boot went to the scorers' race and there are no most assists, most clean sheets or team of the season awards this time.`
                : 'The league book only covered part of this season, so the golden boot went to the scorers\' race and there are no most assists, most clean sheets or team of the season awards this time.'}</p>
            )}
            {sm.playerOfSeason && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">🎖️</span><span>Player of the season: <span className="font-bold">{sm.playerOfSeason.name}</span> ({sm.playerOfSeason.club})</span>
              </p>
            )}
            {sm.ballonDor && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">🌍</span>Ballon d'Or: <span className="font-bold">{sm.ballonDor.name}</span> ({sm.ballonDor.club})
              </p>
            )}
            {!!sm.ballonDorShortlist?.length && (
              <BallonDorShortlist rows={sm.ballonDorShortlist} />
            )}
            {sm.worldCoachAward && <WorldCoachHonour award={sm.worldCoachAward} />}
            {sm.leagueCoachAward && <LeagueCoachHonour award={sm.leagueCoachAward} />}
            {sm.clubSeasonAward && <ClubSeasonHonour award={sm.clubSeasonAward} />}
            {awards && <LeagueKeeperShortlist awards={awards} />}
            {/* Round 1593: the Europa League season my club played, one line. */}
            {sm.uelRun && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()} data-cm-review-uel="1">
                <span className="shrink-0">🟠</span>Europa League: {sm.uelRun}
              </p>
            )}
            <CupScorerHonour award={sm.uclScorerAward} myClub={c.clubName} competition="Champions League" scope="ucl" />
            <CupScorerHonour award={sm.uelScorerAward} myClub={sm.uelScorerClub ?? c.clubName} competition="Europa League" scope="uel" />
            {sm.domesticScorerAward && <CupScorerHonour award={sm.domesticScorerAward.winners} myClub={c.clubName}
              competition={sm.domesticScorerAward.competition} scope="cup" />}
            <GlobalCupsCard career={c} review />
            {c.clubWorldCup2025 && worldYear(c) === 2024 && (
              <details className="rounded-xl border border-border px-2">
                <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold">2025 Club World Cup: {c.clubWorldCup2025.result}</summary>
                <ClubWorldCupCard cup={c.clubWorldCup2025} />
              </details>
            )}
            {sm.qualifiedUcl && (
              <p className="cm-tick-in text-sm text-foreground flex items-start gap-2" style={tickIn()}>
                <span className="shrink-0">⭐</span>Qualified for next season's Champions League{sm.europaEntry ? ' via the Europa League holder spot' : ''}
              </p>
            )}
            {/* Round 633: the season score shows its working. It used to be
                league points plus 10 a trophy, which meant the tile next to
                Finish and Points was really reading which club you picked, so
                there was nothing to explain. Now it is five things you did,
                and a number a player cannot explain is a number they cannot
                aim at. Only the terms that scored anything are listed. */}
            {parts && (
              <div className="pt-1">
                <div className="cm-tick-in text-[10px] text-muted-foreground uppercase tracking-wider mb-1" style={tickIn()}>
                  Season score {sm.seasonScore} of 130
                </div>
                <p className="cm-tick-in text-xs text-muted-foreground" style={tickIn()}>
                  {SCORE_TERMS.filter(t => parts[t.key] > 0).map(t => `${t.label} ${parts[t.key]}`).join(' · ') || 'Nothing scored this season'}
                  {/* The five terms are worth 154 between them and the scale
                      stops at 130, so an outstanding season earns more than it
                      can be paid. Saying so beats printing a list that visibly
                      adds up to more than the number printed above it. */}
                  {partsTotal > sm.seasonScore && ` · ${partsTotal} earned, capped at 130`}
                </p>
              </div>
            )}
            {sm.objectives && sm.objectives.length > 0 && (
              <div className="pt-1">
                <div className="cm-tick-in text-[10px] text-muted-foreground uppercase tracking-wider mb-1" style={tickIn()}>Board objectives</div>
                {sm.objectives.map((o, i) => (
                  <p key={i} className={cn('cm-tick-in text-xs', o.hit ? 'text-emerald-400' : 'text-red-400')} style={tickIn()}>
                    {o.hit ? '✓' : '✗'} <span className="text-foreground">{o.label}</span>
                  </p>
                ))}
              </div>
            )}
            {sm.signings.length > 0 && (
              <div className="pt-1">
                <div className="cm-tick-in text-[10px] text-muted-foreground uppercase tracking-wider mb-1" style={tickIn()}>Transfer business</div>
                {sm.signings.slice(0, 8).map((t, i) => (
                  <p key={i} className="cm-tick-in text-xs text-muted-foreground" style={tickIn()}>
                    {t.dir === 'in' ? '🟢 IN' : '🔴 OUT'} {t.name} ({money(t.fee, c)})
                  </p>
                ))}
              </div>
            )}
          </div>
          {sm.qualifyingPath && <div className="mt-3">
            <LeaguePathCard path={sm.qualifyingPath} onPlay={g.commitEuropeanQualifier ? call => {
              const saved = g.commitEuropeanQualifier?.(c, sm.qualifyingPath!.calls.length, call);
              setLegNotice(saved ? '' : 'Couldn’t save that leg. Check your save slot and try again.');
            } : undefined} />
            {legNotice && <p role="alert" className="mt-1 text-xs">{legNotice}</p>}
          </div>}
          {g.commitFriendly && (
            <div className="mt-3"><PreseasonFriendlies career={c} onAction={g.commitFriendly} /></div>
          )}
          {/* Round 1513 review: the save points, before the summer runs. */}
          {g.pointsSlot && <div className="mt-3"><SavePointsDoor career={c} pointsSlot={g.pointsSlot} /></div>}
          {/* Round 1597: the summer contracts checkpoint, the last thing before Continue. */}
          <ExpiringDealsCheckpoint
            c={c}
            ids={deals.ids}
            letGo={deals.letGo}
            onRenew={(id, years) => years === undefined ? g.renew?.(id) : g.renew?.(id, years)}
            onLetGo={id => setDeals(d => ({ ...d, letGo: new Set([...d.letGo, id]) }))}
            onLetRestGo={() => setDeals(d => ({ ...d, letGo: new Set([...d.letGo, ...dealAnswers(c, d.ids, d.letGo).filter(r => r.answer === 'open').map(r => r.id)]) }))}
          />
        </ResultScreen>
  );
}

export { SackedCareerSummary } from './SackedCareerSummary';
