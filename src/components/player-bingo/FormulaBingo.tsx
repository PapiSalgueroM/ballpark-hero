import { useEffect, useRef, useState } from 'react';
import { Flag, Gauge, RotateCcw, SkipForward } from 'lucide-react';
import { GiveUpButton } from '@/components/game/GiveUpButton';
import { RulesGate } from '@/components/game/RulesGate';
import { ResultScreen } from '@/components/game/ResultScreen';
import { DialogDescription } from '@/components/ui/dialog';
import { FirstLineBanner } from '@/components/player-bingo/LineBanner';
import { BoardRecall } from '@/components/player-bingo/BoardRecall';
import { type RacingDriver, racingDrivers } from '@/data/formulaBingo';
import { BOARD_SIZE, buildShareGrid, layoutGrid, START_LIVES } from '@/lib/playerBingo';
import { withBingoLock } from '@/lib/playerBingoRecall';
import {
  dealFormula, encodeFormula, FORMULA_KEY, formulaRecall, formulaScore, PIT_STOPS, playFormula,
  restoreFormula, type FormulaBoard,
} from '@/lib/formulaBingo';
import { cn } from '@/lib/utils';

function readSession() {
  try {
    const raw = localStorage.getItem(FORMULA_KEY);
    return { raw, run: restoreFormula(raw), local: true, earned: false };
  } catch { return { raw: null, run: null, local: false, earned: false }; }
}

function useFormulaBoard() {
  const [session, setSession] = useState(readSession);
  const [changed, setChanged] = useState(false);
  const busy = useRef(false);

  function update(next: FormulaBoard) {
    if (busy.current || next === session.run) return;
    busy.current = true;
    withBingoLock(FORMULA_KEY, () => {
      busy.current = false;
      const raw = encodeFormula(next);
      let local = session.local;
      try {
        // A second tab may have already settled this board. Only its owner
        // can record that result. A stale click simply restores the newer play.
        if (local && localStorage.getItem(FORMULA_KEY) !== session.raw) {
          setSession(readSession());
          setChanged(true);
          return;
        }
        if (local) localStorage.setItem(FORMULA_KEY, raw);
      } catch { local = false; }
      setChanged(false);
      setSession({ run: next, raw, local, earned: !!next.end && !session.run?.end });
    });
  }
  const start = () => {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    update(dealFormula(seed));
  };
  return { ...session, update, changed, start };
}

function FormulaRules() {
  return <div className="space-y-3 text-left text-sm">
    <p>Each of the 42 drivers won at least eight Formula 1 Grands Prix through 2025. Tap one square the driver fits. A miss costs one strike. Three strikes end the board.</p>
    <p><strong>Peak</strong> means the most Grand Prix wins in one season. A <strong>win year</strong> is a season with a win. Years count seasons in the standings. P2 and Top 3 mean final championship places.</p>
    <p>For example, Ayrton Senna won three titles. He fits both 3+ titles and Won in 1990s. Pick the one that helps your line.</p>
    <p><strong>Skip</strong> passes on a driver for good. Spend one of two <strong>pit stops</strong> to send a driver to the back of the queue instead. You can see who comes next.</p>
    <p>Complete a row, column or diagonal for 100 points. The centre is free. Bank your first line or carry on with one extra strike. You keep every line even if you strike out. Fill all 24 squares for a 500 point bonus.</p>
    <p>Results cover 1950 to 2025 only. Grand Prix wins exclude sprints. The historical standings were checked against the Formula 1 results archive and Jolpica.</p>
  </div>;
}

function facts(d: RacingDriver) {
  return d.wins + ' wins · Peak ' + d.peak + ' · ' + d.seasons + ' years · P2 × ' + d.second + ' · Top 3 × ' + d.topThree;
}

function DriverRecord({ driver }: { driver: RacingDriver }) {
  return <div className="space-y-1 text-xs text-muted-foreground">
    <p>{facts(driver)}</p>
    <p><strong>Titles</strong> {driver.titles.join(', ') || 'None'}</p>
    <p><strong>Win years ({driver.winYears.length})</strong> {driver.winYears.join(', ')}</p>
  </div>;
}

