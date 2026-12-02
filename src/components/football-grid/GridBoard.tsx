import { CellState, GridPuzzle } from '@/types/footballGrid';
import { cn } from '@/lib/utils';
import motion from '@/components/game/GridCellMotion.module.css';
import layout from '@/components/game/GridCellLayout.module.css';
import styles from './GridBoard.module.css';

interface Props {
  puzzle: GridPuzzle;
  cells: CellState[];
  activeCell: number | null;
  onCellClick: (index: number) => void;
  variant?: 'nfl' | 'college-draft';
  accentVar?: string; // CSS variable name like '--fg-gold' or '--cg-green'
  headerBgVar?: string; // CSS variable for header bg like '--fg-navy'
}

function RarityBadge({ rarity }: { rarity: number }) {
  if (rarity > 100) return <span className="text-[10px] font-bold text-purple-400">🦄 Unicorn</span>;
  if (rarity < 2)  return <span className="text-[10px] font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-orange-400 bg-clip-text text-transparent">🔥 Phoenix</span>;
  if (rarity < 5)  return <span className="text-[10px] font-bold text-cyan-400">💎 Diamond</span>;
  if (rarity < 10) return <span className="text-[10px] font-bold text-emerald-400">✦ Emerald</span>;
  if (rarity < 20) return <span className="text-[10px] font-bold text-rose-400">♦ Ruby</span>;
  if (rarity < 35) return <span className="text-[10px] font-bold text-amber-400">★ Gold</span>;
  if (rarity < 50) return <span className="text-[10px] font-bold text-slate-400">◈ Silver</span>;
  if (rarity < 70) return <span className="text-[10px] font-bold text-orange-700">◉ Bronze</span>;
  return null;
}

function nflCluePart(label: string) {
  return label.replace(/^Played for /, '')
    .replace('passing yards', 'pass yds').replace('rushing yards', 'rush yds').replace('receiving yards', 'rec yds')
    .replace(/round (\d+) or later pick/i, 'Round $1+ pick');
}

function StackedClue({ label, nfl }: { label: string; nfl: boolean }) {
  const parts = label.split(' + ');
  return <>
    <span className="sr-only">{parts.join(' and ')}</span>
    <span aria-hidden="true" className={styles.clue}>
      {parts.map((part, index) => (
        <span className={styles.cluePart} key={index}>
          {index > 0 && <span className={styles.cluePlus}>+</span>}
          {nfl ? nflCluePart(part) : part}
        </span>
      ))}
    </span>
  </>;
}

