/**
 * Round 964: the world editor screen, an optional stop in the Club Manager
 * start flow. Pick a club, pick the club it swaps with, done. Every move is a
 * swap, so every league keeps its size and its calendar. Small tiles and a
 * back button, the same as every other picker step.
 */
import { useMemo, useState } from 'react';
import { ChevronLeft, RotateCcw, ArrowLeftRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FlagImg } from '@/components/FlagImg';
/* toLeague is imported under another name: this screen keeps a state called toLeague. */
import { NATIONS, leagueRulesOf, toLeague as withArticle } from '@/lib/clubManager';
import {
  editorLeagues, editedClubsOf, editedLeagueIdOf, realLeagueIdOf, swapClubs, worldEditMoves, worldLeagueName,
} from '@/lib/clubManagerWorldEdit';
import type { WorldEdit } from '@/lib/clubManagerWorldEdit';

const nationOfLeague = (id: string | null) => (id ? NATIONS.find(n => n.id === leagueRulesOf(id).nationId)?.name ?? '' : '');

interface Props {
  historicEra?: string;
  edit: WorldEdit | null;
  onChange: (edit: WorldEdit | null) => void;
  onBack: () => void;
  onDone: () => void;
}

export function WorldEditorScreen({ edit, onChange, onBack, onDone, historicEra }: Props) {
  const leagues = editorLeagues(historicEra);
  const leagueLabel = (id: string) => worldLeagueName(id, historicEra);
  const [moving, setMoving] = useState<string | null>(null);
  const [fromLeague, setFromLeague] = useState(historicEra ? leagues[0].id : 'scottish');
  const [toLeague, setToLeague] = useState(historicEra ? leagues[1].id : 'premier');
  const [lastSwap, setLastSwap] = useState<string | null>(null);
  const [showMoves, setShowMoves] = useState(false);
  const moves = useMemo(() => worldEditMoves(edit, historicEra), [edit, historicEra]);
  const movingLeague = moving ? editedLeagueIdOf(edit, moving, historicEra) : null;
  const leagueId = moving ? (toLeague === movingLeague ? leagues.find(l => l.id !== movingLeague)!.id : toLeague) : fromLeague;
  const clubs = editedClubsOf(edit, leagueId, historicEra);

  const pickClub = (club: string) => {
    if (!moving) {
      setMoving(club);
      setLastSwap(null);
      return;
    }
    const next = swapClubs(edit, moving, club, historicEra);
    if (next === edit) return;
    const a = moving;
    setLastSwap(`${a} now plays in ${withArticle(leagueLabel(leagueId))}, and ${club} in ${withArticle(leagueLabel(movingLeague ?? ''))}.`);
    setMoving(null);
    onChange(next);
  };

  return (
    <div className="max-w-2xl mx-auto" data-testid="cm-world-editor">
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-2"
      >
        <ChevronLeft className="w-3.5 h-3.5" /> All nations
      </button>
      <div className="rounded-xl border border-border bg-card p-3 mb-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-base leading-none">🌍</span>
          <span className="text-sm font-bold text-foreground">World editor{historicEra && ' · ' + historicEra.slice(3)}</span>
          <span className="text-xs text-muted-foreground">
            {moves.length ? `${moves.length} clubs moved` : 'the real world, nothing moved yet'}
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            {moves.length > 0 && (
              <button
                onClick={() => setShowMoves(v => !v)}
                className="text-xs font-bold px-2 py-1 min-h-11 rounded border border-border hover:border-primary"
              >
                {showMoves ? 'Hide list' : 'See list'}
              </button>
            )}
            {moves.length > 0 && (
              <button
                onClick={() => { onChange(null); setMoving(null); setLastSwap(null); setShowMoves(false); }}
                className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 min-h-11 rounded border border-border hover:border-destructive"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {historicEra ? 'Swap clubs between the five leagues in this era. Players stay with their clubs.' : 'Swap clubs before you start.'}
          {' '}Each league keeps its size and qualification places. Fixtures are generated and the board judges each club in its new league.
        </p>
        {showMoves && moves.length > 0 && (
          <ul className="mt-2 space-y-0.5 text-xs" data-testid="cm-world-moves">
            {moves.map(m => (
              <li key={m.club} className="flex flex-wrap items-center gap-1.5 min-w-0">
                <FlagImg name={nationOfLeague(m.from)} size={12} />
                <span className="font-bold text-foreground truncate">{m.club}</span>
                <span className="text-muted-foreground">{leagueLabel(m.from)} → {leagueLabel(m.to)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {lastSwap && !moving && (
        <div role="status" className="rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 mb-2.5 text-xs text-foreground">
          <ArrowLeftRight className="inline w-3.5 h-3.5 mr-1 text-primary" />{lastSwap}
        </div>
      )}

      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <span className="text-xs font-bold text-foreground">
          {moving ? <>2. Swap <span className="text-primary">{moving}</span> with a club from</> : '1. Pick a club to move, from'}
        </span>
        <select
          aria-label={moving ? 'League to swap into' : 'League to move a club from'}
          value={leagueId}
          onChange={e => (moving ? setToLeague(e.target.value) : setFromLeague(e.target.value))}
          className="max-w-full text-xs rounded border border-border bg-background px-2 py-1.5 min-h-11 text-foreground"
        >
          {leagues.filter(l => !moving || l.id !== movingLeague).map(l => (
            <option key={l.id} value={l.id}>{nationOfLeague(l.id)}: {l.name}</option>
          ))}
        </select>
        {moving && (
          <button
            onClick={() => setMoving(null)}
            className="text-xs font-bold px-2 py-1 min-h-11 rounded border border-border hover:border-primary ml-auto"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {clubs.map(c => {
          const home = realLeagueIdOf(c, historicEra);
          const away = home !== leagueId;
          return (
            <button
              key={c}
              aria-label={moving ? `Swap ${moving} with ${c}` : `Move ${c}`}
              onClick={() => pickClub(c)}
              className={cn(
                'rounded-lg border px-2.5 py-2 text-left transition-all min-h-11 bg-card hover:border-primary',
                away ? 'border-primary/50' : 'border-border',
              )}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <FlagImg name={nationOfLeague(home)} size={12} />
                <span className="text-xs font-bold text-foreground break-words">{c}</span>
              </div>
              {away && <div className="text-[11px] text-primary mt-0.5">moved from {withArticle(leagueLabel(home ?? ''))}</div>}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex justify-center">
        <button
          onClick={onDone}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-bold bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
        >
          {moves.length ? `Play this world (${moves.length} moved)` : 'Back to the real world'}
        </button>
      </div>
    </div>
  );
}

export default WorldEditorScreen;
