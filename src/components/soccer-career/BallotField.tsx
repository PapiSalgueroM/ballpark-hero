import { useMemo, useState } from 'react';
import type { BallonDorResult, SeasonRecord } from '@/lib/soccerCareerEngine';
import { ballotField, ballotLeague, ballotSchedule } from '@/lib/soccerBallotSeason';
import { clubWorldCupAnnualStats, readClubWorldCup } from '@/lib/soccerClubWorldCup';

function Dates({ row }: { row: SeasonRecord }) {
  const calendar = useMemo(() => ballotSchedule(row), [row]);
  const cup = row.clubWorldCup && clubWorldCupAnnualStats(row) && readClubWorldCup(row);
  return <div className="space-y-2">
    <p><b>{row.club} · {row.year}</b> is the season on this ballot. The vote includes summer tournaments saved with that season. The next season starts a fresh vote.</p>
    {calendar ? <div className="space-y-1">
      <p>{calendar.league} · {calendar.start} to {calendar.end} in this save</p>
      <p>{!calendar.apps ? 'You didn’t play a league game.' : calendar.apps === 1
        ? 'Your only league appearance was on ' + calendar.first + '.'
        : 'Your ' + calendar.apps + ' league appearances ran from ' + calendar.first + ' to ' + calendar.last + '.'}</p>
    </div> : <p>This save has no confirmed league dates for the season.</p>}
    {cup && <p>Club World Cup · 14 Jun to 13 Jul 2025. Your 2024 season already includes these games. You logged {cup.apps} apps, {cup.goals} goals and {cup.assists} assists.</p>}
    {row.year === 2020 && <p>The real 2020 award was cancelled. Your career still held a vote.</p>}
    <p className="text-muted-foreground">In every era, club goals count toward this vote. International goals stay on your national record. An international title can still earn points.</p>
  </div>;
}

function LeagueComparison({ row, opponent }: { row: SeasonRecord; opponent: string }) {
  const league = useMemo(() => ballotLeague(row), [row]);
  const [picked, pick] = useState('');
  if (!league) return null;
  const { name, own, clubs, mean } = league;
  const others = clubs.filter(t => t !== own);
  const rival = others.find(t => t.club === opponent);
  const target = others.find(t => t.club === picked) ?? rival ?? others.reduce((a, b) => a.rank <= b.rank ? a : b);
  return <section className="space-y-2 border-t border-border pt-2">
    <h4 className="font-bold">{name} strength · {row.year}</h4>
    <p>How would each team do on neutral ground against everyone else in this league? The average team would score {mean.toFixed(2)} goals per match.</p>
    <label className="block">
      Compare clubs in this season
      <select value={target.club} onChange={e => pick(e.target.value)}
        className="mt-1 block min-h-11 w-full min-w-0 max-w-full truncate rounded-md border bg-background px-2">
        {others.map(t => <option key={t.club} value={t.club}>{t.club}</option>)}
      </select>
    </label>
    <table className="w-full table-fixed text-right tabular-nums" aria-label="Neutral ground estimates">
      <thead><tr><th className="w-[46%] text-left">Club</th><th>For</th><th>Against</th></tr></thead>
      <tbody>{[own, target].map(t => <tr key={t.club}>
        <th className="py-1 text-left" scope="row">#{t.rank} {t.club}</th>
        <td>{t.scored.toFixed(2)}</td><td>{t.allowed.toFixed(2)}</td>
      </tr>)}</tbody>
    </table>
    <p className="text-muted-foreground">Ranked by predicted goal difference per match. These estimates use the clubs in your save. The vote gives no extra points for league rank.</p>
  </section>;
}

export function BallotField({ night, season, against, compare }: {
  night: BallonDorResult; season?: SeasonRecord; against: number; compare: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const rows = night.nominees;
  const { seasonRow, club, team, keepers, total } = ballotField(night, season);
  const rivals = rows.filter(n => !n.isPlayer);
  const button = (n: typeof rows[number]) => {
    const index = rivals.indexOf(n);
    if (n.isPlayer) return <span className="font-semibold">Your score</span>;
    if (!Number.isFinite(n.rolePoints) || n.assists === undefined) return <span>Breakdown unavailable</span>;
    return <button type="button" aria-pressed={against === index} aria-label={'Compare with ' + n.name}
      className="min-h-11 min-w-16 shrink-0 rounded-lg border border-border px-2 font-semibold aria-pressed:bg-primary/10 aria-pressed:text-primary"
      onClick={() => compare(index)}>{against === index ? 'Selected' : 'Compare'}</button>;
  };
  return <div className="rounded-xl border border-border bg-muted/30 px-3">
    <button type="button" aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-semibold"
      onClick={() => setOpen(value => !value)}>Season dates, keepers and teammates<span aria-hidden>{open ? '−' : '+'}</span></button>
    {open && <div data-ballot-field className="min-w-0 space-y-3 break-words pb-3">
      {seasonRow ? <Dates row={seasonRow} /> : <p>Season dates weren’t saved with this vote.</p>}
      <section className="border-t border-border pt-2">
        <h4 className="font-bold">Keepers on the shortlist</h4>
        {!keepers.length && <p>No goalkeeper made this shortlist.</p>}
        {keepers.map(n => <div key={rows.indexOf(n)} className="flex items-center justify-between gap-2 py-1">
          <div className="min-w-0">
            <p>#{rows.indexOf(n) + 1} {n.name} · {n.club}</p>
            <p>{n.points} pts{n.rolePoints !== undefined && ' · Position score ' + n.rolePoints}</p>
            {n.performance && <p>{n.performance.apps} apps · {n.performance.rating} rating
              {n.performance.cleanSheets !== undefined && ' · ' + n.performance.cleanSheets + ' clean sheets'}</p>}
          </div>
          {button(n)}
        </div>)}
      </section>
      {seasonRow?.playedLeague && <LeagueComparison key={against} row={seasonRow} opponent={rivals[against]?.club} />}
      {club && <section className="border-t border-border pt-2">
        <h4 className="font-bold">{club} on this shortlist</h4>
        {!team.length ? <p>No one from your club made the shortlist.</p> : <>
          <p>{total} points across {team.length} {team.length === 1 ? 'finalist' : 'finalists'}. Each player earns their own points. Teammates don’t take points from each other.</p>
          {team.map(n => <div key={rows.indexOf(n)} className="flex items-center justify-between gap-2 py-1">
            <div className="min-w-0 flex-1">
              <p>#{rows.indexOf(n) + 1} {n.name} · {n.points} pts{total > 0 && ' · ' + Math.round(n.points / total * 1000) / 10 + '%'}</p>
              {total > 0 && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full bg-primary" style={{ width: n.points / total * 100 + '%' }} />
              </div>}
            </div>
            {n.position !== 'GK' && button(n)}
          </div>)}
        </>}
      </section>}
    </div>}
  </div>;
}
