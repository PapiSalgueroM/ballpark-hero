import { useMemo, useState } from 'react';
import { Globe2 } from 'lucide-react';
import type { CareerState } from '@/lib/clubManager';
import { globalClubKey as clubKeyOf } from '@/lib/clubManagerGlobalCups';
import { globalYear, replayCup, updateGlobalPlan, type CupEntry } from '@/lib/clubManagerCupSeries';
import { INTERCONTINENTAL_CUP_SCHEDULE } from '@/lib/clubIntercontinentalCup';
import { cn } from '@/lib/utils';

type Replay = NonNullable<ReturnType<typeof replayCup>>;
type World = NonNullable<Replay['world']>;
type Match = Replay['annual'][number] | World['matches'][number];
type Props = {
  career: CareerState;
  onCommit?: (change: (current: CareerState) => CareerState | null) => boolean;
  review?: boolean;
};

const plans = { off: 'Off', balanced: 'Balanced', press: 'Press', rotate: 'Rotate' } as const;
const summaryStyle = 'min-h-11 cursor-pointer py-3 font-semibold';

function Scoreline({ match, club }: { match: Match; club: string }) {
  const { home, away, winner } = match;
  const extra = 'extraTime' in match ? match.extraTime : undefined;
  const decision = 'decidedBy' in match ? match.decidedBy : match.penalties ? 'penalties' : extra && 'extra time';
  return (
    <div className="py-1 text-center">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <span className={cn('min-w-0 break-words text-right', home === club && 'font-bold text-primary')}>{home}</span>
        <b className="tabular-nums">{match.homeGoals + (extra?.homeGoals ?? 0)} - {match.awayGoals + (extra?.awayGoals ?? 0)}</b>
        <span className={cn('min-w-0 break-words text-left', away === club && 'font-bold text-primary')}>{away}</span>
      </div>
      {decision === 'penalties' && <span className="text-muted-foreground">{winner} won on penalties</span>}
      {decision === 'extra time' && <span className="text-muted-foreground">After extra time</span>}
    </div>
  );
}

function WorldResults({ world, club }: { world: World; club: string }) {
  return (
    <>
      <p className="mt-3 text-muted-foreground">The top two in each group advance. Open a group for all six scores.</p>
      {Object.entries(world.tables).map(([group, rows]) => (
        <details key={group} className="border-b border-border" open={rows.some(row => row.club === club)}>
          <summary className={summaryStyle}>Group {group} · {rows[0].club} and {rows[1].club} through</summary>
          <table className="mb-2 w-full table-fixed text-right tabular-nums" aria-label={`Group ${group} standings`}>
            <thead className="text-muted-foreground">
              <tr><th className="w-1/2 text-left">Club</th><th>P</th><th>GF</th><th>GA</th><th>Pts</th></tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.club} className={cn(index === 1 && 'border-b border-dashed border-border', row.club === club && 'font-bold text-primary')}>
                  <td className="break-words py-1 text-left">{index + 1}. {row.club}</td>
                  <td>{row.played}</td><td>{row.gf}</td><td>{row.ga}</td><td className="font-bold">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {world.matches.filter(match => match.group === group).map(match => (
            <Scoreline key={match.home + '|' + match.away} match={match} club={club} />
          ))}
        </details>
      ))}
      {['Round of 16', 'Quarterfinal', 'Semifinal', 'Final'].map(stage => (
        <div key={stage} className="mt-3">
          <p className="mb-1 font-bold">{stage}</p>
          {world.matches.filter(match => match.stage === stage).map(match => (
            <Scoreline key={match.home} match={match} club={club} />
          ))}
        </div>
      ))}
    </>
  );
}

