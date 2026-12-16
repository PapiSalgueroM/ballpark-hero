import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { parseIsoDate, shortDate } from '@/lib/calDate';
import { playedBookRole, type PlayedBookFixtureView, type PlayedBookPlayer, type PlayedBookSide, type PlayedLeagueBookView } from '@/lib/soccerCareerPlayedLeagueBook';

type Identity = PlayedBookPlayer['identity'];
const identityLabel: Partial<Record<Identity, string>> = { fictional: 'Fictional', unknown: 'Unverified', you: 'You' };
const goalLabel = { open: 'Goal', pen: 'Penalty', fk: 'Free kick', og: 'Own goal' };
const callUpReason = {
  'injury-cover': 'Injury cover', 'recent-load': 'Cover after heavy minutes',
  'starting-cover': 'First-team cover', 'bench-cover': 'Bench cover',
};
const groupLabel = { GK: 'Goalkeepers', DEF: 'Defenders', MID: 'Midfielders', ATT: 'Attackers' };

export function LeagueBookDate({ date }: { date: string }) {
  const day = parseIsoDate(date);
  return <time dateTime={date}>{shortDate(day)} {day.y}</time>;
}

function PlayerName({ player }: { player: { name: string; identity: Identity } }) {
  const label = identityLabel[player.identity];
  return <span className="min-w-0 break-words" data-played-book-identity={player.identity}>
    {player.name}{label && <span className="ml-1 whitespace-nowrap text-xs font-normal text-muted-foreground">({label})</span>}
  </span>;
}

