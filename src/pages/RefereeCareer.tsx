import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Flag, NotebookPen, Radio, ScanLine } from 'lucide-react';
import { GameNavbar } from '@/components/game/GameNavbar';
import GameSeoContent from '@/components/seo/GameSeoContent';
import PageSeo from '@/components/seo/PageSeo';
import { MatchLog, SeasonDecision } from '@/components/referee/OfficialReview';
import { refereeGuide } from '@/components/referee/refereeGuide';
import { RefereePitch } from '@/components/referee/RefereePitch';
import { registerSoccerProgressReport } from '@/lib/reportContext';
import { useOfficial } from '@/components/referee/useOfficial';
import { appointment, excludedOption, GAMES, officialPhase, PANEL, PREP, preparation, seasonAssessment,
  TARGET, type OfficialCareer, type RefAction, type Track } from '@/lib/refereeCareer';

const actionButton = 'min-h-12 rounded-xl bg-primary px-4 font-bold text-primary-foreground hover:brightness-110';
const secondary = 'min-h-11 rounded-xl border border-border bg-card px-3 font-semibold hover:border-primary disabled:opacity-60';
const caption = 'text-xs font-bold uppercase tracking-widest';

function Briefing({ career, act }: { career: OfficialCareer; act: (action: RefAction) => void }) {
  const index = career.games.length;
  const teams = appointment(career, index).teams;
  const [prep, choose] = useState<Track>(0);
  const { advice, film, control } = preparation(career, prep);
  const last = seasonAssessment(career).finished.at(-1);
  return <section className="grid gap-4 md:grid-cols-2" data-ref-briefing>
    <div className="space-y-4">
      {last && <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-sm">
        <p className="font-bold">Last match · {last.grade}/100</p>
        <p>{last.teams[0]} {last.score.join('–')} {last.teams[1]} · {last.correct}/5 correct</p>
      </div>}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <p className={caption + ' text-primary'}>Appointment {index + 1} of {GAMES}</p>
        <h2 className="text-xl font-black">{teams[0]} <span className="font-medium text-muted-foreground">v</span> {teams[1]}</h2>
        <RefereePitch />
        <p className="text-sm leading-relaxed">Make five calls. Your rulings stand, even when the assessor disagrees. Goals, penalties and dismissals change the match.</p>
        <p className="text-sm text-muted-foreground">Aim for an average of {TARGET[career.level]}/100 to {career.level === 3 ? 'meet the international standard' : 'earn promotion'}. Below 60, you can drop a level.</p>
      </div>
    </div>
    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold">Before kickoff</h2>
      <p className="text-sm text-muted-foreground">Pick one preparation for this match.</p>
      {PREP.map((item, i) => <button type="button" key={item} aria-pressed={prep === i} onClick={() => choose(i as Track)}
        className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left aria-pressed:border-primary aria-pressed:bg-primary/10">
        <span className="text-primary" aria-hidden>{i === 0 ? <Radio size={20} /> : i === 1 ? <ScanLine size={20} /> : <Flag size={20} />}</span>
        <span><span className="block text-sm font-bold">{item}</span>
          <span className="block text-xs text-muted-foreground">{['Two extra hints from your assistant.', 'Rule out one wrong call twice.', 'Start with 20 more control points.'][i]}</span></span>
      </button>)}
      <p className="text-center text-xs tabular-nums text-muted-foreground">{advice} hints · {film} film checks · {control} control</p>
      <button type="button" className={actionButton + ' w-full'} onClick={() => act({ type: 'prepare', prep })}>Start match</button>
    </div>
  </section>;
}

