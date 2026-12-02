import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useDailyPuzzle } from '@/hooks/useDailyPuzzle';
import { safeLocalStorage, safeSetItem } from '@/lib/safeStorage';
import {
  STARTING_XIS_ARCHIVE, STARTING_XIS_MODE_ID, judgeStartingXisGuess,
  lookupStartingXisPlayer, searchStartingXisPlayers, type StartingXisPlayer, type StartingXisPuzzle,
} from '@/lib/soccerGridStartingXis';

const LIMIT = 9;
const RULES_KEY = `${STARTING_XIS_MODE_ID}-rules-seen`;
const NO_POOL: StartingXisPuzzle[] = [];
const dates = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const archiveDates = [STARTING_XIS_ARCHIVE.firstMatch, STARTING_XIS_ARCHIVE.lastMatch].map(date => dates.format(new Date(`${date}T00:00:00Z`)));

type Pick = { cell: number; playerId: string; correct: boolean };

function validPicks(guesses: Pick[], puzzle: StartingXisPuzzle) {
  const used = new Set<string>();
  const filled = new Set<number>();
  return guesses.length <= LIMIT && guesses.every(({ cell, playerId, correct }) => {
    if (typeof playerId !== 'string' || typeof correct !== 'boolean' || used.has(playerId) || filled.has(cell)) return false;
    const verdict = judgeStartingXisGuess(puzzle.id, cell, playerId);
    if (verdict !== (correct ? 'listed-for-both' : 'not-listed-for-both-in-this-archive')) return false;
    used.add(playerId);
    if (correct) filled.add(cell);
    return true;
  });
}

function compactClue(label: string) {
  return label.replace(/Champions League/g, 'UCL').replace(/ calendar /g, ' ')
    .replace(/ and (?:a |an )?/g, ' + ');
}

const lightOutline = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e7f6ae]';
const clueBox = 'grid min-w-0 place-items-center rounded-lg border border-[#62758a] px-1 py-2 text-center text-[10px] font-bold leading-tight [overflow-wrap:anywhere] min-[400px]:text-xs';
const activeClue = 'outline outline-2 -outline-offset-2 outline-[#dceea2]';