function Review({ run }: { run: FormulaBoard }) {
  const last = run.feedback;
  if (!last) return null;
  const fits = run.tiles.filter(t => t.test(last.driver));
  return <details className="rounded-xl border bg-card px-3">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">{last.driver.name} · {last.text}</summary>
    <div className="space-y-2 pb-3">
      <DriverRecord driver={last.driver} />
      <p className="text-sm">Matching clues on this board · {fits.map(t => t.label).join(', ') || 'None'}</p>
    </div>
  </details>;
}

const action = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-sm font-semibold hover:border-primary disabled:opacity-60';

export default function FormulaBingo({ onReport }: { onReport: (report: Record<string, unknown>) => void }) {
  const { run, update, start, local, earned, raw, changed } = useFormulaBoard();
  const focus = useRef<HTMLDivElement>(null);
  const [rules, setRules] = useState(false);
  const [list, setList] = useState(false);
  useEffect(() => {
    onReport({
      mode: 'formula', phase: !run ? 'ready' : run.end ?? (run.choice ? 'bank' : 'playing'),
      board: run?.seed, driver: run?.queue[0]?.name, lastDriver: run?.feedback?.driver.name,
      lastMove: run?.moves.at(-1), strikes: run?.strikes, lines: run?.lines,
    });
  }, [run, onReport]);
  useEffect(() => {
    focus.current?.focus({ preventScroll: true });
    focus.current?.scrollIntoView?.({ block: 'nearest' });
  }, [run?.seed, run?.moves.length, changed]);

  const notices = <>
    {!local && <p role="status" className="text-sm font-semibold">Storage unavailable. Further progress stays in this tab only.</p>}
    {changed && <p role="status" className="text-sm">This board changed in another tab. Its latest result is shown. Your last action was not applied.</p>}
  </>;
  const help = <RulesGate floatingTrigger={false} title="Formula racing bingo" state={{ open: rules, setOpen: setRules }} className="min-h-11 min-w-11">
    <DialogDescription className="sr-only">Place drivers by their results from 1950 through 2025 and complete a line.</DialogDescription>
    <FormulaRules />
  </RulesGate>;
  if (!run) return <section className="mx-auto max-w-lg space-y-4 rounded-2xl border bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-xl font-bold"><Flag className="text-primary" aria-hidden />Formula racing bingo</h2>
      {help}
    </div>
    {notices}
    {raw !== null && <p role="alert">The saved racing board could not be verified. Starting a fresh board will replace it.</p>}
    <button type="button" onClick={start} className="min-h-12 w-full rounded-xl bg-primary px-4 font-bold text-primary-foreground">Start racing board</button>
    <FormulaRules />
  </section>;

  const [driver, next] = run.queue;
  const score = formulaScore(run);
  const filled = Object.keys(run.locked).length;
  const strikes = START_LIVES + Number(run.extended);
  const complete = Boolean(run.end);
  const move = (id: string) => update(playFormula(run, id));
  const cells = layoutGrid(run.tiles);
  const endText = run.end === 'blackout' ? 'Blackout! All 24 squares filled.' : run.end === 'deck' ? 'All 42 drivers called.'
    : run.end === 'strikes' ? 'Out of strikes.' : run.lines ? 'Lines banked.' : 'Board ended early.';

  return <section className="mx-auto max-w-2xl space-y-3" aria-label="Formula racing bingo">
    {notices}
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold tabular-nums">
      <span>{run.lines}/12 lines · {filled}/{BOARD_SIZE} tiles</span>
      <span>{run.strikes}/{strikes} strikes · {score} pts</span>
      {help}
    </div>
    <div ref={focus} tabIndex={-1} className="scroll-mt-20 rounded-xl focus:outline-none" aria-label={complete ? endText : run.choice ? 'Line complete' : 'Current driver'}>
      {complete ? <ResultScreen
        recordCompletionOnMount={earned}
        completionScore={score}
        won={!!run.lines}
        outcomeEmoji="🏁"
        headline={run.end === 'blackout' ? 'Blackout!' : run.lines ? 'Bingo!' : 'Chequered flag'}
        statLine={run.lines + '/12 lines · ' + filled + '/24 tiles · ' + score + ' pts'}
        funFact={endText + (run.end === 'blackout' ? ' 1,200 line points and 500 bonus points.' : '')}
        emojiGrid={buildShareGrid(run.tiles, run.locked)}
        share={{ score: run.lines + '/12 lines · ' + score + ' pts', gameName: 'Player Bingo · Formula racing', gamePath: '/player-bingo' }}
        onPlayAgain={start} playAgainLabel="New racing board"
      >
        <BoardRecall tiles={run.tiles} locked={run.locked} answers={run.answers}
          onAnswer={(index, answer) => update(formulaRecall(run, index, answer))} />
      </ResultScreen> : run.choice ?
        <FirstLineBanner onBank={() => move('finish')} onContinue={() => move('extend')} /> :
        <div className="space-y-3 rounded-2xl border border-primary/40 bg-card p-3">
          <div aria-live="polite" aria-atomic="true">
            <span className="sr-only">{run.feedback?.text}</span>
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground">
              <span className="flex items-center gap-1"><Gauge size={16} aria-hidden />1950 to 2025</span>
              <span>{run.queue.length} of {racingDrivers.length} left</span>
            </div>
            <h2 className="mt-1 text-xl font-bold">{driver.name}</h2>
            <p className="text-sm text-muted-foreground">{next ? 'Next · ' + next.name : 'Last driver'}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={action} type="button" onClick={() => move('skip')}><SkipForward size={16} aria-hidden />Skip</button>
            <button className={action} type="button" disabled={!next || run.stops >= PIT_STOPS} onClick={() => move('pit')}>
              <RotateCcw size={16} aria-hidden />Pit stop ({PIT_STOPS - run.stops})
            </button>
            {run.lines ? <button type="button" className={action} onClick={() => move('finish')}>Bank {score} pts</button>
              : <GiveUpButton key={run.moves.length} className="min-h-11 [&>button]:min-h-11" onGiveUp={() => move('finish')} />}
          </div>
        </div>}
    </div>
    {run.moves.at(-1) === 'pit' && <p role="status" className="text-sm">{run.queue.at(-1)?.name} moved to the back of the queue.</p>}
    <Review key={run.moves.length} run={run} />
    <div className="flex items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">Peak = most wins in a year. P2 = second in the championship.</p>
      <button type="button" className={cn(action, 'shrink-0')} onClick={() => setList(!list)}>{list ? 'Grid view' : 'List view'}</button>
    </div>
    <div className={cn('grid gap-1 sm:gap-2', list ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-5')}>
      {cells.map((clue, i) => {
        const position = 'Row ' + (Math.floor(i / 5) + 1) + ', column ' + (i % 5 + 1);
        if (!clue) return <div key="free" className="flex min-h-11 items-center justify-center rounded-lg border border-primary bg-primary/10 text-xs font-bold text-primary">FREE</div>;
        const name = run.locked[clue.id];
        return <button type="button" key={clue.id} title={clue.label}
          aria-label={position + ', ' + clue.label + (name ? ', ' + name : '')}
          className={cn('min-w-0 rounded-lg border font-semibold leading-tight [overflow-wrap:anywhere]',
            list ? 'flex min-h-12 flex-wrap items-center justify-between gap-1 px-3 py-2 text-left text-sm' : 'min-h-[72px] px-0.5 py-2 text-xs sm:text-sm',
            name ? 'border-primary bg-primary/10' : 'bg-card enabled:hover:border-primary')}
          disabled={!!name || complete || run.choice} onClick={() => move(clue.id)}>
          {list && <span className="block w-full text-xs text-muted-foreground">{position}</span>}
          {clue.label}
          {name && <span className="mt-1 block text-xs font-bold text-primary">
            {list ? name : name.split(' ').map(part => part[0]).join('')}
          </span>}
        </button>;
      })}
    </div>
    {filled > 0 && <details>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Review {filled} matched {filled === 1 ? 'driver' : 'drivers'}</summary>
      <ul className="divide-y">{run.tiles.filter(t => run.locked[t.id]).map(t =>
        <li key={t.id} className="space-y-2 py-3 text-sm"><strong>{run.locked[t.id]}</strong> · {t.label}
          <DriverRecord driver={racingDrivers.find(d => d.name === run.locked[t.id])!} />
        </li>)}</ul>
    </details>}
  </section>;
}
