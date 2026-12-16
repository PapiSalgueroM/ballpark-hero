import { afterClubManagerSave, type ClubManagerSaveResult } from '@/lib/clubManagerSaveResult';
import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { isAvailable } from '@/lib/clubManager';
import { submitUclList, uclListIssue, uclRegistrationDesk } from '@/lib/clubManagerUclRegistration';

type Commit = (change: (current: CareerState) => CareerState | null) => ClubManagerSaveResult;
const action = 'rounded-lg border border-border px-3 min-h-11 text-sm font-semibold';

export function UclSquadDesk({ career, commit }: { career: CareerState; commit: Commit }) {
  const desk = uclRegistrationDesk(career);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  if (!desk) return null;
  const ids = draft ?? (desk.active || desk.status !== 'open' ? desk.ids : desk.suggested);
  const phase = desk.phase === 'league' ? 'league phase' : 'knockouts';
  const editable = desk.status === 'open';
  const departed = ids.filter(id => !career.squad.some(p => p.id === id));
  const submitted = new Set(desk.ids);
  const issue = uclListIssue(career, desk, ids);
  const emergency = desk.status === 'emergency';
  const additions = emergency ? career.squad.filter(p => desk.suggested.includes(p.id) && !desk.ids.includes(p.id)) : [];
  const removed = emergency ? desk.ids.filter(id => !desk.suggested.includes(id)).map(id => career.squad.find(p => p.id === id)?.name ?? 'a departed player') : [];
  const title = !desk.active ? 'Automatic selection' : desk.status === 'locked' ? 'Submitted and locked' : 'Submitted';
  const save = (next: string[]) => afterClubManagerSave(commit(current => current === career ? submitUclList(current, next) : null), ok => {
    setMessage(ok ? 'European squad list saved.' : 'The career moved on. Reopen the current squad before submitting.');
    setDraft(null);
  });
  const toggle = (id: string) => {
    setMessage('');
    setDraft(ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);
  };
  return <section className="rounded-xl border border-border bg-card p-3" aria-label="European squad registration">
    <button className="flex min-h-11 w-full items-center justify-between gap-2 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong className="block text-sm">European squad list</strong><span className="text-xs text-muted-foreground">{title}{desk.active ? ` · ${desk.ids.length}/25` : ''}</span></span>
      <span aria-hidden="true">{open ? '−' : '+'}</span>
    </button>
    {open && <div className="mt-2 space-y-3 text-xs">
      <p>{desk.active ? 'Your submitted list applies to Champions League starters and substitutes. Domestic selection stays open.' : editable ? 'You currently play with your full squad. Submitting a list turns on registration for this Champions League campaign.' : 'This campaign has no submitted European squad list.'}</p>
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Squad rules and example</summary>
        <p>Choose up to 25. Include two keepers if your squad has them, one available keeper if possible, and enough available players for an eleven. You can register injured players for later.</p>
        <p className="mt-2">Your next European kickoff locks the list. If you submitted a league-phase list, you can add up to three new names before your first knockout kickoff. For example, leave out a winger to register a winter signing. He still needs a free place in the 25.</p>
        <p className="mt-2">The game has no player training histories for homegrown places or a separate youth list. Age and nationality give no exemptions. If you run short of an eleven or a fit keeper, the game offers only the cover you need.</p>
      </details>
      <p className="font-semibold">{phase === 'knockouts' ? 'Knockout list' : 'League-phase list'} · {desk.status === 'finished' ? 'Campaign finished' : desk.status === 'live' ? 'Match in progress' : desk.status === 'locked' || emergency ? 'Locked' : 'Open until your next European kickoff'}</p>
      {desk.leagueIds && <p>{ids.filter(id => !desk.leagueIds!.includes(id)).length}/3 new knockout names selected.</p>}
      {emergency && <div className="space-y-2 rounded-lg border border-border p-2">
        <p>Your registered squad has {desk.coverage.fit.length} available and {desk.coverage.fitKeeper ? 'a fit keeper' : 'no fit keeper'}. Emergency cover adds {additions.map(p => p.name).join(', ')}{removed.length ? ` and takes ${removed.join(', ') + ' off the list'}` : ''}. The other places stay locked.</p>
        <button className={action} onClick={() => save(desk.suggested)}>Register emergency cover</button>
      </div>}
      {editable || desk.active
        ? <p>{editable && (!desk.active || draft) ? 'Draft' : 'Submitted'} · {ids.length}/25 · {career.squad.filter(p => p.position === 'GK' && ids.includes(p.id)).length} keepers</p>
        : <p>Automatic selection uses the available squad.</p>}
      {editable && !desk.active && <p>The starting suggestion keeps your chosen eleven and keeper cover where possible. Change it before submitting.</p>}
      {departed.length > 0 && <p>{departed.length} registered {departed.length === 1 ? 'player has' : 'players have'} left the squad.
        {editable && <button className={action + ' ml-1'} onClick={() => setDraft(ids.filter(id => !departed.includes(id)))}>Clear departed places</button>}</p>}
      <div className="max-h-64 overflow-y-auto rounded-lg border border-border px-2" role="group" aria-label="European squad players">
        {career.squad.map(p => <label key={p.id} className="flex min-h-11 items-center gap-2 border-b border-border/40 py-1 last:border-0">
          {editable ? <input type="checkbox" checked={ids.includes(p.id)} onChange={() => toggle(p.id)} aria-label={p.name} /> : <span className="w-10 shrink-0 text-[10px]">{!desk.active ? 'Auto' : submitted.has(p.id) ? 'Listed' : 'Out'}</span>}
          <span className="min-w-0 break-words"><b>{p.name}</b>{(p.generated || p.isYouth || p.academyGrad) && ' · Made up'}<span className="block text-muted-foreground">{p.position} · {p.rating} OVR{career.xiIds.includes(p.id) ? ' · Selected XI' : ''}{isAvailable(p) ? '' : ' · Unavailable'}</span></span>
        </label>)}
      </div>
      {editable && <>
        {issue && <p role="status">{issue}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={!!issue} className={action + ' bg-primary text-primary-foreground disabled:opacity-50'} onClick={() => save(ids)}>{desk.active ? 'Update submitted list' : 'Submit European squad'}</button>
          {draft && <button className={action} onClick={() => { setDraft(null); setMessage(''); }}>Discard edits</button>}
        </div>
      </>}
      {message && <p role="status">{message}</p>}
    </div>}
  </section>;
}
