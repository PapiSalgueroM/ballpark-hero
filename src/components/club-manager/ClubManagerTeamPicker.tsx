import { useLayoutEffect, useRef } from 'react';
import { estimatedMidfielder20 } from '@/data/clubManagerEngland2020';
import { estimatedDefenders, estimateSummary } from '@/data/clubManagerHistoricalSquads';
import { cn } from '@/lib/utils';
import { revealChoice } from '@/hooks/useRevealScroll';
import { FlagImg } from '@/components/FlagImg';
import { latestSquads, eraRosters, historicGermanData, type CMEra } from '@/lib/clubManagerEras';

type TeamRow = {
  name: string;
  color: string;
  selected: boolean;
  flagName: string;
  tierEmoji: string;
  tierLabel: string;
  partial: boolean;
  openingGroup?: boolean | null;
  modelOnlyRoster?: boolean;
  secondDivisionYear?: number;
  rating: number;
  budgetLabel: string;
  boardTitle: string;
  boardText: string;
};

type Props = {
  rows: readonly TeamRow[];
  editing: boolean;
  wrapNames?: boolean;
  historicalEra?: Pick<CMEra, 'id' | 'label'>;
  onPick: (name: string) => void;
  onCreate?: (startEmpty: boolean) => void;
};

export default function ClubManagerTeamPicker({ rows, editing, wrapNames, historicalEra, onPick, onCreate }: Props) {
  const choiceRef = useRef<HTMLButtonElement>(null);
  // The list can be several screens tall. Reveal it once before paint, so
  // scrolling straight to a later team or the custom club button sticks.
  useLayoutEffect(() => {
    if (choiceRef.current) revealChoice(choiceRef.current, '[data-cm-picker]', 'instant');
  }, [historicalEra?.id]);
  const historicalRosters = historicalEra && eraRosters(historicalEra.id, editing ? undefined : latestSquads(historicalEra.id));
  return (
    <>
    {onCreate && !editing && <button type="button" onClick={() => onCreate(true)}
      className="mb-3 flex w-full items-center justify-between gap-3 rounded-xl border border-primary/50 bg-primary/5 px-3 py-2 text-left hover:border-primary">
      <span>
        <span className="block text-sm font-bold text-primary">Build from scratch</span>
        <span className="block text-xs text-muted-foreground">Start your own club with 0 players. Set your budget and sign real players.</span>
      </span>
      <span aria-hidden="true" className="text-xl text-primary">→</span>
    </button>}
    <div data-cm-club-grid="" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {rows.map((c, index) => (
        <button
          key={c.name}
          ref={index === 0 ? choiceRef : undefined}
          onClick={() => onPick(c.name)}
          className={cn(
            'rounded-xl border p-3 text-left transition-all',
            c.selected ? 'bg-primary/10 border-primary' : 'bg-card border-border hover:border-primary',
          )}
        >
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
            {/* Round 106: flags run all the way through the picker now. */}
            <FlagImg name={c.flagName} size={12} />
            <span className={cn('text-xs font-bold', wrapNames ? 'min-w-0 break-words' : 'truncate', c.selected ? 'text-primary' : 'text-foreground')}>{c.name}</span>
          </div>
          <div className="text-[9px] text-muted-foreground mt-0.5">
            {historicalEra && c.modelOnlyRoster ? (
              <span className="text-xs text-yellow-500">24 generated players</span>
            ) : (
              <>
                {c.tierEmoji} {c.tierLabel}
                {c.modelOnlyRoster ? <span className="ml-1 text-yellow-500/80" title="No verified opening roster. Starting players are generated; ratings and budgets are game estimates.">· generated squad</span> : c.partial && <span className="ml-1 text-yellow-500/80" title="The market data covers only part of this squad; the rest is filled with youth players.">· partial data</span>}
              </>
            )}
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[10px] text-muted-foreground">{c.modelOnlyRoster ? 'Game rating' : 'Squad'}</span>
            {/* Round 132: the squad number is the squad in the era you
                picked, not the 2026 one, or the tile would be lying
                about the team you are about to take over. */}
            <span className="text-sm font-bold font-display text-foreground">
              {c.rating}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">{c.modelOnlyRoster ? 'Game budget' : 'Budget'}</span>
            {/* Round 514: the club picker runs before a career exists, so there are no
                start options to follow and this one stays in the default symbol. */}
            <span className="text-xs font-bold text-gold">{c.budgetLabel}</span>
          </div>
          {/* Round 145: this line said "Top 20" at a rank 20 club,
              which is exactly the phrasing he told us to stop using.
              It now quotes the board's actual named demand. */}
          {/* Round 1328: the one line that tells clubs apart was cut at
              390 ("Win the Premi..."). It wraps now, at 12px, whole. */}
          <div className="text-xs leading-snug mt-0.5 break-words" data-cm-board-wants>
            <span className="text-muted-foreground">Board wants </span>
            <span className="font-bold text-foreground" title={c.boardTitle}>
              {c.boardText}
            </span>
          </div>
          {historicalEra && c.openingGroup != null && (
            <div className={cn('mt-1 text-[11px] leading-snug', c.openingGroup ? 'text-primary' : 'text-muted-foreground')}>
              {c.openingGroup ? 'Starts in the Champions League' : 'No Champions League in year one'}
            </div>
          )}
          {c.selected && historicalEra && !c.modelOnlyRoster && (
            <div className="mt-1 text-[10px] text-muted-foreground">
              {c.secondDivisionYear
                ? historicGermanData?.germanSide(c.secondDivisionYear, 0, c.name, 0)?.length
                : historicalRosters?.[c.name]?.length ?? 0} players recorded in the {historicalEra.label} roster snapshot.
              {!editing && historicalEra.id === 'era2020' && estimatedMidfielder20(c.name) && (
                <p className="mt-1 text-xs">{estimatedMidfielder20(c.name)} has an estimated value based on a similar midfielder.</p>
              )}
              {!editing && estimatedDefenders(historicalEra.id, c.name) && (
                <p className="mt-1 text-xs" title={estimatedDefenders(historicalEra.id, c.name)}>
                  Estimated values for {estimateSummary(historicalEra.id, c.name)} based on similar players from that season.
                </p>
              )}
            </div>
          )}
        </button>
      ))}
      {/* Round 964: a founded club is placed against the real lineups, so
          the edited world and a custom club do not mix. */}
      {editing ? (
        <div className="rounded-xl border border-dashed border-border p-3 text-[10px] text-muted-foreground">
          Creating your own club starts in the real world. Reset the world editor to found one.
        </div>
      ) : onCreate && (
      <button
        onClick={() => onCreate(false)}
        className="rounded-xl border border-dashed border-primary/50 p-3 text-left transition-all bg-card hover:border-primary hover:bg-primary/5"
      >
        <div className="flex items-center gap-1.5">
          <span className="text-base leading-none">✨</span>
          <span className="text-xs font-bold text-primary truncate">Create your own club</span>
        </div>
        <div className="text-[9px] text-muted-foreground mt-1">
          Your name, your crest, your stadium, your money. It takes the place of the league's weakest side.
        </div>
        <div className="text-[10px] font-bold text-foreground mt-1.5">Full customization →</div>
      </button>
      )}
    </div>
    </>
  );
}