export function BookDisclosure({ label, marker, children }: { label: string; marker?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <details className="group/book min-w-0 rounded-lg border border-border px-3 text-sm" data-played-book-panel={marker}
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">
      <span className="min-w-0 break-words">{label}</span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open/book:rotate-180" />
    </summary>
    {open && <div className="space-y-3 pb-3">{children}</div>}
  </details>;
}

function TeamSheet({ side, played }: { side: PlayedBookSide; played: boolean }) {
  const appearances = played ? new Map(side.appearances.map(row => [row.player.id, row.offAt - row.onAt])) : undefined;
  const callUps = new Map(side.callUps?.map(row => [row.player.id, row]));
  const substitutions = played ? new Map(side.substitutions?.map(row => [row.incoming.id, row])) : undefined;
  const group = (players: readonly PlayedBookPlayer[], label: string, attribute: 'starter' | 'bench') => (
    <section aria-label={label} className="min-w-0 space-y-1">
      <h5 className="text-xs font-semibold text-muted-foreground">{label}</h5>
      {players.length ? <ul className="space-y-1">
        {players.map(player => {
          const minutes = appearances?.get(player.id);
          const callUp = callUps.get(player.id);
          const substitution = substitutions?.get(player.id);
          return <li key={player.id} data-played-book-player={player.id} data-played-book-role={attribute}
            data-played-book-minutes={appearances ? minutes ?? 0 : undefined}
            className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-2 text-xs sm:text-sm">
            <span className="font-semibold text-muted-foreground">{player.pos}</span>
            <PlayerName player={player} />
            {appearances && <span className="text-xs text-muted-foreground">{minutes === undefined ? 'Unused' : `${minutes} min`}</span>}
            {callUp && <p className="col-start-2 col-end-4 break-words text-xs text-muted-foreground"
              data-played-book-callup={callUp.reason} data-played-book-callup-replaces={callUp.replaces?.id}>
              <span className="font-semibold text-foreground">Academy call-up</span> · {callUpReason[callUp.reason]}
              {callUp.replaces && <> · Covers for <PlayerName player={callUp.replaces} /></>}
            </p>}
            {substitution && <p className="col-start-2 col-end-4 break-words text-xs text-muted-foreground"
              data-played-book-substitution={substitution.minute} data-played-book-substitution-out={substitution.outgoing.id}>
              Came on at {substitution.minute}′ for <PlayerName player={substitution.outgoing} />
            </p>}
          </li>;
        })}
      </ul> : <p className="text-xs text-muted-foreground">No substitutes listed.</p>}
    </section>
  );

  return <div className="min-w-0 space-y-3" data-played-book-team={side.club}>
    {group(side.starters, played ? 'Starters' : 'Projected starters', 'starter')}
    {played ? group(side.bench, 'Substitutes', 'bench') : <BookDisclosure label={`Bench (${side.bench.length})`}>
      {group(side.bench, 'Projected substitutes', 'bench')}
    </BookDisclosure>}
    <section className="space-y-1 text-xs sm:text-sm" aria-label="Unavailable at kickoff">
      <h5 className="font-semibold">Unavailable at kickoff</h5>
      {side.unavailable.length ? <ul className="space-y-1">
        {side.unavailable.map(player => <li className="flex flex-wrap gap-x-2" key={player.id} data-played-book-absence={player.id}>
          <PlayerName player={player} />
          <span className="text-muted-foreground">Expected back <LeagueBookDate date={player.returnDate} /></span>
        </li>)}
      </ul> : <p className="text-muted-foreground">No injury absences recorded.</p>}
    </section>
  </div>;
}

function SettledReport({ fixture, children }: { fixture: PlayedBookFixtureView; children?: ReactNode }) {
  const halfTime = fixture.halfTime;
  return <div className="space-y-3 text-sm" data-played-book-report="">
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
      <span>Simulated match · <LeagueBookDate date={fixture.date} /></span>
      {halfTime && <span className="font-semibold tabular-nums" data-played-book-half-time={halfTime.join('-')}>
        Half-time <span aria-hidden="true">{halfTime.join('-')}</span>
        <span className="sr-only">{fixture.home.club} {halfTime[0]}, {fixture.away.club} {halfTime[1]}</span>
      </span>}
    </p>
    <section className="space-y-1" aria-label="Goals">
      <h4 className="font-bold">Goals</h4>
      {fixture.goals.length ? <ol className="divide-y divide-border">
        {fixture.goals.map((goal, index) => <li key={index} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-1 py-1.5"
          data-played-book-goal={goal.side} data-played-book-goal-kind={goal.kind}
          data-played-book-scorer={goal.scorer?.id} data-played-book-assist={goal.assist?.id}>
          <span className="font-semibold tabular-nums">{goal.minute}′</span>
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs text-muted-foreground">{fixture[goal.side].club} · {goalLabel[goal.kind]}</p>
            {goal.scorer ? <p className="font-semibold"><PlayerName player={goal.scorer} /></p>
              : goal.kind !== 'og' && <p data-played-book-identity="unknown">Scorer unrecorded</p>}
            {goal.assist && <p className="text-xs">Assist by <PlayerName player={goal.assist} /></p>}
          </div>
        </li>)}
      </ol> : <p className="text-muted-foreground">No goals.</p>}
    </section>
    {children}
    <section className="space-y-1" aria-label="New injuries">
      <h4 className="font-bold">New injuries</h4>
      {fixture.injuries.length ? <ul className="space-y-1">
        {fixture.injuries.map(({ club, player, returnDate, days }) => <li className="break-words" key={player.id} data-played-book-injury={player.id}>
          <PlayerName player={player} /> <span className="text-xs text-muted-foreground">· {club} · {days} {days === 1 ? 'day' : 'days'} out · Expected back <LeagueBookDate date={returnDate} /></span>
        </li>)}
      </ul> : <p className="text-muted-foreground">No new injuries recorded.</p>}
    </section>
    <div className="grid min-w-0 gap-2 sm:grid-cols-2">
      {[fixture.home, fixture.away].map(side => <BookDisclosure key={side.club} label={`${side.club} team sheet`} marker="team-sheet">
        <TeamSheet side={side} played />
      </BookDisclosure>)}
    </div>
  </div>;
}

export function LeagueBookFixture({ book, id, opponent, children, fallback }: {
  book: PlayedLeagueBookView; id: string; opponent?: string; children?: ReactNode; fallback?: ReactNode;
}) {
  const fixture = useMemo(() => book.fixture(id), [book, id]);
  if (opponent) {
    if (!fixture || fixture.played) return <p className="text-muted-foreground">Team sheet available at kickoff.</p>;
    const side = fixture.home.club === opponent ? fixture.home : fixture.away;
    return <div className="space-y-3" data-played-book-preview={id}>
      <p className="text-xs text-muted-foreground">{side.club} · <LeagueBookDate date={fixture.date} /></p>
      <TeamSheet side={side} played={false} />
    </div>;
  }
  if (!fixture?.played) return <>{fallback ?? <p className="text-muted-foreground">This fixture has a score and table record.</p>}</>;
  return <SettledReport fixture={fixture}>{children}</SettledReport>;
}

export function LeagueBookRole({ book, id, club, position }: {
  book: PlayedLeagueBookView; id: string; club: string; position: PlayedBookPlayer['pos'];
}) {
  const fixture = useMemo(() => book.fixture(id), [book, id]);
  if (!fixture || fixture.played) return <p className="text-muted-foreground">Your team sheet opens at kickoff.</p>;
  const side = fixture.home.club === club ? fixture.home : fixture.away;
  const group = playedBookRole(position);
  const teammates = [...side.starters.map(player => ({ player, selection: 'Starting XI' })),
    ...side.bench.map(player => ({ player, selection: 'Bench' }))]
    .filter(({ player }) => player.identity !== 'you' && playedBookRole(player.pos) === group).slice(0, 3);
  return <div className="space-y-1" data-played-book-own-role={group}>
    <h4 className="font-semibold">{groupLabel[group]} picked for this match</h4>
    {teammates.length ? <ul className="space-y-1">
      {teammates.map(({ player, selection }) => <li key={player.id} className="flex flex-wrap items-baseline justify-between gap-x-2" data-played-book-role-peer={player.id}>
        <PlayerName player={player} /><span className="text-xs text-muted-foreground">{selection}</span>
      </li>)}
    </ul> : <p className="text-muted-foreground">No other players in your group were picked.</p>}
  </div>;
}

export function LeagueBookLeaders({ read, playoff = false }: {
  read: PlayedLeagueBookView['leaders'];
  playoff?: boolean;
}) {
  const { players, named, unnamed, ownGoals, matches } = useMemo(read, [read]);
  if (!matches) return <p className="text-muted-foreground">Goals and assists appear here after the first {playoff ? 'play-off match' : 'matchday'}.</p>;
  return <div className="space-y-2" data-played-book-leaders="">
    {players.length ? <table className="w-full text-left text-xs sm:text-sm">
      <caption className="sr-only">{playoff ? 'Play-off scoring leaders' : 'League scoring leaders'}</caption>
      <thead className="text-muted-foreground">
        <tr><th scope="col" className="pr-1">#</th><th scope="col" className="pr-2">Player</th>
          <th scope="col" className="px-1 text-right">Goals</th><th scope="col" className="pl-1 text-right">Assists</th></tr>
      </thead>
      <tbody className="divide-y divide-border">
        {players.slice(0, 10).map(({ player, club, goals, assists }, index) => <tr key={player.id} data-played-book-leader={player.id}>
          <td className="py-1 pr-1 tabular-nums">{index + 1}</td>
          <th scope="row" className="py-1 pr-2 font-semibold"><PlayerName player={player} />
            <span className="block break-words text-xs font-normal text-muted-foreground">{club}</span>
          </th>
          <td className="px-1 text-right tabular-nums">{goals}</td><td className="pl-1 text-right tabular-nums">{assists}</td>
        </tr>)}
      </tbody>
    </table> : <p className="text-muted-foreground">No player goals or assists recorded yet.</p>}
    <p className="text-xs text-muted-foreground">{matches} {matches === 1 ? 'match' : 'matches'} · {named} credited to scorers · {ownGoals} own goals · {unnamed} unrecorded scorers</p>
  </div>;
}
