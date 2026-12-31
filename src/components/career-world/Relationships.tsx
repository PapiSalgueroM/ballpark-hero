import { Handshake, Heart, MessagesSquare, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type Plan } from '@/lib/careerWorld/engine';
import { connections, followUp, invitation, memories, pending, replyChange, type Activity, type Memory } from '@/lib/careerWorld/life';
import { type Info, label, money, panel, Pick, signed, subtle, title } from './shared';

type Choices = Info & { plan: Plan; setPlan: (p: Plan) => void };
const states = { agreed: 'Promised', kept: 'Kept', changed: 'Compromise', missed: 'Missed' };
const icons = [Heart, Users, Handshake];

function effects(o: Activity) {
  return [o.energy && signed(o.energy) + ' energy', o.morale && signed(o.morale) + ' morale',
    o.trust && signed(o.trust) + ' trust', o.xp && signed(o.xp) + ' XP',
    o.cash && (o.cash > 0 ? '+' : '') + money(o.cash)].filter(Boolean).join(' · ');
}

export function MemoryNote({ m }: { m: Memory }) {
  return <div className="space-y-1 rounded-xl bg-secondary/60 p-3 text-sm">
    <p className={label}>{states[m.state]} · {m.role}</p>
    <p className="font-semibold">{m.name} · {m.activity}</p>
    <p>“{m.reaction}”</p>
    {m.state !== 'agreed' && <p className="font-semibold tabular-nums">Relationship {m.before} → {m.after}</p>}
  </div>;
}

export function PromisePlan({ f, w, plan, setPlan, open }: Choices & { open: () => void }) {
  const due = pending(w);
  const contacts = connections(w);
  if (due) return <section className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3">
    <p className={label}>Promise due · {due.name}</p>
    <Pick group="promiseReply" legend={due.title} options={followUp(due.person).map((o, i) => ({
      name: o.title, description: o.reason, effects: effects(o) + ' · ' + signed(replyChange(due.after, i)) + ' relationship',
    }))} selected={plan.reply!} onPick={reply => setPlan({ ...plan, reply })} />
    <p className={subtle}>Your reply takes effect when you complete this event.</p>
  </section>;
  if (w.events.length + 1 >= f.calendar.length || !contacts.some(c => c.available)) return null;
  const contact = plan.promise === undefined ? null : contacts[plan.promise];
  const offer = contact && invitation(w, contact.person, contact.latest);
  return <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm">
    <div className="min-w-0 flex-1 basis-52">
      <p className="font-semibold">{contact ? contact.name + ' · ' + offer!.title : 'Room in your schedule'}</p>
      <p className={subtle}>{offer ? effects(offer) + '. Follow up at ' + f.calendar[w.events.length + 1] + '.' :
        'Pick an optional two-event commitment with someone in your circle.'}</p>
    </div>
    <Button variant="outline" onClick={open}><MessagesSquare />{contact ? 'Change plan' : 'View invitations'}</Button>
  </section>;
}

export function Relationships({ f, w, plan, setPlan, back }: Choices & { back: () => void }) {
  const due = pending(w);
  const records = memories(w);
  const open = !due && w.events.length + 1 < f.calendar.length;
  return <section className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className={title}>Relationships</h2>
        <p className={subtle}>Reach 65 with a contact to unlock their benefit. It pauses if the score drops below 65.</p>
      </div>
      <Button variant="outline" onClick={back}>Back to career</Button>
    </div>
    <p className="text-sm">{due ? 'Reply to ' + due.name + ' in Next event before accepting another invitation.'
      : open ? 'Choose one person or keep your calendar free. Playing confirms the invitation. Your reply is due at ' + f.calendar[w.events.length + 1] + '. Each contact can ask once a season.'
      : 'There are no two-event openings left this season.'}</p>
    <div className="grid items-stretch gap-3 lg:grid-cols-3">
      {connections(w).map(c => {
        const Icon = icons[c.person];
        const offer = invitation(w, c.person, c.latest);
        const selected = plan.promise === c.person;
        const active = c.score >= 65;
        return <article key={c.contact} className={cn(panel, 'flex flex-col gap-3', selected && 'border-primary bg-primary/5')}>
          <header className="flex items-center gap-3">
            <span className="rounded-xl bg-primary/10 p-2 text-primary"><Icon size={20} /></span>
            <div><p className={label}>{c.role}</p><h3 className={title}>{c.name}</h3></div>
          </header>
          <div className="space-y-1.5">
            <div className="flex justify-between text-sm font-semibold"><span>{c.metric}</span><span>{c.score}/100</span></div>
            <div aria-hidden className="grid grid-cols-10 gap-1">{Array.from({ length: 10 }, (_, i) =>
              <span key={i} className={cn('h-1.5 rounded-full', i < Math.round(c.score / 10) ? 'bg-primary' : 'bg-secondary')} />)}</div>
            <p className={cn('text-sm', active ? 'font-semibold text-primary' : 'text-muted-foreground')}>{active ? 'Active' : 'At 65'} · {c.benefit}</p>
          </div>
          {c.latest && <div className="border-t pt-3 text-sm"><p className={label}>Season {c.latest.season} · {states[c.latest.state]}</p>
            <p className="mt-1">“{c.latest.reaction}”</p></div>}
          {open && c.available && <>
            <div className="space-y-1 border-t pt-3 text-sm">
              <strong>{offer.title}</strong><p>“{offer.reason}”</p>
              <p className="font-semibold">{effects(offer)}</p>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer py-1 font-semibold text-primary">Next event options</summary>
              {followUp(c.person).map((o, i) => <p key={o.title} className="mt-2">
                <strong>{o.title}</strong><br />{effects(o)} · {signed(replyChange(c.score, i))} relationship</p>)}
            </details>
            <Button variant={selected ? 'outline' : 'secondary'} className="mt-auto min-h-11 whitespace-normal"
              onClick={() => { setPlan({ ...plan, promise: selected ? undefined : c.person }); back(); }}>
              {selected ? 'Remove from plan' : 'Plan with ' + c.name.split(' ')[0]}
            </Button>
          </>}
        </article>;
      })}
    </div>
    <p className={subtle}>Your friend and sponsor stay in touch when you move. Professional contacts stay with their team. Returning to the same person restores your connection.</p>
    {records.length > 0 && <section className={panel}>
      <h3 className={title}>Your history</h3>
      <ol className="mt-3 divide-y">{records.map(m => <li key={m.season + '-' + m.round} className="py-3">
        <p className={subtle + ' mb-1'}>Season {m.season} · {f.calendar[m.round]} · {m.title}</p>
        <MemoryNote m={m} />
      </li>)}</ol>
    </section>}
  </section>;
}
