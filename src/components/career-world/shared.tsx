import type { SportFormat } from '@/lib/careerWorld/format';
import type { World, Action } from '@/lib/careerWorld/engine';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface Info { f: SportFormat; w: World }
export interface Screen extends Info { send: (action: Action) => void }
export const panel = 'min-w-0 rounded-2xl border bg-card p-4 sm:p-5';
export const label = 'text-xs font-bold uppercase tracking-widest text-muted-foreground';
export const title = 'font-display text-xl font-bold leading-tight';
export const subtle = 'text-sm leading-relaxed text-muted-foreground';
export const money = (n: number) => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US');
export const signed = (n: number) => n > 0 ? '+' + n : String(n);
export const clubSport = (f: SportFormat) => f.field[0].name === f.field[0].team;
export const showsRole = (f: SportFormat, manager: boolean) => !manager || (f.id !== 'f1' && f.id !== 'nascar');

export function Metric({ name, value }: { name: string; value: string | number }) {
  return <div className="min-w-0 rounded-lg bg-secondary/70 px-2.5 py-2">
    <dt className="break-words text-xs text-muted-foreground">{name}</dt>
    <dd className="break-words font-display text-lg font-bold tabular-nums leading-tight">{value}</dd>
  </div>;
}

export function Pick({ group, legend, options, selected, onPick }: {
  group: string; legend: string; options: { name: string; description: string; effects?: string }[];
  selected: number; onPick: (value: number) => void;
}) {
  return <fieldset className="min-w-0">
    <legend className="mb-2 font-display text-base font-bold">{legend}</legend>
    <div className={cn('grid gap-2', options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
      {options.map((item, i) => {
        const on = selected === i;
        const Icon = on ? CheckCircle2 : Circle;
        return <label key={item.name} className={cn('relative flex min-w-0 cursor-pointer gap-2 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
          on ? 'border-primary bg-primary/10' : 'bg-background/40 hover:border-primary/50')}>
          <input type="radio" className="sr-only" name={group} checked={on} onChange={() => onPick(i)} />
          <Icon aria-hidden size={16} className={cn('mt-0.5 shrink-0', on ? 'text-primary' : 'text-muted-foreground')} />
          <span className="min-w-0 text-sm"><strong className="block leading-5">{item.name}</strong>
            <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{item.description}</span>
            {item.effects && <span className="mt-1.5 block text-xs font-semibold leading-relaxed">{item.effects}</span>}
          </span>
        </label>;
      })}
    </div>
  </fieldset>;
}
