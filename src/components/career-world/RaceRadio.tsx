import { useState } from 'react';
import { Flag, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { currentRace } from '@/lib/careerWorld/engine';
import { decisions, radioChoices } from '@/lib/careerWorld/raceOrders';
import { calls } from '@/lib/careerWorld/garage';
import { panel, Pick, subtle, title, type Screen } from './shared';

export function RaceRadio({ f, w, send }: Screen) {
  const { rows, track, lap, step, brief } = currentRace(f,w)!;
  const total = decisions(w);
  const last = step + 1 === total;
  const stock = f.id === 'nascar';
  const manager = w.job === 'manager';
  const cars = [0,1].map(id => rows.find(r => r.id === id)!);
  const [lead, setLead] = useState(!stock && step ? 1 : cars[0].startCall);
  const [second, setSecond] = useState(!stock && step ? 1 : cars[1].startCall);
  const [all, setAll] = useState(false);
  const options = radioChoices(f.id, step, total);
  const timing = rows.filter(r => all || r.position <= 3 || cars.some(c => Math.abs(c.position - r.position) <= 1));
  const situation = !step ? 'Starting grid' : stock ? 'Stage ' + step + ' complete' : 'Pit window approaching';
  const out = !!cars[0].out && (!manager || !!cars[1].out);
  return <div className="space-y-4">
    <header className="rounded-2xl bg-slate-950 p-5 text-white">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
        <Radio size={16} />Race radio · {situation}
      </p>
      <div className="my-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-bold">{track.name}</h2>
        <span className="font-mono font-bold tabular-nums">LAP {lap}/{track.laps}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-700">
        <div className="h-full bg-emerald-300" style={{ width: (lap / track.laps * 100) + '%' }} />
      </div>
      <p className="mt-3 text-sm text-slate-200">{brief}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {cars.map(c => <div key={c.id} className="flex items-center gap-3 rounded-lg bg-white/10 p-3">
          <strong className="font-mono text-xl text-emerald-300">{c.out ? 'OUT' : 'P' + c.position}</strong>
          <div><p className="font-bold">{c.name}</p>
            <p className="text-xs text-slate-200">{c.out ? 'Retired on lap ' + c.out :
              !step ? 'Grid row ' + Math.ceil(c.grid / 2) : 'Started P' + c.grid + ' · ' + (stock ? c.points + ' stage pts' : calls(f.id)[c.startCall])}</p>
          </div>
        </div>)}
      </div>
    </header>
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
      <section className={panel + ' space-y-4'}>
        <h3 className={title}>{out ? 'Follow the field to the flag' : !step ? 'Choose the opening strategy' :
          stock ? last ? 'Final service' : 'Call the next stage' : 'Choose the closing pace'}</h3>
        <p className={subtle}>{!step ? 'Qualifying and preparation are locked. Adjust your race plan to the grid.' :
          stock ? 'The top ten in each intermediate stage earn 10 to 1 points. Results settle at the flag.' :
          'The starting tyres and pit order are set. Adjust the pace after service. Pushing raises penalty risk from 4% to 21%.'}</p>
        {!cars[0].out && <Pick group="lead" legend={cars[0].name} options={options} selected={lead} onPick={setLead} />}
        {manager && !cars[1].out && <Pick group="second" legend={cars[1].name} options={options} selected={second} onPick={setSecond} />}
        {manager && !step && !stock && lead === second && <p className="rounded-lg border p-3 text-sm">Both drivers could need the same pit box on the same lap. The second car may have to wait.</p>}
        {manager && stock && lead === 2 && second === 2 && !cars.some(c => c.out) &&
          <p className={subtle}>The pair can draft when less than five seconds apart at the start of a stage. Stage cautions can bring them together.</p>}
        <Button className="min-h-12 w-full" onClick={() => send({ type: 'radio', season: w.season, round: w.events.length, step,
          order: manager ? { lead, second } : { lead } })}>
          <Flag />{last ? 'Race to the flag' : stock ? 'Run stage ' + (step + 1) : 'Run first stint'}
        </Button>
        <p className="text-xs text-muted-foreground">Each call saves locally. Your event income and championship points update once at the finish.</p>
      </section>
      <section className={panel}>
        <h3 className={title}>{!step ? 'Qualifying order' : 'Timing tower'}</h3>
        <p className="my-2 text-xs text-muted-foreground">{all ? 'Full field' : 'Leaders and nearby cars'} · {step ? 'Gap to leader' : 'Championship points'}</p>
        <ol className="divide-y text-sm">
          {timing.map(r => <li key={r.id} className={cn('flex items-center gap-2 py-2', r.id < 2 && 'bg-primary/10 font-bold text-primary')}>
            <span className="w-8 text-center font-mono text-xs">P{r.position}</span>
            <span className="min-w-0 flex-1">{r.name}<span className="block text-xs font-normal text-muted-foreground">{r.team}</span></span>
            <span className="shrink-0 font-mono text-xs">{r.out ? 'OUT' : !step ? w.field[r.id].points : r.position === 1 ? 'LEAD' : '+' + r.gap.toFixed(2)}</span>
          </li>)}
        </ol>
        <Button variant="outline" className="mt-2 min-h-11 w-full" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show nearby cars' : 'Full field · ' + rows.length}</Button>
      </section>
    </div>
  </div>;
}
