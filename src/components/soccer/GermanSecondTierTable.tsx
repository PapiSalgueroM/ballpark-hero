import { germanSecondTierRecord } from '@/lib/soccerGermanSecondTier';

export function GermanSecondTierTable({ year }: { year: number }) {
  const rows = germanSecondTierRecord(year);
  if (!rows) return null;
  const deductions = rows.filter(r => r.deduction);
  const season = year + '-' + String(year + 1).slice(-2);
  return (
    <details data-second-tier={year} className="my-3 rounded-xl border border-border bg-muted/20 text-xs">
      <summary className="min-h-11 cursor-pointer px-3 py-3 font-semibold">2. Bundesliga · {season}</summary>
      <div className="space-y-2 px-2 pb-3">
        <p className="leading-relaxed text-muted-foreground">
          Real final standings after 34 games. The top {year < 2008 ? 'three went straight up.' : 'two went straight up. Third went to a playoff.'}
        </p>
        <table className="w-full text-right tabular-nums" aria-label={'2. Bundesliga ' + season}>
          <thead className="text-[11px] text-muted-foreground">
            <tr>
              <th scope="col" className="w-5 py-1 text-left">#</th>
              <th scope="col" className="text-left">Club · W-D-L</th>
              <th scope="col" className="w-12" aria-label="Goals for and against">Goals</th>
              <th scope="col" className="w-8" aria-label="Points">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(r => (
              <tr key={r.club} className={r.promoted ? 'bg-emerald-500/10' : undefined}>
                <td className="text-left">{r.position}</td>
                <th scope="row" className="break-words py-2 pr-1 text-left font-medium">
                  {r.club}
                  <span className="block text-[11px] font-normal text-muted-foreground">
                    {r.w}-{r.d}-{r.l}
                    {r.playoff ? (r.promoted ? ' · Up via playoff' : ' · Lost playoff') : r.promoted ? ' · Promoted' : ''}
                  </span>
                </th>
                <td>{r.gf}-{r.ga}</td>
                <td className="font-semibold">{r.points}{r.deduction > 0 && <sup>*</sup>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {deductions.map(r => (
          <p key={r.club} className="text-muted-foreground">* {r.club} lost {r.deduction} points. That’s included in the table.</p>
        ))}
      </div>
    </details>
  );
}
