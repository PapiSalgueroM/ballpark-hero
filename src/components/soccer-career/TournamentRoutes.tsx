import { Globe2, Trophy } from 'lucide-react';
import { useState } from 'react';
import { internationalCallUpFloor, nextSeasonYear, type CareerState, type ClubData } from '@/lib/soccerCareerEngine';
import { clubCupEntry, currentCupClub, entryReason } from '@/lib/soccerCareerCupEntry';
import { tournamentForYear } from '@/lib/soccerInternational';
import { squadOutlook } from '@/lib/soccerInternationalSquads';
import { seasonLabel } from '@/lib/soccerWorldTruth';

type Entry = ReturnType<typeof clubCupEntry>;
const labels = { in: 'Qualified', draw: 'Entry undecided', out: 'No place' };

function ClubRoute({ entry, tier }: { entry: Entry; tier: number }) {
  return <div data-club-entry={entry.reason} className="min-w-0 space-y-1 text-xs [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 font-bold">
      <span>{entry.competition ?? 'Continental cup'}</span>
      <span className={entry.status === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}>{labels[entry.status]}</span>
    </div>
    <p className="font-normal leading-relaxed text-muted-foreground">{entryReason(entry, tier)}</p>
  </div>;
}

export function OfferCupRoute({ career, club = currentCupClub(career) }: { career: CareerState; club?: Pick<ClubData, 'name' | 'league' | 'country' | 'tier'> }) {
  if (!club.name || !career.seasons.length || club.tier > 4) return null;
  return <div className="rounded-lg bg-muted/30 p-2.5 text-left">
    <ClubRoute entry={clubCupEntry(career, nextSeasonYear(career), club)} tier={club.tier} />
  </div>;
}

const groupLabels = { GK: 'goalkeepers', DEF: 'defenders', MID: 'midfielders', ATT: 'forwards' };
const outlookLabels = { above: 'Above the cutoff range', close: 'In contention', below: 'Below the cutoff range' };
const signed = (value: number) => (value > 0 ? '+' : '') + value.toFixed(1);

function SelectionPreview({ career, age }: { career: CareerState; age: number }) {
  const last = career.seasons.at(-1);
  const hasForm = last?.type === 'playing' && last.apps > 0 && Number.isFinite(last.rating) && last.rating > 0
    && last.rating <= 10 && Number.isSafeInteger(last.goals) && last.goals >= 0;
  const baseRating = hasForm ? last.rating : 6.9;
  const baseGoals = hasForm ? last.goals : 0;
  const [rating, setRating] = useState(baseRating);
  const [goals, setGoals] = useState(baseGoals);
  const estimate = squadOutlook(career.nationality, {
    position: career.position, overall: career.overall, age, isCaptain: career.intStats.isCaptain,
    lastRating: rating, lastGoals: goals,
  });
  const changed = rating !== baseRating || goals !== baseGoals;
  return <details className="mt-1">
    <summary className="cursor-pointer rounded-md py-3 font-semibold text-foreground focus-visible:outline-ring">
      Squad chances · {outlookLabels[estimate.status]}
    </summary>
    <div className="space-y-2 rounded-lg bg-background/70 p-3 leading-relaxed">
      <p>{estimate.places} places for {groupLabels[estimate.group]} · Age {age} at selection</p>
      <div aria-live="polite" aria-atomic="true" className="tabular-nums">
        <p className="font-bold">{changed ? 'Trial' : 'Projected'} score {estimate.score.toFixed(1)} · {outlookLabels[estimate.status]}</p>
        <p>Last place ranges from {estimate.low.toFixed(1)} to {estimate.high.toFixed(1)}.</p>
      </div>
      <p className="text-muted-foreground">OVR {career.overall} · Rating {signed(estimate.rating)} · Goals {signed(estimate.goals)}
        {estimate.captain > 0 && <> · Captain {signed(estimate.captain)}</>}{estimate.age > 0 && <> · Age {signed(-estimate.age)}</>}</p>
      <p>Try a different club season. {hasForm ? 'Start with your last season’s form.' : 'Start with neutral form.'} This preview leaves your save unchanged.</p>
      <label className="block">Average rating · {rating.toFixed(1)}
        <input aria-label="Trial average rating" className="block h-10 w-full accent-primary" type="range" min={Math.min(4, baseRating)}
          max="10" step="0.1" value={rating} onChange={event => setRating(event.currentTarget.valueAsNumber)} />
      </label>
      <label className="block">Club goals · {goals}
        <input aria-label="Trial club goals" className="block h-10 w-full accent-primary" type="range" min="0" max={Math.max(50, baseGoals)}
          value={goals} onChange={event => setGoals(event.currentTarget.valueAsNumber)} />
      </label>
      <button type="button" className="min-h-11 w-full rounded-md border border-border font-bold disabled:opacity-50" disabled={!changed}
        onClick={() => { setRating(baseRating); setGoals(baseGoals); }}>Reset preview</button>
      <p className="text-muted-foreground">The cutoff depends on the other players. Your actual rating, form and captaincy can change before selection. Scores shown are rounded.</p>
    </div>
  </details>;
}

