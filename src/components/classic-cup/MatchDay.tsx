import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { defaultLineup, gameReport, ratings, type Campaign, type Sheet } from '@/lib/classicCup/game';
import { archiveScore, fixtures, scout, strength, type Match, type Edition } from '@/lib/classicCup/years';
import { traits, effects, skills, roles, indexes, type Skill } from '@/lib/classicCup/scenarios';

export const surface = 'min-w-0 rounded-2xl border bg-card p-4 sm:p-5';
export const subtitle = 'text-xs font-bold uppercase tracking-widest text-muted-foreground';
export const control = 'mt-1 min-h-11 w-full rounded-lg border bg-background px-2 text-sm';
export const small = 'text-sm leading-relaxed text-muted-foreground';

export function Roles({ c, selected, change }: { c: Campaign; selected: Skill; change: (i: Skill) => void }) {
  return <div className="grid grid-cols-3 gap-1.5">
    {indexes.map(i => <button type="button" key={i} aria-pressed={selected === i} onClick={() => change(i)}
      className={cn('min-h-14 rounded-lg border px-1.5 py-2 text-xs font-semibold', selected === i ? 'border-primary bg-primary/10 text-primary' : 'bg-background')}>
      {roles[c.job][i]}<span className="mt-1 block text-[11px] font-normal">{['Attack', 'Possession', 'Defend'][i]} +5</span>
    </button>)}
  </div>;
}

