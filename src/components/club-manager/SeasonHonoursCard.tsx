/**
 * Round 1311: one season's league honours, read from the save's own awards (the league book's top scorer,
 * most assists and most clean sheets, and the team of the season in four lines). Used by Past winners on
 * the Stats screen and by the season review. Names and numbers only: a man of mine is marked, a man the
 * game made up is tagged, and the team is printed as lines of names, never as places on a pitch (the book
 * knows a man is a defender, not that he played left back).
 */
import { cn } from '@/lib/utils';
import type { AwardMan, SeasonAwards, TeamMan } from '@/lib/clubManagerLeagueBoards';
import { MadeUpTag } from '@/components/club-manager/SquadScreen';
import type { ClubSeasonAward, LeagueCoachAward } from '@/lib/clubManager';
import type { CupScorerScope } from '@/components/club-manager/CupScorersCard';
import type { CupScorerWinner } from '@/lib/clubManagerCupScorers';

const isMine = (flags: number) => (flags & 2) !== 0;
const madeUp = (flags: number) => (flags & 1) !== 0;

function Name({ name, flags }: { name: string; flags: number }) {
  return (
    <>
      <span className={cn('font-bold', isMine(flags) ? 'text-primary' : 'text-foreground')} data-mine={isMine(flags) ? '' : undefined}>{name}</span>
      {madeUp(flags) && <MadeUpTag className="ml-1" />}
    </>
  );
}

/** One winner: name, club and his number. */
export function WinnerLine({ label, icon, m }: { label: string; icon: string; m: AwardMan }) {
  return (
    <p data-cm-past-winner className="text-xs text-foreground">
      <span className="mr-1">{icon}</span>{label}: <Name name={m[0]} flags={m[3]} /> <span className="text-muted-foreground">({m[1]}, {m[2]})</span>
    </p>
  );
}

export function CupScorerHonour({ award, myClub, competition, scope }: {
  award?: CupScorerWinner[]; myClub: string; competition: string; scope: CupScorerScope;
}) {
  if (typeof competition !== 'string' || !competition.trim() || !Array.isArray(award) || !award.length
    || award.some(row => !row || typeof row.name !== 'string'
    || typeof row.club !== 'string' || !Number.isSafeInteger(row.goals) || row.goals <= 0 || row.goals !== award[0].goals)) return null;
  return (
    <div className="space-y-0.5 text-foreground" {...{ ['data-cm-' + scope + '-award']: award.length > 1 ? 'shared' : 'winner' }}>
      <p className="text-xs font-bold">{award.length > 1 ? 'Shared ' : ''}{competition} Golden Boot</p>
      {award.map((row, index) => (
        <p key={index} className="text-xs break-words">
          <Name name={row.name} flags={(row.generated ? 1 : 0) | (row.club === myClub ? 2 : 0)} />
          {' '}{row.club} · {row.goals} {row.goals === 1 ? 'goal' : 'goals'}
          {row.club === myClub && ' · Your club that season'}
        </p>
      ))}
    </div>
  );
}

const LINES: { label: string; pick: (xi: TeamMan[]) => TeamMan[] }[] = [
  { label: 'Keeper', pick: xi => xi.slice(0, 1) },
  { label: 'Defenders', pick: xi => xi.slice(1, 5) },
  { label: 'Midfielders', pick: xi => xi.slice(5, 9) },
  { label: 'Forwards', pick: xi => xi.slice(9, 11) },
];

