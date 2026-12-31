import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { bothCars, challengeOffer, fieldName, rivalProfile, SERIES_LENGTH, stake, type Challenge } from '@/lib/careerWorld/rivals';
import type { World } from '@/lib/careerWorld/engine';
import { type Info, type Screen, label, panel, title, subtle, signed } from './shared';

function Series({ f, w, challenge, events, entries, season }: Info & {
  challenge: Challenge; events: World['events']; entries: World['history'][number]['entries']; season: number;
}) {
  const { start, id } = challenge;
  const end = start + SERIES_LENGTH;
  const last = events[Math.min(events.length, end) - 1]?.duel;
  const done = events.length >= end;
  const name = fieldName(w, entries, id);
  return <section className={panel + ' space-y-3'} aria-label={'Season ' + season + ' challenge'}>
    <p className={label}>Season {season} · {challenge.public ? 'Public' : 'Private'} challenge</p>
    <h3 className={title}>{fieldName(w, entries, 0)} vs {name}</h3>
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/10 p-3">
      <strong className="font-display text-2xl tabular-nums">{last?.total ?? 0} – {last?.against ?? 0}</strong>
      <span className="text-sm">{f.pointsLabel} · {done && last ? last.total === last.against ? 'Draw' : last.xp ? 'Won' : 'Lost' : 'In progress'}</span>
    </div>
    <ol className="divide-y text-sm">{f.calendar.slice(start, end).map((name, i) => {
      const d = events[start + i]?.duel;
      return <li className="flex justify-between gap-3 py-2" key={i}>
        <span>{name}</span><strong className="shrink-0 tabular-nums">{d ? d.own + ' – ' + d.rival : 'Upcoming'}</strong>
      </li>;
    })}</ol>
    <p className={subtle}>{done && last ? signed(last.xp) + ' XP · ' + signed(last.trust) + ' trust included in the final event.'
      : 'Win for ' + challenge.reward + ' XP' + (challenge.public ? ' and up to 6 trust. A loss costs up to 6 trust.' : '. No trust at stake.')}</p>
  </section>;
}

export function RivalStatus({ f, w, open }: Info & { open: () => void }) {
  const c = w.challenge;
  if (!c || w.events.length > c.start + SERIES_LENGTH) return null;
  const last = w.events.at(-1)?.duel;
  const done = w.events.length === c.start + SERIES_LENGTH;
  return <button className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-left text-sm" onClick={open}>
    <span><strong>Rival · {fieldName(w, w.field, c.id)}</strong> · {last?.total ?? 0} – {last?.against ?? 0} {f.pointsLabel.toLowerCase()}</span>
    <span className="font-bold text-primary">{done && last ? signed(last.xp) + ' XP · ' + signed(last.trust) + ' trust' : 'View challenge →'}</span>
  </button>;
}

export function Rivals({ f, w, send, back }: Screen & { back: () => void }) {
  const paired = bothCars(w);
  const own = rivalProfile(w, 0);
  const pool = w.field.filter(p => p.id !== 0 && (!paired || p.id % 2 === 0))
    .map(p => ({ id: p.id, ...rivalProfile(w, p.id) }))
    .sort((a, b) => Math.abs(a.rating - own.rating) - Math.abs(b.rating - own.rating) || a.id - b.id);
  const [id, setId] = useState(w.challenge?.id ?? pool[0].id);
  const rival = pool.find(p => p.id === id)!;
  const request = { type: 'challenge', start: w.events.length, season: w.season, id } as const;
  const quiet = challengeOffer(f, w, { ...request, public: false });
  const loud = challengeOffer(f, w, { ...request, public: true });
  const past = w.history.filter(h => h.season < w.season && h.challenge).reverse();
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className={title}>Rival watch</h2>
      <Button variant="outline" onClick={back}>{w.events.length === f.calendar.length ? 'Back to review' : 'Back to event'}</Button>
    </div>
    {w.challenge && <Series f={f} w={w} challenge={w.challenge} season={w.season} events={w.events} entries={w.field} />}
    <section className={panel + ' space-y-4'}>
      <label className="block text-sm font-bold">Compare with
        <select value={id} onChange={e => setId(Number(e.target.value))} className="mt-2 block min-h-11 w-full rounded-lg border bg-background px-2 text-base font-normal">
          {pool.map(p => <option key={p.id} value={p.id}>{p.name} · {p.rating} OVR</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">{[own, rival].map((p, i) => <div key={i} className="min-w-0 break-words rounded-xl bg-secondary/60 p-3">
        <p className={label}>{i ? 'Rival' : 'Yours'}</p>
        <h3 className="font-bold">{p.name}</h3>
        {p.team !== p.name && <p className={subtle}>{p.team}</p>}
        <p className="mt-2 text-sm font-bold">{p.rating} OVR · {p.points} {f.pointsLabel.toLowerCase()}</p>
        {!!p.results.length && <p className="mt-2 text-xs leading-relaxed">Last {p.results.length} · {p.results.join(' · ')}</p>}
      </div>)}</div>
      <dl className="space-y-3">{f.skills.map((skill, i) => <div key={skill}>
        <dt className="text-center text-sm font-semibold">{skill}</dt>
        <dd className="mt-1 flex items-center gap-2 text-sm font-bold tabular-nums">
          {own.skills[i]}<span className="flex h-2 flex-1 justify-end rounded-full bg-secondary"><span className="rounded-full bg-primary" style={{ width: own.skills[i] + '%' }} /></span>
          <span className="flex h-2 flex-1 rounded-full bg-secondary"><span className="rounded-full bg-amber-500" style={{ width: rival.skills[i] + '%' }} /></span>{rival.skills[i]}
        </dd>
      </div>)}</dl>
      <p className={subtle}>{paired ? 'Ratings average both drivers. Both cars contribute points.' : 'Base ratings before preparation and event bonuses.'}
        {f.id === 'nascar' && ' Challenge scores include stage points and exclude the Chase reset.'}</p>
      {quiet && loud ? <div className="space-y-3 border-t pt-4">
        <h3 className="font-bold">Challenge {rival.name}</h3>
        <p className={subtle}>Earn more {f.pointsLabel.toLowerCase()} than your rival across the next three events, even if you face different opponents. Bigger rating gaps in their favor pay more. A tie changes nothing. You can lock in one challenge per season.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" onClick={() => send({ ...request, public: false })}>Private target · {quiet.reward} XP</Button>
          <Button onClick={() => send({ ...request, public: true })}>Go public · {loud.reward} XP</Button>
        </div>
        <p className={subtle}>Going public also puts trust at stake. Win for +{stake(true)} or lose for {stake(false)}. Private targets only award XP.</p>
      </div> : !w.challenge && <p className={subtle}>You need three remaining events to start a challenge.</p>}
    </section>
    {!!past.length && <><h3 className={title}>Previous challenges</h3>
      {past.map(h => <Series key={h.season} f={f} w={w} season={h.season} challenge={h.challenge!} entries={h.entries} events={h.events} />)}</>}
  </div>;
}
