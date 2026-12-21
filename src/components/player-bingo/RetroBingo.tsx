import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Binoculars, Check, Grid2X2, List, RotateCcw, SkipForward, Star } from 'lucide-react';
import { GiveUpButton } from '@/components/game/GiveUpButton';
import { RulesGate } from '@/components/game/RulesGate';
import { ResultScreen } from '@/components/game/ResultScreen';
import { DialogDescription } from '@/components/ui/dialog';
import { FirstLineBanner } from './LineBanner';
import { BoardRecall } from './BoardRecall';
import { buildShareGrid, layoutGrid, START_LIVES, winningLines } from '@/lib/playerBingo';
import { withBingoLock } from '@/lib/playerBingoRecall';
import {
  dealRetro, encodeRetro, playRetro, recallRetro, restoreRetro, RETRO_DECK,
  RETRO_KEY, retroScore, SCOUTS, type RetroBoard, type Veteran,
} from '@/lib/retroBingo';
import { cn } from '@/lib/utils';

function loadBoard() {
  try {
    const raw = localStorage.getItem(RETRO_KEY);
    return { run: restoreRetro(raw), local: true, raw, earned: false };
  } catch { return { run: null, local: false, raw: null, earned: false }; }
}

function useRetroBoard() {
  const [session, setSession] = useState(loadBoard);
  const [changed, setChanged] = useState(false);
  const busy = useRef(false);
  function update(next: RetroBoard) {
    if (busy.current || session.run === next) return;
    busy.current = true;
    withBingoLock(RETRO_KEY, () => {
      busy.current = false;
      const raw = encodeRetro(next);
      let local = session.local;
      if (local) {
        try {
          if (localStorage.getItem(RETRO_KEY) !== session.raw) {
            setSession(loadBoard());
            setChanged(true);
            return;
          }
          localStorage.setItem(RETRO_KEY, raw);
          local = localStorage.getItem(RETRO_KEY) === raw;
        } catch { local = false; }
      }
      setChanged(false);
      setSession({ raw, local, run: next, earned: !next.practice && !!next.end && !session.run?.end });
    });
  }
  const start = () => update(dealRetro(crypto.getRandomValues(new Uint32Array(1))[0]));
  return { ...session, update, start, changed };
}

function RetroRules() {
  return <div className="space-y-3 text-left text-sm leading-relaxed">
    <p>Match a name to one open square. Only the club, league, national side and main position on the player’s 2005–06 archive card count. Skip to pass for good. Three misses end your board.</p>
    <p>A double clue needs both facts. A winger counts as a forward, a wide midfielder as a midfielder. A goalkeeper has a separate position.</p>
    <p>Spend one of three scouting reports to see club and league or position and country. You can scout a player once. Open the match log to review earlier calls.</p>
    <p>Rows, columns and diagonals pay 100 points each. The centre is free. Bank your first line or keep playing with one extra strike. Your points are safe either way. Clear all 24 squares for a 500 point bonus.</p>
    <p>Each deal has a full solution across 60 different cards. You can replay that exact deal for practice after finishing.</p>
  </div>;
}

const action = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border bg-card px-3 text-sm font-semibold enabled:hover:border-primary disabled:opacity-60';
const scout = 'flex min-h-11 flex-1 items-center justify-center gap-1 rounded-lg border border-emerald-100/30 text-xs font-bold hover:bg-white/10';
const panel = 'relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-[#154e44] to-[#08282a] text-[#fff8e5]';

function Pitch() {
  return <svg viewBox="0 0 150 210" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden
    className="pointer-events-none absolute -right-8 -top-6 -z-10 w-48 rotate-12 text-emerald-100/15">
    <path d="M5 5h140v200H5zM5 105h140M36 5v31h78V5M36 205v-31h78v31M57 5v12h36V5M57 205v-12h36v12" />
    <circle cx="75" cy="105" r="22" /><circle cx="75" cy="105" r="2" />
  </svg>;
}

function record(player: Veteran) {
  return [player.club, player.league, player.nation, player.role + ' (' + player.code + ')'].join(' · ');
}

function verdict(entry: RetroBoard['history'][number]) {
  const call = entry.tile ? (entry.matched ? 'Matched ' : 'Missed ') + entry.tile.label : 'Skipped';
  return entry.player.name + ' · ' + call + (entry.points ? ' · +' + entry.points + ' pts' : '');
}

