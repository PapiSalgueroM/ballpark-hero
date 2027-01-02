import { useMemo, useState } from 'react';
import { ItalianPromotionRace } from './ItalianPromotionRace';
import { GermanIntake } from './GermanIntake';
import { GermanDivision } from './GermanDivision';
import { mySquadNames, oppRosterFor, type CareerState } from '@/lib/clubManager';

export function HistoricLeagueRules({ career, places, clubs, league, onClubClick }: {
  league: string;
  onClubClick?: (club: string) => void;
  career: CareerState;
  places: number;
  clubs: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const rows = useMemo(() => {
    if (!open || career.historicalMatchdayCover !== 1) return [];
    const mine = mySquadNames(career);
    return clubs.slice().sort().flatMap(name => {
      if (name === career.clubName) return [];
      const calls = oppRosterFor(career, name, mine).filter(p => p.matchdayCover === 1);
      return calls.length ? [{ name, calls }] : [];
    });
  }, [career, clubs, open]);

  return <section data-historic-league-rules aria-label="Historical league rules"
    className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs leading-relaxed">
    <p>Top {places} get Champions League spots.{!(career.historicalGermanPyramid === 1 && league === 'bundesliga' + career.startYear)
      && !(career.historicalEnglishPyramid === 1 && league === 'premier' + career.startYear)
      && !(career.historicalItalianPyramid && league === 'seriea2010')
      && ' All ' + clubs.length + ' clubs stay in this division next season.'}</p>
    {career.historicalItalianPyramid && league === 'seriea2010' && <ItalianPromotionRace career={career} />}
    <GermanDivision career={career} league={league} />
    <GermanIntake career={career} league={league} clubs={clubs} onClubClick={onClubClick} />
    {career.historicalMatchdayCover === 1 && (
      <details onToggle={event => setOpen(event.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Matchday call-ups</summary>
        <p className="mb-2 text-muted-foreground">
          If a club can’t field a keeper and ten outfield players, its academy helps out.
          Players marked (Youth) here are generated for matchdays. You can’t sign them.
        </p>
        {open && (rows.length ? rows.map(({ name, calls }) => (
          <details className="border-t border-border" key={name}>
            <summary className="min-h-11 cursor-pointer break-words py-3 font-semibold">{name} · {calls.length}</summary>
            <ul className="space-y-2 pb-2" aria-label={name + ' academy call-ups'}>
              {calls.map(player => <li className="flex items-start justify-between gap-2" key={player.n}>
                <span className="min-w-0 break-words">{player.p} · {player.n}</span>
                <span className="shrink-0 tabular-nums">{player.r} OVR</span>
              </li>)}
            </ul>
          </details>
        )) : <p>Every opponent has a full starting eleven.</p>)}
      </details>
    )}
  </section>;
}