function StartingXisRound({ puzzle }: { puzzle: StartingXisPuzzle }) {
  const { guesses, gameStatus, isLoading, addGuess, takeNewerSave } = useDailyPuzzle<StartingXisPuzzle, Pick>({
    gameSlug: STARTING_XIS_MODE_ID, puzzles: NO_POOL, supabasePuzzle: puzzle, getPuzzleId: board => board.id,
    maxGuesses: LIMIT, isWon: picks => picks.filter(pick => pick.correct).length === 9,
    deserializeGuesses: raw => raw as Pick[], isValidGuesses: picks => validPicks(picks, puzzle),
  });
  const [showRules, setShowRules] = useState(() => safeLocalStorage.getItem(RULES_KEY) !== '1');
  const [active, setActive] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(-1);
  const [message, setMessage] = useState('');
  const inputId = useId();
  const clueId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLButtonElement>(null);
  const optionId = (id: string) => `${listId}-${id}`;
  const suggestions = useMemo(() => searchStartingXisPlayers(query, 12), [query]);
  const finished = gameStatus !== 'playing';
  const filled = new Map(guesses.filter(guess => guess.correct).map(guess => [guess.cell, guess.playerId]));
  const remaining = LIMIT - guesses.length;
  const activeRow = active === null ? -1 : Math.floor(active / 3);
  const activeCol = active === null ? -1 : active % 3;

  useEffect(() => {
    if (active !== null && window.matchMedia?.('(pointer: fine)').matches) inputRef.current?.focus({ preventScroll: true });
  }, [active]);

  useEffect(() => {
    const list = listRef.current;
    const option = list?.querySelector('[aria-selected="true"]');
    if (!list || !option) return;
    const bounds = list.getBoundingClientRect();
    const row = option.getBoundingClientRect();
    if (row.top < bounds.top) list.scrollTop += row.top - bounds.top;
    if (row.bottom > bounds.bottom) list.scrollTop += row.bottom - bounds.bottom;
  }, [focused, suggestions]);

  function chooseSquare(cell: number) {
    setActive(cell);
    setQuery('');
    setFocused(-1);
    setMessage('');
  }

  function choosePlayer(player: StartingXisPlayer, fromKeyboard = false) {
    if (active === null || finished || filled.has(active)) return;
    if (takeNewerSave()) {
      setActive(null);
      setQuery('');
      setFocused(-1);
      setMessage('Progress from another tab is ready. Choose a square to keep playing.');
      return;
    }
    if (guesses.some(guess => guess.playerId === player.id)) {
      setMessage('You already tried that player today. No guess used.');
      return;
    }
    const verdict = judgeStartingXisGuess(puzzle.id, active, player.id);
    if (verdict === 'unverified-identity' || verdict === 'unverified-puzzle') {
      setMessage('This pick could not be verified. No guess used.');
      return;
    }
    const correct = verdict === 'listed-for-both';
    addGuess({ cell: active, playerId: player.id, correct });
    setMessage(correct ? `${player.name} matches both clues.` : `The archive doesn't list ${player.name} for both clues. One guess used.`);
    setActive(null);
    setQuery('');
    setFocused(-1);
    if (fromKeyboard) requestAnimationFrame(() => {
      const board = boardRef.current;
      const cell = board?.querySelector<HTMLButtonElement>(`[data-starting-xis-cell="${active}"]:not([disabled])`)
        ?? board?.querySelector<HTMLButtonElement>('[data-starting-xis-cell]:not([disabled])') ?? helpRef.current;
      cell?.focus({ preventScroll: true });
    });
  }

  function searchKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!suggestions.length) return;
      event.preventDefault();
      const next = focused < 0 ? (event.key === 'ArrowDown' ? 0 : suggestions.length - 1)
        : (focused + (event.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length;
      setFocused(next);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (suggestions[focused]) choosePlayer(suggestions[focused], true);
      else setMessage(suggestions.length ? 'Choose a player from the list. No guess used.' : 'No matching player in this archive. No guess used.');
    } else if (event.key === 'Escape' && query) {
      event.preventDefault();
      setQuery('');
      setFocused(-1);
    }
  }

  return (
    <section data-soccer-starting-xis data-starting-xis-board={puzzle.id} aria-label="Starting XIs" className="mx-auto max-w-lg space-y-3">
      <Dialog open={showRules} onOpenChange={open => { setShowRules(open); if (!open) safeSetItem(RULES_KEY, '1'); }}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <p className="flex flex-wrap gap-x-3 gap-y-1 font-semibold tabular-nums" aria-live="polite">
            <span>Correct {filled.size}/9</span><span>Guesses left {remaining}</span>
          </p>
          <DialogTrigger asChild>
            <button ref={helpRef} type="button" className="min-h-11 min-w-11 rounded-lg border border-border px-3 font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">How to play</button>
          </DialogTrigger>
        </div>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-md overflow-y-auto [&>button.absolute]:min-h-11 [&>button.absolute]:min-w-11 [&>button.absolute]:place-items-center [&>button.absolute]:grid">
          <DialogHeader className="pr-10">
            <DialogTitle>How to play Starting XIs</DialogTitle>
            <DialogDescription>Find nine different players in archived starting lineups.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm text-foreground">
            <p>Each player must have an archived start for the row team and meet every part of the column clue. The starts can come from different matches. UCL means Champions League.</p>
            <p>For Argentina + World Cup start and a Champions League final start, Lionel Messi fits. He started the 2022 World Cup final for Argentina and the 2011 Champions League final for Barcelona.</p>
            <p>You get nine guesses. Choosing a player from the archive uses one. Repeat picks and players outside the archive are free.</p>
            <p>The game checks {STARTING_XIS_ARCHIVE.lineups} selected lineups from {archiveDates[0]} to {archiveDates[1]}. A miss only tells you what those lineups can verify. The daily board resets at midnight Eastern.</p>
          </div>
        </DialogContent>
      </Dialog>

      <p className="text-xs text-muted-foreground">Checks {STARTING_XIS_ARCHIVE.lineups} selected lineups from {STARTING_XIS_ARCHIVE.firstMatch.slice(0, 4)} to {STARTING_XIS_ARCHIVE.lastMatch.slice(0, 4)}.</p>
      {isLoading ? <p className="text-center text-sm text-muted-foreground" role="status">Loading your board...</p> : (
        <div ref={boardRef} data-no-prerender className="grid grid-cols-[minmax(44px,0.82fr)_repeat(3,minmax(0,1fr))] gap-1.5 rounded-xl border border-[#62758a] bg-[#0d1825] p-1.5 text-[#ebf4fb] sm:p-2">
          <div aria-hidden="true" className={`${clueBox} text-xl text-[#adc0cf]`}>↘</div>
          {puzzle.cols.map((clue, col) => (
            <div key={clue.id} data-starting-xis-axis="column" data-starting-xis-highlight={activeCol === col || undefined}
              className={`${clueBox} bg-[#343049] text-[#fff0bf] ${activeCol === col ? activeClue : ''}`}>
              <span className="sr-only">{clue.label}</span><span aria-hidden="true">{compactClue(clue.label)}</span>
            </div>
          ))}
          {puzzle.rows.map((team, row) => (
            <div key={team.id} className="contents">
              <div data-starting-xis-axis="row" data-starting-xis-highlight={activeRow === row || undefined}
                className={`${clueBox} bg-[#203b53] text-[#dff0ff] ${activeRow === row ? activeClue : ''}`}>{team.label}</div>
              {puzzle.cols.map((clue, col) => {
                const cell = row * 3 + col;
                const playerId = filled.get(cell);
                const player = playerId ? lookupStartingXisPlayer(playerId) : null;
                const activeSquare = active === cell;
                const path = row === activeRow || col === activeCol;
                const appearance = player ? 'border-[#92c8a3] bg-[#194436] text-[#e1ffdb]'
                  : activeSquare ? 'border-[#dceea2] bg-[#43572d] text-[#f5ffd8]'
                  : path ? 'border-[#93a9c0] bg-[#243d52] text-[#ebf4fb]'
                  : 'border-[#62758a] bg-[#142334] text-[#aebfd1] hover:border-[#dceea2]';
                return (
                  <button key={clue.id} type="button" data-starting-xis-cell={cell} data-starting-xis-correct={Boolean(player) || undefined}
                    aria-label={`${player ? `${player.name} is correct for` : 'Find a player for'} ${team.label} and ${clue.label}`}
                    aria-pressed={finished || player ? undefined : activeSquare} disabled={finished || Boolean(player)}
                    onClick={() => chooseSquare(cell)} className={`grid aspect-square min-h-11 min-w-11 place-items-center overflow-hidden rounded-lg border-2 p-1 text-center ${lightOutline} ${appearance}`}>
                    {player ? <span title={player.name} className="text-[11px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-sm"><span aria-hidden="true">✓ </span>{player.name}</span>
                      : <span aria-hidden="true" className="text-xl font-semibold">+</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {active !== null && !finished && (
        <div className="space-y-2 rounded-xl border border-border bg-card p-3">
          <p id={clueId} className="text-sm font-semibold">{puzzle.rows[activeRow].label} + {puzzle.cols[activeCol].label}</p>
          <label htmlFor={inputId} className="block text-sm text-muted-foreground">Search the archive</label>
          <input ref={inputRef} id={inputId} type="search" role="combobox" autoComplete="off" placeholder="Player name"
            aria-autocomplete="list" aria-expanded={suggestions.length > 0} aria-controls={suggestions.length ? listId : undefined}
            aria-activedescendant={suggestions[focused] ? optionId(suggestions[focused].id) : undefined} aria-describedby={clueId} value={query}
            onChange={event => { setQuery(event.target.value); setFocused(-1); setMessage(''); }} onKeyDown={searchKeys}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" />
          {suggestions.length > 0 && (
            <ul ref={listRef} id={listId} role="listbox" aria-label="Verified player records" className="max-h-52 overflow-y-auto rounded-lg border border-border">
              {suggestions.map((player, index) => (
                <li key={player.id} role="presentation">
                  <button type="button" id={optionId(player.id)} role="option" aria-selected={focused === index} tabIndex={-1}
                    data-starting-xis-player={player.id} onClick={() => choosePlayer(player)}
                    className="min-h-11 w-full border-b border-border px-3 py-2 text-left text-sm font-semibold text-foreground last:border-b-0 hover:bg-muted aria-selected:bg-muted">
                    {player.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length >= 2 && !suggestions.length && !message && <p className="text-sm text-muted-foreground" role="status">No matching player in this archive. No guess used.</p>}
        </div>
      )}

      {message && <p className="text-sm text-foreground" role="status">{message}</p>}
      {finished && !isLoading && <div className="rounded-xl border border-border bg-card p-4 text-center" role="status">
        <h3 className="font-display text-xl font-bold">{gameStatus === 'won' ? 'Starting XIs complete!' : 'Out of guesses'}</h3>
        <p className="text-sm text-muted-foreground">You filled {filled.size}/9 squares. New board at midnight Eastern.</p>
      </div>}
    </section>
  );
}

export function SoccerStartingXis({ puzzle }: { puzzle: StartingXisPuzzle | null }) {
  return puzzle ? <StartingXisRound puzzle={puzzle} /> : <p role="status">Today's Starting XIs board is unavailable.</p>;
}
