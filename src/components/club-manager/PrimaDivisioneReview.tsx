import { useState } from 'react';
import { lega2015Edge } from '@/lib/clubManagerLegaPro';
import { primaTiebreak, type PrimaReport, type PrimaTable } from '@/lib/clubManagerPrimaDivisione';
import { ItalianPlayoffTies } from './SerieBPlayoffReview';

export function GroupScores({ group, label }: { group: PrimaTable; label: string }) {
  const { table, results } = group;
  const [selected, setSelected] = useState(table[0].club);
  const row = table.find(r => r.club === selected) ?? table[0];
  return <details className="my-2 border-y border-border">
    <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-primary">All {label} scores</summary>
    <label className="block text-xs">Show results for
      <select className="my-2 min-h-11 min-w-0 w-full max-w-full rounded-lg border border-border bg-card px-2 text-base" value={row.club}
        onChange={event => setSelected(event.target.value)}>
        {table.map(t => <option key={t.club}>{t.club}</option>)}
      </select>
    </label>
    <p className="text-xs tabular-nums">{row.w} wins · {row.d} draws · {row.l} losses</p>
    <p className="mb-2 text-xs text-muted-foreground">{row.club}’s score comes first.</p>
    <table className="mb-3 w-full text-right text-xs tabular-nums" aria-label={row.club + ' results'}>
      <thead><tr><th scope="col" className="text-left">Opponent</th><th scope="col">Home</th><th scope="col">Away</th></tr></thead>
      <tbody>{table.filter(r => r.club !== row.club).map(({ club }) => {
        const home = results[row.club + '|' + club], away = results[club + '|' + row.club];
        return <tr key={club}>
          <th scope="row" className="py-1 text-left font-normal break-words">{club}</th>
          <td className="pl-1">{home.join('-')}</td><td className="pl-1">{away[1]}-{away[0]}</td>
        </tr>;
      })}</tbody>
    </table>
  </details>;
}

export function GroupDecider({ group, place, title, rules2015, rules2016 }: {
  group: PrimaTable; place: number; title?: string; rules2015?: boolean; rules2016?: boolean;
}) {
  const edge = primaTiebreak(group, place);
  if (!edge) return null;
  const { higher, lower, count } = edge;
  // The 18-club qualifying table uses the earlier rules too. Only the
  // three Lega Pro groups can go beyond goals scored before drawing lots.
  const extended = (rules2015 && group.table.length === 18) || (rules2016 && [19, 20].includes(group.table.length));
  const further = extended && edge.reason === 'drawing lots'
    ? lega2015Edge(group.table[place - 1], group.table[place], [group.results]) : null;
  const { reason, values } = further ?? edge;
  const label = place === 1 ? 'First place' : place === group.table.length - 5 ? 'Last safe spot'
    : place === group.table.length - 1 ? 'Last survival playoff spot' : 'Last playoff spot';
  return <p className="mt-2 text-xs">
    <strong>{title ?? label}</strong> · {higher} finish ahead of {lower} {reason.startsWith('fewer ') ? 'with' : 'on'} {reason}
    {values && ' (' + values.join(' to ') + ')'}.
    {count > 2 && ' All ' + count + ' teams level on points count in the head-to-head table.'}
  </p>;
}

export function GroupTable({ group, label, promoted, lines }: {
  group: PrimaTable; label: string; promoted: readonly string[]; lines: number[];
}) {
  return <table className="w-full text-right text-xs tabular-nums" aria-label={label}>
    <thead className="text-muted-foreground"><tr>
      <th scope="col" className="text-left">Club</th><th scope="col">GD</th><th scope="col">Pts</th>
    </tr></thead>
    <tbody>{group.table.map((r, n) => <tr key={r.club} className={lines.includes(n + 1) ? 'border-b border-border' : ''}>
      <th scope="row" className={'py-1 text-left break-words ' + (promoted.includes(r.club) ? 'text-primary font-bold' : 'font-normal')}>
        {n + 1}. {r.club}
      </th>
      <td className="pl-1">{r.gf > r.ga && '+'}{r.gf - r.ga}</td><td className="pl-2 font-semibold">{r.pts}</td>
    </tr>)}</tbody>
  </table>;
}

export function QualifyingTable({ intake }: { intake: PrimaTable & { places: number } }) {
  return <details className="rounded-xl bg-muted/40 px-3">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">Qualifying table · Top {intake.places} join</summary>
    <p>These are simulated qualifiers for the open places in your save.</p>
    <GroupTable group={intake} label="Qualifying table" lines={[intake.places]}
      promoted={intake.table.slice(0, intake.places).map(r => r.club)} />
    <GroupDecider group={intake} place={intake.places} title="Last qualifying spot" />
    <GroupScores group={intake} label="qualifying" />
  </details>;
}