function MatchLog({ run }: { run: RetroBoard }) {
  const last = run.history.at(-1);
  const reveal = run.end === 'banked' && !run.lines ? run.deck[run.history.length] : undefined;
  if (!last && !reveal) return null;
  const evidence = (p: Veteran) => <div className="space-y-1 text-xs text-muted-foreground">
    <p>{record(p)}</p>
    <p>Matching clues · {run.tiles.filter(t => t.test(p)).map(t => t.label).join(', ') || 'None'}</p>
  </div>;
  return <div className="space-y-2 rounded-xl border bg-card px-3 text-sm">
    {reveal && <div className="space-y-1 py-3"><strong>Last card · {reveal.name}</strong>{evidence(reveal)}</div>}
    {last && <details>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Match log ({run.history.length})</summary>
      <ol reversed className="divide-y">{[...run.history].reverse().map(entry => <li key={entry.player.name} className="space-y-1 py-3">
        <span className="font-medium">{verdict(entry)}</span>
        {evidence(entry.player)}
      </li>)}</ol>
    </details>}
  </div>;
}

const types = { club: 'Club', nation: 'Nation', league: 'League', role: 'Role', pair: 'Double' };

// Keep narrow squares readable without splitting a player’s club at an
// arbitrary letter. The list, log and accessible names use full labels.
const shortLabels: Record<string, string> = {
  'Deportivo La Coruña': 'Dépor', 'Manchester United': 'Man Utd', Middlesbrough: 'Boro', Newcastle: 'NUFC',
  Barcelona: 'Barça', Liverpool: 'LFC', Juventus: 'Juve', Valencia: 'Valen\u00adcia', 'Bayern Munich': 'Bayern',
  Netherlands: 'NED', 'Czech Republic': 'Czechia', Argentina: 'ARG', Portugal: 'POR', Germany: 'GER',
  Goalkeeper: 'GK', 'Centre-back': 'CB', 'Right-back': 'RB', 'Left-back': 'LB',
  'Attacking mid': 'CAM', 'Defensive mid': 'CDM', 'Centre forward': 'CF',
  Bundesliga: 'Bundes\u00adliga', Defender: 'DEF', Midfielder: 'MID', Forward: 'FWD',
};
function shortClue(label: string) {
  return label.split(' · ').map(part => shortLabels[part] ?? part).join(' · ');
}

