import { BookOpen, Check, ChevronDown } from 'lucide-react';
import { story } from '@/lib/careerWorld/stories';
import { cn } from '@/lib/utils';
import { signed, subtle, type Screen } from './shared';

export function StoryDesk({ f, w, send }: Screen) {
  const s = story(f, w);
  const done = s.chapter === 3;
  if (!w.stories && s.closed) return null;
  const ready = !s.waiting && !done && !s.closed;
  const status = done ? 'Complete' : s.closed ? 'Closed' : s.waiting ? 'Play to continue' : 'Part ' + (s.chapter + 1) + ' of 3';
  return <details className="group rounded-2xl border border-primary/30 bg-card">
    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 p-4">
      <BookOpen className="shrink-0 text-primary" aria-hidden />
      <span className="grow">
        <span className="block text-xs font-bold uppercase tracking-wider text-primary">Season story · {status}</span>
        <strong className="font-display text-lg">{s.name}</strong>
      </span>
      <span className="flex shrink-0 gap-1" aria-hidden>{s.choices.map(c => <span key={c.path}
        className={cn('size-2 rounded-full', s.log[c.path] ? 'bg-primary' : 'bg-muted-foreground/30')} />)}</span>
      <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
    </summary>
    <div className="space-y-3 px-4 pb-4">
      <div className="rounded-xl bg-secondary/60 p-3 text-sm" role="status">
        {done ? <><p className="flex items-center gap-2 font-bold"><Check size={16} />{f.skills[s.log[2].path]} · Legacy rank {s.ranks[s.log[2].path]}</p>
          <p className={subtle}>Open with {f.plans[w.job][s.log[2].path].name} to use your bonus.</p></>
          : s.closed ? 'There are too few events left to finish this story. Your previous decisions stand.'
          : s.waiting ? <><strong>{w.ledger.find(l => l.includes(' · ' + s.name + ' · ')) ?? 'Decision saved'}</strong>
            <p className={subtle}>The result of {f.calendar[s.log.at(-1)!.round]} will shape your next decision.</p></>
          : <>{s.response && <p className="mb-2 font-semibold">{s.response}</p>}<p>{s.prompt}</p></>}
      </div>
      {ready && <>
        <p className={subtle}>Choose once before each event. A grade of 65 earns 8 extra XP on your next choice. Repeating a path adds 5 XP. Finish before the season ends to keep a legacy rank.</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {s.choices.map(c => <button type="button" key={c.path} disabled={w.xp < c.cost}
            onClick={() => send({ type: 'story', season: w.season, round: w.events.length, chapter: s.chapter, path: c.path })}
            className="flex flex-col gap-2 rounded-xl border bg-background/60 p-3 text-left text-sm hover:border-primary disabled:opacity-50">
            <span className="text-xs font-semibold text-primary">{f.skills[c.path]}{c.familiar && ' · Familiar'}</span>
            <b>{c.title}</b>
            <span className="text-xs leading-relaxed text-muted-foreground">Energy {signed(c.energy)} · Trust {signed(c.trust)} · Morale {signed(c.morale)}</span>
            <span className="mt-auto text-xs font-semibold">{c.cost ? 'Spend ' + c.cost + ' XP to switch · ' : ''}+{c.xp} XP
              {s.chapter === 2 && (c.bonus ? ' · +1 rank' : ' · Max rank')}</span>
          </button>)}
        </div>
        <p className="text-xs text-muted-foreground">Choices save immediately. Quick sim can skip your remaining decisions.</p>
      </>}
      <div className="space-y-2 border-t pt-3">
        <strong className="text-sm">Career legacy</strong>
        <p className="text-xs text-muted-foreground">Each rank adds 2 to the matching skill with the listed opening tactic, up to 99. Ranks follow you across teams and seasons.</p>
        {s.ranks.map((n, i) => <div key={i} className="flex items-center gap-3 text-sm">
          <span className="grow"><b>{f.skills[i]}</b><span className="block text-xs text-muted-foreground">{f.plans[w.job][i].name}</span></span>
          <span className="flex gap-1" aria-label={'Rank ' + n + ' of 3'}>{[1, 2, 3].map(r => <span key={r} className={cn('h-2 w-5 rounded-sm', r <= n ? 'bg-primary' : 'bg-muted-foreground/25')} />)}</span>
          <b className="tabular-nums">+{n * 2}</b>
        </div>)}
      </div>
    </div>
  </details>;
}
