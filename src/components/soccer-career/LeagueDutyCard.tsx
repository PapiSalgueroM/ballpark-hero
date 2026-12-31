import { CalendarDays, ChevronDown } from 'lucide-react';
import { nationsLeagueSchedule } from '@/lib/soccerNationsLeagueDates';
import { isoDate, parseIsoDate, shortDate } from '@/lib/calDate';
import type { PlayedCareerAction } from '@/lib/soccerCareerEngine';
import type { DutyRecovery } from '@/lib/soccerCareerDutyRecovery';
import type { LeagueDuty, SeniorWindow } from '@/lib/soccerCareerSeniorWindows';

export function SeniorAnswer({ deferred, disabled, choose }: {
  deferred: boolean; disabled?: boolean; choose: (value: boolean) => void;
}) {
  const action = 'min-h-11 rounded-lg border px-2 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:opacity-60';
  return <div className="grid grid-cols-2 gap-2">
    <button className={action} type="button" disabled={disabled} aria-pressed={!deferred} onClick={() => choose(false)}>
      Accept if picked
    </button>
    <button className={action} type="button" disabled={disabled} aria-pressed={deferred} onClick={() => choose(true)}>
      Club only
    </button>
  </div>;
}

function Fixture({ game }: { game: SeniorWindow['before'] }) {
  return <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
    <span className="text-muted-foreground">{shortDate(game.date)}</span>
    <span>{game.opponent} ({game.home ? 'home' : 'away'})</span>
  </div>;
}

function gap(days: number) {
  return days === 1 ? '1 full day' : `${days} full days`;
}

interface DutyControls {
  disabled: boolean;
  onAction?: (action: AvailabilityAction) => void;
}

function Invitation({ call, nation, disabled, onAction }: DutyControls & {
  call: NonNullable<SeniorWindow['invitation']>; nation: string;
}) {
  const { role, fixture, declined, start, rank, places } = call;
  const button = 'min-h-11 rounded-lg border px-2 font-semibold aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary disabled:opacity-60';
  return <div className="space-y-1.5 rounded-md border bg-card p-2">
    <p className="font-bold">{nation} · {role || 'Left out'}</p>
    <p>{call.overall} OVR{rank && places ? ` · Ranked ${rank} for ${places} places in your position` : ''}</p>
    {role && fixture && onAction && <div className="grid grid-cols-2 gap-2">
      {[false, true].map(decline => <button key={String(decline)} className={button} type="button" disabled={disabled}
        aria-pressed={declined === decline} onClick={() => onAction({ kind: 'senior-invitation', fixture, start, decline })}>
        {decline ? 'Skip this break' : 'Join squad'}
      </button>)}
    </div>}
    {role && <p role="status">{declined ? 'You’re sitting out this break. You can still be picked next time.'
      : fixture ? 'You’re in the squad. You’ll only earn a cap if you play.' : 'You accepted this call-up.'}</p>}
    {call.appearances && <p className="font-semibold">
      {call.appearances.length === 0 ? 'No minutes this break. No new caps.' :
        `${call.appearances.length} ${call.appearances.length === 1 ? 'cap' : 'caps'} this break. Added to your total at season review.`}
    </p>}
    {fixture && <p className="text-muted-foreground">Your answer locks when the next league game starts.</p>}
  </div>;
}

export function ReturnReport({ report }: { report: DutyRecovery }) {
  const { dates, minutesPerGame, clearDays, trips, planned, minutes } = report;
  return <div data-duty-return={report.round} className="space-y-1 rounded-md border border-border bg-card p-2 text-xs leading-relaxed">
    <p className="font-semibold">Back from {report.nation} duty</p>
    <p>{dates.length} {dates.length === 1 ? 'game' : 'games'} · About {minutesPerGame * dates.length} minutes</p>
    <p className="text-muted-foreground">{trips} {trips === 1 ? 'game' : 'games'} listed abroad · {gap(clearDays)} off</p>
    <p className="font-semibold">{!planned ? 'You were already out of the team.'
      : minutes < planned ? `Your coach cut your shift from ${planned} to ${minutes} minutes to help you recover.`
        : 'Your club minutes stay the same.'}</p>
  </div>;
}

