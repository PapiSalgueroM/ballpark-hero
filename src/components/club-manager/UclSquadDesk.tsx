import { useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { isAvailable, worldYear } from '@/lib/clubManager';
import { repairUclList, submitUclList, uclListIssue, uclRecordedPlaces, uclRegistrationDesk, uclYouthPlaces } from '@/lib/clubManagerUclRegistration';
import { historicalTrainingBirth, trainingStatus } from '@/lib/clubManagerTrainingHistory';

type Commit = (change: (current: CareerState) => CareerState | null) => boolean;
const action = 'rounded-lg border border-border px-3 min-h-11 text-sm font-semibold';

export function UclSquadDesk({ career, commit }: { career: CareerState; commit: Commit }) {
  const desk = uclRegistrationDesk(career);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [limitChoice, setLimitChoice] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');
  if (!desk) return null;
  if (desk.status === 'damaged') {
    const repaired = repairUclList(career)?.uclRegistration;
    return <section className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm" aria-label="European squad registration">
      <h3 className="font-semibold">Check your European squad list</h3>
      <p role="alert">We can’t read this list. Champions League kickoff is paused. You can still use your domestic squad.</p>
      {repaired ? <>
        <p>Keep {repaired.ids.length} places and remove repeated or blank entries. This keeps the same deadlines and locks. No new players will be added.</p>
        <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Review the saved places</summary>
          <ul>{repaired.ids.map(id => <li key={id}>{career.squad.find(p => p.id === id)?.name ?? 'Departed player'}</li>)}</ul>
        </details>
        <button className={action} onClick={() => {
          const saved = commit(current => current === career ? repairUclList(current) : null);
          setDraft(null);
          setLimitChoice(null);
          setMessage(saved ? 'List restored. Check your cover before kickoff.' : 'Couldn’t save the repair. Reopen your squad and try again.');
        }}>Restore saved places</button>
      </> : <p>Try the latest version or a working backup. Your saved list is still intact.</p>}
      {message && <p role="status">{message}</p>}
    </section>;
  }
  const ids = draft ?? (desk.active || desk.status !== 'open' ? desk.ids : desk.suggested);
  const phase = desk.phase === 'league' ? 'league phase' : 'knockouts';
  const editable = desk.status === 'open';
  const youth = uclYouthPlaces(career, desk, ids);
  const histories = career.squad.map(p => ({
    p, ...trainingStatus(career, p), birth: historicalTrainingBirth(career, p, worldYear(career)),
  }));
  const places = uclRecordedPlaces(career, ids);
  const limited = editable ? limitChoice ?? desk.recordedLimits : desk.recordedLimits;
  const departed = ids.filter(id => !career.squad.some(p => p.id === id));
  const submitted = new Set(desk.ids);
  const issue = uclListIssue(career, desk, ids, limited);
  const emergency = desk.status === 'emergency';
  const additions = emergency ? career.squad.filter(p => desk.suggested.includes(p.id) && !desk.ids.includes(p.id)) : [];
  const removed = emergency ? desk.ids.filter(id => !desk.suggested.includes(id)).map(id => career.squad.find(p => p.id === id)?.name ?? 'a departed player') : [];
  const title = !desk.active ? 'Automatic selection' : desk.status === 'locked' ? 'Submitted and locked' : 'Submitted';
  const save = (next: string[]) => {
    const ok = commit(current => current === career ? submitUclList(current, next, limited) : null);
    setMessage(ok ? 'European squad list saved.' : 'The career moved on. Reopen the current squad before submitting.');
    setDraft(null);
    setLimitChoice(null);
  };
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
      {career.historicalEuropeanLists === 1 && <p className="rounded-lg bg-muted/50 p-2" data-historic-list>
        {worldYear(career)}/{String(worldYear(career) + 1).slice(-2)} · The 36-club league phase started in 2024.
        We use the same squad rules for every league phase. Only full seasons you’ve seen at your club count for training.
        We don’t guess who trained here before you arrived.
      </p>}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Squad rules and example</summary>
        <p>Choose up to 25. Include two keepers if your squad has them, one available keeper if possible, and enough available players for an eleven. You can register injured players for later.</p>
        <p className="mt-2">Your next European kickoff locks the list. If you submitted a league-phase list, you can add up to three new names before your first knockout kickoff. For example, leave out a winger to register a winter signing. He still needs a free place in the 25.</p>
        <p className="mt-2">If you run short of an eleven or a fit keeper, the game offers only the cover you need. Emergency cover can go over your recorded limit, up to 25.</p>
        {worldYear(career) === 2026 && <p className="mt-2">The real 2026/27 deadlines are 2 September 2026 and 4 February 2027, both at 23:59 CET. The youth list is due the day before a match. In this save both lists lock at kickoff.</p>}
      </details>
      <p className="font-semibold">{phase === 'knockouts' ? 'Knockout list' : 'League-phase list'} · {desk.status === 'finished' ? 'Campaign finished' : desk.status === 'live' ? 'Match in progress' : desk.status === 'locked' || emergency ? 'Locked' : 'Open until your next European kickoff'}</p>
      {desk.leagueIds && <p>{ids.filter(id => !desk.leagueIds!.includes(id)).length}/3 new knockout names selected.</p>}
      {emergency && <div className="space-y-2 rounded-lg border border-border p-2">
        <p>Your registered squad has {desk.coverage.fit.length} available and {desk.coverage.fitKeeper ? 'a fit keeper' : 'no fit keeper'}. Emergency cover adds {additions.map(p => p.name).join(', ')}{removed.length ? ` and takes ${removed.join(', ') + ' off the list'}` : ''}. The other places stay locked.</p>
        <button className={action} onClick={() => save(desk.suggested)}>Register emergency cover</button>
      </div>}
      {editable || desk.active
        ? <p>{editable && (!desk.active || draft || limitChoice !== null) ? 'Draft' : 'Submitted'} · {ids.length}/25 · {career.squad.filter(p => p.position === 'GK' && ids.includes(p.id)).length} keepers</p>
        : <p>Automatic selection uses the available squad.</p>}
      {editable && !desk.active && <p>The starting suggestion keeps your chosen eleven and keeper cover where possible. Change it before submitting.</p>}
      {(editable || desk.active) && <details className="rounded-lg border border-border px-3">
        <summary className="cursor-pointer py-3 min-h-11 font-semibold">Homegrown · {places.club + places.association} confirmed · {places.unknown} unknown</summary>
        <p>{places.club} club trained · {places.association} trained elsewhere in the association. Only the main list counts here.</p>
        <p className="mt-2 font-semibold">Recorded places · {places.limit}/25</p>
        <p>Start with 17 open places. You’ve filled {places.reserved} of 8 homegrown places. Up to four can come from other clubs in the same association.</p>
        <p className="mt-2">Turn on recorded limits to use only those places. You’ll need two keepers on the main list and three in total. Missing history can leave you short.</p>
        {editable && <label className="flex min-h-11 items-center gap-2 font-semibold">
          <input type="checkbox" checked={limited} onChange={e => { setLimitChoice(e.target.checked); setMessage(''); }} />
          Use recorded limits
        </label>}
        <p className="my-2">The game counts three full league seasons. We check age limits against a recorded birthday where possible. Otherwise we use starting ages 15 to 20. A loan or move breaks that season. No record means unknown.</p>
        <ul className="divide-y divide-border">
          {histories.filter(row => row.years.length).map(({ p, years, trained, club, association, birth }) =>
            <li key={p.id} className="py-2 break-words"><b>{p.name}</b> · {trained ?? 'Still short of three'}
              {birth && <span className="block">Birth date used for registration · {birth}</span>}
              <span className="block">{club} here · {association} in this association</span>
              {years.map(row => <span key={row.year} className="block text-muted-foreground">{row.club} · {row.association} · {row.first} to {row.last}</span>)}
            </li>)}
        </ul>
      </details>}
      {limited && (editable || desk.active) && <p className="font-semibold">Recorded limits on · {ids.length}/{places.limit} main places</p>}
      {(editable || desk.active) && <div className="rounded-lg bg-muted/40 p-3 space-y-1">
        <p className="font-semibold">Youth list · {youth.length} extra {youth.length === 1 ? 'place' : 'places'}</p>
        <p>Born on or after 1 January {worldYear(career) - 21}, with two years here. Three years can include one local loan of up to a year. Without a birthday we use under 21 and full seasons.</p>
        <p>{editable ? 'Leave these players unchecked to include them for free when you submit.' : 'These places sit outside your 25.'}</p>
        {histories.filter(row => row.youth && (editable || youth.includes(row.p.id))).map(({ p, route }) => <p key={p.id} className="break-words"><b>{p.name}</b> · {youth.includes(p.id) ? 'Youth list' : 'Using a main place'} · {route}</p>)}
      </div>}
      {departed.length > 0 && <p>{departed.length} registered {departed.length === 1 ? 'player has' : 'players have'} left the squad.
        {editable && <button className={action + ' ml-1'} onClick={() => setDraft(ids.filter(id => !departed.includes(id)))}>Clear departed places</button>}</p>}
      <div className="max-h-64 overflow-y-auto rounded-lg border border-border px-2" role="group" aria-label="European squad players">
        {career.squad.map(p => <label key={p.id} className="flex min-h-11 items-center gap-2 border-b border-border/40 py-1 last:border-0">
          {editable ? <input type="checkbox" checked={ids.includes(p.id)} onChange={() => toggle(p.id)} aria-label={p.name} /> : <span className="w-10 shrink-0 text-[10px]">{!desk.active ? 'Auto' : submitted.has(p.id) ? 'Listed' : youth.includes(p.id) ? 'Youth' : 'Out'}</span>}
          <span className="min-w-0 break-words"><b>{p.name}</b>{(p.generated || p.isYouth || p.academyGrad) && ' · Made up'}<span className="block text-muted-foreground">{p.position} · {p.rating} OVR{career.xiIds.includes(p.id) ? ' · Selected XI' : ''}{isAvailable(p) ? '' : ' · Unavailable'}{youth.includes(p.id) ? ' · Youth list' : ''}</span></span>
        </label>)}
      </div>
      {editable && <>
        {issue && <p role="status">{issue}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={!!issue} className={action + ' bg-primary text-primary-foreground disabled:opacity-50'} onClick={() => save(ids)}>{desk.active ? 'Update submitted list' : 'Submit European squad'}</button>
          {(draft || limitChoice !== null) && <button className={action} onClick={() => { setDraft(null); setLimitChoice(null); setMessage(''); }}>Discard edits</button>}
        </div>
      </>}
      {message && <p role="status">{message}</p>}
    </div>}
  </section>;
}
