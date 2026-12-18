import { useState } from 'react';
import { Trophy, ArrowLeft } from 'lucide-react';
import { recordBook, type Moment } from '@/lib/careerWorld/records';
import { Button } from '@/components/ui/button';
import { Metric, label, panel, subtle, title, type Info } from './shared';

export function RecordBook({ f, w, report }: Info & { report: (moment: Moment) => React.ReactNode }) {
  const [selected, setSelected] = useState<Moment | null>(null);
  const book = recordBook(w);
  if (selected) return <div className="space-y-3">
    <Button variant="outline" onClick={() => setSelected(null)}><ArrowLeft />Back to records</Button>
    <p className={label}>Season {selected.season} · {selected.team}</p>
    {report(selected)}
  </div>;
  return <div className="space-y-4">
    <section className={panel + ' space-y-3'}>
      <h2 className={title + ' flex items-center gap-2'}><Trophy />Career records</h2>
      <dl className="grid grid-cols-3 gap-2">
        <Metric name="Events" value={book.count} /><Metric name="Wins" value={book.wins} /><Metric name="Titles" value={book.titles} />
      </dl>
      <p className={subtle}>{book.count ? 'Choose a record or milestone to open the original event report. The first result stands on a tie.' : 'Play your first event to start the record book.'}</p>
      {f.id === 'athletics' && <p className={subtle}>Only eligible event results count. Wind-assisted marks are excluded.</p>}
    </section>
    <div className="grid gap-4 lg:grid-cols-2">
      {[book.records, book.milestones].map((rows, i) => rows.length > 0 && <section className={panel} key={i}>
        <h3 className={title}>{i ? 'Milestones' : 'Personal bests'}</h3>
        <ol className="mt-2 divide-y">{rows.map(row => <li key={row.label + row.season}>
          <button type="button" onClick={() => setSelected(row)} className="group w-full rounded-lg p-2 text-left hover:bg-secondary focus-visible:ring-2 focus-visible:ring-primary">
            <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <strong>{row.label}</strong><span className="font-semibold text-primary group-hover:underline">{row.value}</span>
            </span>
            <span className={subtle}>S{row.season} · {f.calendar[row.round]} · {row.team}</span>
          </button></li>)}</ol>
      </section>)}
    </div>
    {w.history.length > 0 && <section className={panel}>
      <h3 className={title}>Championship history</h3>
      <ol className="mt-2 divide-y">{w.history.map(h => <li key={h.season} className="py-3 text-sm">
        <p className="font-semibold">S{h.season} · {h.winner} · {h.standings[0].points} {f.pointsLabel.toLowerCase()}</p>
        <p className={subtle}>Runner-up · {h.standings[1].name} · {h.standings[1].points} {f.pointsLabel.toLowerCase()}</p>
        <p>Your finish · #{h.finish} with {h.entries[0].team}</p>
      </li>)}</ol>
    </section>}
  </div>;
}
