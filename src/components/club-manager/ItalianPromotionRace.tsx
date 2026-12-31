import { useMemo, useState } from 'react';
import type { CareerState } from '@/lib/clubManager';
import { italianDivision2010 } from '@/lib/clubManagerItalianDivision';
import { italianChanges } from '@/lib/clubManagerItalianPyramid';

export function ItalianPromotionRace({ career }: { career: CareerState }) {
  const [open, setOpen] = useState(false);
  const table = career.world?.seriea2010?.table ?? career.table;
  const games = table.reduce((n, t) => n + t.w + t.l + t.d, 0) / 2;
  const round = Math.min(42, Math.floor(games * 42 / 380));
  const seed = career.worldSeed;
  const rows = useMemo(() => open && seed !== undefined ? italianDivision2010(seed, round)?.field.table : null,
    [open, round, seed]);
  const moves = useMemo(() => open && round === 42 ? italianChanges(career) : null, [open, round, career]);
  return <>
    <p>Finish 17th or higher to stay up. The bottom three drop into Serie B.</p>
    {career.season === 1 && <details onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">Serie B promotion race · {round}/42</summary>
      <p>The top two go up. Third needs a 10-point lead over fourth to join them. Otherwise, third to sixth play for the last spot.</p>
      <p className="my-2 text-muted-foreground">Simulated rounds follow Serie A progress. You can manage these clubs from next season.</p>
      {moves && <p className="mb-2 font-semibold text-primary">Going up · {moves.up.join(', ')}</p>}
      {rows && <table className="w-full text-right tabular-nums" aria-label="Serie B standings">
        <thead><tr><th className="text-left">Club</th><th>GD</th><th>Pts</th></tr></thead>
        <tbody>{rows.map((row, i) => <tr key={row.club} className="border-t border-border">
          <th scope="row" className="break-words py-1.5 text-left font-medium">{i + 1}. {row.club}</th>
          <td>{row.gf - row.ga}</td><td className="font-semibold">{row.pts}</td>
        </tr>)}</tbody>
      </table>}
    </details>}
  </>;
}