export function PrimaDivisioneReview({ report }: { report: PrimaReport }) {
  const { year, intake, entries } = report;
  const expanded = year === 2013;
  const qualifiers = report.legaNext && intake?.table.slice(0, intake.places).map(r => r.club);
  const last = expanded ? 9 : 5;
  return <section aria-label="Prima Divisione" className="min-w-0 space-y-2 border-t border-border pt-3">
    <h5 className="font-semibold">Road to Serie B · {year}/{String(year + 1).slice(-2)}</h5>
    <p className="text-xs text-muted-foreground">{year === 2011 ? 'Two groups of 18 play home and away.'
      : 'Group A has ' + report.groups[0].table.length + ' teams and Group B has ' + report.groups[1].table.length + '. Everyone plays home and away.'}
      {' '}The winners go straight up. Second to {expanded ? 'ninth' : 'fifth'} play for one more spot in each group.</p>
    {expanded && <p className="text-xs">No one goes down ahead of the league reform.</p>}
    {report.groups.map(({ direct, playoff, table, ties, survival }, i) => {
      const group = 'Group ' + (i ? 'B' : 'A');
      return <details key={group} className="group/standings rounded-xl bg-muted/40 px-3">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-2">
          <span className="min-w-0 break-words text-xs">
            <strong className="block text-sm">{group}</strong>
            <span className="block">Winners · {direct}</span>
            <span className="block">Playoffs · {playoff}</span>
          </span>
          <span aria-hidden className="w-5 shrink-0 text-center text-lg text-primary">
            <span className="group-open/standings:hidden">+</span>
            <span className="hidden group-open/standings:inline">−</span>
          </span>
        </summary>
        <GroupTable group={report.groups[i]} label={group + ' final table'} promoted={[direct, playoff]}
          lines={survival ? [1, last, table.length - 5, table.length - 1] : [1, last]} />
        <GroupDecider group={report.groups[i]} place={1} />
        <GroupDecider group={report.groups[i]} place={last} />
        {survival && <>
          <GroupDecider group={report.groups[i]} place={table.length - 5} />
          <GroupDecider group={report.groups[i]} place={table.length - 1} />
        </>}
        <GroupScores group={report.groups[i]} label={group} />
        <p className="my-3 text-xs text-muted-foreground">Home team first. {expanded
          ? 'The quarterfinals are one game. The rest are two legs. Level after extra time? It goes to penalties.'
          : 'Only the final can go to extra time. If it’s still level, the higher league finish wins.'}</p>
        <div className="pb-3"><ItalianPlayoffTies ties={ties} /></div>
        {survival && <section aria-label={group + ' survival'} className="space-y-2 pb-3 text-xs">
          <h6 className="font-bold">Who stayed up?</h6>
          <p>{survival.out[0]} finished last and go straight down. The four teams above them play two legs.
            If it’s level, the higher league finish stays up.</p>
          <ItalianPlayoffTies ties={survival.ties} />
          <p><strong>Down after the playoffs</strong> · {survival.out.slice(1).join(', ')}</p>
        </section>}
      </details>;
    })}
    {entries && <section aria-label="Next third-tier draw" className="space-y-2 text-xs">
      {qualifiers ? <>
        <h6 className="font-bold">Lega Pro expands in 2014/15</h6>
        <p>Three groups of 20 replace the two divisions. Four teams come down from Serie B and 27 join from below.</p>
        <p><strong>Won their spot</strong> · {qualifiers.join(', ')}</p>
        <details className="rounded-xl bg-muted/40 px-3">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">23 more clubs joining Lega Pro</summary>
          <p className="pb-3">{entries.filter(c => !qualifiers.includes(c)).join(', ')}</p>
        </details>
      </> : <p><strong>Joining from below</strong> · {entries.join(', ')}</p>}
      {year === 2011 && <p>Next year has 33 places. Everyone who stayed up keeps their spot. Seven clubs play for the last three.</p>}
      {expanded && !report.legaNext && <p>From next season this save uses a simplified draw. Four groups of nine play home and away and the winners go up.</p>}
      {intake && <QualifyingTable intake={intake} />}
    </section>}
    <p className="text-xs text-muted-foreground">These matches were simulated. You can manage the promoted teams once they join Serie B.</p>
  </section>;
}
