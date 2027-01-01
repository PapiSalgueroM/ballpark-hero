import { lega2015Edge, type LegaReport } from '@/lib/clubManagerLegaPro';
import { juventusReserve, lega2015Arrivals, lega2016Arrivals } from '@/lib/clubManagerLegaClubs';
import { GroupDecider, GroupScores, GroupTable, QualifyingTable } from './PrimaDivisioneReview';
import { ItalianPlayoffTies } from './SerieBPlayoffReview';
import { LegaPro2016Review, SerieCIntake } from './LegaPro2016Review';

function FourthPlaceRace({ report, rules2015 }: { report: LegaReport; rules2015: boolean }) {
  // The bracket already settled any draw. Never sort equal sides by name or
  // rerun that draw just because the player opens the season review.
  const fourths = report.groups.map(({ table }) => table[3]);
  const order = report.promotion.seeds.filter(c => fourths.some(r => r.club === c));
  const rows = [...order.map(c => fourths.find(r => r.club === c)!), ...fourths.filter(r => !order.includes(r.club))];
  const [, through, missed] = rows;
  const gd = (r: typeof through) => r.gf - r.ga;
  const edge = rules2015 ? lega2015Edge(through, missed, report.groups.map(g => g.results)) : null;
  const reason = rules2015 ? edge?.reason
    : through.pts !== missed.pts ? 'points'
    : gd(through) !== gd(missed) ? 'goal difference'
    : through.gf !== missed.gf ? 'goals scored' : null;
  return <section aria-label="Fourth-place race" className="space-y-2">
    <h6 className="font-semibold">Who got the last playoff spot?</h6>
    <table className="w-full text-right tabular-nums" aria-label="Fourth-place teams">
      <thead className="text-muted-foreground"><tr>
        <th scope="col" className="text-left">Club</th>
        <th scope="col">GF</th><th scope="col">GD</th><th scope="col">Pts</th>
      </tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.club} className={i === 1 ? 'border-b border-border' : ''}>
        <th scope="row" className={'py-1 text-left ' + (i < 2 ? 'font-bold text-primary' : 'font-normal')}>{r.club}</th>
        <td className="pl-1">{r.gf}</td><td className="pl-1">{gd(r) > 0 && '+'}{gd(r)}</td>
        <td className="pl-2 font-semibold">{r.pts}</td>
      </tr>)}</tbody>
    </table>
    <p>{reason ? <>{through.club} edged out {missed.club} {reason.startsWith('fewer ') ? 'with' : 'on'} {reason}
      {edge && ' (' + edge.values.join(' to ') + ')'}.</>
      : <>They drew lots. {through.club} took the last spot ahead of {missed.club}.</>}</p>
    <p className="text-muted-foreground">{rules2015
      ? 'Across groups, points come first, then goal difference, goals scored and fewer goals conceded. Still level? Check wins, fewer losses, away wins and fewer home losses, in that order. Drawing lots is the last resort.'
      : 'Points come first, then goal difference. This save breaks any remaining tie on goals scored, then by drawing lots.'}</p>
  </section>;
}