function OfficialDesk({ career, act }: { career: OfficialCareer; act: (action: RefAction) => boolean }) {
  const focus = useRef<HTMLDivElement>(null);
  const phase = officialPhase(career);
  const { reports, calls, review, finished } = seasonAssessment(career);
  const match = reports.at(-1);
  const game = career.games.at(-1);
  const last = phase === 'ruling' ? match?.rulings.at(-1) : undefined;
  const incident = last?.call ?? match?.current;
  // Move focus after React has committed the next panel. Hints stay in place.
  const priorPhase = useRef(phase);
  useLayoutEffect(() => {
    if (priorPhase.current === phase) return;
    priorPhase.current = phase;
    focus.current?.focus({ preventScroll: true });
    focus.current?.scrollIntoView?.({ block: 'start' });
  }, [phase]);
  return <>
    <div ref={focus} tabIndex={-1} className="space-y-4 scroll-mt-16 focus:outline-none" aria-label="Current appointment">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold">{PANEL[career.level]} · Season {career.season}</span>
        <span className="tabular-nums text-muted-foreground">{calls ? review.correct + '/' + calls + ' correct' : 'No calls yet'} · {finished.length ? review.grade + ' average' : 'Target ' + TARGET[career.level]}</span>
      </div>
      {phase === 'briefing' ? <Briefing career={career} act={act} />
        : phase === 'season' ? <SeasonDecision career={career} act={act} />
        : match && game && incident && <section className="space-y-3" data-ref-match>
          <div className="space-y-3 rounded-2xl border border-[#2b504c] bg-[#102c2c] p-3.5 text-[#ecfcf6]">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="text-[#dbff89]">{incident.minute}′ · Call {match.rulings.length + (last ? 0 : 1)}/5</span>
              <span>Control {match.control}/100{last && last.controlChange !== 0
                ? ' (' + (last.controlChange > 0 ? '+' : '') + last.controlChange + ')' : ''}</span>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center text-sm font-bold sm:text-lg">
              <span>{match.teams[0]}{match.reds[0] > 0 && ' 🟥'}{match.yellows[0] > 0 && ' 🟨'}</span>
              <span className="rounded-lg bg-black/30 px-3 py-1 text-xl font-black tabular-nums">{match.score.join(' – ')}</span>
              <span>{match.teams[1]}{match.reds[1] > 0 && ' 🟥'}{match.yellows[1] > 0 && ' 🟨'}</span>
            </div>
            {match.passage && <p className="text-center text-xs">{match.passage}</p>}
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1.1fr]">
            <div className="space-y-2">
              <RefereePitch incident={incident} />
              <p className="text-xs text-muted-foreground">{match.teams[incident.attacking]} attacking · Match {match.index + 1}/{GAMES}</p>
            </div>
            <div className="space-y-3">
              {last ? <div className="space-y-3 rounded-2xl border border-border bg-card p-4" data-ref-ruling>
                <h2 role="status" className={last.right ? 'text-lg font-black text-primary' : 'text-lg font-black text-amber-500'}>
                  {last.right ? 'Correct call' : 'Missed call'} · {incident.law}
                </h2>
                <p className="text-sm">Your call · <b>{incident.options[last.picked].label}</b>. {last.change}</p>
                {!last.right && <p className="text-sm font-bold">Expected · {incident.options[incident.correct].label}</p>}
                <p className="text-sm leading-relaxed text-muted-foreground">{incident.explanation}</p>
                {match.complete && <p className="font-bold">Full time · {match.correct}/5 correct · Grade {match.grade}/100</p>}
                <button type="button" className={actionButton + ' w-full'} onClick={() => act({ type: 'continue' })}>
                  {match.complete ? career.games.length === GAMES ? 'Season review' : 'Next appointment' : 'Next incident'}
                </button>
              </div> : <>
                <div aria-live="polite"><h2 className="text-lg font-black">{incident.title}</h2>
                  <p className="mt-1 text-sm leading-relaxed">{incident.detail}</p></div>
                <div className="grid grid-cols-2 gap-2" data-ref-choices>
                  {incident.options.map((o, index) => {
                    const removed = game.studied && index === excludedOption(incident);
                    return <button key={o.label} type="button" disabled={removed}
                      className={secondary + ' py-2.5 text-sm disabled:line-through'}
                      onClick={() => act({ type: 'call', option: index })}>{o.label}</button>;
                  })}
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button type="button" className={secondary + ' flex-1'} disabled={game.consulted || match.advice <= 0}
                    onClick={() => act({ type: 'consult' })}>Ask assistant ({match.advice})</button>
                  <button type="button" className={secondary + ' flex-1'} disabled={game.studied || match.film <= 0}
                    onClick={() => act({ type: 'film' })}>Check film ({match.film})</button>
                </div>
                {game.consulted && <p role="status" className="text-sm text-primary">{incident.hint}</p>}
                {game.studied && <p role="status" className="text-xs text-muted-foreground">Film ruled out one option.</p>}
              </>}
            </div>
          </div>
        </section>}
    </div>
    {career.season > 1 && <p className="text-sm text-muted-foreground">
      Career · {career.careerCorrect + review.correct} correct calls in {(career.season - 1) * GAMES + finished.length} completed matches{phase === 'live' || (phase === 'ruling' && !match?.complete) ? ' and the current match' : ''}
    </p>}
    <MatchLog career={career} />
  </>;
}

