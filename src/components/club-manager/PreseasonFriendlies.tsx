import { useState } from 'react';
import { PreseasonCup } from './PreseasonCup';
import type { CareerState, Mentality } from '@/lib/clubManager';
import {
  canArrangeOffseasonFriendlies, friendlyOpponentLeagues, OFFSEASON_INVITATION_LIMIT, offseasonFriendliesOf,
  type FriendlyAction, type FriendlyResult,
} from '@/lib/clubManagerFriendlies';

const SELECT = 'min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2';
const BUTTON = 'min-h-11 rounded-lg bg-primary px-3 font-semibold text-primary-foreground disabled:opacity-50';
const PANEL = 'rounded-xl border border-border bg-card px-3 text-left text-xs';

function FriendlyScore({ host, result }: { host: string; result: FriendlyResult }) {
  return <p className="break-words font-semibold tabular-nums">{host} {result.homeGoals}-{result.awayGoals} {result.club}</p>;
}

export function PreseasonFriendlyResults({ career }: { career: CareerState }) {
  const window = offseasonFriendliesOf(career);
  if (!window || window.afterSeason !== career.season - 1 || window.host !== career.clubName) return null;
  const played = window.invitations.filter((invite): invite is FriendlyResult => invite.status === 'played');
  return <>
    {!!played.length && <details className={PANEL}>
      <summary className="min-h-11 cursor-pointer py-3 font-bold">Preseason friendly results</summary>
      <ul className="space-y-2 pb-3">
        {played.map(result => <li key={result.club}><FriendlyScore host={window.host} result={result} /></li>)}
      </ul>
    </details>}
    <PreseasonCup career={career} cup={window.cup} />
  </>;
}

export function PreseasonFriendlies({ career, onAction }: {
  career: CareerState;
  onAction: (career: CareerState, action: FriendlyAction) => boolean;
}) {
  const [leagueId, setLeagueId] = useState('');
  const [club, setClub] = useState('');
  const [mentality, setMentality] = useState<Mentality>(career.mentality);
  const [refused, setRefused] = useState(false);
  if (!canArrangeOffseasonFriendlies(career)) return null;
  const window = offseasonFriendliesOf(career);
  const current = window?.afterSeason === career.season && window.host === career.clubName ? window : null;
  const invitations = current?.invitations ?? [];
  const contacted = new Set(invitations.map(invite => invite.club));
  const leagues = friendlyOpponentLeagues(career).map(league => ({
    ...league, clubs: league.clubs.filter(team => !contacted.has(team)).sort((a, b) => a.localeCompare(b)),
  })).filter(league => league.clubs.length).sort((a, b) => a.name.localeCompare(b.name));
  const selected = leagues.find(league => league.id === leagueId);
  const onInvite = () => {
    if (!selected?.clubs.includes(club)) return;
    const ok = onAction(career, { type: 'invite', club });
    setRefused(!ok);
    if (ok) setClub('');
  };
  return <>
    <details className={PANEL} data-cm-preseason-friendlies>
      <summary className="min-h-11 cursor-pointer py-3 font-bold">Preseason friendlies</summary>
      <div className="space-y-3 pb-3">
        {invitations.length < OFFSEASON_INVITATION_LIMIT && leagues.length > 0 && (
          <>
            <p>Invite a club from another league to play at your ground before the next season.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="space-y-1">
                <span>Opponent league</span>
                <select className={SELECT} value={selected?.id ?? ''} onChange={event => { setLeagueId(event.target.value); setClub(''); }}>
                  <option value="">Choose a league</option>
                  {leagues.map(league => <option key={league.id} value={league.id}>{league.name}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span>Opponent club</span>
                <select className={SELECT} value={club} disabled={!selected} onChange={event => setClub(event.target.value)}>
                  <option value="">Choose a club</option>
                  {selected?.clubs.map(team => <option key={team} value={team}>{team}</option>)}
                </select>
              </label>
            </div>
            <button type="button" className={BUTTON} disabled={!selected?.clubs.includes(club)} onClick={onInvite}>
              Send friendly invitation
            </button>
          </>
        )}
        {invitations.length === OFFSEASON_INVITATION_LIMIT && <p>All {OFFSEASON_INVITATION_LIMIT} invitations used this offseason.</p>}
        {!leagues.length && !invitations.length && <p>No other clubs are available to invite.</p>}
        {invitations.some(invite => invite.status === 'accepted') && (
          <label className="block max-w-48 space-y-1">
            <span>Friendly tactics</span>
            <select className={SELECT} value={mentality} onChange={event => setMentality(event.target.value as Mentality)}>
              <option value="defensive">Defensive</option>
              <option value="balanced">Balanced</option>
              <option value="attacking">Attacking</option>
            </select>
          </label>
        )}
        {refused && <p role="status">The friendly could not be saved. Try again.</p>}
        {!!invitations.length && (
          <ul className="space-y-2" aria-label="Friendly invitations" aria-live="polite">
            {invitations.map(invite => (
              <li key={invite.club} className="space-y-1 rounded-lg border border-border p-2">
                {invite.status === 'played' ? <FriendlyScore host={career.clubName} result={invite} /> : (
                  <>
                    <p className="break-words"><strong>{invite.club}</strong> · {invite.league} · {invite.status === 'accepted' ? 'Accepted' : 'Declined'}</p>
                    {invite.status === 'accepted' && (
                      <button type="button" className={BUTTON}
                        onClick={() => setRefused(!onAction(career, { type: 'play', club: invite.club, mentality }))}>
                        Play friendly against {invite.club}
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
    <PreseasonCup career={career} cup={current?.cup} onAction={onAction} />
  </>;
}