export function LegaProReview({ report }: { report: LegaReport }) {
  const { year, groups, promotion, entries, intake } = report;
  const promoted = report.admission?.promoted ?? report.promoted;
  const blocked = report.admission?.status === 'parent' ? juventusReserve : undefined;
  if (report.expanded && year === 2016 || report.serieC && year === 2017 || report.series2018 && year === 2018) {
    return <LegaPro2016Review report={report} />;
  }
  const size = groups[0].table.length;
  const rules2015 = !!report.contraction && year === 2015 && size === 18;
  const arrivals = report.contraction && year === 2014 ? lega2015Arrivals
    : report.expanded && year === 2015 ? lega2016Arrivals : [];
  const newcomers = arrivals.filter(club => intake.table.some(row => row.club === club));
  return <section aria-label="Lega Pro" className="min-w-0 space-y-3 border-t border-border pt-3 text-xs leading-relaxed [overflow-wrap:anywhere]">
    <h5 className="text-sm font-semibold">Lega Pro · {year}/{String(year + 1).slice(-2)}</h5>
    {year > 2014 && !report.contraction && <p className="text-muted-foreground">This save keeps the 2014/15 format for later seasons.</p>}
    {year > 2015 && report.contraction && <p className="text-muted-foreground">From {report.series2018 ? '2019/20' : report.serieC ? '2018/19' : report.expanded ? '2017/18' : '2016/17'}, this save simulates Lega Pro using the 2014/15 format.</p>}
    <p>Three groups of {size} play home and away.{size === 18 && ' That’s 34 games each.'} The winners go straight up. Second and third join the two best fourth-place teams in the playoffs.</p>
    {rules2015 && <p className="text-muted-foreground">Level on points in the same group? Head-to-head points and then head-to-head goal difference come before the full-season stats.</p>}
    {groups.map((group, i) => {
      const name = 'Group ' + 'ABC'[i];
      const { table, survival } = group;
      const qualified = table.filter(r => promotion.seeds.includes(r.club));
      const safe = table.length - 5, lastPlayoff = table.length - 1;
      return <details key={name} className="group/standings space-y-2 rounded-xl bg-muted/40 px-3">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 py-2">
          <span className="min-w-0">
            <strong className="block text-sm">{name} · {table[0].club} {!report.admission || promoted.includes(table[0].club) ? 'go up' : 'win the group'}</strong>
            Playoffs · {qualified.map(r => r.club).join(', ')}
          </span>
          <span aria-hidden className="w-5 shrink-0 text-center text-lg text-primary">
            <span className="group-open/standings:hidden">+</span>
            <span className="hidden group-open/standings:inline">−</span>
          </span>
        </summary>
        <GroupTable group={group} label={name + ' final table'} promoted={promoted} lines={[1, 1 + qualified.length, safe, lastPlayoff]} />
        <GroupDecider group={group} place={1} rules2015={rules2015} />
        <GroupDecider group={group} place={3} title="Last guaranteed playoff spot" rules2015={rules2015} />
        <GroupDecider group={group} place={4} title="Fourth place" rules2015={rules2015} />
        <GroupDecider group={group} place={safe} rules2015={rules2015} />
        <GroupDecider group={group} place={lastPlayoff} rules2015={rules2015} />
        <GroupScores group={group} label={name} />
        <section aria-label={name + ' survival'} className="space-y-2 pb-3">
          <h6 className="font-bold">Who stayed up?</h6>
          <p>{survival.out[0]} finished last and go down. {size === 18
            ? '14th play 17th and 15th play 16th over two legs.'
            : 'The four teams above them play two legs.'}
            {' '}
            If the total is level, the higher league finish wins.</p>
          <ItalianPlayoffTies ties={survival.ties} blocked={blocked} />
          <p><strong>Down after the playoffs</strong> · {survival.out.slice(1).join(', ')}</p>
        </section>
      </details>;
    })}
    <FourthPlaceRace report={report} rules2015={rules2015} />
    <section aria-label="Promotion playoffs">
      <details className="rounded-xl bg-muted/40 px-3">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">Promotion playoffs · {promotion.winner} {report.admission && promotion.winner && !promoted.includes(promotion.winner) ? 'win the final' : 'go up'}</summary>
        <p className="mb-2">Quarterfinals are one game. Semifinals and the final are two legs. If it’s level after extra time, penalties decide it.</p>
        <strong>Playoff seeds</strong>
        <ol className="mb-3 list-inside list-decimal tabular-nums">
          {promotion.seeds.map(club => <li key={club}>{club}</li>)}
        </ol>
        <p className="mb-2 text-muted-foreground">Home team first.</p>
        {!('cupSource' in promotion) && <div className="pb-3"><ItalianPlayoffTies ties={promotion.ties} blocked={blocked} /></div>}
      </details>
    </section>
    <section aria-label="Next Lega Pro draw" className="space-y-2 border-t border-border pt-3">
      <h6 className="font-semibold">Next season</h6>
      {report.series2018 ? <SerieCIntake report={report} /> : report.contraction ? <>
        <p>{year === 2014 ? 'Lega Pro drops to 54 clubs in 2015/16. ' : year === 2015 ? 'Lega Pro returns to 60 clubs in 2016/17. ' : ''}
          Four teams come down from Serie B. The top {intake.places} of {intake.table.length} qualify from below.</p>
        {newcomers.length > 0 && <p><strong>New to qualifying</strong> · {newcomers.join(', ')}</p>}
        {report.expanded && year === 2015 && <p>Next year, 28 clubs enter the playoffs. The Lega Pro Cup gives one of them a bye.</p>}
      </> : <p>Four teams come down from Serie B. Nine clubs earned a spot from below.</p>}
      <p><strong>Joining from below</strong> · {entries.join(', ')}</p>
      <QualifyingTable intake={intake} />
      <p className="text-muted-foreground">Lega Pro is simulated. Its clubs miss the Coppa Italia in this save. Clubs on the Serie B waiting list sit out this draw.</p>
    </section>
  </section>;
}
