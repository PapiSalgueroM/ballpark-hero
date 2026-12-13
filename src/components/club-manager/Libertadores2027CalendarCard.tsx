import { libertadores2027CalendarOn } from '@/data/clubManagerLibertadores2027Calendar';
import { parseIsoDate, shortDate, type CalDate } from '@/lib/calDate';

export function Libertadores2027CalendarCard({ day }: { day: CalDate }) {
  const schedule = libertadores2027CalendarOn(day);
  if (!schedule) return null;
  const { preliminaryDraw, rounds } = schedule;
  return (
    <details className="space-y-2 rounded-xl border border-border bg-card p-3 text-left" data-cm-libertadores-calendar>
      <summary className="cursor-pointer text-sm font-bold">2027 Copa Libertadores calendar</summary>
      {preliminaryDraw && <p className="text-xs text-muted-foreground">
        Preliminary draw <time dateTime={preliminaryDraw}>{shortDate(parseIsoDate(preliminaryDraw))}, 2026</time> in Luque, Paraguay.
      </p>}
      <table className="w-full text-left text-xs">
        <caption className="pb-1 text-left font-semibold">Published 2027 matchweeks and draws</caption>
        <tbody>{rounds.map(({ label, dates: [first, last], range }) => (
          <tr key={label}>
            <th scope="row" className="py-0.5 pr-2 align-top font-medium">{label}</th>
            <td>
              <time dateTime={first}>{shortDate(parseIsoDate(first))}</time>
              {last && <>{range ? ' to ' : ' and '}<time dateTime={last}>{shortDate(parseIsoDate(last))}</time></>}
            </td>
          </tr>
        ))}</tbody>
      </table>
    </details>
  );
}