function NationalRoute({ career, year }: { career: CareerState; year: number }) {
  const away = (career.matchFixBanned ?? 0) > 1 || (career.prisonSeasons ?? 0) > 0;
  const summer = tournamentForYear(career.nationality, year) ? year : year + 1;
  const event = tournamentForYear(career.nationality, summer);
  if (!event) return null;
  const minimum = internationalCallUpFloor({ age: career.age + 1, currentClubTier: career.currentClubTier, intStats: career.intStats });
  const retired = career.intStats.isRetired;
  return <div className="min-w-0 space-y-1">
    <div className="flex flex-wrap justify-between gap-x-2 gap-y-1 font-bold">
      <span>{event.name} · {summer}</span>
      <span className="text-muted-foreground">{retired ? 'Retired' : career.nationality}</span>
    </div>
    <p className="leading-relaxed text-muted-foreground">
      {away ? 'You can follow the tournament in your international history when it takes place.'
        : retired ? 'You are unavailable for selection. Check your international career for return options.'
        : !career.internationalCareer && minimum !== undefined
          ? `First call-up review next season at ${minimum} OVR. You are at ${career.overall}. Selection also depends on your form and competition for places.`
          : !career.internationalCareer
            ? 'The first call-up review runs from age 18 through 33.'
            : 'Your country must qualify and the manager must pick you. A spot on the bench does not count as a cap.'}
    </p>
    {!away && !retired && (career.internationalCareer || minimum !== undefined) &&
      <SelectionPreview key={year} career={career} age={career.age + 1 + summer - year} />}
  </div>;
}

export function TournamentRoutes({ career }: { career: CareerState }) {
  if (career.phase !== 'playing' || career.retired || !career.seasons.length || !career.currentClub) return null;
  const year = nextSeasonYear(career);
  const entry = clubCupEntry(career, year, currentCupClub(career));
  const out = (career.matchFixBanned ?? 0) > 1 || (career.prisonSeasons ?? 0) > 0;
  return <section aria-label="Tournament outlook" className="space-y-3 rounded-xl border border-border bg-card p-4 text-xs [overflow-wrap:anywhere]">
    <h3 className="flex flex-wrap items-center justify-between gap-1 text-sm font-bold">
      <span>Tournament outlook</span><span className="text-xs tabular-nums text-muted-foreground">{seasonLabel(year)}</span>
    </h3>
    {out && <p className="text-amber-700 dark:text-amber-400">You will miss this season. Your club and country can still compete.</p>}
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-2">
      <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden />
      <div className="min-w-0 space-y-1">
        <p className="font-medium text-muted-foreground">{career.currentClub}</p>
        <ClubRoute entry={entry} tier={career.currentClubTier} />
        {!out && entry.cup?.cup === 'ucl' && entry.status !== 'out' && <p className="leading-relaxed">
          After 20 league appearances, strong form can improve your club’s knockout chances.
        </p>}
      </div>
    </div>
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] items-start gap-2 border-t border-border pt-3">
      <Globe2 className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden />
      <NationalRoute career={career} year={year} />
    </div>
  </section>;
}

export function LastSummer({ career }: { career: CareerState }) {
  const last = career.lastTournament;
  const record = career.intlHistory?.at(-1);
  if (!last || !record || record.year !== last.year || record.short !== last.short || last.nation !== record.nation || typeof last.nation !== 'string'
    || typeof record.short !== 'string' || !Number.isSafeInteger(record.year)) return null;
  const season = career.seasons.find(row => row.year === record.year);
  const { squad, qualifying } = last;
  let note: string | undefined;
  if (!record.myResult) {
    note = season?.injurySevere ? 'You missed the finals through injury.'
      : season?.club === 'BANNED' ? 'You were serving a ban.'
        : season?.club === 'PRISON' ? 'You were in prison.'
          : 'You were outside the international squad.';
  } else if (record.myResult === 'Not Selected' && last.qualified && squad?.called === false
    && [squad.myRank, squad.places, squad.myScore, squad.cutScore].every(Number.isSafeInteger)) {
    note = `Left out · Ranked ${squad.myRank} for ${squad.places} places. Selection score ${squad.myScore} · Cutoff ${squad.cutScore} (rounded).`;
  } else if (record.myResult === 'Did Not Qualify' && !last.qualified && qualifying && !qualifying.automatic
    && [qualifying.myPosition, qualifying.through].every(Number.isSafeInteger)) {
    note = `${last.nation} missed qualification · Finished ${qualifying.myPosition} in the group. The top ${qualifying.through} advanced.`;
  } else if (squad?.called && record.apps === 0) {
    note = 'You made the squad but did not get on the pitch.';
  }
  return note ? <p className="text-xs leading-relaxed text-muted-foreground"><strong className="text-foreground">{record.short} {record.year}</strong> · {note}</p> : null;
}