function RetroGrid({ run, move, list }: { run: RetroBoard; move: (id: string) => void; list: boolean }) {
  const cells = layoutGrid(run.tiles);
  const winners = new Set(winningLines().filter(line => line.every(i => !cells[i] || run.locked[cells[i].id])).flat());
  return <div className={cn('grid gap-1 sm:gap-2', list ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-5')}>
    {cells.map((clue, i) => {
      const position = 'Row ' + (Math.floor(i / 5) + 1) + ', column ' + (i % 5 + 1);
      if (!clue) return <div key="free" className="flex min-h-12 flex-col items-center justify-center rounded-lg bg-amber-200 text-xs font-black text-emerald-950"><Star size={16} fill="currentColor" aria-hidden />FREE</div>;
      const name = run.locked[clue.id];
      return <button type="button" key={clue.id} title={clue.label}
        aria-label={position + ', ' + types[clue.group] + ', ' + clue.label + (name ? ', ' + name : '') + (winners.has(i) ? ', line complete' : '')}
        disabled={!!name || !!run.end || run.choice} onClick={() => move(clue.id)}
        className={cn('min-w-0 rounded-lg border font-semibold leading-tight [overflow-wrap:anywhere]',
          list ? 'flex min-h-12 flex-wrap items-center justify-between gap-1 px-3 py-2 text-left text-sm' : 'min-h-[72px] px-0.5 py-1.5 text-[11px] min-[400px]:text-xs sm:min-h-24 sm:text-sm',
          winners.has(i) ? 'border-amber-400 bg-amber-100 text-emerald-950' : name ? 'border-emerald-600 bg-emerald-800 text-white' : 'bg-card enabled:hover:border-primary enabled:hover:bg-primary/5')}>
        <span className={cn('block text-[9px] font-bold uppercase tracking-wide sm:text-[11px]', list ? 'w-full' : 'mb-1', !name && 'text-muted-foreground')}>
          {list && position + ' · '}{types[clue.group]}
        </span>
        {list ? clue.label : <>
          <span className="min-[520px]:hidden">{shortClue(clue.label)}</span>
          <span className="hidden min-[520px]:inline">{clue.label}</span>
        </>}
        {name && <span className="mt-1 flex items-center justify-center gap-0.5 text-xs font-bold">
          <Check size={12} aria-hidden />{list ? name : name.split(' ').map(part => part[0]).join('')}
        </span>}
      </button>;
    })}
  </div>;
}

export default function RetroBingo({ active, onReport }: { active: boolean; onReport: (report: Record<string, unknown>) => void }) {
  const { run, update, start, earned, local, raw, changed } = useRetroBoard();
  const [rules, setRules] = useState(false);
  const [list, setList] = useState(false);
  const focus = useRef<HTMLDivElement>(null);
  const player = run?.deck[run.history.length];
  const last = run?.history.at(-1);
  useEffect(() => {
    onReport({
      mode: 'retro-2005', phase: !run ? 'ready' : run.end ?? (run.choice ? 'bank' : 'playing'),
      edition: 1, board: run?.seed, practice: run?.practice, currentPlayer: run?.end ? undefined : player?.name,
      playerIndex: run?.history.length, lastPlayer: last?.player.name, lastCriterion: last?.tile?.label,
      lastMove: run?.moves.at(-1), strikes: run?.strikes, lines: run?.lines, scouts: run?.scouts,
    });
  }, [run, player, last, onReport]);
  useEffect(() => {
    if (!active) return;
    focus.current?.focus({ preventScroll: true });
    focus.current?.scrollIntoView?.({ block: 'nearest' });
  }, [run?.seed, run?.moves.length, active, changed]);

  const help = <RulesGate title="Retro football bingo" floatingTrigger={false} state={{ open: rules, setOpen: setRules }} className="min-h-11 min-w-11">
    <DialogDescription className="sr-only">Match footballers to their 2005–06 archive cards.</DialogDescription>
    <RetroRules />
  </RulesGate>;
  const notices = <>
    {!local && <p role="status" className="text-sm">Storage unavailable. Progress stays in this tab only.</p>}
    {changed && <p role="status" className="text-sm">Another tab changed this board. Its latest save is shown. Your last action was discarded.</p>}
  </>;
  if (!run) return <section className="mx-auto max-w-lg space-y-3" aria-label="Retro football bingo">
    {notices}
    {raw !== null && <p role="alert">The saved retro board could not be read. Starting a new one will replace it.</p>}
    <div className={cn(panel, 'p-5 sm:p-7')}>
      <Pitch />
      <p className="inline-block rounded bg-amber-200 px-2 py-1 text-[11px] font-black uppercase tracking-widest text-emerald-950">Squad archive · Vol. 01</p>
      <h2 className="mt-5 text-3xl font-black tracking-tight sm:text-5xl">Back to <span className="whitespace-nowrap">2005–06</span></h2>
      <p className="my-3 max-w-xs text-sm">It’s the last season at Highbury. Can you place each player in that year’s squad?</p>
      <p className="my-5 border-y border-dashed border-white/30 py-3 text-sm font-bold">233 players · 60 clubs · 5 leagues</p>
      <button type="button" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-200 px-3 font-bold text-emerald-950 hover:bg-amber-100" onClick={start}>
        {raw === null ? 'Start retro board' : 'Replace unreadable retro board'}<ArrowRight size={18} aria-hidden />
      </button>
    </div>
    <div className="flex items-center justify-between"><h3 className="font-bold">One season, one squad</h3>{help}</div>
    <RetroRules />
  </section>;

  const move = (id: string) => update(playRetro(run, id));
  const score = retroScore(run);
  const filled = Object.keys(run.locked).length;
  const endText = run.end === 'blackout' ? 'Full board! Includes a 500 point bonus.' : run.end === 'deck' ? 'All 60 players called.'
    : run.end === 'strikes' ? 'Out of strikes.' : run.lines ? 'Lines banked.' : 'Board ended early.';

  return <section className="mx-auto max-w-xl space-y-2" aria-label="Retro football bingo">
    {notices}
    {run.practice && <p className="rounded-lg border px-3 py-2 text-sm font-medium">Practice · Same players and squares. This replay earns no extra credit.</p>}
    <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs font-semibold tabular-nums">
      <span>{run.lines}/12 lines · {score} pts</span>
      <span>{run.strikes}/{START_LIVES + Number(run.extended)} strikes</span>
      {help}
    </div>
    <div ref={focus} tabIndex={-1} className="scroll-mt-20 rounded-xl focus:outline-none"
      aria-label={run.end ? endText : run.choice ? 'Line complete' : 'Current footballer'}>
      {run.end ? <ResultScreen
        recordCompletionOnMount={earned}
        completionScore={score}
        won={!!run.lines} outcomeEmoji="⚽"
        headline={run.end === 'blackout' ? 'Blackout!' : run.lines ? 'Bingo!' : 'Full time'}
        statLine={run.lines + '/12 lines · ' + filled + '/24 tiles · ' + score + ' pts'}
        funFact={endText}
        emojiGrid={buildShareGrid(run.tiles, run.locked)}
        share={{ score: run.lines + '/12 lines · ' + score + ' pts', gameName: 'Player Bingo · 2005–06' + (run.practice ? ' practice' : ''), gamePath: '/player-bingo' }}
        onPlayAgain={start} playAgainLabel="New retro board"
      >
        <BoardRecall tiles={run.tiles} locked={run.locked} answers={run.answers}
          onAnswer={(index, answer) => update(recallRetro(run, index, answer))} />
        <button type="button" className={action} onClick={() => update(dealRetro(run.seed, true))}><RotateCcw size={16} aria-hidden />Replay same board for practice</button>
      </ResultScreen> : run.choice ?
        <FirstLineBanner onBank={() => move('finish')} onContinue={() => move('extend')} /> :
        player && <div className={cn(panel, 'space-y-2 p-3')}>
          <Pitch />
          <div className="flex items-center justify-between gap-2">
            <div aria-live="polite" aria-atomic="true">
              <p className="text-xs font-semibold text-amber-200">2005–06 · Card {run.history.length + 1} of {RETRO_DECK}</p>
              <h2 className="text-lg font-bold sm:text-xl">{player.name}</h2>
            </div>
            <button type="button" onClick={() => move('skip')} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-amber-200 px-3 text-sm font-bold text-emerald-950 hover:bg-amber-100"><SkipForward size={15} aria-hidden />Skip</button>
          </div>
          {run.report ? <p role="status" className="rounded-lg bg-white/10 p-3 text-sm font-bold">{run.report === 'club' ? player.club + ' · ' + player.league : player.nation + ' · ' + player.role + ' (' + player.code + ')'}</p> :
            run.scouts ? <div className="flex items-center gap-1.5">
              <span className="flex items-center gap-1 text-xs"><Binoculars size={16} aria-hidden />{run.scouts}<span className="sr-only">of {SCOUTS} scouts left</span></span>
              <button type="button" className={scout} onClick={() => move('club')}>Scout club</button>
              <button type="button" className={scout} onClick={() => move('profile')}>Scout profile</button>
            </div> : <p className="text-xs">All three scouting reports used</p>}
        </div>}
    </div>
    {last && <p role="status" className="text-xs leading-relaxed">
      <strong className={cn(last.tile && !last.matched && 'text-destructive')}>{verdict(last)}</strong>
      <span className="block text-muted-foreground">{record(last.player)}</span>
    </p>}
    <div className="flex flex-wrap items-center justify-between gap-1">
      <button type="button" className={action} onClick={() => setList(!list)}>
        {list ? <Grid2X2 size={14} aria-hidden /> : <List size={14} aria-hidden />}{list ? 'Grid view' : 'List view'}
      </button>
      {!run.end && !run.choice && (run.lines ? <button type="button" className={action} onClick={() => move('finish')}>Bank {score} pts</button>
        : <GiveUpButton key={run.moves.length} className="min-h-11 [&>button]:min-h-11" onGiveUp={() => move('finish')} />)}
    </div>
    <RetroGrid run={run} list={list} move={move} />
    {!list && <p className="text-xs text-muted-foreground min-[520px]:hidden">DEF · Defender / MID · Midfielder / FWD · Forward<br />Open List view for full names and positions.</p>}
    <MatchLog run={run} />
  </section>;
}
