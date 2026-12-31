import { Link } from 'react-router-dom';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { sortedUclGroup, uclGroupTiebreakFootnote, projectedUclBracket, uclFirstKoRound } from '@/lib/clubManager';
import type { CareerState } from '@/lib/clubManager';
import { LeagueTableCard } from '@/components/club-manager/LeagueTableCard';
import { FinalNightScenarios } from './FinalNightScenarios';
import { worldUclView } from '@/lib/clubManagerWorldView';

interface UclGroupsCardProps {
  career: CareerState;
  onClubClick?: (club: string) => void;
}

/**
 * Round 163, his ask word for word: "all UCL groups visible (not just mine),
 * and a projected knockout bracket from current group standings that
 * finalizes when the groups do."
 *
 * A manager joining midseason keeps the new club's group. The other groups are four club tables
 * playing their matchdays the same nights mine does, and the projection
 * below shows the field the engine will actually seed (Round 312: top two
 * per group when the groups are few, winners crossed with runners-up), so a
 * table change IS a draw change.
 *
 * Round 462: the tables stay up once the knockouts start. This card used to
 * return null the moment the draw was made, so the final group tables
 * vanished from the tab the week they were settled, where his item 3 asked
 * for the table AND the bracket. Now the groups read as final and the
 * bracket sits under them. In an era with a round of 16 the projection is
 * all sixteen, drawn the way that era's draw worked.
 *
 * Round 478: every table here is ordered by the competition's own rule
 * (sortedUclGroup), which puts the games between clubs level on points
 * ahead of goal difference in the group stage era, and the footnote under
 * the rows names that rule the way the league tables already do. It is the
 * same order the round of 16 is seeded from, so the club shown top of a
 * group is the club that gets the home leg.
 */
export function UclGroupsCard({ career, onClubClick }: UclGroupsCardProps) {
  const mine = career.uclGroup?.inherited?.letter ?? 'A';
  const [pick, setPick] = useState(mine);
  const group = career.uclGroup;
  if (!group) return null;

  const world = career.uclWorld ?? [];
  const letters = [mine, ...world.map(g => g.letter)].sort();
  const activeTable = pick === mine
    ? group.table
    : world.find(g => g.letter === pick)?.table ?? [];
  const activeRows = sortedUclGroup(career, activeTable);
  const knockouts = career.uclKoRound !== null;
  const projection = knockouts ? null : projectedUclBracket(career);
  const preseason = group.matchday === 0;
  const roundOf16 = uclFirstKoRound(career) === 'R16';
  const view = roundOf16 && group.matchday === 5 ? worldUclView(career) : null;

  return (
    <div className="space-y-2">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {letters.map(letter => (
          <button
            key={letter}
            onClick={() => setPick(letter)}
            className={cn(
              'shrink-0 px-2.5 py-1 rounded-full border text-[10px] font-bold transition-all',
              letter === pick
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card border-border text-muted-foreground hover:border-primary',
            )}
          >
            {letter === mine ? '⭐ ' : ''}Group {letter}
          </button>
        ))}
      </div>

      <LeagueTableCard
        rows={activeRows}
        myClub={career.clubName}
        title={`⭐ UCL Group ${pick} · ${knockouts ? 'final table' : `MD${group.matchday}/6`}${pick === mine ? ' · yours' : ''}`}
        preseason={preseason}
        onClubClick={onClubClick}
        footnote={preseason ? undefined : uclGroupTiebreakFootnote(career, activeTable)}
      />
      {view && <FinalNightScenarios key={pick} career={career} view={view} letter={pick} />}

      {knockouts && (
        <p className="text-[9px] text-muted-foreground px-1">
          The groups are done. These final tables stay up, and the knockout bracket is below.
        </p>
      )}

      {projection && projection.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-3">
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">
            {roundOf16 ? 'Projected round of 16' : 'Projected quarter-finals'}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {projection.map((p, i) => (
              <div
                key={i}
                className={cn(
                  'rounded-lg border px-2 py-1.5 text-[11px] flex items-center justify-between gap-2',
                  p.home === career.clubName || p.away === career.clubName
                    ? 'border-primary/60 bg-primary/10'
                    : 'border-border bg-background/40',
                )}
              >
                <span className={cn('truncate', p.home === career.clubName ? 'text-primary font-bold' : 'text-foreground')}>{p.home}</span>
                <span className="text-muted-foreground shrink-0">v</span>
                <span className={cn('truncate text-right', p.away === career.clubName ? 'text-primary font-bold' : 'text-foreground')}>{p.away}</span>
              </div>
            ))}
          </div>
          <p className="text-[9px] text-muted-foreground mt-1.5">
            {preseason
              ? 'If the groups ended right now. Nobody has kicked a ball, so this is just the draw order.'
              : roundOf16
                ? 'If the groups ended today: every group winner drawn against a runner-up, never from the same group and never from the same country, the way the draw worked in this era. This locks in after matchday 6.'
                : 'If the groups ended today: everyone currently in a qualifying place, winners drawn against runners-up where the groups send both through. This locks in after matchday 6.'}
          </p>
        </div>
      )}
      {/* Round 520: the real format this save is standing in for, or playing. */}
      <p className="text-[9px] text-muted-foreground px-1">
        <Link to="/champions-league-format-history" className="inline-flex items-center min-h-[32px] text-primary hover:underline">The real competition's format, season by season, and what this era plays</Link>
      </p>
    </div>
  );
}

export default UclGroupsCard;