export function GridBoard({ puzzle, cells, activeCell, onCellClick, variant, accentVar = '--fg-gold', headerBgVar = '--fg-navy' }: Props) {
  const nfl = variant === 'nfl';
  const draft = variant === 'college-draft';
  const themed = nfl || draft;
  const accent = (opacity = 1) => `hsl(var(${accentVar}) / ${opacity})`;
  const headerBg = `hsl(var(${headerBgVar}))`;
  const activeRow = activeCell === null ? null : Math.floor(activeCell / 3);
  const activeColumn = activeCell === null ? null : activeCell % 3;
  const defaultClue = 'flex items-center justify-center p-2 rounded-lg border text-center';
  const defaultClueStyle = { backgroundColor: headerBg, borderColor: accent(0.2), color: accent() };

  return (
    <div
      className={cn('w-full max-w-lg mx-auto', layout.board, nfl && styles.nflBoard, draft && styles.draftBoard)}
      data-nfl-grid-board={nfl || undefined}
      data-college-draft-grid-board={draft || undefined}
    >
      <div className={themed ? styles.nflGrid : 'grid grid-cols-4 gap-1.5'}>
        <div aria-hidden="true" className={themed ? styles.intersection : undefined}>{themed && '↘'}</div>

        {puzzle.cols.map((col, i) => (
          <div
            key={`col-${i}`}
            className={themed ? styles.axis : defaultClue}
            style={themed ? undefined : defaultClueStyle}
            data-nfl-axis={nfl ? 'column' : undefined}
            data-nfl-highlighted={nfl && activeColumn === i || undefined}
            data-college-draft-axis={draft ? 'column' : undefined}
            data-college-draft-highlighted={draft && activeColumn === i || undefined}
          >
            {themed ? <StackedClue label={col.label} nfl={nfl} /> : <span className="text-[11px] md:text-xs font-semibold leading-tight">{col.label}</span>}
          </div>
        ))}

        {puzzle.rows.map((row, rowIdx) => (
          <div key={`row-group-${rowIdx}`} className="contents">
            <div
              className={themed ? styles.axis : defaultClue}
              style={themed ? undefined : defaultClueStyle}
              data-nfl-axis={nfl ? 'row' : undefined}
              data-nfl-highlighted={nfl && activeRow === rowIdx || undefined}
              data-college-draft-axis={draft ? 'row' : undefined}
              data-college-draft-highlighted={draft && activeRow === rowIdx || undefined}
            >
              {themed ? <StackedClue label={row.label} nfl={nfl} /> : <span className="text-[11px] md:text-xs font-semibold leading-tight">{row.label}</span>}
            </div>

            {[0, 1, 2].map((colIdx) => {
              const cellIndex = rowIdx * 3 + colIdx;
              const cell = cells[cellIndex];
              const isActive = activeCell === cellIndex;
              const onPath = activeRow === rowIdx || activeColumn === colIdx;
              const combinedClues = `${row.label} and ${puzzle.cols[colIdx].label}`;
              const clues = themed ? combinedClues.replace(/ \+ /g, ' and ') : combinedClues;
              const cellLabel = cell.status === 'correct' ? `Correct for ${clues}.`
                : cell.status === 'wrong' ? `Try again for ${clues}` : `Answer for ${clues}`;

              return (
                <button
                  type="button"
                  key={`cell-${cellIndex}`}
                  data-grid-cell-status={cell.status}
                  data-grid-cell-active={themed && isActive || undefined}
                  data-nfl-path={nfl && onPath || undefined}
                  data-college-draft-path={draft && onPath || undefined}
                  aria-pressed={themed && cell.status !== 'correct' ? isActive : undefined}
                  onClick={() => cell.status !== 'correct' && onCellClick(cellIndex)}
                  disabled={cell.status === 'correct'}
                  className={cn(
                    'aspect-square rounded-lg border-2 flex flex-col items-center justify-center p-1 transition-all text-center',
                    layout.cell,
                    cell.status === 'correct' && motion.correct,
                    themed ? styles.nflCell : cell.status === 'correct'
                      ? 'bg-correct/20 border-correct cursor-default'
                      : cell.status === 'wrong'
                        ? 'bg-destructive/20 border-destructive'
                        : isActive
                          ? 'ring-2'
                          : 'bg-card border-border cursor-pointer'
                  )}
                  style={!themed && cell.status === 'empty' && isActive
                    ? { borderColor: accent(), boxShadow: `0 0 0 2px ${accent(0.3)}`, backgroundColor: accent(0.1) }
                    : undefined}
                >
                  <span className="sr-only">{cellLabel}</span>
                  {cell.status === 'correct' && cell.playerName ? (
                    <div className={cn('flex flex-col items-center gap-0.5', motion.correctContent, layout.content, themed && styles.nflResult)}>
                      <span title={cell.playerName} className={cn('text-[11px] md:text-xs font-bold text-foreground leading-tight', layout.name)}>
                        {themed && <span aria-hidden="true" className="mr-1">✓</span>}
                        {cell.playerName}
                      </span>
                      {cell.rarity !== null && (
                        <>
                          <span className="text-[9px] text-muted-foreground">
                            {cell.rarity > 100 ? 'Only you!' : `${cell.rarity}% picked this`}
                          </span>
                          <RarityBadge rarity={cell.rarity} />
                        </>
                      )}
                    </div>
                  ) : cell.status === 'wrong' ? (
                    <span aria-hidden="true" className={cn(themed ? 'text-base font-bold' : 'text-xs text-destructive font-semibold', motion.wrongContent)}>✗</span>
                  ) : (
                    <span aria-hidden="true" className={themed ? 'text-xl font-semibold' : 'text-lg text-muted-foreground/30'}>+</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