export function Teamsheet({ data, c, m, start }: { data: Edition; c: Campaign; m: Match; start: (sheet: Sheet) => void }) {
  const [line, setLine] = useState(() => defaultLineup(m));
  const [picking, setPicking] = useState<number>();
  const [show, setShow] = useState<'ours' | 'rivals'>('ours');
  const managed = c.job === 'manager';
  const schedule = fixtures(data, c.side);
  const opposition = fixtures(data, m.opponent);
  const roster = scout(schedule);
  const rivals = scout(opposition);
  const keepers = new Set(schedule.map(game => game.xi[0]));
  const cover = roster.filter(p => !line.xi.includes(p.name) && keepers.has(p.name) === (picking === 0));
  const before = ratings(c, c.games.length);
  const sheet: Sheet = { ...line, calls: [] };
  const preview = gameReport({ ...c, games: [...c.games, sheet] }, data, c.games.length);
  return <div className="grid items-start gap-4 lg:grid-cols-2">
    <section className={surface + ' space-y-4'}>
      <p className={subtitle}>{m.stage} · {m.date}</p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-secondary/60 p-3 text-center">
        {[c.side, 'v', m.opponent].map((name, i) => i === 1 ? <span key={i} className="text-muted-foreground">v</span> :
          <div key={i}><h2 className="font-display text-lg font-bold leading-tight">{name}</h2>
            <strong className="text-sm text-primary">{i ? strength(opposition) : strength(schedule)} OVR</strong></div>)}
      </div>
      <p className={small}>{m.ground} · Historical score {archiveScore(m)}</p>
      <div className="rounded-xl border p-3 text-sm">
        <p className={subtitle}>Opposition report</p>
        <p className="mt-2">Captain · <b>{m.rivalCaptain}</b></p>
        <p>Watch · <b>{rivals[0].name}</b> · {rivals[0].rating} OVR</p>
        <p className="mt-1 text-xs text-muted-foreground">Team ratings use the tournament’s scoring margins. Player ratings use recorded starts, captaincy and goals. All ratings are for this simulation.</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(['ours', 'rivals'] as const).map(id => <Button key={id} type="button" aria-pressed={show === id} variant={show === id ? 'default' : 'outline'}
          onClick={() => { setShow(id); setPicking(undefined); }}>{id === 'ours' ? 'Our starters' : 'Their starters'}</Button>)}
      </div>
      {show === 'ours' && managed && <>
        <p className={small}>Select a starter to swap with another tournament starter. Keepers can only replace keepers. Each change from the recorded lineup costs one point of cohesion.</p>
        <label className="block text-xs font-bold">Captain · Recorded captains add 2 points
          <select className={control} value={line.captain} onChange={e => setLine({ ...line, captain: e.target.value })}>{line.xi.map(name => <option key={name}>{name}</option>)}</select>
        </label>
        <div className="flex items-center justify-between gap-2 text-xs"><b>Lineup effect {preview.squad > 0 ? '+' : ''}{preview.squad}</b>
          <button type="button" className="min-h-11 font-semibold text-primary" onClick={() => {
            setLine({ ...line, xi: m.xi, captain: m.captain }); setPicking(undefined);
          }}>Restore historical XI</button></div>
      </>}
      {(show === 'ours' ? line.xi : m.rivals).length < 11 && <p className="text-xs text-amber-600 dark:text-amber-400">Only ten starters are listed in this archive. No eleventh name has been supplied.</p>}
      <ul className="divide-y">
        {(show === 'ours' ? line.xi : m.rivals).map((name, i) => {
          const p = (show === 'ours' ? roster : rivals).find(person => person.name === name)!;
          const canPick = managed && show === 'ours';
          const armed = canPick && picking === i;
          const content = <>
            <span className="min-w-0 grow"><b className="block break-words">{name}{(show === 'ours' ? line.captain : m.rivalCaptain) === name && ' ©'}</b>
              <span className="text-xs text-muted-foreground">{!i && 'GK · '}{p.starts} starts · {p.goals} goals</span></span>
            <b className="text-primary">{p.rating}</b>{canPick && <ChevronDown aria-hidden size={15} />}</>;
          const row = 'flex w-full items-center gap-2 py-2 text-left text-sm';
          return <li key={name}>{canPick ? <button className={row} type="button" aria-expanded={armed} onClick={() => setPicking(armed ? undefined : i)}>{content}</button>
            : <div className={row}>{content}</div>}
            {armed && <div className="mb-2 rounded-xl bg-secondary/50 px-2">
              {!cover.length && <p className="py-3 text-xs">No other eligible starter in this edition.</p>}
              {cover.map(b => <button type="button" key={b.name} className="flex min-h-11 w-full items-center justify-between gap-1 border-b text-left text-xs last:border-0"
                onClick={() => {
                  setLine({ ...line, xi: line.xi.map((old, j) => i === j ? b.name : old), captain: line.captain === name ? b.name : line.captain });
                  setPicking(undefined);
                }}><span>{b.name}{b.captain && ' · C'}</span><b>{b.rating} OVR</b></button>)}
            </div>}
          </li>;
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Starts and goals are archive totals for this edition. Names follow the source. Your simulated results stay separate.</p>
    </section>
    <section className={surface + ' space-y-4 lg:sticky lg:top-16'}>
      <div><p className={subtitle}>Preparation</p><h2 className="mt-1 font-display text-xl font-bold">{managed ? 'Set the game plan' : 'Choose your role'}</h2></div>
      <Roles c={c} selected={line.role} change={role => setLine({ ...line, role })} />
      <p className={small}>Your preferred call adds 5 percentage points to scoring and reduces exposure. You can switch at halftime.</p>
      <h3 className="font-bold">{managed ? 'Team training' : 'Your skill tree'}</h3>
      <p className={small}>Train one skill per match. Two sessions unlock a trait. Ratings stay with you throughout this campaign.</p>
      {indexes.map(i => {
        const after = preview.levels[i];
        return <button type="button" key={i} aria-pressed={line.training === i} onClick={() => setLine({ ...line, training: i })}
          className={cn('block w-full space-y-2 rounded-xl border p-3 text-left', line.training === i && 'border-primary bg-primary/5')}>
          <span className="flex items-center justify-between gap-2 text-sm font-semibold">{skills[c.job][i]}
            <b className="text-primary">{before[i].rating}{before[i].rating !== after.rating && ' → ' + after.rating}</b></span>
          <span className="flex gap-1">{[1, 2, 3, 4].map(r => <span key={r} className={cn('h-1.5 grow rounded-full',
            before[i].rank >= r ? 'bg-primary' : after.rank >= r ? 'bg-primary/50' : 'bg-muted-foreground/20')} />)}</span>
          <span className="flex items-center gap-1 text-xs font-bold">{after.trait ? <Star size={14} className="text-primary" /> : null}
            {traits[c.job][i]} · {after.trait ? 'Active' : 'Train twice'}</span>
          <span className="block text-xs text-muted-foreground">{effects[i]}</span>
        </button>;
      })}
      <Button type="button" className="min-h-12 w-full" onClick={() => start(sheet)}><Check />Train and kick off <ArrowRight /></Button>
    </section>
  </div>;
}