function DutyBreak({ period, nation, disabled, onAction }: DutyControls & { period: SeniorWindow; nation: string }) {
  const games = nationsLeagueSchedule(period.start.y, nation)
    .filter(g => g.day >= isoDate(period.start) && g.day <= isoDate(period.end));
  return <li className="space-y-2 rounded-lg bg-muted/40 p-3">
    <div className="font-semibold">{shortDate(period.start)} to {shortDate(period.end)}</div>
    {period.invitation && <Invitation call={period.invitation} nation={nation} disabled={disabled} onAction={onAction} />}
    {period.forecast && period.forecast.minutes < period.forecast.planned && <p
      className="border-l-2 border-amber-500 pl-2 font-medium text-foreground" data-duty-forecast={period.after.round}>
      If you play {period.forecast.dates.length === 1 ? 'this game' : `all ${period.forecast.dates.length} games`}, expect a {period.forecast.minutes}-minute limit against {period.after.opponent}.
    </p>}
    <Fixture game={period.before} />
    {period.clashes.length
      ? <div className="border-l-2 border-amber-500 pl-2 text-foreground">
        <p className="font-semibold">League games during the break</p>
        {period.clashes.map(game => <Fixture key={game.round} game={game} />)}
      </div>
      : <p className="border-l-2 border-primary/60 pl-2">{gap(period.daysBefore)} before the break · {gap(period.daysAfter)} after</p>}
    {games.length > 0 && <details className="rounded-md border border-border bg-card">
      <summary className="min-h-11 cursor-pointer px-2 py-3 font-semibold">{nation} · Nations League ({games.length})</summary>
      <ol className="divide-y divide-border px-2 pb-1">
        {games.map(game => <li key={game.day} className="py-1.5">
          <time dateTime={game.day} className="block text-muted-foreground">{shortDate(parseIsoDate(game.day))}</time>
          <p>{game.home === nation ? game.away + ' (home)' : game.home + ' (away)'}</p>
          {period.invitation?.appearances && !period.invitation.conflicts[game.day] &&
            <p className="font-semibold">{period.invitation.appearances.includes(game.day) ? 'Played' : 'Unused substitute'}</p>}
          {period.invitation?.conflicts[game.day] && <p className="font-semibold text-foreground">
            {period.invitation.conflicts[game.day] === 'cup' ? 'Cup tie' : 'League game'} that day. You’ll stay with your club.
          </p>}
        </li>)}
      </ol>
    </details>}
    <Fixture game={period.after} />
    {period.recovery && <ReturnReport report={period.recovery} />}
  </li>;
}

export type AvailabilityAction = Extract<PlayedCareerAction, { kind: 'senior-availability' | 'senior-invitation' }>;

export function LeagueDutyCard({ duty: { windows, nation, answer }, disabled, onAction }: {
  duty: LeagueDuty;
} & DutyControls) {
  const fixture = answer?.fixture;
  const clashes = windows.reduce((n, w) => n + w.clashes.length, 0);
  const active = windows.find(w => w.invitation?.fixture);
  const current = active?.invitation;
  const status = current ? `${nation} call-up · ${current.declined ? 'Skipping this break' : current.role}`
    : answer ? answer.deferred ? 'Club only' : 'Accept if picked' : nation;
  return <details className="group rounded-lg border border-border text-xs leading-relaxed [overflow-wrap:anywhere]">
    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2">
      <CalendarDays size={16} className="shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">International breaks</span>
        <span className="block text-muted-foreground">{status}{!current && fixture && ` · Edit before matchday ${answer.deadline}`}</span>
        {active?.forecast && active.forecast.planned > active.forecast.minutes &&
          <span className="block border-l-2 border-amber-500 pl-2 font-semibold text-foreground">Your next club game could be limited to {active.forecast.minutes} minutes</span>}
      </span>
      <ChevronDown size={16} className="shrink-0 group-open:rotate-180" aria-hidden />
    </summary>
    <div className="space-y-3 px-3 pb-3">
      {answer && <fieldset className="min-w-0 space-y-2">
        <legend className="font-semibold">First senior call-up · {nation}</legend>
        {fixture && onAction && <SeniorAnswer disabled={disabled} deferred={answer.deferred}
          choose={deferred => onAction({ kind: 'senior-availability', fixture, deferred })} />}
        <p role="status">{answer.deferred
          ? 'You’ll sit out all senior internationals this season, including summer tournaments.'
          : current || windows.some(period => period.invitation?.declined)
            ? 'You’re available this season. You can skip an individual call-up.'
            : 'You’ll join the squad if selected. You only earn a cap if you play.'}</p>
        <p className="text-muted-foreground">{fixture
          ? `Your choice locks when you play or sim matchday ${answer.deadline}.`
          : 'Your choice is set for this season.'}</p>
        {answer.lastChance && <p className="font-semibold text-foreground">This is your last season to earn a first call-up.</p>}
      </fieldset>}
      <p className="font-semibold">{clashes ? `${clashes} league ${clashes === 1 ? 'game overlaps' : 'games overlap'} a break` : 'No league clashes in these breaks'}</p>
      <ul className="space-y-2">{windows.map(period => <DutyBreak key={shortDate(period.start)} period={period} nation={nation} disabled={disabled} onAction={onAction} />)}</ul>
      <p className="text-muted-foreground">These league dates are simulated. Premier League clubs enter the FA Cup in January, after both breaks.</p>
    </div>
  </details>;
}
