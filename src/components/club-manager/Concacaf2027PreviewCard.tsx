import { concacaf2027PreviewOn } from '@/data/clubManagerConcacaf2027Preview';
import { MONTH_NAMES, parseIsoDate, type CalDate } from '@/lib/calDate';

function dateLabel(date: string): string {
  const { m, d } = parseIsoDate(date);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}`;
}

export function Concacaf2027PreviewCard({ day }: { day: CalDate }) {
  const preview = concacaf2027PreviewOn(day);
  if (!preview) return null;
  const count = preview.field.reduce((total, [, clubs]) => total + clubs.length, 0);
  return (
    <details className="space-y-2 rounded-xl border border-border bg-card p-3 text-left" data-cm-concacaf-preview>
      <summary className="cursor-pointer text-sm font-bold">2027 Concacaf Champions Cup preview</summary>
      <p className="text-xs text-muted-foreground">
        The <time dateTime={preview.publishedOn}>{dateLabel(preview.publishedOn)}, 2026</time> announcement named {count} of {preview.entrants} clubs.
        One berth and the bracket were pending. The official draw was set for <time dateTime={preview.draw}>{dateLabel(preview.draw)}, 2026</time>.
      </p>
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold">Announced clubs</summary>
        <dl className="mt-1 grid gap-2 sm:grid-cols-2">
          {preview.field.map(([route, clubs]) => (
            <div key={route}>
              <dt className="font-semibold">{route}</dt>
              <dd>{clubs.join(', ')}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-muted-foreground">Confirmed Round of 16 byes went to {preview.byes.join(', ')}.</p>
      </details>
      <table className="w-full text-left text-xs">
        <caption className="pb-1 text-left font-semibold">Published 2027 dates</caption>
        <tbody>{preview.rounds.map(([round, windows]) => (
          <tr key={round}>
            <th scope="row" className="py-0.5 pr-2 align-top font-medium">{round}</th>
            <td>{windows.map(([start, end], index) => (
              <span key={start}>
                {index > 0 && ', '}
                <time dateTime={start}>{dateLabel(start)}</time>
                {end !== start && <> to <time dateTime={end}>{dateLabel(end)}</time></>}
              </span>
            ))}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="text-xs text-muted-foreground">The first four rounds are home and away. The final is one match.</p>
    </details>
  );
}
