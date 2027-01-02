import { Trophy } from 'lucide-react';
import {
  coachEurope, coachForm, worldCoachTitle, WORLD_COACH_XP, type CoachCampaign, type WorldCoachAward,
} from '@/lib/clubManagerWorldCoach';

function CoachRow({ row }: { row: CoachCampaign }) {
  const form = coachForm(row.points, row.matches);
  const title = row.position === 1 ? 30 : 0;
  const europe = coachEurope(row.ucl);
  return (
    <li className="space-y-1.5 py-3 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 break-words font-semibold">
          <span className="mr-2 text-muted-foreground">#{row.rank}</span>
          {row.club}{row.mine && <span className="text-primary"> · You</span>}
        </p>
        <strong className="shrink-0 tabular-nums">{row.score.toFixed(1)}</strong>
      </div>
      <p className="text-xs text-muted-foreground">{row.coach ? row.coach + (row.mine ? '' : ' · Simulated manager') : 'Coaching staff'} · {row.league} #{row.position}</p>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="bg-primary" style={{ width: form + '%' }} />
        <span className="bg-amber-400" style={{ width: title + '%' }} />
        <span className="bg-sky-400" style={{ width: europe + '%' }} />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {row.points} pts in {row.matches} games <b className="text-foreground">+{form.toFixed(1)}</b>
        {!!title && <> · League champion <b className="text-foreground">+30</b></>}
        {row.ucl && <> · Champions League {row.ucl} <b className="text-foreground">+{europe}</b></>}
      </p>
    </li>
  );
}

export function WorldCoachHonour({ award }: { award: WorldCoachAward }) {
  if (!award?.winners?.length) return null;
  const personal = award.winners.some(c => c.mine);
  return <details className="rounded-xl border border-amber-500/30 bg-card p-3 text-left" data-cm-world-coach>
    <summary className="min-h-11 cursor-pointer py-2 text-sm">
      <Trophy size={16} className="mr-1 inline text-amber-500" aria-hidden />
      <strong>{worldCoachTitle(award.year)} · {award.year}</strong>
      <span className="mt-1 block font-semibold">{award.winners.map(c => c.club).join(' · ')}
        {personal && <span className="text-primary"> · You won +{WORLD_COACH_XP} XP</span>}
      </span>
    </summary>
    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
      Simulated vote across {award.leagues} completed top flights. The {award.candidates} candidates are league winners and Champions League semi-finalists or better with a complete league record.
      {award.winners.length > 1 && ' A tie at the top shares the honour.'}
    </p>
    <ol className="divide-y divide-border">{[...award.winners, ...(award.shortlist ?? [])].map(row => <CoachRow key={row.club} row={row} />)}</ol>
    <p className="text-xs leading-relaxed text-muted-foreground">
      League points per game count tenfold, up to 30. League champions earn 30 more.
      The Champions League adds 40 for winning, 22 for second or 10 for a semi-final exit.
      Only a full recorded appointment earns individual credit. Other results belong to the coaching staff.
      {personal && ' Your manager receives the XP at the start of next season.'}
      {!award.shortlist && ' Older seasons keep the winners only.'}
    </p>
  </details>;
}