function CupResults({ entry, annual, world }: {
  entry: CupEntry; annual?: Replay['annual']; world?: World;
}) {
  const { year, plan } = entry;
  const matches: Match[] | undefined = world?.matches ?? annual;
  const champion = world?.champion ?? annual?.at(-1)?.winner;
  if (!matches?.length || !champion) return null;
  const field = [...new Set(matches.flatMap(match => [match.home, match.away]))];
  const club = field.find(name => clubKeyOf(name) === clubKeyOf(entry.club)) ?? entry.club;
  const last = matches.filter(match => match.home === club || match.away === club).at(-1);
  const outcome = !last ? 'Did not qualify' : champion === club ? 'Champions'
    : 'stage' in last ? (last.stage === 'Group' ? 'Group stage' : last.stage)
    : INTERCONTINENTAL_CUP_SCHEDULE[annual?.indexOf(last) ?? -1]?.stage;
  return (
    <details className="border-t border-border" data-cm-global-cup={world ? 'world' : 'annual'}>
      <summary className={summaryStyle}>
        {year} {world ? 'Club World Cup' : 'Intercontinental Cup'}
        <span className="mt-1 block text-sm">🏆 {champion}</span>
        <span className="block font-medium text-primary">{club} · {outcome}</span>
      </summary>
      <p className="text-muted-foreground">Simulated results · {plans[plan]} plan</p>
      {world ? (
        <details>
          <summary className={summaryStyle}>All 32 qualifiers</summary>
          <p><b>Europe</b> · {entry.europe.join(', ')}</p>
          <p className="mt-1"><b>Other invitations</b> · {field.filter(name => !entry.europe.includes(name)).join(', ')}</p>
        </details>
      ) : (
        <p className="mt-2"><b>Six qualifiers</b> · {field.join(', ')}</p>
      )}
      {world && <WorldResults world={world} club={club} />}
      {annual?.map((match, index) => (
        <div key={index} className="mt-3">
          <p className="mb-1 font-bold">{INTERCONTINENTAL_CUP_SCHEDULE[index]?.stage}</p>
          <Scoreline match={match} club={club} />
        </div>
      ))}
    </details>
  );
}

export function GlobalCupsCard({ career, onCommit, review = false }: Props) {
  const year = globalYear(career);
  const series = career.cupSeries;
  const latest = !review || series?.latest?.year === year ? series?.latest : undefined;
  const replay = useMemo(() => latest && replayCup(latest), [latest]);
  const previous = !replay?.world && (!review || series?.lastWorld?.year === year) ? series?.lastWorld : undefined;
  const oldWorld = useMemo(() => previous && replayCup(previous)?.world, [previous]);
  const [notice, setNotice] = useState('');
  const editable = !review && !!onCommit;
  if (year < 2026 || (!editable && !replay && !oldWorld)) return null;
  const plan = series?.plan ?? 'off';
  const locked = !!career.live || !!career.retired || !!career.sacked || !!career.wilderness || career.week >= career.calendar.length || !!career.pendingSummary || latest?.year === year;
  const nextWorld = 2029 + Math.max(0, Math.ceil((year - 2029) / 4)) * 4;
  function save(next: keyof typeof plans) {
    if (locked || next === plan) return;
    const saved = onCommit?.(current => current === career ? updateGlobalPlan(current, next) : null);
    setNotice(saved ? 'Tournament plan saved.' : 'Plan could not be saved. Reopen Cups and try again.');
  }
  return (
    <section className="rounded-xl border border-border bg-card px-3 text-left text-xs" aria-label="International club tournaments">
      {editable && (
        <details className="py-1">
          <summary className={summaryStyle}>
            <Globe2 className="mr-2 inline size-4 text-primary" aria-hidden />
            <span className="text-sm">International tournaments · {plans[plan]}</span>
            <span className="mt-1 block font-normal text-muted-foreground">Intercontinental Cup {year} · Club World Cup {nextWorld}</span>
          </summary>
          <div className="space-y-3 pb-3">
            <p>Pick a plan to enable these simulated cups. Your choice carries over each season. Switching jobs mid-season resets it to Off. Matches run automatically after your last fixture once a Champions League winner is known.</p>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="International tournament plan">
              {(Object.keys(plans) as (keyof typeof plans)[]).map(key => (
                <button key={key} type="button" aria-pressed={key === plan} disabled={locked}
                  className={cn('min-h-11 rounded-lg border font-semibold disabled:opacity-60',
                    key === plan ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-muted')}
                  onClick={() => save(key)}>{plans[key]}</button>
              ))}
            </div>
            {locked && <p className="font-semibold">{career.live ? 'Plan locked during a match.' : 'Season complete. Change your plan next season.'}</p>}
            {notice && <p role="status">{notice}</p>}
            <p>Balanced keeps your usual strength. Press adds 0.6 tiers in the Intercontinental Cup and costs 0.4 in the Club World Cup. Rotate costs 0.4 in the Intercontinental Cup and adds 0.6 in the Club World Cup.</p>
            <p><b>Intercontinental Cup</b> · Six clubs each year. The Champions League winner goes straight to the final.</p>
            <p><b>Club World Cup</b> · 32 teams every four years from 2029. Europe has 12 places. Champions League winners recorded over the last four seasons while cups were enabled get priority. League position decides remaining European places, with club strength breaking ties. The game simulates six South American berths, four each from Africa, Asia and North America, one from Oceania and one for the host.</p>
          </div>
        </details>
      )}
      {latest && replay && <CupResults entry={latest} annual={replay.annual} />}
      {latest && replay?.world && <CupResults entry={latest} world={replay.world} />}
      {previous && oldWorld && <CupResults entry={previous} world={oldWorld} />}
    </section>
  );
}
