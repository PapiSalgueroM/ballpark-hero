import { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { safeLocalStorage } from '@/lib/safeStorage';
import type { LineupLinksPuzzle } from '@/lib/soccerConnectionsLineupLinks';
import {
  emptyLineupLinksProgress, LINEUP_LINKS_MAX_MISTAKES, lineupLinksPhase, lineupLinksStorageKey,
  restoreLineupLinksProgress, serializeLineupLinksProgress, submitLineupLinksGuess, toggleLineupLinksPlayer,
  type LineupLinksProgress, type LineupLinksTurn,
} from '@/lib/soccerConnectionsLineupLinksState';

const RULES_KEY = 'soccer-connections-lineup-links-rules-seen';
const pairLetters = ['A', 'B', 'C', 'D'];
const pairColors = [
  'border-[#64afc0] bg-[#143746] text-[#d3f7ff]',
  'border-[#d9ac62] bg-[#44351e] text-[#ffe8b6]',
  'border-[#ae91cf] bg-[#382947] text-[#f3e5ff]',
  'border-[#70b69b] bg-[#173e32] text-[#d9fae9]',
];
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function LineupLinksHelp() {
  const [open, setOpen] = useState(() => safeLocalStorage.getItem(RULES_KEY) !== '1');
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={next => {
      setOpen(next);
      if (!next) safeLocalStorage.setItem(RULES_KEY, '1');
    }}>
      <DialogTrigger asChild>
        <button ref={trigger} type="button" aria-label="How to play Lineup Links"
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold ${focusRing}`}>
          <HelpCircle aria-hidden="true" className="size-4" /> How to play
        </button>
      </DialogTrigger>
      <DialogContent data-no-prerender className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-md overflow-y-auto [&>button.absolute]:grid [&>button.absolute]:min-h-11 [&>button.absolute]:min-w-11 [&>button.absolute]:place-items-center"
        onCloseAutoFocus={event => { event.preventDefault(); trigger.current?.focus({ preventScroll: true }); }}>
        <DialogHeader className="pr-8">
          <DialogTitle>How to play Lineup Links</DialogTitle>
          <DialogDescription>Split the 16 players into four groups of starters.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <p>Read both matches on a card. Pick four players who started for the first team listed in each match. Those teams can be different. Press <strong>Check four</strong> and use every player once.</p>
          <p><strong>Example.</strong> Kylian Mbappé started for France against Croatia in the 2018 World Cup final and against Argentina in the 2022 final. He fits that pair. A substitute appearance in either match would rule a player out.</p>
          <p>Some players fit several pairs. If your four fit a pair but leave another group short, you can try again for free. Four different misses end the game. Repeating a miss costs nothing.</p>
          <p>Each solved pair opens its two lineup records. A new daily puzzle is available at midnight Eastern.</p>
        </div>
        <DialogClose asChild>
          <button type="button" className={`min-h-11 rounded-lg bg-primary px-4 font-bold text-primary-foreground ${focusRing}`}>Play Lineup Links</button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

type Feedback = { kind: LineupLinksTurn['kind'] | 'restored'; text: string };

export function LineupLinksBoard({ puzzle }: { puzzle: LineupLinksPuzzle }) {
  const key = lineupLinksStorageKey(puzzle.id);
  const [progress, setProgress] = useState(() => restoreLineupLinksProgress(puzzle, safeLocalStorage.getItem(key)) ?? emptyLineupLinksProgress());
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const boardRef = useRef<HTMLElement>(null);
  const phase = lineupLinksPhase(progress);
  const finished = phase !== 'playing';
  const revealed = puzzle.groups.map(group => finished || progress.solvedGroupIds.includes(group.id));
  const selected = progress.selectedIds;

  function adoptOtherTab(saved: LineupLinksProgress) {
    setProgress(saved);
    setFeedback({ kind: 'restored', text: 'Your progress was updated in another tab.' });
  }

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== key) return;
      const saved = restoreLineupLinksProgress(puzzle, safeLocalStorage.getItem(key));
      if (saved) adoptOtherTab(saved);
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, puzzle]);

  function saveTurn(next: LineupLinksProgress, message: Feedback | null) {
    const raw = safeLocalStorage.getItem(key);
    const current = serializeLineupLinksProgress(puzzle.id, progress);
    if (raw && raw !== current) {
      const newer = restoreLineupLinksProgress(puzzle, raw);
      if (newer && serializeLineupLinksProgress(puzzle.id, newer) !== current) {
        adoptOtherTab(newer);
        return false;
      }
    }
    if (next !== progress) safeLocalStorage.setItem(key, serializeLineupLinksProgress(puzzle.id, next));
    setProgress(next);
    setFeedback(message);
    return true;
  }

  function checkFour(fromKeyboard: boolean) {
    const turn = submitLineupLinksGuess(puzzle, progress);
    if (turn.kind === 'idle') return;
    const text = turn.kind === 'correct' ? `Pair ${pairLetters[puzzle.groups.findIndex(group => group.id === turn.groupId)]} solved.`
      : turn.kind === 'miss' ? 'Those four do not share a starting pair. One miss used.'
      : turn.kind === 'repeat' ? 'You already tried those four. No miss used.'
      : 'Those four fit a pair, but leave no way to finish the board. No miss used.';
    if (saveTurn(turn.progress, { kind: turn.kind, text }) && fromKeyboard
      && (turn.kind === 'correct' || lineupLinksPhase(turn.progress) === 'lost')) {
      requestAnimationFrame(() => {
        boardRef.current?.querySelector<HTMLElement>('[data-lineup-links-player]:not(:disabled), [data-lineup-links-result]')?.focus({ preventScroll: true });
      });
    }
  }

  return (
    <section ref={boardRef} data-no-prerender data-lineup-links-board={puzzle.id} aria-label="Lineup Links" className="mx-auto max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="flex flex-wrap gap-x-4 text-sm font-bold tabular-nums" aria-live="polite">
          <span data-lineup-links-solved>Groups {progress.solvedGroupIds.length}/4</span>
          <span data-lineup-links-misses>Misses {progress.mistakes}/{LINEUP_LINKS_MAX_MISTAKES}</span>
        </p>
        <LineupLinksHelp />
      </div>

      <p className="text-sm text-foreground">Look for starters from the <strong>first team</strong> in each match.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {puzzle.groups.map((group, index) => (
          <div key={group.id} data-lineup-links-group={group.id} data-lineup-links-revealed={revealed[index]}
            className={`min-w-0 rounded-lg border px-2 py-1.5 ${pairColors[index]}`}>
            <h2 className="text-xs font-bold">Pair {pairLetters[index]}{progress.solvedGroupIds.includes(group.id) && ' ✓'}</h2>
            {group.fixtures.map(fixture => {
              const date = dateFormat.format(new Date(fixture.date + 'T00:00:00Z'));
              const details = <>
                <span className="block text-xs leading-tight [overflow-wrap:anywhere]"><strong>{fixture.team}</strong> vs {fixture.opponent}</span>
                <time dateTime={fixture.date} className="text-[11px]">{date}</time>
              </>;
              const className = 'flex min-h-11 flex-col justify-center border-t border-current/25 py-1 first-of-type:border-0';
              return revealed[index]
                ? <a key={fixture.id} href={fixture.href} target="_blank" rel="noopener noreferrer" aria-label={`Lineup for ${fixture.label}, ${date}`}
                    className={`${className} underline underline-offset-2 ${focusRing}`}>{details}</a>
                : <div key={fixture.id} className={className}>{details}</div>;
            })}
          </div>
        ))}
      </div>

      <div role="group" aria-label="Player tiles" className="grid grid-cols-4 gap-1.5">
        {puzzle.players.map(player => {
          const groupIndex = puzzle.groups.findIndex((group, index) => revealed[index] && group.playerIds.includes(player.id));
          const picked = selected.includes(player.id);
          const linked = groupIndex >= 0;
          const appearance = linked ? pairColors[groupIndex] : picked ? 'border-[#e4f6a6] bg-[#43562a] text-[#f6ffda]'
            : 'border-[#63778c] bg-[#1b2b3c] text-[#eff6ff] hover:border-[#b9cde0]';
          return (
            <button key={player.id} data-lineup-links-player={player.id} type="button" disabled={linked}
              aria-label={linked ? `${player.name}, Pair ${pairLetters[groupIndex]}` : player.name} aria-pressed={linked ? undefined : picked}
              onClick={() => saveTurn(toggleLineupLinksPlayer(puzzle, progress, player.id), null)}
              className={`relative flex min-h-[3.5rem] min-w-0 flex-col items-center justify-center rounded-lg border-2 px-1 py-1 text-center font-bold ${focusRing} ${appearance}`}>
              <span className="text-xs leading-tight [overflow-wrap:anywhere] sm:text-sm">{player.name}</span>
              <span aria-hidden="true" className="min-h-3 text-[10px] leading-3">{linked ? `Pair ${pairLetters[groupIndex]}` : picked ? '✓' : ''}</span>
            </button>
          );
        })}
      </div>
      {finished ? (
        <p role="status" tabIndex={-1} data-lineup-links-result className="rounded-lg border border-border bg-card p-3 text-center text-sm">
          <strong>{phase === 'won' ? 'All four pairs solved!' : 'Out of misses.'}</strong> The pair letters show where each player fits.
        </p>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tabular-nums" aria-live="polite">{selected.length}/4 picked</span>
          <button type="button" disabled={!selected.length} onClick={() => saveTurn({ ...progress, selectedIds: [] }, null)}
            className={`ml-auto min-h-11 rounded-lg border border-border px-3 text-sm font-semibold disabled:opacity-50 ${focusRing}`}>Clear</button>
          <button type="button" disabled={selected.length !== 4} onClick={event => checkFour(event.detail === 0)}
            className={`min-h-11 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50 ${focusRing}`}>Check four</button>
        </div>
      )}
      <p data-lineup-links-feedback={feedback?.kind} role="status" className="min-h-10 text-sm font-medium">{feedback?.text}</p>
    </section>
  );
}