/** The team of the season, four lines of names. */
export function TeamLines({ xi }: { xi: TeamMan[] }) {
  return (
    <div data-cm-team className="space-y-1">
      {LINES.map(line => (
        <div key={line.label} data-cm-team-line={line.label} className="text-xs">
          <div className="text-[9px] text-muted-foreground uppercase tracking-wider">{line.label}</div>
          <div className="flex flex-wrap gap-x-2 gap-y-0.5">
            {line.pick(xi).map(m => (
              <span key={`${m[0]}|${m[1]}|${m[2]}`} data-cm-team-man>
                <Name name={m[0]} flags={m[3]} /> <span className="text-[10px] text-muted-foreground">{m[1]}</span>
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** One season's honours: the three winners, and the team while the record still keeps it. `recent` says
 *  the record is one of the newest five: a team missing there is a season whose lines could not be filled,
 *  one missing further back was let go. */
export function SeasonHonoursCard({ awards, recent }: { awards: SeasonAwards; recent: boolean }) {
  return (
    <div data-cm-honours className="space-y-1">
      {awards.boot && <WinnerLine label="Top scorer" icon="⚽" m={awards.boot} />}
      {awards.ast && <WinnerLine label="Most assists" icon="🅰️" m={awards.ast} />}
      {awards.glove && <WinnerLine label="Most clean sheets" icon="🧤" m={awards.glove} />}
      <LeagueKeeperShortlist awards={awards} />
      {awards.xi
        ? <div className="pt-1"><div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Team of the season</div><TeamLines xi={awards.xi} /></div>
        : <p data-cm-team-gone className="text-[10px] text-muted-foreground">{recent
          ? 'No team of the season that year: too few men in one of its lines had a season on record.'
          : 'The team of the season is kept for the last five seasons.'}</p>}
    </div>
  );
}

export default SeasonHonoursCard;

export function LeagueKeeperShortlist({ awards }: { awards: SeasonAwards }) {
  const rows = awards.gloveShortlist;
  if (!rows?.length) return null;
  return (
    <details className="rounded-xl border border-border bg-card p-3 text-left" data-cm-league-keepers>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">League clean-sheet ranking ({rows.length})</summary>
      <p className="mt-2 text-xs text-muted-foreground">Counts clean sheets for keepers recorded in this league. Ties go to the club that finished higher, then by name. The season book identified a scorer or an own goal for {awards.cov}% of rival league goals. Rankings stay in history for five seasons.</p>
      <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm">
        {rows.map(([name, club, sheets, flags]) => (
          <li key={JSON.stringify([club, name])} className="break-words">
            <Name name={name} flags={flags} /> · {club} · {sheets} clean {sheets === 1 ? 'sheet' : 'sheets'}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function ClubSeasonHonour({ award }: { award: ClubSeasonAward }) {
  const rows = [award.winner, ...(award.runnersUp ?? [])];
  return (
    <details className="rounded-xl border border-border bg-card p-3 text-left" data-cm-club-season-award>
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Club of the Season · {award.winner.club}</summary>
      <p className="mt-2 text-xs text-muted-foreground">
        This simulated ranking uses {award.leagues} completed top-flight {award.leagues === 1 ? 'league' : 'leagues'} and the Champions League when its final is recorded. Points come from titles and Champions League progress, with club name breaking ties. Up to five ranked clubs stay in history for five seasons.
      </p>
      <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm">
        {rows.map(row => (
          <li key={row.club} className="break-words">
            <span className="font-bold">{row.club}</span> · {row.points} points
            <div className="text-xs text-muted-foreground">
              {row.evidence.map(item => item.kind === 'league-winner'
                ? `${item.league} champion +${item.points}`
                : `Champions League ${item.stage} (${item.kind === 'played-ucl' ? 'played campaign' : 'watched campaign'}) +${item.points}`).join(' · ')}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

export function LeagueCoachHonour({ award }: { award: LeagueCoachAward }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-left" data-cm-league-coach-award>
      <p className="text-sm font-bold">League Coach of the Season</p>
      <p className="text-sm">
        {award.name} · {award.club}{!award.mine && <MadeUpTag className="ml-1" />}
      </p>
      <p className="text-xs text-muted-foreground">
        {award.league} finish #{award.position} · {award.points} points · {award.matches} matches
      </p>
      <p className="text-xs text-muted-foreground">
        This simulated award goes to the highest league finisher among coaches with a complete season of recorded results.
      </p>
      {!!award.standings?.length && (
        <details className="mt-2 border-t border-border" data-cm-league-coach-standings>
          <summary className="min-h-11 cursor-pointer py-3 text-sm font-bold">Coach standings ({award.standings.length})</summary>
          <p className="text-xs text-muted-foreground">
            Only your manager and simulated rivals who stayed all season qualify. Final league positions include any points deductions.
            Cup runs do not count here. The game does not track personal conduct for every coach.
          </p>
          <ol className="mt-3 list-decimal space-y-3 pl-6 text-sm">
            {award.standings.map(([name, club, position, wins, draws, points, gd, mine]) => {
              const deduction = 3 * wins + draws - points;
              return (
                <li key={club} className="break-words">
                  <Name name={name} flags={mine ? 2 : 1} /> · {club}{mine ? ' · You' : ''}
                  <div className="text-xs font-semibold">
                    {position === 1 ? 'League champion' : `League #${position}`} · {points} points · {(points / award.matches).toFixed(2)} per match
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {wins}W {draws}D {award.matches - wins - draws}L · GD {gd > 0 ? '+' : ''}{gd}
                    {deduction > 0 && ` · ${deduction} points deducted`}
                  </div>
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </div>
  );
}
