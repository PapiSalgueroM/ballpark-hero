import { germanSecondTierRecord } from '@/lib/soccerGermanSecondTier';
import { ERA_LEAGUES, type CareerState } from '@/lib/clubManager';

// The first selectable manager edition starts before our 2005-06 table.
// Only the three promoted sides and their 2004-05 points are needed here.
const firstIntake = [
  { club: 'Köln', points: 67 }, { club: 'Duisburg', points: 62 }, { club: 'Eintracht Frankfurt', points: 61 },
];

export function GermanIntake({ career, league, clubs, onClubClick }: {
  career: CareerState;
  league: string;
  clubs: readonly string[];
  onClubClick?: (club: string) => void;
}) {
  const year = career.startYear;
  if (!year || !career.eraId || career.eraId !== 'era' + year || career.season !== 1 || league !== 'bundesliga' + year) return null;
  const opening = ERA_LEAGUES[career.eraId]?.find(l => l.id === league)?.clubs;
  if (!opening || opening.length !== clubs.length || !opening.every(c => clubs.includes(c))) return null;
  const arrivals = year === 2005 ? firstIntake : germanSecondTierRecord(year - 1)?.filter(r => r.promoted);
  if (!arrivals?.length || !arrivals.every(r => clubs.includes(r.club))) return null;
  return (
    <details data-german-intake={year} className="border-b border-border">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Newly promoted · {year}-{String(year + 1).slice(-2)}</summary>
      <p className="text-muted-foreground">Real 2. Bundesliga points from {year - 1}-{String(year).slice(-2)}</p>
      <ol className="divide-y divide-border">
        {arrivals.map(({ club, points }) => (
          <li key={club} className="flex items-center justify-between gap-2">
            {onClubClick ? (
              <button type="button" className="min-h-11 min-w-0 flex-1 break-words text-left font-semibold underline underline-offset-4"
                onClick={() => onClubClick(club)}>{club}</button>
            ) : <span className="min-w-0 break-words py-2">{club}</span>}
            <span className="shrink-0 tabular-nums">{points} pts</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