export default function RefereeCareer() {
  const { state, act, notice, hasSave, restart } = useOfficial();
  const [confirm, setConfirm] = useState(false);
  useLayoutEffect(() => registerSoccerProgressReport(() => {
    if (!state) return { phase: 'referee', screen: 'unavailable' };
    const screen = officialPhase(state);
    const calls = state.games.at(-1)?.answers.length ?? 0;
    return { phase: 'referee', screen, season: state.season,
      match: state.games.length + Number(screen === 'briefing'), level: state.level,
      ...(screen === 'live' || screen === 'ruling' ? { incident: calls + Number(screen === 'live') } : {}),
      ...(notice ? { save: notice } : {}) };
  }), [state, notice]);
  return <div className="min-h-screen bg-background text-foreground">
    <PageSeo title="Referee Career | DoUKnowBall" description="Take charge of soccer matches and work up to the international panel." path="/soccer-career" />
    <GameNavbar />
    <main id="dukb-main" tabIndex={-1} className="mx-auto w-full max-w-4xl space-y-4 px-4 py-5 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/soccer-career?view=saves" data-google-vignette="false" className="flex min-h-11 items-center gap-2 text-sm font-bold"><ArrowLeft size={16}/>Player careers</Link>
        <span className="text-xs text-muted-foreground">{state && hasSave && !notice ? 'Saved on this device' : 'Separate local save'}</span>
      </div>
      <h1 className="flex items-center gap-2 text-2xl font-black sm:text-3xl"><NotebookPen className="text-primary" />Referee Career</h1>
      {(!state || notice) && <div role="alert" className="rounded-xl border border-amber-500/50 p-3 text-sm">
        {!state ? 'Could not open the referee save. It has been left untouched. Check storage access and reload.'
          : notice === 'moved' ? 'The referee save changed in another tab. Reload before continuing.'
          : 'Could not save. Your last action was not applied. Free some space and retry.'}
        <button type="button" className={secondary + ' ml-2'} onClick={() => window.location.reload()}>Reload</button>
      </div>}
      {state && notice !== 'moved' && <OfficialDesk career={state} act={act} />}
      <details className="rounded-xl border border-border px-3 text-sm">
        <summary className="cursor-pointer py-3.5 font-bold">How assessments work</summary>
        <p className="mb-2">Each appointment has five situations from the 2025–26 Laws of the Game. Rulings stand. The score also includes play between decisions. The pitch illustrates the situation. Use the written distances for close calls.</p>
        <p className="mb-3">Every correct call earns 18 points and restores six control points. Errors cost control. Your final control adds up to ten grade points. Crew hints and film checks reset each match. Each season ends with a training choice until you master all three skills.</p>
      </details>
      {state && hasSave && notice !== 'moved' && <div className="text-sm">
        {confirm ? <div className="space-y-2"><p>Replace the referee career on this device? All its seasons and decisions will be lost. Player careers stay intact.</p>
          <div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={() => setConfirm(false)}>Keep career</button>
            <button type="button" className={secondary + ' text-red-500'} onClick={() => { if (restart()) setConfirm(false); }}>Replace referee career</button></div>
        </div> : <button type="button" className="min-h-11 text-muted-foreground underline" onClick={() => setConfirm(true)}>Start a new referee career</button>}
      </div>}
    </main>
    <GameSeoContent modeContent={refereeGuide} pageHasOwnH1 title="Referee Career" description="Rule on fouls, penalties and goals as you rise through four officiating levels."
      reportGameContext={{}} />
  </div>;
}
