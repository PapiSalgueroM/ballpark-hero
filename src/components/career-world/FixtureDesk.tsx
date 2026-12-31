import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { fixtureList, formGuide, previousMeetings } from '@/lib/careerWorld/scouting';
import type { Entrant } from '@/lib/careerWorld/format';
import { label, panel, subtle, title, type Info } from './shared';

function Comparison({ f, w, home, away }: Info & { home: Entrant; away: Entrant }) {
  const left = home.id === 0 ? home : away.id === 0 ? away : home;
  const right = left === home ? away : home;
  const history = previousMeetings(f, w, left.team, right.team);
  return <div className="space-y-3">
    <div className="grid gap-2 sm:grid-cols-2">
      {[left, right].map(team => {
        const form = formGuide(w, team.id);
        return <div key={team.id} className="min-w-0 rounded-xl bg-secondary/60 p-3 text-sm">
          <p className={label}>{team === home ? 'Home' : 'Away'} · {team.rating} OVR</p>
          <h4 className="my-1 font-semibold">{team.team}</h4>
          {form.recent.length ? <>
            <p className="tabular-nums">{form.wins}W · {form.losses}L{(f.id === 'afl' || f.id === 'nrl') && ' · ' + form.draws + 'D'}</p>
            <p className={subtle}>{form.scored} scored · {form.conceded} allowed per game</p>
            <div className="mt-2 flex flex-wrap gap-1" aria-label="Recent games, latest last">
              {form.recent.map((mark, i) => <span key={i} className={cn('rounded px-2 py-1 text-xs font-semibold tabular-nums',
                mark[0] === 'W' ? 'bg-primary/15 text-primary' : 'bg-background')}>{mark}</span>)}
            </div>
          </> : <p className={subtle}>No games played this season.</p>}
        </div>;
      })}
    </div>
    <div className="text-sm">
      <h4 className="font-semibold">Previous meetings</h4>
      {history.length ? <>
        <p className={subtle}>Results for {left.team} · Latest first</p>
        <ul className="mt-1 divide-y">{history.slice(0, 5).map(row =>
          <li key={row.season + '-' + row.round} className="flex flex-wrap justify-between gap-1 py-1.5">
            <span>S{row.season} · {f.calendar[row.round]} · {row.home ? 'Home' : 'Away'}</span>
            <strong className="tabular-nums">{row.mark}</strong>
          </li>)}</ul>
      </> : <p className={subtle}>First meeting in this career.</p>}
    </div>
  </div>;
}

export function OpponentReport({ f, w }: Info) {
  const fixture = fixtureList(f, w, w.events.length).find(game => game.mine);
  if (!fixture) return null;
  return <details className="text-sm">
    <summary className="cursor-pointer py-2 font-semibold text-primary">Scout next opponent</summary>
    <Comparison f={f} w={w} {...fixture} />
  </details>;
}

export function FixtureDesk({ f, w }: Info) {
  const last = f.calendar.length - 1;
  const [round, setRound] = useState(Math.min(w.events.length, last));
  const matches = fixtureList(f, w, round);
  const [pair, setPair] = useState<number | null>(null);
  const selected = matches.find(g => g.home.id === pair) ?? matches.find(g => g.mine)!;
  const go = (index: number) => { setPair(null); setRound(index); };
  return <section className={panel + ' space-y-3'} aria-label="League fixtures">
    <h3 className={title}>League fixtures</h3>
    <div className="flex gap-2">
      <Button variant="outline" aria-label="Previous round" className="size-11" disabled={!round} onClick={() => go(round - 1)}><ChevronLeft /></Button>
      <select aria-label="Fixture round" value={round} onChange={e => go(Number(e.target.value))}
        className="min-h-11 min-w-0 flex-1 rounded-md border bg-background px-2 font-semibold">
        {f.calendar.map((name, i) => <option key={i} value={i}>{name}{i === w.events.length ? ' · Next' : i < w.events.length ? ' · Final' : ''}</option>)}
      </select>
      <Button variant="outline" aria-label="Next round" className="size-11" disabled={round === last} onClick={() => go(round + 1)}><ChevronRight /></Button>
    </div>
    <p className={subtle}>Home team on the left. Choose a fixture to compare both sides using results through the latest completed round.</p>
    <div className="space-y-1">{matches.map(match => <button key={match.home.id} type="button"
      aria-pressed={selected === match} onClick={() => setPair(match.home.id)}
      className={cn('grid min-h-12 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg border px-2 py-2 text-sm',
        selected === match ? 'border-primary bg-primary/10' : 'border-transparent bg-secondary/40 hover:bg-secondary')}>
      <span className={cn('text-right', !match.home.id && 'font-bold text-primary')}>{match.home.team}</span>
      <span className="font-semibold tabular-nums">{match.score?.join('–') ?? 'vs'}</span>
      <span className={cn('text-left', !match.away.id && 'font-bold text-primary')}>{match.away.team}</span>
    </button>)}</div>
    <Comparison f={f} w={w} {...selected} />
  </section>;
}
